"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createProject, deleteProject, updateProject } from "@/src/lib/admin/actions/projects";
import { type Bi, pick } from "@/src/lib/admin/i18n";
import type { ProjectInput } from "@/src/lib/admin/schemas";
import { DISCIPLINES, TILE_SIZES } from "@/src/lib/content/types";
import { useLang, useT } from "./i18n";
import { Bilingual, Button, Card, Checkbox, Field, SaveBar, SaveStatus, Select, same, useOptimisticBaseline, useSave } from "./ui";

export interface ProjectFormValues extends ProjectInput {
	published: boolean;
}

const TILE_HELP: Record<string, Bi> = {
	big: { en: "Big (2 × 2): landscape covers with enough resolution", ar: "كبير (2 × 2): أغلفة أفقية بدقة كافية" },
	tall: { en: "Tall (1 × 2): portrait covers", ar: "طولي (1 × 2): أغلفة عمودية" },
	wide: { en: "Wide (2 × 1): long horizontal subjects", ar: "عريض (2 × 1): مشاهد أفقية طويلة" },
	small: { en: "Small (1 × 1)", ar: "صغير (1 × 1)" },
};

export function ProjectForm({
	initial,
	isNew,
	tradeNames,
	places,
	photoCount,
}: {
	initial: ProjectFormValues;
	isNew: boolean;
	tradeNames: Record<string, string>;
	places: Array<{ key: string; name: string }>;
	photoCount: number;
}) {
	const t = useT();
	const lang = useLang();
	const router = useRouter();
	const [v, setV] = useState<ProjectFormValues>(initial);
	const save = useSave();
	const remove = useSave();
	const [confirmDelete, setConfirmDelete] = useState(false);
	const set = <K extends keyof ProjectFormValues>(key: K, value: ProjectFormValues[K]) => setV((s) => ({ ...s, [key]: value }));
	const pair = (field: "name" | "scope" | "details" | "cover_alt") => ({
		value: { en: v[`${field}_en`] ?? "", ar: v[`${field}_ar`] ?? "" },
		onChange: (p: { en: string; ar: string }) => setV((s) => ({ ...s, [`${field}_en`]: p.en, [`${field}_ar`]: p.ar })),
	});
	const [saved, markSaved] = useOptimisticBaseline(initial);
	const dirty = !same(v, saved);

	function onSave() {
		save.run(
			() => (isNew ? createProject(v) : updateProject(initial.id, v)),
			(result) => {
				if (result.ok && result.data && (isNew || result.data.id !== initial.id)) {
					router.replace(`/admin/projects/${encodeURIComponent(result.data.id)}`);
				}
			},
			isNew ? t("Project created. Add photos below, then publish it.", "أُنشئ المشروع. أضف صوره أدناه ثم انشره.") : t("Saved.", "تم الحفظ."),
			isNew ? undefined : () => markSaved(v),
		);
	}

	return (
		<div className="grid gap-6">
			<Card title={t("Details", "التفاصيل")}>
				<div className="grid gap-4 sm:grid-cols-2">
					<Field
						label={t("Project id", "معرّف المشروع")}
						value={v.id}
						onChange={(id) => set("id", id)}
						dir="ltr"
						required
						hint={
							<>
								{t("Used in the link:", "يظهر في الرابط:")} <bdi dir="ltr">/projects/{v.id || "…"}</bdi>.{" "}
								{t("Letters, digits, - and _ only. Changing it changes the link.", "أحرف إنجليزية وأرقام و- و_ فقط. تغييره يغيّر الرابط.")}
							</>
						}
					/>
					<Select
						label={t("Trade", "التخصص")}
						value={v.trade}
						onChange={(trade) => set("trade", trade as ProjectFormValues["trade"])}
						options={DISCIPLINES.map((key) => ({ value: key, label: tradeNames[key] ?? key }))}
					/>
					<Select
						label={t("Place", "المكان")}
						value={v.place ?? ""}
						onChange={(place) => set("place", place)}
						options={[{ value: "", label: t("Not shown", "لا يُعرض") }, ...places.map((p) => ({ value: p.key, label: p.name }))]}
						hint={t("Places are managed in Settings & photos.", "تُدار الأماكن من «الإعدادات والصور».")}
					/>
					<Select
						label={t("Tile size on the projects page", "حجم البطاقة في صفحة المشاريع")}
						value={v.tile_size}
						onChange={(size) => set("tile_size", size as ProjectFormValues["tile_size"])}
						options={TILE_SIZES.map((size) => ({ value: size, label: pick(lang, TILE_HELP[size]) }))}
					/>
				</div>
				<div className="mt-4">
					<Checkbox
						label={t("Published (visible on the site)", "منشور (يظهر في الموقع)")}
						checked={v.published}
						onChange={(published) => set("published", published)}
						hint={photoCount === 0 ? t("Add at least one photo before publishing.", "أضف صورة واحدة على الأقل قبل النشر.") : undefined}
					/>
				</div>
			</Card>

			<Card title={t("Text", "النصوص")}>
				<div className="grid gap-4">
					<Bilingual label={t("Name", "الاسم")} {...pair("name")} required maxLength={200} />
					<Bilingual label={t("Scope (short line under the title)", "النطاق (سطر قصير تحت العنوان)")} {...pair("scope")} maxLength={300} />
					<Bilingual label={t("Details (paragraph)", "التفاصيل (فقرة)")} {...pair("details")} multiline rows={5} maxLength={5000} />
					<Bilingual label={t("Cover photo description (for screen readers)", "وصف صورة الغلاف (لقارئات الشاشة)")} {...pair("cover_alt")} multiline rows={2} maxLength={500} />
				</div>
				<SaveBar label={isNew ? t("Create project", "إنشاء المشروع") : t("Save project", "حفظ المشروع")} dirty={isNew || dirty} state={save.state} pending={save.pending} onSave={onSave} />
			</Card>

			{!isNew ? (
				<Card
					title={t("Delete project", "حذف المشروع")}
					description={t("Removes the project and its gallery from the site. The photos stay in the media library.", "يزيل المشروع ومعرض صوره من الموقع، وتبقى الصور في مكتبة الوسائط.")}
				>
					{confirmDelete ? (
						<div className="flex flex-wrap items-center gap-3">
							<span className="text-sm font-medium text-red-700">
								{lang === "ar"
									? `حذف «${initial.name_ar || initial.name_en || initial.id}» نهائيًا؟`
									: `Delete “${initial.name_en || initial.id}” for good?`}
							</span>
							<Button
								variant="danger"
								disabled={remove.pending}
								onClick={() =>
									remove.run(
										() => deleteProject(initial.id),
										(result) => {
											if (result.ok) router.replace("/admin/projects");
										},
										t("Deleted.", "تم الحذف."),
									)
								}
							>
								{t("Yes, delete", "نعم، احذف")}
							</Button>
							<Button onClick={() => setConfirmDelete(false)}>{t("Cancel", "إلغاء")}</Button>
						</div>
					) : (
						<Button variant="danger" onClick={() => setConfirmDelete(true)}>
							{t("Delete project", "حذف المشروع")}
						</Button>
					)}
					<div className="mt-2">
						<SaveStatus state={remove.state} />
					</div>
				</Card>
			) : null}
		</div>
	);
}
