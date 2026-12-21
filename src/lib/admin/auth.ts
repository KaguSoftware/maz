import { cache } from "react";
import { redirect } from "next/navigation";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/src/lib/supabase/server";
import { isAdminCached } from "./cache";
import { getT } from "./i18n-server";

export interface AdminUser {
	id: string;
	email: string | null;
}

export interface AdminSession {
	db: SupabaseClient;
	user: AdminUser;
}

/** One Supabase client per request, shared by the layout, the page and their data loads. */
export const getAdminDb = cache(() => createClient());

/**
 * The signed-in user and whether they are an admin. Cached per request, so the layout and
 * the page share one check.
 *
 * The session token is verified locally (getClaims checks the ES256 signature against the
 * project's public keys) and admin membership comes from the server cache (isAdminCached),
 * so a warm check costs no database round trip. Without the secret key it falls back to the
 * is_admin() call. Row level security enforces admin-only writes regardless.
 */
export const getAdminSession = cache(async (): Promise<{ db: SupabaseClient; user: AdminUser | null; isAdmin: boolean }> => {
	const db = await getAdminDb();
	const { data } = await db.auth.getClaims();
	const claims = data?.claims;
	if (!claims?.sub) return { db, user: null, isAdmin: false };
	const isAdmin = (await isAdminCached(claims.sub)) ?? (await db.rpc("is_admin")).data;
	return {
		db,
		user: { id: claims.sub, email: typeof claims.email === "string" ? claims.email : null },
		isAdmin: isAdmin === true,
	};
});

/** For admin pages: sends anyone who is not an admin to the login page. */
export async function requireAdmin(): Promise<AdminSession> {
	const { db, user, isAdmin } = await getAdminSession();
	if (!user || !isAdmin) redirect("/admin/login");
	return { db, user };
}

/**
 * For admin pages: runs the admin check and the page's data loads at the same time, so a
 * page costs one database round trip. Data is read as the signed-in user, so row level
 * security still applies while the check is in flight; a non-admin is redirected either way.
 */
export async function withAdmin<T>(load: (db: SupabaseClient) => Promise<T>): Promise<T & { session: AdminSession }> {
	const db = await getAdminDb();
	const [session, data] = await Promise.all([requireAdmin(), load(db)]);
	return { ...data, session };
}

export type ActionResult<T = undefined> = { ok: true; data?: T } | { ok: false; error: string };

/**
 * For server actions: runs `fn` only for an admin. Never throws to the client;
 * failures come back as { ok: false, error } for the form to show.
 */
export async function asAdmin<T>(fn: (session: AdminSession) => Promise<ActionResult<T>>): Promise<ActionResult<T>> {
	const t = await getT();
	try {
		const { db, user, isAdmin } = await getAdminSession();
		if (!user || !isAdmin) return { ok: false, error: t("Your session has ended. Sign in again.", "انتهت جلستك. سجّل الدخول من جديد.") };
		return await fn({ db, user });
	} catch (error) {
		// redirect() and notFound() must propagate.
		if (error && typeof error === "object" && "digest" in error) throw error;
		console.error("[admin] action failed:", error instanceof Error ? error.message : error);
		return { ok: false, error: t("Something went wrong. Nothing was saved.", "حدث خطأ، ولم يُحفظ شيء.") };
	}
}
