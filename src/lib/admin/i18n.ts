/**
 * Admin panel language. The panel lives outside the site's [locale] routes, so the choice is a
 * cookie, and every string is written inline in both languages: t("Save", "حفظ").
 * Shared by server and client code: plain data only.
 */

export type Lang = "en" | "ar";
export const LANG_COOKIE = "admin_lang";
export const isLang = (v: unknown): v is Lang => v === "en" || v === "ar";

/** Picks the string for the current language. */
export type T = (en: string, ar: string) => string;
export const translator =
	(lang: Lang): T =>
	(en, ar) =>
		lang === "ar" ? ar : en;

/** A label in both languages, for data shared between files (statuses, field labels...). */
export interface Bi {
	en: string;
	ar: string;
}
export const pick = (lang: Lang, bi: Bi): string => bi[lang];

export const dirOf = (lang: Lang) => (lang === "ar" ? "rtl" : "ltr");
