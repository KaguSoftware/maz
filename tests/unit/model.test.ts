import { describe, expect, it } from "vitest";
import { autoTileSize, buildContent, FALLBACK_SIZE, mediaUrl, phoneLinks, sheetNumber } from "@/src/lib/content/model";
import type { ProjectRow, RawContent } from "@/src/lib/content/types";

const BASE = "https://example.supabase.co";

function project(id: string, position: number, extra: Partial<ProjectRow> = {}): ProjectRow {
	return {
		id,
		position,
		trade: "Hardscape",
		place: null,
		name_en: `${id} en`,
		name_ar: `${id} ar`,
		scope_en: "",
		scope_ar: "",
		details_en: "",
		details_ar: "",
		cover_alt_en: "",
		cover_alt_ar: "",
		published: true,
		featured_position: null,
		wall_position: null,
		grid_position: null,
		tile_size: "small",
		...extra,
	};
}

function raw(overrides: Partial<RawContent> = {}): RawContent {
	return {
		projects: [
			project("B", 2, { trade: "Facades", wall_position: 1, grid_position: 2, featured_position: 2 }),
			project("A", 1, { place: "riyadh", wall_position: 2, grid_position: 1, featured_position: 1, tile_size: "big" }),
			project("C", 3, { trade: "Facades" }),
			project("Draft", 4, { published: false, wall_position: 3 }),
			project("NoPhotos", 5),
			project("BadTrade", 6, { trade: "Gardening" }),
		],
		images: [
			{ project_id: "A", position: 2, path: "a2.jpg" },
			{ project_id: "A", position: 1, path: "a1.jpg" },
			{ project_id: "B", position: 1, path: "b1.jpg" },
			{ project_id: "C", position: 1, path: "c1.jpg" },
			{ project_id: "C", position: 2, path: "c2.jpg" },
			{ project_id: "Draft", position: 1, path: "d1.jpg" },
			{ project_id: "BadTrade", position: 1, path: "x.jpg" },
		],
		trades: [
			{ key: "Facades", position: 2, color: "#4C8DFF", hero_project_ids: ["B", "C"], hero_images: null },
			{ key: "Hardscape", position: 1, color: "#2BD576", hero_project_ids: ["A"], hero_images: ["a2.jpg", "not-in-gallery.jpg"] },
			{ key: "Renovation", position: 3, color: "#FF5A1F", hero_project_ids: ["Draft"], hero_images: null },
			{ key: "Nonsense", position: 4, color: "#000000", hero_project_ids: [], hero_images: null },
		],
		text: [],
		config: [
			{
				key: "site",
				value: {
					name: "Name",
					brand: "MAZ",
					phoneDisplay: "+966 50 000 0000",
					phone: "+966 50-000-0000",
					email: "a@b.co",
					mapUrl: "https://maps.example",
					social: "@x",
					licence: "1",
				},
			},
			{ key: "portrait", value: "portrait.jpg" },
		],
		factoryPhotos: [
			{ position: 2, path: "f2.jpg", alt_en: "two", alt_ar: "اثنان" },
			{ position: 1, path: "f1.jpg", alt_en: "one", alt_ar: "واحد" },
		],
		media: [
			{ path: "a1.jpg", width: 1600, height: 900 },
			{ path: "logo.svg", width: null, height: null },
		],
		...overrides,
	};
}

