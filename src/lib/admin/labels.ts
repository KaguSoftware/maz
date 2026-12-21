import type { Lang } from "@/src/lib/admin/i18n";
import type { TextRow } from "@/src/lib/content/types";

/** Trade names from the site text, for admin dropdowns. Arabic when lang is "ar" (falls back to English if empty). */
export function tradeNames(text: TextRow[], lang: Lang = "en"): Record<string, string> {
	const names: Record<string, string> = {};
	for (const row of text) {
		const m = row.key.match(/^common\.trades\.([^.]+)\.name$/);
		if (m) names[m[1]] = lang === "ar" ? row.ar || row.en : row.en;
	}
	return names;
}

/** Places (projects.places.<key>) with both names. */
export function places(text: TextRow[]): Array<{ key: string; en: string; ar: string }> {
	return text
		.filter((row) => /^projects\.places\.[^.]+$/.test(row.key))
		.map((row) => ({ key: row.key.slice("projects.places.".length), en: row.en, ar: row.ar }));
}
