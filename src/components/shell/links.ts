/** Site routes in nav order. `key` is the message key under common.nav. */
export const NAV_LINKS = [
	{ key: "projects", href: "/projects" },
	{ key: "factory", href: "/material-manufacturing" },
	{ key: "about", href: "/aboutme" },
	{ key: "contact", href: "/contact" },
] as const;

/** Legal pages, served by `[locale]/legal/[doc]`. Text in messages/{locale}/legal.json under `docs.<doc>`. */
export const LEGAL_DOCS = ["privacy", "terms", "cookies"] as const;

export type LegalDoc = (typeof LEGAL_DOCS)[number];

export function isLegalDoc(value: string): value is LegalDoc {
	return (LEGAL_DOCS as readonly string[]).includes(value);
}

export type NavKey =(typeof NAV_LINKS)[number]["key"] | "home";

export interface NavItem {
	href: string;
	label: string;
}

/** True when `pathname` (without the locale prefix) is `href` or below it. */
export function isActive(pathname: string, href: string): boolean {
	if (href === "/") return pathname === "/";
	return pathname === href || pathname.startsWith(`${href}/`);
}
