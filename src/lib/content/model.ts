import {
	type Discipline,
	type FactoryPhoto,
	type ImageSize,
	type Project,
	type RawContent,
	type Site,
	type SiteInfo,
	type TileSize,
	type Trade,
	isDiscipline,
} from "./types";

/** Size used when an image has no recorded dimensions (e.g. an SVG). */
export const FALLBACK_SIZE: ImageSize = { width: 1600, height: 1200 };

const EMPTY_SITE: SiteInfo = {
	name: "",
	brand: "",
	phoneDisplay: "",
	phone: "",
	email: "",
	mapUrl: "",
	social: "",
	licence: "",
};

/** Public URL of an object in the media bucket. Each path segment is encoded; slashes are kept. */
export function mediaUrl(baseUrl: string, path: string): string {
	const clean = path.replace(/^\/+/, "");
	return `${baseUrl.replace(/\/+$/, "")}/storage/v1/object/public/media/${clean
		.split("/")
		.map(encodeURIComponent)
		.join("/")}`;
}

/** Phone digits → tel: and wa.me links. Anything that is not a digit is dropped. */
export function phoneLinks(phone: string): { phoneHref: string; whatsappHref: string } {
	const digits = phone.replace(/\D/g, "");
	return { phoneHref: `tel:+${digits}`, whatsappHref: `https://wa.me/${digits}` };
}

/** Tile size for a cover that has none chosen: landscape covers that can carry it go big, portraits go tall. */
export function autoTileSize(size: ImageSize): TileSize {
	const ratio = size.width / size.height;
	if (ratio >= 2) return "wide";
	if (ratio < 0.9) return "tall";
	if (ratio >= 1.2 && size.width >= 1200) return "big";
	return "small";
}

export function sheetNumber(index: number): string {
	return `P-${String(index + 1).padStart(2, "0")}`;
}

const byPosition = <T extends { position: number }>(a: T, b: T) => a.position - b.position;
const byNullablePosition =
	<T>(get: (row: T) => number | null) =>
	(a: T, b: T) =>
		(get(a) ?? Number.MAX_SAFE_INTEGER) - (get(b) ?? Number.MAX_SAFE_INTEGER);

export interface Content {
	site: Site;
	/** Object path of the portrait (home and about). */
	portrait: string;
	/** Published projects with at least one image, in list order. */
	projects: Project[];
	featured: Project[];
	/** The five trades in home story order. */
	trades: Trade[];
	/** Home "Work" wall project ids, in order. */
	workWall: string[];
	/** /projects wall: every project once, in wall order. */
	grid: Array<{ id: string; size: TileSize }>;
	/** Factory page photos, in slot order: paving, wall, yard, kerb. */
	factoryPhotos: FactoryPhoto[];
	getProject(id: string): Project | undefined;
	/** The project after `id` in list order, wrapping from the last back to the first. */
	getNextProject(id: string): Project;
	tradeOf(key: Discipline): Trade;
	tradeColor(key: Discipline): string;
	projectsOf(key: Discipline): Project[];
	heroPhotos(key: Discipline): Array<{ project: Project; src: string }>;
	/** Public URL plus intrinsic size for next/image. */
	image(path: string): { src: string; width: number; height: number };
}

export function buildContent(raw: RawContent, baseUrl: string): Content {
	const sizes = new Map(raw.media.map((m) => [m.path, m]));
	const config = new Map(raw.config.map((c) => [c.key, c.value]));

	const siteInfo: SiteInfo = { ...EMPTY_SITE, ...((config.get("site") as Partial<SiteInfo>) ?? {}) };
	const site: Site = { ...siteInfo, ...phoneLinks(siteInfo.phone) };
	const portrait = typeof config.get("portrait") === "string" ? (config.get("portrait") as string) : "";

	const imagesOf = new Map<string, string[]>();
	for (const row of [...raw.images].sort(byPosition)) {
		const list = imagesOf.get(row.project_id) ?? [];
		list.push(row.path);
		imagesOf.set(row.project_id, list);
	}

	// A project needs a valid trade, publication and a cover to appear on the site.
	const rows = [...raw.projects]
		.sort(byPosition)
		.filter((p) => p.published && isDiscipline(p.trade) && (imagesOf.get(p.id)?.length ?? 0) > 0);

	const projects: Project[] = rows.map((p, index) => {
		const images = imagesOf.get(p.id)!;
		return {
			id: p.id,
			sheet: sheetNumber(index),
			discipline: p.trade as Discipline,
			place: p.place || undefined,
			cover: images[0],
			images,
			featured: p.featured_position !== null,
			tileSize: p.tile_size,
		};
	});
	const byId = new Map(projects.map((p) => [p.id, p]));

	const featured = rows
		.filter((p) => p.featured_position !== null)
		.sort(byNullablePosition((p) => p.featured_position))
		.map((p) => byId.get(p.id)!);

	const workWall = rows
		.filter((p) => p.wall_position !== null)
		.sort(byNullablePosition((p) => p.wall_position))
		.map((p) => p.id);

	// Projects without a grid place are appended in list order, so a new project always shows.
	const grid = [...rows]
		.sort((a, b) => byNullablePosition<typeof a>((p) => p.grid_position)(a, b) || a.position - b.position)
		.map((p) => ({ id: p.id, size: p.tile_size }));

	const trades: Trade[] = [...raw.trades]
		.sort(byPosition)
		.filter((t) => isDiscipline(t.key))
		.map((t) => ({
			key: t.key as Discipline,
			color: t.color,
			hero: t.hero_project_ids ?? [],
			heroImages: t.hero_images && t.hero_images.length > 0 ? t.hero_images : undefined,
		}));

	const factoryPhotos: FactoryPhoto[] = [...raw.factoryPhotos]
		.sort(byPosition)
		.map((f) => ({ path: f.path, alt: { en: f.alt_en, ar: f.alt_ar } }));

	const tradeOf = (key: Discipline): Trade => {
		const trade = trades.find((t) => t.key === key);
		if (!trade) throw new Error(`[content] unknown trade "${key}"`);
		return trade;
	};
	const projectsOf = (key: Discipline) => projects.filter((p) => p.discipline === key);

	return {
		site,
		portrait,
		projects,
		featured,
		trades,
		workWall,
		grid,
		factoryPhotos,
		getProject: (id) => byId.get(id),
		getNextProject: (id) => {
			const index = projects.findIndex((p) => p.id === id);
			return projects[(index + 1) % projects.length];
		},
		tradeOf,
		tradeColor: (key) => tradeOf(key).color,
		projectsOf,
		heroPhotos: (key) => {
			const trade = tradeOf(key);
			// Unpublished or deleted hero projects are skipped, never a crash.
			const heroes = trade.hero.map((id) => byId.get(id)).filter((p): p is Project => Boolean(p));
			if (heroes.length === 0) {
				return projectsOf(key)
					.slice(0, 3)
					.map((project) => ({ project, src: project.cover }));
			}
			if (trade.heroImages) {
				const own = trade.heroImages.filter((src) => heroes[0].images.includes(src));
				if (own.length > 0) return own.map((src) => ({ project: heroes[0], src }));
			}
			return heroes.map((project) => ({ project, src: project.cover }));
		},
		image: (path) => {
			const size = sizes.get(path);
			return {
				src: mediaUrl(baseUrl, path),
				width: size?.width ?? FALLBACK_SIZE.width,
				height: size?.height ?? FALLBACK_SIZE.height,
			};
		},
	};
}
