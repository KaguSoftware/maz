import type { Metadata } from "next";
import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Button } from "@/src/components/ui/Button";
import { Container } from "@/src/components/ui/Container";
import { FactList, FactRow } from "@/src/components/ui/FactRow";
import { Highlight } from "@/src/components/ui/Highlight";
import { ThemeToggle } from "@/src/components/shell/ThemeToggle";
import { Flood } from "@/src/components/ui/Flood";
import { Photo } from "@/src/components/ui/Photo";
import { Reveal } from "@/src/components/ui/Reveal";
import { RevealText } from "@/src/components/ui/RevealText";
import { SectionTitle } from "@/src/components/ui/SectionTitle";
import { TradeChip } from "@/src/components/ui/TradeChip";
import { WorkTile } from "@/src/components/ui/WorkTile";
import { TRADE_TOKEN } from "@/src/components/ui/trade";
import { getContent } from "@/src/lib/content/fetch";
import type { Discipline, Project } from "@/src/lib/content/types";
import { HighlightDemo } from "./HighlightDemo";

// Internal reference page for the build: every token, type role and primitive
// on the theme surface (switch the theme with the toggle), on always-light
// paper, on always-dark ink and on each trade flood. Labels are token and
// component names, sample content comes from the real messages.
export const metadata: Metadata = {
	title: "Styleguide",
	robots: { index: false, follow: false },
};

const NEUTRALS = [
	{ token: "ink", hex: "#131316", className: "bg-ink text-paper" },
	{ token: "night", hex: "#0E0E11", className: "bg-night text-paper" },
	{ token: "paper", hex: "#F5F3EE", className: "bg-paper text-ink" },
	{ token: "daylight", hex: "#E9E6DF", className: "bg-daylight text-ink" },
	{ token: "clay", hex: "#F1EFEA", className: "bg-clay text-ink" },
] as const;

function Label({ children }: { children: ReactNode }) {
	return (
		<p dir="ltr" className="t-tag text-soft rtl:text-end">
			{children}
		</p>
	);
}

