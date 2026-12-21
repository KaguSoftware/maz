import type { SupabaseClient } from "@supabase/supabase-js";
import { cachedSiteTable } from "./cache";
import type { ProjectRow, TextRow, TradeRow } from "@/src/lib/content/types";

export interface AdminMedia {
	path: string;
	bytes: number;
	width: number | null;
	height: number | null;
	/** Original repo path for files from the published site; null for uploads. */
	source: string | null;
	created_at: string;
}

export interface AdminImage {
	project_id: string;
	position: number;
	path: string;
}

export interface AdminFactoryPhoto {
	position: number;
	path: string;
	alt_en: string;
	alt_ar: string;
}

// Admin-only readers. They come from the server cache (src/lib/admin/cache.ts): no database
// round trip once warm, fresh again after any website save. `db` (the admin's session) is only
// used when the secret key is not configured. Call them behind requireAdmin/withAdmin/asAdmin.

export const loadProjects = (db: SupabaseClient) =>
	cachedSiteTable<ProjectRow & { updated_at: string }>("site_projects", "*", "position", db);

export const loadImages = (db: SupabaseClient) =>
	cachedSiteTable<AdminImage>("site_project_images", "project_id, position, path", "position", db);

export const loadTrades = (db: SupabaseClient) =>
	cachedSiteTable<TradeRow>("site_trades", "key, position, color, hero_project_ids, hero_images", "position", db);

export const loadText = (db: SupabaseClient) =>
	cachedSiteTable<Required<TextRow> & { updated_at: string }>("site_text", "key, en, ar, source, updated_at", "key", db);

export const loadMedia = (db: SupabaseClient) =>
	cachedSiteTable<AdminMedia>("site_media", "path, bytes, width, height, source, created_at", "path", db);

export const loadFactoryPhotos = (db: SupabaseClient) =>
	cachedSiteTable<AdminFactoryPhoto>("site_factory_photos", "position, path, alt_en, alt_ar", "position", db);

export async function loadConfig(db: SupabaseClient): Promise<Map<string, unknown>> {
	const rows = await cachedSiteTable<{ key: string; value: unknown }>("site_config", "key, value", "key", db);
	return new Map(rows.map((r) => [r.key, r.value]));
}

/** Where each media file is used: "Project KFU", "Factory photo 2", "Portrait", "Hero: RaisedFloor". */
export async function loadMediaUsage(db: SupabaseClient): Promise<Map<string, string[]>> {
	const [images, factory, config, trades] = await Promise.all([
		loadImages(db),
		loadFactoryPhotos(db),
		loadConfig(db),
		loadTrades(db),
	]);
	const usage = new Map<string, string[]>();
	const add = (path: string, label: string) => {
		const list = usage.get(path) ?? [];
		if (!list.includes(label)) list.push(label);
		usage.set(path, list);
	};
	for (const img of images) add(img.path, `Project ${img.project_id}`);
	for (const f of factory) add(f.path, `Factory photo ${f.position}`);
	const portrait = config.get("portrait");
	if (typeof portrait === "string" && portrait) add(portrait, "Portrait");
	for (const t of trades) for (const p of t.hero_images ?? []) add(p, `Home hero: ${t.key}`);
	return usage;
}
