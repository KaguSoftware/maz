import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import * as seedLib from "../../scripts/lib/site-seed-data.mjs";

// The seed builder is plain JavaScript (scripts/); these are the shapes the tests rely on.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>;
interface SeedLib {
	PUBLISHED_TEXT_MAP: Record<string, string>;
	buildSiteSeed: () => Record<"media" | "trades" | "projects" | "projectImages" | "factoryPhotos" | "text" | "config", Row[]>;
	clean: (s: string) => string;
	flatten: (obj: unknown) => Record<string, unknown>;
}
const { PUBLISHED_TEXT_MAP, buildSiteSeed, clean, flatten } = seedLib as unknown as SeedLib;

const ROOT = path.resolve(import.meta.dirname, "../..");
const read = (p: string) => JSON.parse(fs.readFileSync(path.join(ROOT, p), "utf8"));
const live = read("content-snapshot/live/strings.json") as Record<string, { en: string; ar: string }>;
const liveProjects = read("content-snapshot/live/projects.json") as Array<{ id: string; name: { en: string; ar: string }; description: { en: string; ar: string }; details: { en: string; ar: string } }>;
const structure = read("content-snapshot/redesign/structure.json");
const NAMESPACES = ["common", "home", "projects", "factory", "about", "contact", "legal"];
const redesign = (l: string) => flatten(Object.fromEntries(NAMESPACES.map((ns) => [ns, read(`content-snapshot/redesign/messages/${l}/${ns}.json`)])));

const seed = buildSiteSeed();

describe("seed of the new design", () => {
	it("maps only real keys on both sides", () => {
		const en = redesign("en");
		for (const [to, from] of Object.entries(PUBLISHED_TEXT_MAP as Record<string, string>)) {
			expect(en[to], `new-design key ${to}`).toBeDefined();
			expect(live[from], `published key ${from}`).toBeDefined();
		}
	});

	it("uses the published wording, cleaned, wherever it is mapped", () => {
		const text = new Map<string, Row>(seed.text.map((r: Row) => [r.key, r]));
		for (const [to, from] of Object.entries(PUBLISHED_TEXT_MAP as Record<string, string>)) {
			const row = text.get(to)!;
			expect(row.source).toBe("published");
			expect(row.en).toBe(clean(live[from].en));
			expect(row.ar).toBe(clean(live[from].ar));
		}
	});

	it("keeps every other text of the design, flagged for review, in both languages", () => {
		const en = redesign("en");
		const ar = redesign("ar");
		const own = (k: string) => k.startsWith("projects.items.") || k.startsWith("factory.photos.");
		const expected = Object.keys(en).filter((k) => !own(k));
		expect(seed.text.map((r: Row) => r.key).sort()).toEqual(expected.sort());
		for (const r of seed.text as Array<{ key: string; en: string; ar: string; source: string }>) {
			expect(r.en, r.key).not.toBe("");
			expect(r.ar, r.key).not.toBe("");
			if (r.source === "redesign") {
				expect(r.en).toBe(String(en[r.key]));
				expect(r.ar).toBe(String(ar[r.key]));
			}
		}
	});

	it("keeps ICU placeholders intact", () => {
		for (const r of seed.text as Array<{ key: string; en: string; ar: string }>) {
			const placeholders = (s: string) => (s.match(/\{(\w+)/g) ?? []).sort();
			expect(placeholders(r.ar), r.key).toEqual(placeholders(r.en));
		}
	});

	it("gives every project its published name, description (as scope) and details", () => {
		expect(seed.projects).toHaveLength(14);
		for (const p of seed.projects as Array<Record<string, string>>) {
			const pub = liveProjects.find((x) => x.id === p.id)!;
			expect(pub, p.id).toBeDefined();
			for (const l of ["en", "ar"] as const) {
				expect(p[`name_${l}`]).toBe(clean(pub.name[l]));
				expect(p[`scope_${l}`]).toBe(clean(pub.description[l]));
				expect(p[`details_${l}`]).toBe(clean(pub.details[l]));
				expect(p[`cover_alt_${l}`]).toBeTruthy();
			}
		}
	});

	it("removes the stray object-replacement character from the published ARCADE description", () => {
		const arcade = (seed.projects as Array<Record<string, string>>).find((p) => p.id === "ARCADE")!;
		expect(live["Projects.products.ARCADE.description"].en).toContain("￼");
		expect(arcade.scope_en).not.toContain("￼");
		expect(arcade.scope_en).toBe("Arched colonnade with engraved stone cladding details.");
	});

	it("follows the new design's structure: order, trades, galleries, walls", () => {
		expect(seed.projects.map((p: Row) => p.id)).toEqual(structure.projects.map((p: Row) => p.id));
		expect(seed.trades.map((t: Row) => t.key)).toEqual(structure.trades.map((t: Row) => t.key));
		const wall = seed.projects.filter((p: Row) => p.wall_position).sort((a: Row, b: Row) => a.wall_position - b.wall_position);
		expect(wall.map((p: Row) => p.id)).toEqual(structure.workWall);
		for (const p of structure.projects) {
			const gallery = seed.projectImages.filter((i: Row) => i.project_id === p.id).sort((a: Row, b: Row) => a.position - b.position);
			expect(gallery.map((i: Row) => `/${i.path}`)).toEqual(p.images);
		}
	});

	it("only refers to photos that are in the media library", () => {
		const media = new Set(seed.media.map((m: Row) => m.path));
		const used = [
			...seed.projectImages.map((i: Row) => i.path),
			...seed.factoryPhotos.map((f: Row) => f.path),
			...seed.trades.flatMap((t: Row) => t.hero_images ?? []),
			seed.config.find((c: Row) => c.key === "portrait")!.value,
		];
		for (const p of used) expect(media.has(p), p).toBe(true);
		expect(seed.media.every((m: Row) => m.path)).toBe(true);
	});

	it("keeps the contact-form recipients private", () => {
		const contact = seed.config.find((c: Row) => c.key === "contactForm");
		expect(contact!.is_public).toBe(false);
		expect(seed.config.filter((c: Row) => c.is_public).map((c: Row) => c.key).sort()).toEqual(["portrait", "site"]);
	});

	it("has four factory photos with alt text in both languages", () => {
		expect(seed.factoryPhotos).toHaveLength(4);
		for (const f of seed.factoryPhotos) {
			expect(f.alt_en).toBeTruthy();
			expect(f.alt_ar).toBeTruthy();
		}
	});
});
