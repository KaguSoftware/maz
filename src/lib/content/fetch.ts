import { cache } from "react";
import { unstable_cache } from "next/cache";
import { createClient as createSupabase, type SupabaseClient } from "@supabase/supabase-js";
import { buildMessages } from "./messages";
import { buildContent, type Content } from "./model";
import type { ContentLocale, RawContent } from "./types";

/** Every cached read of site content carries this tag; admin saves expire it. */
export const CONTENT_TAG = "content";

const PAGE = 1000;

function supabaseUrl(): string {
	const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
	if (!url) throw new Error("[content] NEXT_PUBLIC_SUPABASE_URL is not set.");
	return url;
}

/** Visitor-level client: no cookies, so it can run inside the cache. */
function publicClient(): SupabaseClient {
	const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
	if (!key) throw new Error("[content] NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY is not set.");
	return createSupabase(supabaseUrl(), key, { auth: { persistSession: false } });
}

/** Reads a whole table, page by page (the API returns at most 1000 rows per request). */
export async function selectAll<T>(db: SupabaseClient, table: string, columns: string, order: string): Promise<T[]> {
	const rows: T[] = [];
	for (let from = 0; ; from += PAGE) {
		const { data, error } = await db
			.from(table)
			.select(columns)
			.order(order)
			.range(from, from + PAGE - 1);
		if (error) throw new Error(`[content] reading ${table} failed: ${error.message}`);
		rows.push(...((data ?? []) as T[]));
		if (!data || data.length < PAGE) return rows;
	}
}

export async function fetchRawContent(db: SupabaseClient = publicClient()): Promise<RawContent> {
	const [projects, images, trades, text, config, factoryPhotos, media] = await Promise.all([
		selectAll<RawContent["projects"][number]>(
			db,
			"site_projects",
			"id, position, trade, place, name_en, name_ar, scope_en, scope_ar, details_en, details_ar, cover_alt_en, cover_alt_ar, published, featured_position, wall_position, grid_position, tile_size",
			"position",
		),
		selectAll<RawContent["images"][number]>(db, "site_project_images", "project_id, position, path", "id"),
		selectAll<RawContent["trades"][number]>(db, "site_trades", "key, position, color, hero_project_ids, hero_images", "position"),
		selectAll<RawContent["text"][number]>(db, "site_text", "key, en, ar", "key"),
		selectAll<RawContent["config"][number]>(db, "site_config", "key, value", "key"),
		selectAll<RawContent["factoryPhotos"][number]>(db, "site_factory_photos", "position, path, alt_en, alt_ar", "position"),
		selectAll<RawContent["media"][number]>(db, "site_media", "path, width, height", "path"),
	]);
	return { projects, images, trades, text, config, factoryPhotos, media };
}

/**
 * Raw rows, cached across requests. An admin save expires the tag at once; the 5-minute
 * revalidation is a safety net for edits made outside the admin (e.g. the Supabase dashboard).
 */
export const CONTENT_REVALIDATE_SECONDS = 300;
const getRawContent = unstable_cache(() => fetchRawContent(), ["site-content-v1"], {
	tags: [CONTENT_TAG],
	revalidate: CONTENT_REVALIDATE_SECONDS,
});

/** The site content model. One database read per cache fill, one model per request. */
export const getContent = cache(async (): Promise<Content> => buildContent(await getRawContent(), supabaseUrl()));

/** next-intl messages for a locale, built from the same cached rows. */
export const getSiteMessages = cache(async (locale: ContentLocale) => {
	const raw = await getRawContent();
	return buildMessages(locale, raw.text, raw.projects.filter((p) => p.published));
});
