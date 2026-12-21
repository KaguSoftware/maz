import { setRequestLocale } from "next-intl/server";
import { TradeStory } from "@/src/components/home/hero/TradeStory";
import { getTradeStoryProps } from "@/src/components/home/hero/getTradeStoryProps";
import { Who } from "@/src/components/home/who/Who";
import { WorkWall } from "@/src/components/home/work/WorkWall";

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
	const { locale } = await params;
	setRequestLocale(locale);
	// Translations and content are resolved here; the story itself is a client component.
	const story = await getTradeStoryProps(locale);

	return (
		<>
			{/* ---- SLOT 1: TRADE STORY (owned by MODEL) ------------------------- */}
			<TradeStory {...story} />
			{/* ---- end of slot 1 ------------------------------------------------ */}

			<WorkWall />
			<Who />
		</>
	);
}
