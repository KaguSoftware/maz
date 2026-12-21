import type { LegalDoc, LegalSection } from "./schemas";

type Pair = { en: string; ar: string };
type TextLike = { key: string; en: string; ar: string };

const LISTS = ["body", "items", "after"] as const;

export const legalPrefix = (doc: LegalDoc) => `legal.docs.${doc}.sections.`;

/** Editor sections → flat site_text rows (legal.docs.<doc>.sections.<i>.title, .body.<j>, ...). Empty paragraphs are dropped. */
export function legalRows(doc: LegalDoc, sections: LegalSection[]): TextLike[] {
	const prefix = legalPrefix(doc);
	const rows: TextLike[] = [];
	sections.forEach((section, i) => {
		rows.push({ key: `${prefix}${i}.title`, en: section.title.en, ar: section.title.ar });
		for (const list of LISTS) {
			section[list]
				.filter((p) => p.en.trim() || p.ar.trim())
				.forEach((p, j) => rows.push({ key: `${prefix}${i}.${list}.${j}`, en: p.en, ar: p.ar }));
		}
	});
	return rows;
}

/** Flat site_text rows → editor sections, in order. Keys of other documents are ignored. */
export function parseLegal(doc: LegalDoc, text: TextLike[]): LegalSection[] {
	const prefix = legalPrefix(doc);
	const sections: Array<{ title: Pair; body: Pair[]; items: Pair[]; after: Pair[] }> = [];
	for (const row of text) {
		if (!row.key.startsWith(prefix)) continue;
		const [index, field, sub] = row.key.slice(prefix.length).split(".");
		const i = Number(index);
		if (!Number.isInteger(i) || i < 0) continue;
		sections[i] ??= { title: { en: "", ar: "" }, body: [], items: [], after: [] };
		const pair = { en: row.en, ar: row.ar };
		if (field === "title") sections[i].title = pair;
		else if ((LISTS as readonly string[]).includes(field) && sub !== undefined && Number.isInteger(Number(sub))) {
			sections[i][field as (typeof LISTS)[number]][Number(sub)] = pair;
		}
	}
	// Holes (a missing index) close up.
	return sections.filter(Boolean).map((s) => ({
		title: s.title,
		body: s.body.filter(Boolean),
		items: s.items.filter(Boolean),
		after: s.after.filter(Boolean),
	}));
}

/** True for a key edited in the legal editor rather than on the text page. */
export const isLegalSectionKey = (key: string) => /^legal\.docs\.[^.]+\.sections\./.test(key);
