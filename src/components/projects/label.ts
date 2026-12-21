import type { Project } from "@/src/lib/content/types";

/** Joins short label parts with the comma of the locale ("Hardscape, Riyadh" / "الهاردسكيب، الرياض"). */
export function joinLabel(locale: string, parts: Array<string | undefined>): string {
	return parts.filter(Boolean).join(locale === "ar" ? "، " : ", ");
}

/** The small label under a tile: trade, then the place when it is known. */
export function tileLabel(
	project: Project,
	locale: string,
	names: { trade: (key: Project["discipline"]) => string; place: (key: NonNullable<Project["place"]>) => string },
): string {
	return joinLabel(locale, [
		names.trade(project.discipline),
		project.place ? names.place(project.place) : undefined,
	]);
}
