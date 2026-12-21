import { hasLocale } from "next-intl";
import { getRequestConfig } from "next-intl/server";
import { getSiteMessages } from "@/src/lib/content/fetch";
import { routing } from "./routing";

/**
 * Messages come from Supabase (site_text, plus each project's text under projects.items.<id>),
 * edited in /admin. Top-level keys are the namespaces: common, home, projects, factory, about, contact, legal.
 */
export default getRequestConfig(async ({ requestLocale }) => {
	const requested = await requestLocale;
	const locale = hasLocale(routing.locales, requested) ? requested : routing.defaultLocale;

	return {
		locale,
		messages: await getSiteMessages(locale),
	};
});
