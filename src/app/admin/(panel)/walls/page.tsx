import type { Metadata } from "next";
import { WallsEditor } from "@/src/components/admin/WallsEditor";
import { PageHeader } from "@/src/components/admin/ui";
import { withAdmin } from "@/src/lib/admin/auth";
import { getLang, getT } from "@/src/lib/admin/i18n-server";
import { loadImages, loadProjects } from "@/src/lib/admin/queries";

export async function generateMetadata(): Promise<Metadata> {
	const t = await getT();
	return { title: t("Home & projects layout", "ترتيب الرئيسية وصفحة المشاريع") };
}

export default async function WallsAdmin() {
	const { projects, images } = await withAdmin(async (db) => {
		const [projects, images] = await Promise.all([loadProjects(db), loadImages(db)]);
		return { projects, images };
	});
	const lang = await getLang();
	const t = await getT();
	const covers = new Map(images.filter((i) => i.position === 1).map((i) => [i.project_id, i.path]));
	const rows = projects.map((p) => ({
		id: p.id,
		name: (lang === "ar" ? p.name_ar || p.name_en : p.name_en) || p.id,
		published: p.published,
		cover: covers.get(p.id) ?? "",
		wall: p.wall_position,
		grid: p.grid_position,
		size: p.tile_size,
		position: p.position,
	}));
	return (
		<>
			<PageHeader
				title={t("Home & projects layout", "ترتيب الرئيسية وصفحة المشاريع")}
				description={t("Which projects the home page shows, and how the projects page wall is arranged.", "المشاريع التي تعرضها الصفحة الرئيسية، وترتيب جدار صفحة المشاريع.")}
			/>
			<WallsEditor projects={rows} />
		</>
	);
}
