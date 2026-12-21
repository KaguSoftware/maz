import type { Metadata } from "next";
import { MediaLibrary } from "@/src/components/admin/MediaLibrary";
import { PageHeader } from "@/src/components/admin/ui";
import { withAdmin } from "@/src/lib/admin/auth";
import { getT } from "@/src/lib/admin/i18n-server";
import { loadMedia, loadMediaUsage } from "@/src/lib/admin/queries";

export async function generateMetadata(): Promise<Metadata> {
	const t = await getT();
	return { title: t("Media library", "مكتبة الوسائط") };
}

export default async function MediaAdmin({ searchParams }: { searchParams: Promise<{ filter?: string }> }) {
	const t = await getT();
	const { filter } = await searchParams;
	const { media, usage } = await withAdmin(async (db) => {
		const [media, usage] = await Promise.all([loadMedia(db), loadMediaUsage(db)]);
		return { media, usage };
	});
	return (
		<>
			<PageHeader
				title={t("Media library", "مكتبة الوسائط")}
				description={t(
					"Every photo the site can use. Photos from the published site are kept for good; photos uploaded here can be deleted when nothing uses them.",
					"كل الصور التي يمكن للموقع استخدامها. صور الموقع المنشور محفوظة دائمًا، أما الصور المرفوعة هنا فيمكن حذفها إن لم تُستخدم في أي مكان.",
				)}
			/>
			<MediaLibrary
				items={media.map((m) => ({ ...m, usage: usage.get(m.path) ?? [] }))}
				initialFilter={filter ?? "all"}
			/>
		</>
	);
}
