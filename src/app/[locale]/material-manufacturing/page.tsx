import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Enter, EnterText } from "@/src/components/about/Enter";
import { StoneList } from "@/src/components/factory/StoneList";
import { Button } from "@/src/components/ui/Button";
import { Container } from "@/src/components/ui/Container";
import { FactList, FactRow } from "@/src/components/ui/FactRow";
import { Flood } from "@/src/components/ui/Flood";
import { Photo } from "@/src/components/ui/Photo";
import { Reveal } from "@/src/components/ui/Reveal";
import { getContent } from "@/src/lib/content/fetch";
import type { ContentLocale } from "@/src/lib/content/types";

interface PageProps {
	params: Promise<{ locale: string }>;
}

const SPECS = ["tolerance", "thickness", "leadTime", "finishes"] as const;
const STONES = ["limestone", "granite", "basalt", "marble", "naturalRock"] as const;

const GAP = "gap-[clamp(12px,1.6vw,22px)]";

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
	const { locale } = await params;
	const t = await getTranslations({ locale, namespace: "factory" });
	return { title: t("metaTitle"), description: t("metaDescription") };
}

export default async function FactoryPage({ params }: PageProps) {
	const { locale } = await params;
	setRequestLocale(locale);
	const t = await getTranslations("factory");
	const c = await getTranslations("common");

	// Four slots, chosen in /admin (Settings): paving (large), wall, yard, kerb.
	const { factoryPhotos, image } = await getContent();
	const [paving, wall, yard, kerb] = [0, 1, 2, 3].map((i) => {
		const photo = factoryPhotos[i];
		return photo ? { ...image(photo.path), alt: photo.alt[locale as ContentLocale] } : null;
	});

	return (
		<>
			{/* Header: stone yellow. The first photo straddles its lower edge. */}
			<Flood trade="FinishingDecor" data-nav-start="ink">
				<Container className="under-nav pb-[clamp(96px,17vw,248px)]">
					<EnterText as="h1" text={t("title")} className="t-display max-w-[9.5em]" />
					<div className="mt-[clamp(20px,2.8vw,40px)] flex flex-wrap items-center justify-between gap-x-10 gap-y-5">
						<Enter as="p" delay={0.3} className="text-lead font-semibold">
							{t("line")}
						</Enter>
						<Enter delay={0.4} className="flex flex-wrap gap-2.5">
							<Button href="/contact" arrow>
								{c("actions.requestQuote")}
							</Button>
							<Button href="/contact" variant="outline">
								{c("actions.bookVisit")}
							</Button>
						</Enter>
					</div>
				</Container>
			</Flood>

			<Container
				className={`-mt-[clamp(64px,12vw,184px)] grid grid-cols-12 items-end ${GAP}`}
			>
				<Enter kind="wipe" delay={0.25} className="col-span-12 wide:col-span-9">
					{paving ? (
						<Photo
							image={paving}
							ratio="16/9"
							radius="lg"
							priority
							sizes="(min-width: 1440px) 990px, (min-width: 860px) 70vw, 100vw"
							className="w-full"
						/>
					) : null}
				</Enter>
				<Enter
					kind="wipe"
					delay={0.4}
					className="col-span-7 col-start-6 w-full max-w-[320px] justify-self-end wide:col-span-3 wide:col-start-10"
				>
					{yard ? (
						<Photo
							image={yard}
							ratio="3/4"
							sizes="(min-width: 860px) 23vw, 56vw"
							className="w-full"
						/>
					) : null}
				</Enter>
			</Container>

			{/* Specs: big fact rows, two small photos beside them */}
			<Container as="section" section aria-labelledby="specs-title">
				<h2 id="specs-title" className="t-display mb-[clamp(16px,2.4vw,32px)] text-title">
					{t("specsTitle")}
				</h2>
				<div className={`grid grid-cols-12 gap-y-[clamp(28px,4vw,48px)] ${GAP}`}>
					<Reveal className="col-span-12 wide:col-span-8">
						<FactList className="border-t-[1.5px] border-rule">
							{SPECS.map((key) => (
								<FactRow
									key={key}
									value={t(`specs.${key}.big`)}
									label={t(`specs.${key}.small`)}
								/>
							))}
						</FactList>
						<p className="mt-5 font-semibold text-soft">{t("delivery")}</p>
					</Reveal>
					<div
						className={`col-span-12 grid grid-cols-2 content-start wide:col-span-3 wide:col-start-10 wide:grid-cols-1 ${GAP}`}
					>
						{wall ? (
							<Photo
								image={wall}
								ratio="4/3"
								reveal
								sizes="(min-width: 860px) 23vw, 48vw"
								className="w-full max-w-[481px]"
							/>
						) : null}
						{kerb ? (
							<Photo
								image={kerb}
								ratio="4/3"
								reveal
								sizes="(min-width: 860px) 23vw, 48vw"
								className="w-full max-w-[481px]"
							/>
						) : null}
					</div>
				</div>
			</Container>

			{/* The five stones */}
			<Container as="section" aria-labelledby="stones-title" className="pb-[var(--section-y)]">
				<h2 id="stones-title" className="t-display mb-[clamp(16px,2.4vw,32px)] text-title">
					{t("stonesTitle")}
				</h2>
				<StoneList stones={STONES.map((key) => t(`stones.${key}`))} />
			</Container>
		</>
	);
}
