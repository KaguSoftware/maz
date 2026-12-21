/** The five trades. Fixed by the design: CSS tokens, the 3D plot and the layouts are built around them. */
export const DISCIPLINES = ["Hardscape", "Facades", "Renovation", "FinishingDecor", "RaisedFloor"] as const;
export type Discipline = (typeof DISCIPLINES)[number];

export function isDiscipline(value: unknown): value is Discipline {
	return typeof value === "string" && (DISCIPLINES as readonly string[]).includes(value);
}

export const TILE_SIZES = ["big", "tall", "wide", "small"] as const;
export type TileSize = (typeof TILE_SIZES)[number];

export const LOCALES = ["en", "ar"] as const;
export type ContentLocale = (typeof LOCALES)[number];

/** Key under projects.places.* in the site text, e.g. "riyadh". */
export type Place = string;

// ---------- rows as stored in Supabase ----------

export interface ProjectRow {
	id: string;
	position: number;
	trade: string;
	place: string | null;
	name_en: string;
	name_ar: string;
	scope_en: string;
	scope_ar: string;
	details_en: string;
	details_ar: string;
	cover_alt_en: string;
	cover_alt_ar: string;
	published: boolean;
	featured_position: number | null;
	wall_position: number | null;
	grid_position: number | null;
	tile_size: TileSize;
}

export interface ProjectImageRow {
	project_id: string;
	position: number;
	path: string;
}

export interface TradeRow {
	key: string;
	position: number;
	color: string;
	hero_project_ids: string[];
	hero_images: string[] | null;
}

export interface TextRow {
	key: string;
	en: string;
	ar: string;
	source?: "published" | "redesign" | "edited";
}

export interface ConfigRow {
	key: string;
	value: unknown;
	is_public?: boolean;
}

export interface FactoryPhotoRow {
	position: number;
	path: string;
	alt_en: string;
	alt_ar: string;
}

export interface MediaRow {
	path: string;
	width: number | null;
	height: number | null;
}

export interface RawContent {
	projects: ProjectRow[];
	images: ProjectImageRow[];
	trades: TradeRow[];
	text: TextRow[];
	config: ConfigRow[];
	factoryPhotos: FactoryPhotoRow[];
	media: MediaRow[];
}

// ---------- the model the site renders ----------

export interface SiteInfo {
	name: string;
	brand: string;
	phoneDisplay: string;
	/** Digits only, with country code: 966504413053. */
	phone: string;
	email: string;
	mapUrl: string;
	social: string;
	licence: string;
}

export interface Site extends SiteInfo {
	phoneHref: string;
	whatsappHref: string;
}

export interface Project {
	/** Stable id, also the URL segment (/projects/[id]) and the message key (projects.items.<id>). */
	id: string;
	/** Sheet number, P-01, P-02, ... following the project order. */
	sheet: string;
	discipline: Discipline;
	place?: Place;
	/** Always the first entry of `images`. */
	cover: string;
	/** Gallery in display order: object paths in the media bucket. */
	images: string[];
	featured: boolean;
	tileSize: TileSize;
}

export interface Trade {
	key: Discipline;
	/** Hex colour, shared by CSS and Three.js. */
	color: string;
	/** Project ids for the home hero photos, strongest first. */
	hero: string[];
	/** Single-project trade only: photos of hero[0] to show instead of one cover per project. */
	heroImages?: string[];
}

export interface FactoryPhoto {
	path: string;
	alt: Record<ContentLocale, string>;
}

export interface ImageSize {
	width: number;
	height: number;
}
