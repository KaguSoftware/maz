import type { Metadata } from "next";
import { TradesEditor } from "@/src/components/admin/TradesEditor";
import { PageHeader } from "@/src/components/admin/ui";
import { withAdmin } from "@/src/lib/admin/auth";
import { getLang, getT } from "@/src/lib/admin/i18n-server";
import { loadImages, loadProjects, loadText, loadTrades } from "@/src/lib/admin/queries";
import { type Discipline, isDiscipline } from "@/src/lib/content/types";

export async function generateMetadata(): Promise<Metadata> {
	const t = await getT();
	return { title: t("Trades", "التخصصات") };
}

export default async function TradesAdmin() {
	const { trades, projects, images, text } = await withAdmin(async (db) => {
		const [trades, projects, images, text] = await Promise.all([loadTrades(db), loadProjects(db), loadImages(db), loadText(db)]);
		return { trades, projects, images, text };
	});
	const lang = await getLang();
	const tr = await getT();
	const t = new Map(text.map((r) => [r.key, r]));
	const galleries: Record<string, string[]> = {};
	for (const img of images) (galleries[img.project_id] ??= []).push(img.path);

	return (
		<>
			<PageHeader
				title={tr("Trades", "التخصصات")}
				description={tr(
					"The five trades: their colour (used across the whole site and the 3D scene), names, and the photos in the home page story.",
					"التخصصات الخمسة: لون كلٍّ منها (ويظهر في الموقع كله وفي المشهد ثلاثي الأبعاد)، واسمه، وصوره في قصة الصفحة الرئيسية.",
				)}
			/>
			<TradesEditor
				trades={trades.filter((tr) => isDiscipline(tr.key)).map((tr) => ({
					key: tr.key as Discipline,
					color: tr.color,
					hero_project_ids: tr.hero_project_ids,
					hero_images: tr.hero_images ?? [],
					name_en: t.get(`common.trades.${tr.key}.name`)?.en ?? "",
					name_ar: t.get(`common.trades.${tr.key}.name`)?.ar ?? "",
					line_en: t.get(`common.trades.${tr.key}.line`)?.en ?? "",
					line_ar: t.get(`common.trades.${tr.key}.line`)?.ar ?? "",
				}))}
				projects={projects.map((p) => ({ id: p.id, name: (lang === "ar" ? p.name_ar || p.name_en : p.name_en) || p.id, trade: p.trade, published: p.published }))}
				galleries={galleries}
			/>
		</>
	);
}
