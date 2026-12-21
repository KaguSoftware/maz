"use client";

import { useState } from "react";
import { saveGallery } from "@/src/lib/admin/actions/projects";
import { useT } from "./i18n";
import { ImagePicker, PendingUploads, type PendingUpload, Thumb, UploadButton } from "./media";
import { Button, Card, OrderControls, SaveBar, move, useOptimisticBaseline, useSave } from "./ui";

/** A project's photos in display order. The first one is the cover. */
export function GalleryEditor({ projectId, initial }: { projectId: string; initial: string[] }) {
	const t = useT();
	const [paths, setPaths] = useState(initial);
	const [picking, setPicking] = useState(false);
	const [uploading, setUploading] = useState<PendingUpload[]>([]);
	const save = useSave();
	const [saved, markSaved] = useOptimisticBaseline(initial.join("|"));
	const dirty = paths.join("|") !== saved;

	const add = (more: string[]) => setPaths((list) => [...list, ...more.filter((p) => !list.includes(p))]);

	return (
		<Card
			title={t("Photos", "الصور")}
			description={t("The first photo is the cover. Use the arrows to reorder, then save.", "الصورة الأولى هي صورة الغلاف. رتّب الصور بالأسهم ثم احفظ.")}
			actions={
				<div className="flex flex-wrap gap-2">
					<UploadButton label={t("Upload photos", "رفع صور")} onPending={setUploading} onUploaded={(items) => add(items.map((i) => i.path))} />
					<Button onClick={() => setPicking(true)}>{t("Add from library", "إضافة من المكتبة")}</Button>
				</div>
			}
		>
			{paths.length === 0 && !uploading.length ? <p className="text-sm text-stone-500">{t("No photos yet.", "لا توجد صور بعد.")}</p> : null}
			<ol className="grid gap-2" aria-label={t("Gallery", "معرض الصور")}>
				{paths.map((path, i) => (
					<li key={path} className="flex items-center gap-3 rounded-lg border border-stone-100 p-2">
						<Thumb path={path} size={72} />
						<div className="min-w-0 flex-1">
							<p className="truncate text-sm">{path}</p>
							{i === 0 ? <span className="text-xs font-semibold text-emerald-700">{t("Cover", "الغلاف")}</span> : null}
						</div>
						{i > 0 ? (
							<Button variant="ghost" onClick={() => setPaths((list) => [path, ...list.filter((p) => p !== path)])} aria-label={t(`Make ${path} the cover`, `تعيين ${path} غلافًا`)}>
								{t("Make cover", "تعيينها غلافًا")}
							</Button>
						) : null}
						<OrderControls
							index={i}
							count={paths.length}
							label={path}
							onMove={(d) => setPaths((list) => move(list, i, d))}
							onRemove={() => setPaths((list) => list.filter((p) => p !== path))}
						/>
					</li>
				))}
			</ol>
			<div className="mt-2">
				<PendingUploads items={uploading} />
			</div>
			<SaveBar
				label={t("Save photos", "حفظ الصور")}
				dirty={dirty}
				state={save.state}
				pending={save.pending}
				onSave={() => save.run(() => saveGallery({ projectId, paths }), undefined, t("Saved.", "تم الحفظ."), () => markSaved(paths.join("|")))}
			/>
			{picking ? (
				<ImagePicker
					multiple
					exclude={paths}
					title={t("Add photos from the library", "إضافة صور من المكتبة")}
					onClose={() => setPicking(false)}
					onPick={(picked) => {
						add(picked);
						setPicking(false);
					}}
				/>
			) : null}
		</Card>
	);
}
