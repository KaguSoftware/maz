import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { buildMessages, flatten, unflatten } from "@/src/lib/content/messages";
import type { ProjectRow } from "@/src/lib/content/types";

const ROOT = path.resolve(import.meta.dirname, "../..");
const NAMESPACES = ["common", "home", "projects", "factory", "about", "contact", "legal"];

function redesignMessages(locale: "en" | "ar") {
	return Object.fromEntries(
		NAMESPACES.map((ns) => [ns, JSON.parse(fs.readFileSync(path.join(ROOT, `content-snapshot/redesign/messages/${locale}/${ns}.json`), "utf8"))]),
	);
}

describe("unflatten / flatten", () => {
	it("nests dotted keys", () => {
		expect(unflatten([["a.b.c", "1"], ["a.d", "2"], ["e", "3"]])).toEqual({ a: { b: { c: "1" }, d: "2" }, e: "3" });
	});

	it("turns 0..n-1 keys into arrays, in numeric order", () => {
		expect(unflatten([["list.1", "b"], ["list.0", "a"], ["list.10", "k"], ...Array.from({ length: 8 }, (_, i) => [`list.${i + 2}`, String(i)] as [string, string])])).toEqual({
			list: ["a", "b", "0", "1", "2", "3", "4", "5", "6", "7", "k"],
		});
	});

	it("keeps objects with gaps or non-index keys as objects", () => {
		expect(unflatten([["x.0", "a"], ["x.2", "c"]])).toEqual({ x: { "0": "a", "2": "c" } });
		expect(unflatten([["x.01", "a"]])).toEqual({ x: { "01": "a" } });
	});

	it("round-trips every message file of the design, both locales, arrays included", () => {
		for (const locale of ["en", "ar"] as const) {
			const messages = redesignMessages(locale);
			const flat = flatten(messages);
			expect(Object.keys(flat).length).toBeGreaterThan(200);
			expect(unflatten(Object.entries(flat))).toEqual(messages);
		}
	});
});

describe("buildMessages", () => {
	const p = {
		id: "KFU",
		name_en: "King Faisal University",
		name_ar: "جامعة الملك فيصل",
		scope_en: "Scope",
		scope_ar: "النطاق",
		details_en: "Details",
		details_ar: "التفاصيل",
		cover_alt_en: "Alt",
		cover_alt_ar: "وصف",
	} as ProjectRow;

	it("adds each project's text under projects.items.<id> in the right language", () => {
		const text = [
			{ key: "projects.title", en: "Work", ar: "الأعمال" },
			{ key: "legal.docs.privacy.sections.0.title", en: "T", ar: "ع" },
		];
		const ar = buildMessages("ar", text, [p]);
		expect(ar).toMatchObject({
			projects: { title: "الأعمال", items: { KFU: { name: "جامعة الملك فيصل", scope: "النطاق", details: "التفاصيل", coverAlt: "وصف" } } },
			legal: { docs: { privacy: { sections: [{ title: "ع" }] } } },
		});
		expect(buildMessages("en", text, [p])).toMatchObject({ projects: { items: { KFU: { name: "King Faisal University" } } } });
	});
});
