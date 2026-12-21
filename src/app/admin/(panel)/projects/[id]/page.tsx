import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { GalleryEditor } from "@/src/components/admin/GalleryEditor";
import { ProjectForm } from "@/src/components/admin/ProjectForm";
import { PageHeader } from "@/src/components/admin/ui";
import { withAdmin } from "@/src/lib/admin/auth";
import { getLang, getT } from "@/src/lib/admin/i18n-server";
import { places, tradeNames } from "@/src/lib/admin/labels";
import { loadImages, loadProjects, loadText } from "@/src/lib/admin/queries";
import type { Discipline, ProjectRow } from "@/src/lib/content/types";

export async function generateMetadata(): Promise<Metadata> {
	const t = await getT();
	return { title: t("Edit project", "تعديل المشروع") };
}

export default async function EditProject({ params }: { params: Promise<{ id: string }> }) {
	const [t, lang] = await Promise.all([getT(), getLang()]);
	const { id: raw } = await params;
	const id = decodeURIComponent(raw);
	const { project, images, text } = await withAdmin(async (db) => {
		// All from the server cache: no database round trip once warm.
		const [projects, allImages, text] = await Promise.all([loadProjects(db), loadImages(db), loadText(db)]);
		const project: ProjectRow | undefined = projects.find((p) => p.id === id);
		const images = allImages.filter((i) => i.project_id === id).sort((a, b) => a.position - b.position);
		return { project, images, text };
	});
	if (!project) notFound();
	const gallery = images.map((i) => i.path);

	return (
		<>
			<PageHeader
				title={(lang === "ar" && project.name_ar) || project.name_en || project.id}
				description={
					project.published ? (
						<a href={`/${lang}/projects/${encodeURIComponent(project.id)}`} target="_blank" rel="noreferrer" className="hover:underline">
							{t("View on the site ↗", "عرض في الموقع ↖")}
						</a>
					) : (
						t("Draft: not visible on the site.", "مسودة: لا يظهر في الموقع.")
					)
				}
				actions={
					<Link href="/admin/projects" className="text-sm text-stone-600 hover:underline">
						{t("← All projects", "→ كل المشاريع")}
					</Link>
				}
			/>
			<div className="grid gap-6">
				<GalleryEditor key={`g-${project.id}`} projectId={project.id} initial={gallery} />
				<ProjectForm
					key={`f-${project.id}`}
					isNew={false}
					photoCount={gallery.length}
					tradeNames={tradeNames(text, lang)}
					places={places(text).map((p) => ({ key: p.key, name: (lang === "ar" && p.ar) || p.en }))}
					initial={{
						id: project.id,
						trade: project.trade as Discipline,
						place: project.place ?? "",
						published: project.published,
						tile_size: project.tile_size,
						name_en: project.name_en,
						name_ar: project.name_ar,
						scope_en: project.scope_en,
						scope_ar: project.scope_ar,
						details_en: project.details_en,
						details_ar: project.details_ar,
						cover_alt_en: project.cover_alt_en,
						cover_alt_ar: project.cover_alt_ar,
					}}
				/>
			</div>
		</>
	);
}
