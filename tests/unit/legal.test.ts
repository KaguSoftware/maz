import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { flatten } from "@/src/lib/content/messages";
import { isLegalSectionKey, legalPrefix, legalRows, parseLegal } from "@/src/lib/admin/legal";
import { LEGAL_DOCS } from "@/src/lib/admin/schemas";

const ROOT = path.resolve(import.meta.dirname, "../..");
const legal = (l: string) => JSON.parse(fs.readFileSync(path.join(ROOT, `content-snapshot/redesign/messages/${l}/legal.json`), "utf8"));

/** The design's legal text as site_text rows (both languages per key). */
function textRows() {
	const en = flatten({ legal: legal("en") });
	const ar = flatten({ legal: legal("ar") });
	return Object.keys(en).map((key) => ({ key, en: en[key], ar: ar[key] ?? "" }));
}

describe("legal sections", () => {
	it("English and Arabic legal pages have the same structure", () => {
		expect(Object.keys(flatten(legal("ar"))).sort()).toEqual(Object.keys(flatten(legal("en"))).sort());
	});

	it.each(LEGAL_DOCS)("parses and rebuilds the %s page without losing a word", (doc) => {
		const rows = textRows();
		const sections = parseLegal(doc, rows);
		expect(sections.length).toBe(legal("en").docs[doc].sections.length);
		const rebuilt = legalRows(doc, sections);
		const original = rows.filter((r) => r.key.startsWith(legalPrefix(doc)));
		expect(rebuilt.sort((a, b) => a.key.localeCompare(b.key))).toEqual(original.sort((a, b) => a.key.localeCompare(b.key)));
	});

	it("drops empty paragraphs and renumbers after a removal", () => {
		const rows = legalRows("cookies", [
			{ title: { en: "A", ar: "أ" }, body: [{ en: "", ar: "" }, { en: "p", ar: "ف" }], items: [], after: [] },
			{ title: { en: "B", ar: "ب" }, body: [], items: [{ en: "i", ar: "ع" }], after: [] },
		]);
		expect(rows.map((r) => r.key)).toEqual([
			"legal.docs.cookies.sections.0.title",
			"legal.docs.cookies.sections.0.body.0",
			"legal.docs.cookies.sections.1.title",
			"legal.docs.cookies.sections.1.items.0",
		]);
	});

	it("ignores other documents and malformed keys", () => {
		const sections = parseLegal("terms", [
			{ key: "legal.docs.privacy.sections.0.title", en: "x", ar: "x" },
			{ key: "legal.docs.terms.sections.x.title", en: "x", ar: "x" },
			{ key: "legal.docs.terms.sections.0.title", en: "T", ar: "ع" },
			{ key: "legal.docs.terms.sections.0.body.nope", en: "x", ar: "x" },
		]);
		expect(sections).toEqual([{ title: { en: "T", ar: "ع" }, body: [], items: [], after: [] }]);
	});

	it("recognises section keys", () => {
		expect(isLegalSectionKey("legal.docs.privacy.sections.3.body.0")).toBe(true);
		expect(isLegalSectionKey("legal.docs.privacy.title")).toBe(false);
	});
});
