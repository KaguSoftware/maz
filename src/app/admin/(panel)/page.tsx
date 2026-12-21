import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/src/components/admin/ui";
import { withAdmin } from "@/src/lib/admin/auth";
import { getT } from "@/src/lib/admin/i18n-server";
import { loadImages, loadMedia, loadProjects, loadText } from "@/src/lib/admin/queries";

export async function generateMetadata(): Promise<Metadata> {
	const t = await getT();
	return { title: t("Overview", "نظرة عامة") };
}

export default async function AdminHome() {
	const t = await getT();
	const { projects, images, text, media } = await withAdmin(async (db) => {
		const [projects, images, text, media] = await Promise.all([loadProjects(db), loadImages(db), loadText(db), loadMedia(db)]);
		return { projects, images, text, media };
	});

	const withPhotos = new Set(images.map((i) => i.project_id));
	const published = projects.filter((p) => p.published).length;
	const drafts = projects.length - published;
	const noPhotos = projects.filter((p) => !withPhotos.has(p.id));
	const toReview = text.filter((row) => row.source === "redesign").length;
	const fromPublished = text.filter((row) => row.source === "published").length;
	const uploads = media.filter((m) => !m.source).length;

	const stats = [
		{ label: t("Published projects", "المشاريع المنشورة"), value: published, href: "/admin/projects" },
		{ label: t("Draft projects", "مسودات المشاريع"), value: drafts, href: "/admin/projects" },
		{ label: t("Texts written for the new design, not yet reviewed", "نصوص كُتبت للتصميم الجديد ولم تُراجَع بعد"), value: toReview, href: "/admin/text?source=redesign" },
		{ label: t("Texts carried over from the published site", "نصوص منقولة من الموقع المنشور"), value: fromPublished, href: "/admin/text?source=published" },
		{ label: t("Photos in the library", "صور المكتبة"), value: media.length, href: "/admin/media" },
		{ label: t("Photos uploaded here", "صور رُفعت هنا"), value: uploads, href: "/admin/media?filter=uploads" },
	];

	return (
		<>
			<PageHeader
				title={t("Overview", "نظرة عامة")}
				description={t("Everything on the website is edited here. Saved changes appear on the site straight away.", "من هنا تعدّل كل محتوى الموقع، وتظهر التغييرات المحفوظة فيه فورًا.")}
			/>
			<ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
				{stats.map((s) => (
					<li key={s.label}>
						<Link href={s.href} className="block rounded-xl border border-stone-200 bg-white p-4 shadow-sm hover:border-stone-400">
							<span className="block text-3xl font-bold">{s.value}</span>
							<span className="text-sm text-stone-600">{s.label}</span>
						</Link>
					</li>
				))}
			</ul>
			{noPhotos.length ? (
				<p role="note" className="mt-6 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
					{t("Not shown on the site until they have a photo:", "مشاريع لن تظهر في الموقع حتى تُضاف لها صورة:")} {noPhotos.map((p) => p.id).join(t(", ", "، "))}.
				</p>
			) : null}
		</>
	);
}
