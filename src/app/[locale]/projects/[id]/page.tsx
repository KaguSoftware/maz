import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { CoverBar } from "@/src/components/projects/CoverBar";
import { LightboxProvider, PhotoButton } from "@/src/components/projects/Lightbox";
import { NextProject } from "@/src/components/projects/NextProject";
import { ProjectGallery } from "@/src/components/projects/ProjectGallery";
import { PageClosing } from "@/src/components/shell/PageClosing";
import { Button } from "@/src/components/ui/Button";
import { Container } from "@/src/components/ui/Container";
import { Photo, type PhotoImage } from "@/src/components/ui/Photo";
import { TradeChip } from "@/src/components/ui/TradeChip";
import { routing } from "@/src/i18n/routing";
import { getContent } from "@/src/lib/content/fetch";

interface ProjectPageProps {
	params: Promise<{ locale: string; id: string }>;
}

// Projects added later in /admin render on first visit (dynamicParams defaults to true).
export async function generateStaticParams() {
	const { projects } = await getContent();
	return routing.locales.flatMap((locale) => projects.map(({ id }) => ({ locale, id })));
}

export async function generateMetadata({ params }: ProjectPageProps): Promise<Metadata> {
	const { locale, id } = await params;
	const { getProject, image, site } = await getContent();
	const project = getProject(id);
	if (!project) return {};
	const t = await getTranslations({ locale, namespace: "projects" });
	const title = t(`items.${id}.name`);
	const description = t(`items.${id}.details`);
	const cover = image(project.cover);

	return {
		title,
		description,
		openGraph: {
			type: "article",
			siteName: site.brand,
			locale,
			title,
			description,
			images: [{ url: cover.src, width: cover.width, height: cover.height, alt: t(`items.${id}.coverAlt`) }],
		},
	};
}

/**
 * The top of the page is composed around the cover's real shape, so no cover
 * is cropped to fit a template:
 *   wide      (16:9 and wider)  title, the cover across the page, the paragraph under it
 *   landscape (4:3, 3:2)        title, then cover 8 columns with the paragraph beside it
 *   portrait                    title and paragraph beside a tall cover
 * Below 860px all three are one column: title, cover, paragraph.
 */
const SHAPES = {
	wide: {
		header: "wide:col-span-12",
		cover: "wide:col-span-12",
		text: "wide:col-span-7",
		title: "",
		sizes: "(min-width: 1440px) 1328px, 92vw",
	},
	landscape: {
		header: "wide:col-span-12",
		cover: "wide:col-span-8",
		text: "wide:col-span-4 wide:self-end",
		title: "",
		sizes: "(min-width: 1440px) 880px, (min-width: 860px) 62vw, 100vw",
	},
	portrait: {
		header: "wide:col-span-7 wide:row-start-1",
		cover: "max-w-[30rem] wide:max-w-none wide:col-start-8 wide:col-span-5 wide:row-start-1 wide:row-span-2",
		text: "wide:col-span-6 wide:row-start-2 wide:self-end",
		title: "text-title",
		sizes: "(min-width: 1440px) 545px, (min-width: 860px) 38vw, (min-width: 512px) 480px, 100vw",
	},
} as const;

const fact =
	"inline-flex min-h-[44px] items-center rounded-full border-[1.5px] border-rule px-4 py-2 text-base leading-[1.2] font-semibold";

export default async function ProjectPage({ params }: ProjectPageProps) {
	const { locale, id } = await params;
	setRequestLocale(locale);
	const { getProject, getNextProject, image, site } = await getContent();
	const project = getProject(id);
	if (!project) notFound();

	const t = await getTranslations();
	const name = t(`projects.items.${id}.name`);
	const total = String(project.images.length);

	const photos: PhotoImage[] = project.images.map((src, i) => ({
		...image(src),
		alt:
			i === 0
				? t(`projects.items.${id}.coverAlt`)
				: t("projects.photoAlt", { name, n: String(i + 1), total }),
	}));
	const openLabels = photos.map((_, i) => t("projects.lightbox.open", { n: String(i + 1), total }));

	const cover = photos[0];
	const ratio = cover.width / cover.height;
	const shape = SHAPES[ratio < 1 ? "portrait" : ratio < 1.6 ? "landscape" : "wide"];

	const next = getNextProject(id);
	const ask = `${site.whatsappHref}?text=${encodeURIComponent(t("projects.askMessage", { name }))}`;

	return (
		<LightboxProvider photos={photos}>
			<PageClosing trade={project.discipline} />

			<Container
				as="section"
				data-trade={project.discipline}
				className="under-nav grid gap-x-[clamp(12px,1.6vw,22px)] gap-y-[clamp(22px,3vw,44px)] wide:grid-cols-12 wide:grid-rows-[auto_1fr]"
			>
				<header className={shape.header}>
					<p>
						<span dir="ltr" className="t-tag text-soft">
							{project.sheet}
						</span>
					</p>
					<h1 className={`t-display mt-[clamp(8px,1vw,14px)] ${shape.title}`}>{name}</h1>
					<dl className="mt-[clamp(18px,2.2vw,30px)] flex flex-wrap gap-2">
						<div>
							<dt className="sr-only">{t("projects.tradeLabel")}</dt>
							<dd>
								<TradeChip
									trade={project.discipline}
									label={t(`common.trades.${project.discipline}.name`)}
									href={`/projects?trade=${project.discipline}`}
								/>
							</dd>
						</div>
						{project.place ? (
							<div>
								<dt className="sr-only">{t("projects.placeLabel")}</dt>
								<dd className={fact}>{t(`projects.places.${project.place}`)}</dd>
							</div>
						) : null}
						<div>
							<dt className="sr-only">{t("projects.scopeLabel")}</dt>
							<dd className={fact}>{t(`projects.items.${id}.scope`)}</dd>
						</div>
					</dl>
				</header>

				<div className={shape.cover}>
					<PhotoButton index={0} className="relative overflow-hidden rounded-photo-lg">
						<Photo
							image={cover}
							sizes={shape.sizes}
							radius="lg"
							priority
							className="max-h-[min(82dvh,800px)] w-full"
						/>
						<CoverBar />
					</PhotoButton>
				</div>

				<p className={`t-body max-w-[60ch] text-lead ${shape.text}`}>{t(`projects.items.${id}.details`)}</p>
			</Container>

			<Container as="section" className="pt-[clamp(36px,5vw,72px)] pb-(--section-y)">
				<ProjectGallery photos={photos} openLabels={openLabels} label={t("projects.galleryLabel")} />
				<div className="mt-[clamp(28px,4vw,56px)] flex flex-wrap gap-3">
					<Button href={ask} arrow>
						{t("common.actions.askAboutProject")}
					</Button>
					<Button href="/projects" variant="outline">
						{t("common.actions.backToProjects")}
					</Button>
				</div>
			</Container>

			<NextProject
				href={`/projects/${next.id}`}
				kicker={t("common.actions.nextProject")}
				name={t(`projects.items.${next.id}.name`)}
				trade={next.discipline}
				image={{ ...image(next.cover), alt: t(`projects.items.${next.id}.coverAlt`) }}
				divider={next.discipline === project.discipline}
			/>
		</LightboxProvider>
	);
}
