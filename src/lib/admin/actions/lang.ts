"use server";

import { cookies } from "next/headers";
import { LANG_COOKIE, isLang } from "../i18n";

/** Remembers the admin panel language for a year. */
export async function setAdminLang(lang: string) {
	if (!isLang(lang)) return;
	(await cookies()).set(LANG_COOKIE, lang, { path: "/admin", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
}
