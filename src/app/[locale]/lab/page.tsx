import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { TradeStory } from "@/src/components/home/hero/TradeStory";
import { getTradeStoryProps } from "@/src/components/home/hero/getTradeStoryProps";
import { Container } from "@/src/components/ui/Container";

// Development page for the trade story: the real layout, fonts and themes
// around the real component and data.
//   /en/lab          scroll-driven, as on the home page
//   /en/lab?p=2.4    the scene held at an exact step (0..5), no idle drift
export const metadata: Metadata = {
	title: "Lab",
	robots: { index: false, follow: false },
};

interface LabProps {
	params: Promise<{ locale: string }>;
	searchParams: Promise<{ p?: string | string[] }>;
}

function parseStep(value: string | string[] | undefined): number | undefined {
	const raw = Array.isArray(value) ? value[0] : value;
	if (raw === undefined || raw === "") return undefined;
	const step = Number(raw);
	if (!Number.isFinite(step)) return undefined;
	return Math.min(5, Math.max(0, step));
}

export default async function LabPage({ params, searchParams }: LabProps) {
	// Development only: not part of the published site.
	if (process.env.NODE_ENV === "production") notFound();
	const { locale } = await params;
	setRequestLocale(locale);
	const { p } = await searchParams;
	const props = await getTradeStoryProps(locale);

	return (
		<>
			<TradeStory {...props} freeze={parseStep(p)} />
			<Container as="section" section aria-hidden className="grid min-h-[70vh] content-start gap-6">
				<div className="h-[3.2rem] w-[min(60%,28rem)] rounded-photo-sm bg-rule" />
				<div className="grid gap-4 wide:grid-cols-3">
					<div className="aspect-[4/3] rounded-photo bg-rule" />
					<div className="aspect-[4/3] rounded-photo bg-rule" />
					<div className="aspect-[4/3] rounded-photo bg-rule" />
				</div>
			</Container>
		</>
	);
}
