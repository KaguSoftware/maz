import type { Metadata } from "next";
import { TextEditor } from "@/src/components/admin/TextEditor";
import { PageHeader } from "@/src/components/admin/ui";
import { withAdmin } from "@/src/lib/admin/auth";
import { isLegalSectionKey } from "@/src/lib/admin/legal";
import { getT } from "@/src/lib/admin/i18n-server";
import { loadText } from "@/src/lib/admin/queries";

export async function generateMetadata(): Promise<Metadata> {
	const t = await getT();
	return { title: t("Page text", "نصوص الصفحات") };
}

export default async function TextAdmin({ searchParams }: { searchParams: Promise<{ source?: string; q?: string }> }) {
	const { source, q } = await searchParams;
	const { all } = await withAdmin(async (db) => ({ all: await loadText(db) }));
	const t = await getT();
	const text = all.filter((r) => !isLegalSectionKey(r.key));
	return (
		<>
			<PageHeader
				title={t("Page text", "نصوص الصفحات")}
				description={t(
					"Every piece of text on the site, in English and Arabic. Project texts are on each project's page; legal sections on Legal pages.",
					"كل نصوص الموقع بالإنجليزية والعربية. نصوص كل مشروع في صفحته، وأقسام الصفحات القانونية في «الصفحات القانونية».",
				)}
			/>
			<TextEditor rows={text.map(({ key, en, ar, source }) => ({ key, en, ar, source }))} initialSource={source ?? "all"} initialQuery={q ?? ""} />
		</>
	);
}
