import type { Metadata } from "next";
import type { ReactNode } from "react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Enter, EnterText, enter, enterStyle } from "@/src/components/about/Enter";
import { PrintButton } from "@/src/components/about/PrintButton";
import styles from "@/src/components/about/cv.module.css";
import { Button } from "@/src/components/ui/Button";
import { Container } from "@/src/components/ui/Container";
import { FactList, FactRow } from "@/src/components/ui/FactRow";
import { Photo } from "@/src/components/ui/Photo";
import { Reveal } from "@/src/components/ui/Reveal";
import { TradeChip } from "@/src/components/ui/TradeChip";
import { getContent } from "@/src/lib/content/fetch";
import { cn } from "@/src/lib/cn";

interface PageProps {
	params: Promise<{ locale: string }>;
}

const FACTS = ["years", "licence", "projects", "base"] as const;
const PRINCIPLES = ["involvement", "accuracy", "sustainability"] as const;

const GAP = "gap-x-[clamp(16px,2.4vw,36px)]";

/** Underline that appears on hover. */
const link =
	"underline decoration-transparent decoration-[0.08em] underline-offset-[0.18em] transition-[text-decoration-color] duration-300 ease-out hover:decoration-current focus-visible:decoration-current";

const contactValue = "t-display text-[clamp(1.15rem,1.9vw,1.6rem)]";

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
	const { locale } = await params;
	const t = await getTranslations({ locale, namespace: "about" });
	return { title: t("metaTitle"), description: t("metaDescription") };
}

/** A CV section: its label in the start column, the content beside it. Prints the same way. */
function Row({
	id,
	title,
	className,
	children,
}: {
	id: string;
	title: string;
	className?: string;
	children: ReactNode;
}) {
	return (
		<Container
			as="section"
			aria-labelledby={id}
			className={cn(
				"grid gap-y-[clamp(14px,2vw,24px)] pb-[clamp(44px,6vw,88px)] wide:grid-cols-12",
				GAP,
				styles.row,
				className,
			)}
		>
			<h2 id={id} className="t-display text-[clamp(1.3rem,2.1vw,1.85rem)] wide:col-span-3">
				{title}
			</h2>
			<Reveal className="min-w-0 wide:col-span-9">{children}</Reveal>
		</Container>
	);
}

