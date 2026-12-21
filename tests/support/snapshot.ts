import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Exact copy of the editable content, taken before the e2e run and written back after it,
 * so tests that edit the real site always leave it as they found it.
 */
export interface ContentSnapshot {
	site_projects: Record<string, unknown>[];
	site_project_images: Array<{ project_id: string; position: number; path: string }>;
	site_trades: Record<string, unknown>[];
	site_text: Array<{ key: string; en: string; ar: string; source: string }>;
	site_config: Array<{ key: string; value: unknown; is_public: boolean }>;
	site_factory_photos: Array<{ position: number; path: string; alt_en: string; alt_ar: string }>;
	site_media: Array<{ path: string }>;
}

async function all<T>(db: SupabaseClient, table: string, columns: string, order: string): Promise<T[]> {
	const rows: T[] = [];
	for (let from = 0; ; from += 1000) {
		const { data, error } = await db.from(table).select(columns).order(order).range(from, from + 999);
		if (error) throw new Error(`${table}: ${error.message}`);
		rows.push(...((data ?? []) as T[]));
		if (!data || data.length < 1000) return rows;
	}
}

export async function takeSnapshot(db: SupabaseClient): Promise<ContentSnapshot> {
	return {
		site_projects: await all(db, "site_projects", "id, position, trade, place, name_en, name_ar, scope_en, scope_ar, details_en, details_ar, cover_alt_en, cover_alt_ar, published, featured_position, wall_position, grid_position, tile_size", "id"),
		site_project_images: await all(db, "site_project_images", "project_id, position, path", "id"),
		site_trades: await all(db, "site_trades", "key, position, color, hero_project_ids, hero_images", "key"),
		site_text: await all(db, "site_text", "key, en, ar, source", "key"),
		site_config: await all(db, "site_config", "key, value, is_public", "key"),
		site_factory_photos: await all(db, "site_factory_photos", "position, path, alt_en, alt_ar", "position"),
		site_media: await all(db, "site_media", "path", "path"),
	};
}

const ok = ({ error }: { error: { message: string } | null }, what: string) => {
	if (error) throw new Error(`restore ${what}: ${error.message}`);
};

export async function restoreSnapshot(db: SupabaseClient, snap: ContentSnapshot): Promise<void> {
	const ids = new Set(snap.site_projects.map((p) => p.id as string));
	const current = await all<{ id: string }>(db, "site_projects", "id", "id");
	const extra = current.filter((p) => !ids.has(p.id)).map((p) => p.id);
	if (extra.length) ok(await db.from("site_projects").delete().in("id", extra), "extra projects");
	ok(await db.from("site_projects").upsert(snap.site_projects), "projects");

	ok(await db.from("site_project_images").delete().gt("id", 0), "clear images");
	ok(await db.from("site_project_images").insert(snap.site_project_images), "images");

	ok(await db.from("site_trades").upsert(snap.site_trades), "trades");

	const keys = new Set(snap.site_text.map((t) => t.key));
	const text = await all<{ key: string }>(db, "site_text", "key", "key");
	const extraKeys = text.filter((t) => !keys.has(t.key)).map((t) => t.key);
	for (let i = 0; i < extraKeys.length; i += 200) ok(await db.from("site_text").delete().in("key", extraKeys.slice(i, i + 200)), "extra text");
	ok(await db.from("site_text").upsert(snap.site_text), "text");

	ok(await db.from("site_config").upsert(snap.site_config), "config");

	ok(await db.from("site_factory_photos").delete().gt("id", 0), "clear factory photos");
	ok(await db.from("site_factory_photos").insert(snap.site_factory_photos), "factory photos");

	// Files uploaded during the run: remove from storage and the library.
	const media = new Set(snap.site_media.map((m) => m.path));
	const now = await all<{ path: string }>(db, "site_media", "path", "path");
	const added = now.map((m) => m.path).filter((p) => !media.has(p));
	if (added.length) {
		await db.storage.from("media").remove(added);
		ok(await db.from("site_media").delete().in("path", added), "uploads");
	}
}
