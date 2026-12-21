import type { Metadata } from "next";
import Link from "next/link";
import { ProjectForm } from "@/src/components/admin/ProjectForm";
import { PageHeader } from "@/src/components/admin/ui";
import { withAdmin } from "@/src/lib/admin/auth";
import { getLang, getT } from "@/src/lib/admin/i18n-server";
import { places, tradeNames } from "@/src/lib/admin/labels";
import { loadText } from "@/src/lib/admin/queries";

export async function generateMetadata(): Promise<Metadata> {
	const t = await getT();
	return { title: t("New project", "مشروع جديد") };
}

export default async function NewProject() {
	const [t, lang] = await Promise.all([getT(), getLang()]);
	const { text } = await withAdmin(async (db) => ({ text: await loadText(db) }));
	return (
		<>
			<PageHeader
				title={t("New project", "مشروع جديد")}
				description={t("Create the project, then add its photos and publish it.", "أنشئ المشروع، ثم أضف صوره وانشره.")}
				actions={
					<Link href="/admin/projects" className="text-sm text-stone-600 hover:underline">
						{t("← All projects", "→ كل المشاريع")}
					</Link>
				}
			/>
			<ProjectForm
				isNew
				photoCount={0}
				tradeNames={tradeNames(text, lang)}
				places={places(text).map((p) => ({ key: p.key, name: (lang === "ar" && p.ar) || p.en }))}
				initial={{
					id: "",
					trade: "Hardscape",
					place: "",
					published: false,
					tile_size: "small",
					name_en: "",
					name_ar: "",
					scope_en: "",
					scope_ar: "",
					details_en: "",
					details_ar: "",
					cover_alt_en: "",
					cover_alt_ar: "",
				}}
			/>
		</>
	);
}
