import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { fetchRawContent } from "@/src/lib/content/fetch";
import { buildMessages, flatten } from "@/src/lib/content/messages";
import { buildContent } from "@/src/lib/content/model";
import { anonClient, env } from "../support/supabase";

const ROOT = path.resolve(import.meta.dirname, "../..");
const read = (p: string) => JSON.parse(fs.readFileSync(path.join(ROOT, p), "utf8"));

describe("the live site content", async () => {
	const raw = await fetchRawContent(anonClient());
	const content = buildContent(raw, env("NEXT_PUBLIC_SUPABASE_URL"));

	it("has every project, trade and photo slot the design needs", () => {
		expect(content.projects.length).toBeGreaterThanOrEqual(14);
		expect(content.trades.map((t) => t.key).sort()).toEqual(["Facades", "FinishingDecor", "Hardscape", "RaisedFloor", "Renovation"]);
		expect(content.factoryPhotos).toHaveLength(4);
		expect(content.portrait).toBeTruthy();
		expect(content.workWall.length).toBeGreaterThan(0);
		expect(content.grid.map((g) => g.id).sort()).toEqual(content.projects.map((p) => p.id).sort());
		expect(content.site.email).toMatch(/@/);
		expect(content.site.whatsappHref).toMatch(/^https:\/\/wa\.me\/\d{8,15}$/);
	});

	it("every trade has hero photos and a hex colour", () => {
		for (const t of content.trades) {
			expect(t.color).toMatch(/^#[0-9A-F]{6}$/i);
			expect(content.heroPhotos(t.key).length, t.key).toBeGreaterThan(0);
		}
	});

	it("every photo the site uses is in the library with its size", () => {
		const media = new Map(raw.media.map((m) => [m.path, m]));
		const used = new Set([
			...content.projects.flatMap((p) => p.images),
			...content.factoryPhotos.map((f) => f.path),
			content.portrait,
			...content.trades.flatMap((t) => t.heroImages ?? []),
		]);
		for (const p of used) {
			expect(media.get(p), p).toBeDefined();
			expect(media.get(p)!.width, p).toBeGreaterThan(0);
		}
	});

	it("every photo the site uses can be downloaded", async () => {
		const used = [...new Set([...content.projects.flatMap((p) => p.images), ...content.factoryPhotos.map((f) => f.path), content.portrait])];
		const results = await Promise.all(used.map(async (p) => [p, (await fetch(content.image(p).src, { method: "HEAD" })).status] as const));
		expect(results.filter(([, status]) => status !== 200)).toEqual([]);
	});

	it("has every text of the design in both languages", () => {
		const own = (k: string) => k.startsWith("projects.items.") || k.startsWith("factory.photos.");
		const NAMESPACES = ["common", "home", "projects", "factory", "about", "contact", "legal"];
		const design = flatten(Object.fromEntries(NAMESPACES.map((ns) => [ns, read(`content-snapshot/redesign/messages/en/${ns}.json`)])));
		const keys = new Set(raw.text.map((t) => t.key));
		const missing = Object.keys(design).filter((k) => !own(k) && !k.startsWith("legal.docs.") && !keys.has(k));
		expect(missing).toEqual([]);
		for (const t of raw.text) {
			expect(t.en, t.key).not.toBe("");
			expect(t.ar, t.key).not.toBe("");
		}
	});

	it("builds messages with each project's text in English and Arabic", () => {
		for (const locale of ["en", "ar"] as const) {
			const m = buildMessages(locale, raw.text, raw.projects) as Record<string, Record<string, Record<string, Record<string, string>>>>;
			for (const p of content.projects) {
				expect(m.projects.items[p.id].name, `${locale} ${p.id}`).toBeTruthy();
				expect(m.projects.items[p.id].coverAlt, `${locale} ${p.id}`).toBeTruthy();
			}
			expect(Array.isArray((m.legal as unknown as { docs: { privacy: { sections: unknown } } }).docs.privacy.sections)).toBe(true);
		}
	});
});

describe("the published site, kept as it was", async () => {
	const anon = anonClient();

	it("still has every published string, word for word", async () => {
		const strings = read("content-snapshot/live/strings.json") as Record<string, { en: string; ar: string }>;
		const { data: legacyText } = await anon.from("translations").select("key, en, ar");
		const { data: legacyProjects } = await anon.from("projects").select("*");
		const { data: cats } = await anon.from("categories").select("*");
		const t = new Map(legacyText!.map((r) => [r.key, r]));
		for (const [key, v] of Object.entries(strings)) {
			const pm = key.match(/^Projects\.products\.([^.]+)\.(name|description|details)$/);
			const cm = key.match(/^Projects\.filters\.(.+)$/);
			let got: { en: string; ar: string } | undefined;
			if (pm) {
				const p = legacyProjects!.find((x) => x.id === pm[1]);
				got = p && { en: p[`${pm[2]}_en`], ar: p[`${pm[2]}_ar`] };
			} else if (cm && cm[1] !== "All") {
				const c = cats!.find((x) => x.value.replace(/\s+/g, "") === cm[1]);
				got = c && { en: c.label_en, ar: c.label_ar };
			} else {
				const row = t.get(key);
				got = row && { en: row.en, ar: row.ar };
			}
			expect(got, key).toEqual({ en: v.en, ar: v.ar });
		}
	});

	it("still has every published photo, byte for byte (sample of 12)", async () => {
		const media = read("content-snapshot/live/media.json") as Array<{ path: string; url: string | null; sha256: string }>;
		const sample = media.filter((m) => m.url).filter((_, i) => i % 23 === 0);
		for (const m of sample) {
			const res = await fetch(`${env("NEXT_PUBLIC_SUPABASE_URL")}/storage/v1/object/public/media/${m.url!.slice(1)}`);
			const sha = createHash("sha256").update(Buffer.from(await res.arrayBuffer())).digest("hex");
			expect(sha, m.path).toBe(m.sha256);
		}
	});
});
