import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { tileLabel } from "@/src/components/projects/label";
import { ProjectsWall, type WallFilter, type WallTile } from "@/src/components/projects/ProjectsWall";
import { Container } from "@/src/components/ui/Container";
import { getContent } from "@/src/lib/content/fetch";

interface ProjectsPageProps {
	params: Promise<{ locale: string }>;
}

export async function generateMetadata({ params }: ProjectsPageProps): Promise<Metadata> {
	const { locale } = await params;
	const t = await getTranslations({ locale, namespace: "projects" });
	return { title: t("metaTitle"), description: t("metaDescription") };
}

export default async function ProjectsPage({ params }: ProjectsPageProps) {
	const { locale } = await params;
	setRequestLocale(locale);
	const t = await getTranslations();
	const content = await getContent();
	const { image, projectsOf } = content;

	const tiles: WallTile[] = content.grid.map(({ id, size }) => {
		const project = content.getProject(id)!;
		return {
			id,
			size,
			trade: project.discipline,
			name: t(`projects.items.${id}.name`),
			label: tileLabel(project, locale, {
				trade: (key) => t(`common.trades.${key}.name`),
				place: (key) => t(`projects.places.${key}`),
			}),
			image: { ...image(project.cover), alt: t(`projects.items.${id}.coverAlt`) },
		};
	});
	const filters: WallFilter[] = [
		{
			trade: null,
			label: t("common.trades.all"),
			count: content.projects.length,
			result: t("common.projectCount", { count: content.projects.length }),
		},
		...content.trades.map(({ key }) => {
			const count = projectsOf(key).length;
			return {
				trade: key,
				label: t(`common.trades.${key}.name`),
				count,
				result: t("common.projectCount", { count }),
			};
		}),
	];

	return (
		<Container as="section" className="under-nav section-y">
			<ProjectsWall
				title={t("projects.title")}
				filterLabel={t("projects.filterLabel")}
				filters={filters}
				tiles={tiles}
			/>
		</Container>
	);
}