export default async function StyleguidePage({ params }: { params: Promise<{ locale: string }> }) {
	// Development only: not part of the published site.
	if (process.env.NODE_ENV === "production") notFound();
	const { locale } = await params;
	setRequestLocale(locale);
	const t = await getTranslations();

	const content = await getContent();
	const { image, projectsOf, site: SITE } = content;
	const FEATURED = content.featured;
	const trades = content.trades.map((trade) => ({
		...trade,
		token: TRADE_TOKEN[trade.key].replace("--color-", ""),
		name: t(`common.trades.${trade.key}.name`),
		line: t(`common.trades.${trade.key}.line`),
		count: projectsOf(trade.key).length,
	}));
	const tradeName = (key: Discipline) => t(`common.trades.${key}.name`);
	const facts = (["years", "licence", "solo"] as const).map((key) => ({
		key,
		value: t(`home.who.facts.${key}.big`),
		label: t(`home.who.facts.${key}.small`),
	}));

	const tile = (project: Project) => ({
		href: `/projects/${project.id}`,
		image: { ...image(project.cover), alt: t(`projects.items.${project.id}.coverAlt`) },
		name: t(`projects.items.${project.id}.name`),
		label: project.place
			? `${tradeName(project.discipline)}, ${t(`projects.places.${project.place}`)}`
			: tradeName(project.discipline),
		trade: project.discipline,
	});

	/** Every primitive once, reading whatever surface it is dropped on. */
	const specimen = (opts: {
		surface: string;
		title: string;
		line: string;
		projects: Project[];
		pressed: Discipline;
	}) => (
		<Container section className="grid gap-[clamp(28px,4vw,56px)]">
			<div>
				<Label>{opts.surface}</Label>
				<SectionTitle
					title={opts.title}
					link={{ href: "/projects", label: t("common.actions.allProjects") }}
					className="mt-3"
				/>
				<p className="t-body max-w-[30ch] text-lead font-medium">{opts.line}</p>
			</div>

			<div className="flex flex-wrap gap-2.5">
				<Button href="/projects" arrow>
					{t("common.actions.seeWork")}
				</Button>
				<Button href={SITE.whatsappHref} variant="outline">
					{t("common.actions.whatsapp")}
				</Button>
				<Button disabled>{t("common.actions.sendMessage")}</Button>
			</div>

			<div className="flex flex-wrap gap-2">
				<TradeChip label={t("common.trades.all")} href="/projects" />
				{trades.map((trade) => (
					<TradeChip
						key={trade.key}
						trade={trade.key}
						label={trade.name}
						count={trade.count}
						pressed={trade.key === opts.pressed}
						href={`/projects?trade=${trade.key}`}
					/>
				))}
			</div>

			<div className="grid gap-[clamp(24px,4vw,64px)] wide:grid-cols-12 wide:items-end">
				<div className="grid gap-[clamp(12px,1.6vw,22px)] wide:col-span-7 wide:grid-cols-7">
					{opts.projects.slice(0, 2).map((project, i) => (
						<WorkTile
							key={project.id}
							{...tile(project)}
							sizes="(min-width: 860px) 30vw, 100vw"
							className={i === 0 ? "wide:col-span-4" : "wide:col-span-3"}
						/>
					))}
				</div>
				<FactList className="wide:col-span-5">
					{facts.map((fact) => (
						<FactRow key={fact.key} value={fact.value} label={fact.label} />
					))}
				</FactList>
			</div>
		</Container>
	);

	const portrait = { ...image(content.portrait), alt: t("home.who.portraitAlt") };

	return (
		<>
			<Container className="under-nav pb-[var(--section-y)]">
				<Label>{`${SITE.brand} / DESIGN.md 11`}</Label>
				<div className="mt-3 flex flex-wrap items-end justify-between gap-4">
					<h1 dir="ltr" className="t-display">
						Styleguide
					</h1>
					<span dir="ltr" className="flex items-center gap-3 pb-[0.6vw]">
						<span className="t-tag text-soft">data-theme</span>
						<ThemeToggle
							labels={{
								toLight: t("common.theme.toLight"),
								toDark: t("common.theme.toDark"),
							}}
							className="size-[48px]"
						/>
					</span>
				</div>
			</Container>

			{/* Colour */}
			<Container className="pb-[var(--section-y)]">
				<Label>@theme colors</Label>
				<ul className="mt-4 grid grid-cols-2 gap-2 wide:grid-cols-5">
					{trades.map((trade) => (
						<li
							key={trade.key}
							data-surface="trade"
							data-trade={trade.key}
							className="flex min-h-[clamp(140px,18vw,260px)] flex-col justify-between rounded-photo p-4 last:col-span-2 wide:last:col-span-1"
						>
							<span dir="ltr" className="t-tag rtl:text-end">
								{trade.token}
							</span>
							<span className="grid gap-1">
								<b className="t-display text-[clamp(1.3rem,2.2vw,2rem)]">{trade.name}</b>
								<span dir="ltr" className="t-tag rtl:text-end">
									{trade.color}
								</span>
							</span>
						</li>
					))}
				</ul>
				<ul className="mt-2 grid grid-cols-2 gap-2 wide:grid-cols-5">
					{NEUTRALS.map((swatch) => (
						<li
							key={swatch.token}
							dir="ltr"
							className={`flex min-h-[96px] flex-col justify-between rounded-photo p-4 ring-[1.5px] ring-rule ring-inset last:col-span-2 wide:last:col-span-1 ${swatch.className}`}
						>
							<span className="t-tag">{swatch.token}</span>
							<span className="t-tag">{swatch.hex}</span>
						</li>
					))}
				</ul>
			</Container>

			{/* Type */}
			<Container className="grid gap-[clamp(28px,4vw,56px)] pb-[var(--section-y)]">
				<div className="grid gap-3">
					<Label>t-display text-mega</Label>
					<p className="t-display text-mega">{t("common.closing.headline")}</p>
				</div>
				<div className="grid gap-3">
					<Label>t-display / RevealText by word</Label>
					<RevealText as="p" className="t-display" text={t("home.intro.title")} />
				</div>
				<div className="grid gap-3">
					<Label>t-display text-title / RevealText by line</Label>
					<RevealText
						as="p"
						by="line"
						className="t-display text-title"
						text={trades.map((trade) => trade.name).slice(0, 3).join("\n")}
					/>
				</div>
				<div className="grid gap-[clamp(24px,4vw,64px)] wide:grid-cols-12">
					<div className="grid content-start gap-3 wide:col-span-5">
						<Label>t-display text-fact</Label>
						<p className="t-display text-fact">{facts[0].value}</p>
						<Label>t-num</Label>
						<p dir="ltr" className="t-num rtl:text-end">
							{SITE.phoneDisplay}
						</p>
					</div>
					<div className="grid content-start gap-3 wide:col-span-7">
						<Label>t-tag</Label>
						<p className="t-tag">{t("home.story.counter", { n: "01", total: "05" })}</p>
						<p className="t-tag">{t("home.intro.kicker")}</p>
						<Label>t-body text-lead</Label>
						<p className="t-body max-w-[30ch] text-lead font-medium">{t("home.intro.sub")}</p>
						<Label>t-body</Label>
						<p className="t-body max-w-[60ch]">{t("projects.items.KFU.details")}</p>
					</div>
				</div>
			</Container>

			{/* Highlight: bar on light surfaces, coloured word on dark ones */}
			<Container className="grid gap-3 pb-[var(--section-y)]">
				<Label>Highlight / theme surface</Label>
				<HighlightDemo trades={trades.map(({ key, name }) => ({ key, name }))} />
			</Container>
			<div className="grid wide:grid-cols-3">
				{(
					[
						{ tone: "paper", label: 'Highlight / data-surface="paper"', trade: "Hardscape" },
						{ tone: "ink", label: 'Highlight / data-surface="ink"', trade: "RaisedFloor" },
						{ tone: "trade", label: 'Highlight / data-surface="trade"', trade: "Facades" },
					] as const
				).map((cell) => (
					<Flood key={cell.tone} as="div" tone={cell.tone} trade="Renovation">
						<div className="wrap grid gap-3 py-[clamp(28px,4vw,56px)]">
							<Label>{cell.label}</Label>
							<p className="t-display text-[clamp(2rem,3.6vw,3.2rem)]">
								<Highlight trade={cell.tone === "trade" ? undefined : cell.trade}>
									{tradeName(cell.trade)}
								</Highlight>
							</p>
						</div>
					</Flood>
				))}
			</div>

			{/* Photo + Reveal */}
			<Container className="grid gap-[clamp(24px,4vw,64px)] py-[var(--section-y)] wide:grid-cols-12 wide:items-end">
				<div className="grid gap-3 wide:col-span-4">
					<Label>Photo ratio 4/5, radius lg, reveal</Label>
					<Photo
						image={portrait}
						ratio="4/5"
						radius="lg"
						reveal
						sizes="(min-width: 860px) 33vw, 100vw"
					/>
				</div>
				<div className="grid gap-3 wide:col-span-8">
					<Label>Reveal rise, staggered</Label>
					<div className="grid grid-cols-3 gap-3">
						{FEATURED.slice(0, 3).map((project, i) => (
							<Reveal key={project.id} delay={i * 0.07}>
								<Photo
									image={{
										...image(project.cover),
										alt: t(`projects.items.${project.id}.coverAlt`),
									}}
									ratio="4/3"
									radius="sm"
									sizes="(min-width: 860px) 22vw, 33vw"
								/>
							</Reveal>
						))}
					</div>
				</div>
			</Container>

			{/* Every primitive on every surface */}
			<Flood tone="page" className="border-t-[1.5px] border-rule">
				{specimen({
					surface: 'theme surface (no data-surface, or "page")',
					title: t("home.work.title"),
					line: t("home.intro.sub"),
					projects: FEATURED,
					pressed: "Hardscape",
				})}
			</Flood>
			<Flood tone="paper">
				{specimen({
					surface: 'data-surface="paper" / always light',
					title: t("home.work.title"),
					line: t("home.intro.sub"),
					projects: FEATURED.slice(2),
					pressed: "FinishingDecor",
				})}
			</Flood>
			<Flood tone="ink">
				{specimen({
					surface: 'data-surface="ink" / always dark',
					title: t("home.work.title"),
					line: t("home.intro.sub"),
					projects: [...FEATURED].reverse(),
					pressed: "Renovation",
				})}
			</Flood>
			{trades.map((trade) => {
				const own = projectsOf(trade.key);
				return (
					<Flood key={trade.key} trade={trade.key}>
						{specimen({
							surface: `data-surface="trade" / ${trade.token}`,
							title: trade.name,
							line: trade.line,
							projects: own.length > 1 ? own : [...own, ...FEATURED],
							pressed: trade.key,
						})}
					</Flood>
				);
			})}
		</>
	);
}
