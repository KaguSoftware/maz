import { getLocale, getTranslations } from "next-intl/server";
import { tileLabel } from "@/src/components/projects/label";
import { Button } from "@/src/components/ui/Button";
import { Container } from "@/src/components/ui/Container";
import { Reveal } from "@/src/components/ui/Reveal";
import { SectionTitle } from "@/src/components/ui/SectionTitle";
import { WorkTile } from "@/src/components/ui/WorkTile";
import { getContent } from "@/src/lib/content/fetch";

const WIDE_SIZES = "(min-width: 1440px) 880px, (min-width: 860px) 62vw, 100vw";
const HALF_SIZES = "(min-width: 1440px) 560px, (min-width: 860px) 40vw, 100vw";
const THIRD_SIZES = "(min-width: 1440px) 430px, (min-width: 860px) 31vw, 100vw";

/* Rows one and three share a height so their two photos line up whatever the crop. */
const ROW_HEIGHT = "wide:aspect-auto wide:h-[clamp(280px,34vw,490px)]";

interface Slot {
	/** Grid span from 860px. */
	span: string;
	/** Photo frame: the cover's own ratio on phones, the row's shape from 860px. */
	frame: string;
	sizes: string;
	/** Place in its row, for the stagger. */
	step: number;
}

/**
 * The composition, one slot per work wall entry: 7/5, 4/4/4, 5/7, then 8 and
 * the way out to the full wall. Phone ratios follow each cover's real shape.
 */
const SLOTS: Slot[] = [
	{ span: "wide:col-span-7", frame: `aspect-[3/2] ${ROW_HEIGHT}`, sizes: WIDE_SIZES, step: 0 },
	{ span: "wide:col-span-5", frame: `aspect-[4/3] ${ROW_HEIGHT}`, sizes: HALF_SIZES, step: 1 },
	{ span: "wide:col-span-4", frame: "aspect-[4/3]", sizes: THIRD_SIZES, step: 0 },
	{ span: "wide:col-span-4", frame: "aspect-[16/9] wide:aspect-[4/3]", sizes: THIRD_SIZES, step: 1 },
	{ span: "wide:col-span-4", frame: "aspect-[4/3]", sizes: THIRD_SIZES, step: 2 },
	{ span: "wide:col-span-5", frame: `aspect-[4/5] ${ROW_HEIGHT}`, sizes: HALF_SIZES, step: 0 },
	{ span: "wide:col-span-7", frame: `aspect-[4/3] ${ROW_HEIGHT}`, sizes: WIDE_SIZES, step: 1 },
	{ span: "wide:col-span-8", frame: "aspect-[16/9]", sizes: WIDE_SIZES, step: 0 },
];

/** Home, section 2: eight projects in an asymmetric wall, each in its trade colour. */
export async function WorkWall() {
	const locale = await getLocale();
	const t = await getTranslations();
	const { workWall, getProject, image } = await getContent();

	// Chosen in /admin (Home page). Unpublished projects drop out of the wall.
	const tiles = workWall
		.map((id) => getProject(id))
		.filter((project) => project !== undefined)
		.map((project, i) => ({ project, slot: SLOTS[i % SLOTS.length] }));
	if (tiles.length === 0) return null;

	return (
		<Container as="section" section aria-labelledby="work-title">
			<SectionTitle
				id="work-title"
				title={t("home.work.title")}
				link={{ href: "/projects", label: t("common.actions.allProjects") }}
			/>
			<ul className="grid gap-x-[clamp(12px,1.6vw,22px)] gap-y-8 wide:grid-cols-12 wide:gap-y-[clamp(28px,3vw,44px)]">
				{tiles.map(({ project, slot }) => (
					<Reveal key={project.id} as="li" delay={slot.step * 0.08} className={`min-w-0 ${slot.span}`}>
						<WorkTile
							href={`/projects/${project.id}`}
							image={{ ...image(project.cover), alt: t(`projects.items.${project.id}.coverAlt`) }}
							name={t(`projects.items.${project.id}.name`)}
							label={tileLabel(project, locale, {
								trade: (key) => t(`common.trades.${key}.name`),
								place: (key) => t(`projects.places.${key}`),
							})}
							trade={project.discipline}
							sizes={slot.sizes}
							ratio="auto"
							frameClassName={slot.frame}
						/>
					</Reveal>
				))}
				{/* The wall ends on the way out to the full one. */}
				<Reveal as="li" delay={0.08} className="flex items-end wide:col-span-4 wide:pb-[2.35rem]">
					<Button href="/projects" arrow>
						{t("common.actions.allProjects")}
					</Button>
				</Reveal>
			</ul>
		</Container>
	);
}
