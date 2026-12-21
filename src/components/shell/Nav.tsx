import { getTranslations } from "next-intl/server";
import { getContent } from "@/src/lib/content/fetch";
import { NAV_LINKS } from "./links";
import { NavBar } from "./NavBar";

/** Site header. Server part: resolves the labels, the client bar does the rest. */
export async function Nav() {
	const t = await getTranslations("common");
	const { site: SITE } = await getContent();

	return (
		<NavBar
			brand={SITE.brand}
			home={{ href: "/", label: t("nav.home") }}
			links={NAV_LINKS.map(({ key, href }) => ({ href, label: t(`nav.${key}`) }))}
			labels={{
				menu: t("nav.menu"),
				close: t("nav.close"),
				locale: t("locale.switch"),
				localeAria: t("locale.switchLabel"),
				whatsapp: t("contact.whatsapp"),
				email: t("closing.email"),
				toLight: t("theme.toLight"),
				toDark: t("theme.toDark"),
			}}
			whatsapp={{ href: SITE.whatsappHref, display: SITE.phoneDisplay }}
			email={SITE.email}
		/>
	);
}
