import type { Metadata } from "next";
import Link from "next/link";
import { LegalEditor } from "@/src/components/admin/LegalEditor";
import { PageHeader } from "@/src/components/admin/ui";
import { cn } from "@/src/lib/cn";
import { withAdmin } from "@/src/lib/admin/auth";
import { parseLegal } from "@/src/lib/admin/legal";
import { getT } from "@/src/lib/admin/i18n-server";
import { loadText } from "@/src/lib/admin/queries";
import type { Bi } from "@/src/lib/admin/i18n";
import { LEGAL_DOCS, type LegalDoc } from "@/src/lib/admin/schemas";

export async function generateMetadata(): Promise<Metadata> {
	const t = await getT();
	return { title: t("Legal pages", "الصفحات القانونية") };
}

const NAMES: Record<LegalDoc, Bi> = {
	privacy: { en: "Privacy policy", ar: "سياسة الخصوصية" },
	terms: { en: "Terms of use", ar: "شروط الاستخدام" },
	cookies: { en: "Cookie policy", ar: "سياسة ملفات تعريف الارتباط" },
};

export default async function LegalAdmin({ searchParams }: { searchParams: Promise<{ doc?: string }> }) {
	const { doc: requested } = await searchParams;
	const doc: LegalDoc = (LEGAL_DOCS as readonly string[]).includes(requested ?? "") ? (requested as LegalDoc) : "privacy";
	const { text } = await withAdmin(async (db) => ({ text: await loadText(db) }));
	const sections = parseLegal(doc, text);
	const t = await getT();
	return (
		<>
			<PageHeader
				title={t("Legal pages", "الصفحات القانونية")}
				description={
					<>
						{t("The sections of each legal page. Titles, intros and the “last updated” date are under", "أقسام كل صفحة قانونية. العناوين والمقدمات وتاريخ «آخر تحديث» في")}{" "}
						<Link href="/admin/text?q=legal." className="underline">
							{t("Page text", "نصوص الصفحات")}
						</Link>
						.
					</>
				}
			/>
			<nav aria-label={t("Legal documents", "الوثائق القانونية")} className="mb-4 flex gap-2">
				{LEGAL_DOCS.map((d) => (
					<Link
						key={d}
						href={`/admin/legal?doc=${d}`}
						aria-current={d === doc ? "page" : undefined}
						className={cn("rounded-lg px-3 py-1.5 text-sm", d === doc ? "bg-stone-900 text-white" : "border border-stone-300 bg-white")}
					>
						{t(NAMES[d].en, NAMES[d].ar)}
					</Link>
				))}
			</nav>
			<LegalEditor key={doc} doc={doc} initial={sections} />
		</>
	);
}
