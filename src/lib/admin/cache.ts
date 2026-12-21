import { unstable_cache, updateTag } from "next/cache";
import type { SupabaseClient } from "@supabase/supabase-js";
import { CONTENT_TAG, selectAll } from "@/src/lib/content/fetch";
import { createServiceClient } from "@/src/lib/supabase/service";

/**
 * Server-side cache for the admin panel.
 *
 * Admin pages read their tables from this cache instead of from Supabase on every request:
 * a page costs no database round trip once the cache is warm. Entries carry tags, and every
 * save expires the tags it touches (updateTag), so the next read is fresh.
 *
 * Reads here use the secret key (no row level security), so call these ONLY from admin code,
 * behind requireAdmin()/withAdmin()/asAdmin(). Writes never go through here: they use the
 * admin's own session, so row level security still guards every change.
 */

/** Every cached admin read carries this tag. */
export const ADMIN_TAG = "admin-data";

/**
 * Safety net: cached admin reads also refresh after this many seconds. Saves expire them at
 * once; this bounds the rare case of a read that started before a save and finished after it.
 */
const ADMIN_REVALIDATE_SECONDS = 30;
/** Admin membership (who may use the panel). */
export const ADMINS_TAG = "admins";

/** Expires every cached admin read. Call from server actions after a write. */
export function invalidateAdminData(): void {
	updateTag(ADMIN_TAG);
}

const service = (() => {
	let client: SupabaseClient | null | undefined;
	return () => (client === undefined ? (client = createServiceClient()) : client);
})();

/**
 * A whole table, cached until one of `tags` (or ADMIN_TAG) is expired.
 * `fallback` is used when SUPABASE_SECRET_KEY is missing: an uncached read as the signed-in admin.
 */
export function cachedSelectAll<T>(
	table: string,
	columns: string,
	order: string,
	tags: string[],
	fallback?: SupabaseClient,
): Promise<T[]> {
	const db = service();
	if (!db) {
		if (!fallback) throw new Error("[admin] SUPABASE_SECRET_KEY is not set.");
		return selectAll<T>(fallback, table, columns, order);
	}
	return unstable_cache(() => selectAll<T>(db, table, columns, order), ["admin-table", table, columns, order], {
		tags: [ADMIN_TAG, ...tags],
		revalidate: ADMIN_REVALIDATE_SECONDS,
	})();
}

/** Site tables also expire with the public content tag, which every website save updates. */
export const cachedSiteTable = <T>(table: string, columns: string, order: string, fallback?: SupabaseClient) =>
	cachedSelectAll<T>(table, columns, order, [CONTENT_TAG], fallback);

/** Management records (mgmt_* tables). Every management save expires this tag. */
export const MGMT_TAG = "mgmt";

/**
 * The mgmt_read function (several management tables in one call), cached per combination of
 * tables and job/worker filter. Returns null when the secret key is not configured, so the
 * caller can read uncached as the admin. Callers get their own copy: safe to sort or mutate.
 */
export async function cachedManageRead(tables: readonly string[], job: number | null, worker: number | null): Promise<Record<string, unknown[]> | null> {
	const db = service();
	if (!db) return null;
	const key = [...tables].sort().join(",");
	const data = await unstable_cache(
		async () => {
			const { data, error } = await db.rpc("mgmt_read", { p_tables: tables, p_job_id: job, p_worker_id: worker });
			if (error) throw new Error(`[manage] reading ${tables.join(", ")} failed: ${error.message}`);
			return (data ?? {}) as Record<string, unknown[]>;
		},
		["mgmt-read", key, String(job ?? ""), String(worker ?? "")],
		{ tags: [ADMIN_TAG, MGMT_TAG], revalidate: ADMIN_REVALIDATE_SECONDS },
	)();
	return structuredClone(data);
}

/**
 * Whether a user is in the admins table. Cached per user for 60 seconds (and until the admins
 * tag is expired), so the panel's access check costs no round trip. Removing an admin takes
 * effect for page views within a minute; their writes are refused at once by row level security.
 */
export async function isAdminCached(userId: string): Promise<boolean | null> {
	const db = service();
	if (!db) return null;
	return unstable_cache(
		async () => {
			const { data, error } = await db.from("admins").select("user_id").eq("user_id", userId).maybeSingle();
			if (error) throw new Error(`[admin] reading admins failed: ${error.message}`);
			return Boolean(data);
		},
		["is-admin", userId],
		{ tags: [ADMINS_TAG], revalidate: 60 },
	)();
}
