import type { Metadata } from "next";
import Link from "next/link";
import { ProjectList } from "@/src/components/admin/ProjectList";
import { PageHeader } from "@/src/components/admin/ui";
import { withAdmin } from "@/src/lib/admin/auth";
import { getLang, getT } from "@/src/lib/admin/i18n-server";
import { tradeNames } from "@/src/lib/admin/labels";
import { loadImages, loadProjects, loadText } from "@/src/lib/admin/queries";

export async function generateMetadata(): Promise<Metadata> {
	const t = await getT();
	return { title: t("Projects", "المشاريع المعروضة") };
}

export default async function ProjectsAdmin() {
	const [t, lang] = await Promise.all([getT(), getLang()]);
	const { projects, images, text } = await withAdmin(async (db) => {
		const [projects, images, text] = await Promise.all([loadProjects(db), loadImages(db), loadText(db)]);
		return { projects, images, text };
	});
	const trades = tradeNames(text, lang);
	const covers = new Map<string, string>();
	const counts = new Map<string, number>();
	for (const img of images) {
		counts.set(img.project_id, (counts.get(img.project_id) ?? 0) + 1);
		if (img.position === 1) covers.set(img.project_id, img.path);
	}
	return (
		<>
			<PageHeader
				title={t("Projects", "المشاريع المعروضة")}
				description={t(
					"The order here is the order on the site (sheet numbers P-01, P-02… and “Next project”). Drafts are hidden from visitors.",
					"ترتيب المشاريع هنا هو ترتيبها في الموقع (أرقام اللوحات P-01 وP-02… و«المشروع التالي»). المسودات مخفية عن الزوار.",
				)}
				actions={
					<Link href="/admin/projects/new" className="rounded-lg bg-stone-900 px-4 py-2 text-sm font-semibold text-white hover:bg-stone-700">
						{t("New project", "مشروع جديد")}
					</Link>
				}
			/>
			<ProjectList
				projects={projects.map((p) => ({
					id: p.id,
					name: lang === "ar" ? p.name_ar || p.name_en : p.name_en,
					trade: trades[p.trade] ?? p.trade,
					published: p.published,
					cover: covers.get(p.id) ?? "",
					photos: counts.get(p.id) ?? 0,
				}))}
			/>
		</>
	);
}
