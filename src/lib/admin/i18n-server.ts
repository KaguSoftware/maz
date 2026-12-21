import { cookies } from "next/headers";
import { cache } from "react";
import { type Lang, LANG_COOKIE, isLang, translator } from "./i18n";

/** The admin's chosen language (server components, server actions). English by default. */
export const getLang = cache(async (): Promise<Lang> => {
	const value = (await cookies()).get(LANG_COOKIE)?.value;
	return isLang(value) ? value : "en";
});

/** const t = await getT(); t("Save", "حفظ") */
export async function getT() {
	return translator(await getLang());
}
