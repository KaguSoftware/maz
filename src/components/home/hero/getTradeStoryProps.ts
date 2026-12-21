import { getTranslations } from "next-intl/server";
import { getContent } from "@/src/lib/content/fetch";
import type { TradeStoryProps } from "./types";

/**
 * Server side: resolves translations and content into the props of
 * <TradeStory>, which itself knows nothing about next-intl or the content files.
 */
export async function getTradeStoryProps(locale: string): Promise<TradeStoryProps> {
	const t = await getTranslations({ locale });
	const { trades, heroPhotos, projectsOf, image, site } = await getContent();
	const total = String(trades.length).padStart(2, "0");

	return {
		dir: locale === "ar" ? "rtl" : "ltr",
		label: t("home.story.label"),
		intro: {
			kicker: t("home.intro.kicker"),
			// One sentence per line: "One engineer." / "Every trade."
			title: t("home.intro.title").replace(/([.!?؟])\s+/g, "$1\n"),
			sub: t("home.intro.sub"),
			primary: { label: t("common.actions.seeWork"), href: "/projects" },
			secondary: { label: t("common.actions.whatsapp"), href: site.whatsappHref },
		},
		trades: trades.map((trade, index) => ({
			key: trade.key,
			color: trade.color,
			name: t(`common.trades.${trade.key}.name`),
			line: t(`common.trades.${trade.key}.line`),
			counter: t("home.story.counter", { n: String(index + 1).padStart(2, "0"), total }),
			countLabel: t("common.projectCount", { count: projectsOf(trade.key).length }),
			href: `/projects?trade=${trade.key}`,
			photos: heroPhotos(trade.key).map(({ project, src }) => {
				const name = t(`projects.items.${project.id}.name`);
				const alt =
					src === project.cover
						? t(`projects.items.${project.id}.coverAlt`)
						: t("projects.photoAlt", {
								name,
								n: String(project.images.indexOf(src) + 1),
								total: String(project.images.length),
							});
				return { href: `/projects/${project.id}`, caption: name, image: { ...image(src), alt } };
			}),
		})),
	};
}