export default async function AboutPage({ params }: PageProps) {
	const { locale } = await params;
	setRequestLocale(locale);
	const t = await getTranslations("about");
	const c = await getTranslations("common");
	const content = await getContent();
	const { projectsOf, site: SITE } = content;

	const portrait = { ...content.image(content.portrait), alt: t("portraitAlt") };
	const trades = content.trades.map((trade) => ({
		key: trade.key,
		name: c(`trades.${trade.key}.name`),
		count: projectsOf(trade.key).length,
	}));

	return (
		<div className={styles.cv}>
			<Container
				as="header"
				className={cn(
					"under-nav grid gap-y-[clamp(20px,3vw,32px)] pb-[clamp(48px,7vw,104px)] wide:grid-cols-12 wide:grid-rows-[auto_1fr]",
					GAP,
					styles.head,
				)}
			>
				<EnterText
					as="h1"
					text={t("name")}
					className={cn(
						"t-display wide:col-span-7 wide:col-start-6 wide:row-start-1",
						styles.name,
					)}
				/>

				{/* The portrait, with the five trade colours along its lower edge */}
				<Enter
					kind="wipe"
					delay={0.15}
					className={cn(
						"relative w-full max-w-[520px] overflow-hidden rounded-photo-lg wide:col-span-5 wide:col-start-1 wide:row-span-2 wide:row-start-1 wide:max-w-none wide:self-start",
						styles.portrait,
					)}
				>
					<Photo
						image={portrait}
						ratio="4/5"
						radius="lg"
						zoom={false}
						priority
						sizes="(min-width: 1440px) 540px, (min-width: 860px) 40vw, 100vw"
						className="w-full"
					/>
					<span aria-hidden className={cn("absolute inset-x-0 bottom-0 flex h-2.5", styles.noPrint)}>
						{content.trades.map((trade, i) => (
							<span
								key={trade.key}
								data-trade={trade.key}
								className={cn("flex-1 bg-trade", enter.grow)}
								style={enterStyle(0.75, i)}
							/>
						))}
					</span>
				</Enter>

				<div
					className={cn(
						"grid content-end gap-[clamp(18px,2.2vw,28px)] wide:col-span-7 wide:col-start-6 wide:row-start-2",
						styles.details,
					)}
				>
					<Enter delay={0.35} className="grid gap-1">
						<p className={cn("text-lead font-bold", styles.title)}>{t("title")}</p>
						<p className={cn("font-medium text-soft", styles.licence)}>{t("licence")}</p>
					</Enter>
					<Enter
						as="p"
						delay={0.45}
						className={cn("t-body max-w-[60ch] text-lead", styles.bio)}
					>
						{t("bio")}
					</Enter>
					<Enter delay={0.55} className={cn("flex flex-wrap gap-2.5", styles.noPrint)}>
						<Button href={SITE.whatsappHref} arrow>
							{c("actions.whatsapp")}
						</Button>
						<PrintButton label={c("actions.printCv")} />
					</Enter>
				</div>
			</Container>

			<Row id="cv-facts" title={t("factsTitle")} className={styles.facts}>
				<FactList className="border-t-[1.5px] border-rule">
					{FACTS.map((key) => (
						<FactRow
							key={key}
							value={t(`facts.${key}.big`)}
							label={t(`facts.${key}.small`)}
						/>
					))}
				</FactList>
			</Row>

			<Row id="cv-trades" title={t("tradesTitle")}>
				<ul className={cn("flex flex-wrap gap-2", styles.trades)}>
					{trades.map((trade) => (
						<li key={trade.key}>
							<TradeChip
								trade={trade.key}
								label={trade.name}
								count={trade.count}
								href={`/projects?trade=${trade.key}`}
							/>
						</li>
					))}
				</ul>
			</Row>

			<Row id="cv-principles" title={t("principlesTitle")}>
				<ul className={cn("border-t-[1.5px] border-rule", styles.principles)}>
					{PRINCIPLES.map((key) => (
						<li
							key={key}
							className="grid gap-x-6 gap-y-1 border-b-[1.5px] border-rule py-[clamp(14px,1.8vw,22px)] wide:grid-cols-9 wide:items-baseline"
						>
							<h3 className="t-display text-[clamp(1.4rem,2.8vw,2.4rem)] wide:col-span-5">
								{t(`principles.${key}.title`)}
							</h3>
							<p className="text-lead font-medium text-soft wide:col-span-4">
								{t(`principles.${key}.line`)}
							</p>
						</li>
					))}
				</ul>
			</Row>

			<Row id="cv-contact" title={t("contactTitle")} className={styles.contactRow}>
				<dl
					className={cn(
						"grid gap-x-[clamp(24px,4vw,64px)] gap-y-[clamp(18px,2.2vw,28px)] sm:grid-cols-2",
						styles.contact,
					)}
				>
					<div className="grid gap-1">
						<dt className="t-tag text-soft">{c("contact.whatsapp")}</dt>
						<dd>
							<a
								href={SITE.whatsappHref}
								target="_blank"
								rel="noopener noreferrer"
								dir="ltr"
								className={cn(contactValue, link, "inline-block")}
							>
								{SITE.phoneDisplay}
							</a>
						</dd>
					</div>
					<div className="grid gap-1">
						<dt className="t-tag text-soft">{c("contact.email")}</dt>
						<dd>
							<a
								href={`mailto:${SITE.email}`}
								dir="ltr"
								className={cn(contactValue, link, "inline-block break-all")}
							>
								{SITE.email}
							</a>
						</dd>
					</div>
					<div className="grid gap-1">
						<dt className="t-tag text-soft">{c("contact.office")}</dt>
						<dd className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
							<span className={contactValue}>{c("contact.officeValue")}</span>
							<a
								href={SITE.mapUrl}
								target="_blank"
								rel="noopener noreferrer"
								className={cn(
									"font-bold underline decoration-[0.09em] underline-offset-[0.22em] transition-[text-decoration-color] duration-300 ease-out hover:decoration-transparent",
									styles.noPrint,
								)}
							>
								{c("contact.map")}
							</a>
							<span dir="ltr" className={cn("hidden", styles.printOnly, styles.mapUrl)}>
								{SITE.mapUrl.replace(/^https?:\/\//, "")}
							</span>
						</dd>
					</div>
					<div className="grid gap-1">
						<dt className="t-tag text-soft">{c("contact.social")}</dt>
						<dd dir="ltr" className={cn(contactValue, "rtl:text-right")}>
							{SITE.social}
						</dd>
					</div>
				</dl>
			</Row>
		</div>
	);
}