describe("buildContent", () => {
	const c = buildContent(raw(), BASE);

	it("keeps only published projects with a valid trade and at least one photo, in list order", () => {
		expect(c.projects.map((p) => p.id)).toEqual(["A", "B", "C"]);
	});

	it("numbers sheets from the list order and uses the first photo as the cover", () => {
		expect(c.projects.map((p) => p.sheet)).toEqual(["P-01", "P-02", "P-03"]);
		const a = c.getProject("A")!;
		expect(a.cover).toBe("a1.jpg");
		expect(a.images).toEqual(["a1.jpg", "a2.jpg"]);
		expect(a.place).toBe("riyadh");
		expect(c.getProject("B")!.place).toBeUndefined();
		expect(a.tileSize).toBe("big");
	});

	it("hides drafts and unknown ids", () => {
		expect(c.getProject("Draft")).toBeUndefined();
		expect(c.getProject("nope")).toBeUndefined();
	});

	it("wraps the next project from the last back to the first", () => {
		expect(c.getNextProject("A").id).toBe("B");
		expect(c.getNextProject("C").id).toBe("A");
	});

	it("orders featured, work wall and grid by their own positions and drops drafts", () => {
		expect(c.featured.map((p) => p.id)).toEqual(["A", "B"]);
		expect(c.workWall).toEqual(["B", "A"]);
		// C has no grid place: appended after the placed ones, so a new project always shows.
		expect(c.grid).toEqual([
			{ id: "A", size: "big" },
			{ id: "B", size: "small" },
			{ id: "C", size: "small" },
		]);
	});

	it("orders trades by position and ignores unknown trade keys", () => {
		expect(c.trades.map((t) => t.key)).toEqual(["Hardscape", "Facades", "Renovation"]);
		expect(c.tradeColor("Facades")).toBe("#4C8DFF");
		expect(() => c.tradeOf("RaisedFloor")).toThrow(/unknown trade/);
		expect(c.projectsOf("Facades").map((p) => p.id)).toEqual(["B", "C"]);
	});

	it("resolves hero photos: picked images from the gallery, covers, or a fallback", () => {
		// Only the hero image that belongs to the gallery is kept.
		expect(c.heroPhotos("Hardscape")).toEqual([{ project: c.getProject("A"), src: "a2.jpg" }]);
		expect(c.heroPhotos("Facades").map((h) => h.src)).toEqual(["b1.jpg", "c1.jpg"]);
		// The only hero project is a draft: no crash, no photos from it.
		expect(c.heroPhotos("Renovation")).toEqual([]);
	});

	it("falls back to the trade's first projects when no hero project is picked", () => {
		const c2 = buildContent(raw({ trades: [{ key: "Facades", position: 1, color: "#4C8DFF", hero_project_ids: [], hero_images: null }] }), BASE);
		expect(c2.heroPhotos("Facades").map((h) => h.project.id)).toEqual(["B", "C"]);
	});

	it("builds public image URLs with recorded sizes, or the fallback size", () => {
		expect(c.image("a1.jpg")).toEqual({ src: `${BASE}/storage/v1/object/public/media/a1.jpg`, width: 1600, height: 900 });
		expect(c.image("logo.svg")).toMatchObject(FALLBACK_SIZE);
		expect(c.image("unknown.jpg")).toMatchObject(FALLBACK_SIZE);
	});

	it("derives phone and WhatsApp links from the phone digits", () => {
		expect(c.site.phoneHref).toBe("tel:+966500000000");
		expect(c.site.whatsappHref).toBe("https://wa.me/966500000000");
		expect(c.site.brand).toBe("MAZ");
		expect(c.portrait).toBe("portrait.jpg");
	});

	it("orders factory photos by slot and keeps both languages", () => {
		expect(c.factoryPhotos).toEqual([
			{ path: "f1.jpg", alt: { en: "one", ar: "واحد" } },
			{ path: "f2.jpg", alt: { en: "two", ar: "اثنان" } },
		]);
	});

	it("survives empty content", () => {
		const empty = buildContent({ projects: [], images: [], trades: [], text: [], config: [], factoryPhotos: [], media: [] }, BASE);
		expect(empty.projects).toEqual([]);
		expect(empty.site.brand).toBe("");
		expect(empty.portrait).toBe("");
	});
});

describe("helpers", () => {
	it("mediaUrl encodes each segment and keeps folders", () => {
		expect(mediaUrl(`${BASE}/`, "/uploads/a b#1.jpg")).toBe(`${BASE}/storage/v1/object/public/media/uploads/a%20b%231.jpg`);
	});

	it("phoneLinks strips everything but digits", () => {
		expect(phoneLinks("+966 (50) 441-3053")).toEqual({ phoneHref: "tel:+966504413053", whatsappHref: "https://wa.me/966504413053" });
	});

	it("autoTileSize follows the cover's shape", () => {
		expect(autoTileSize({ width: 3000, height: 1000 })).toBe("wide");
		expect(autoTileSize({ width: 800, height: 1200 })).toBe("tall");
		expect(autoTileSize({ width: 1600, height: 1200 })).toBe("big");
		expect(autoTileSize({ width: 800, height: 600 })).toBe("small");
	});

	it("sheetNumber pads to two digits", () => {
		expect(sheetNumber(0)).toBe("P-01");
		expect(sheetNumber(13)).toBe("P-14");
		expect(sheetNumber(99)).toBe("P-100");
	});
});
