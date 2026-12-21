"use client";

import { useOptimistic, useState } from "react";
import { deleteMedia } from "@/src/lib/admin/actions/media";
import type { T } from "@/src/lib/admin/i18n";
import { mediaUrl } from "@/src/lib/content/model";
import { useT } from "./i18n";
import { PendingUploads, type PendingUpload, Thumb, UploadButton, photosText, supabaseBase } from "./media";
import { Button, SaveStatus, cx, useSave } from "./ui";

interface Item {
	path: string;
	bytes: number;
	width: number | null;
	height: number | null;
	source: string | null;
	usage: string[];
}

/** Photos per step in the grid. */
const STEP = 48;

const FILTERS = [
	{ value: "all", label: { en: "All", ar: "الكل" } },
	{ value: "used", label: { en: "Used on the site", ar: "مستخدمة في الموقع" } },
	{ value: "unused", label: { en: "Not used", ar: "غير مستخدمة" } },
	{ value: "uploads", label: { en: "Uploaded here", ar: "مرفوعة هنا" } },
] as const;

/** Usage labels come from the server in English ("Project KFU", "Factory photo 2", "Portrait", "Home hero: Facades"). */
function usageLabel(t: T, label: string): string {
	const project = label.match(/^Project (.+)$/);
	if (project) return t(label, `مشروع ${project[1]}`);
	const factory = label.match(/^Factory photo (.+)$/);
	if (factory) return t(label, `صورة المصنع ${factory[1]}`);
	if (label === "Portrait") return t(label, "الصورة الشخصية");
	const hero = label.match(/^Home hero: (.+)$/);
	if (hero) return t(label, `الواجهة الرئيسية: ${hero[1]}`);
	return label;
}

const kb = (bytes: number) => (bytes > 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.round(bytes / 1024)} KB`);

export function MediaLibrary({ items, initialFilter }: { items: Item[]; initialFilter: string }) {
	const t = useT();
	const [filter, setFilter] = useState(initialFilter);
	const [query, setQuery] = useState("");
	const [confirm, setConfirm] = useState<string | null>(null);
	const [added, setAdded] = useState<string[]>([]);
	const [uploading, setUploading] = useState<PendingUpload[]>([]);
	const del = useSave();
	// A deleted photo leaves the grid at once; it comes back if the delete fails.
	const [visible, hide] = useOptimistic(items, (list, path: string) => list.filter((m) => m.path !== path));

	// The grid shows STEP photos at a time: rendering all of them made the page ~870 KB.
	const [limit, setLimit] = useState(STEP);
	const matching = visible.filter((m) => {
		if (filter === "used" && !m.usage.length) return false;
		if (filter === "unused" && m.usage.length) return false;
		if (filter === "uploads" && m.source) return false;
		return !query.trim() || m.path.toLowerCase().includes(query.trim().toLowerCase());
	});
	const shown = matching.slice(0, limit);

	return (
		<div className="grid gap-4">
			<div className="flex flex-wrap items-end gap-3">
				<div className="grid gap-1">
					<label htmlFor="media-filter" className="text-xs font-medium text-stone-600">
						{t("Show", "عرض")}
					</label>
					<select
						id="media-filter"
						value={filter}
						onChange={(e) => {
							setFilter(e.target.value);
							setLimit(STEP);
						}} className="rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm">
						{FILTERS.map((f) => (
							<option key={f.value} value={f.value}>
								{t(f.label.en, f.label.ar)}
							</option>
						))}
					</select>
				</div>
				<input
					type="search"
					aria-label={t("Search the library", "بحث في المكتبة")}
					placeholder={t("Search by file name", "بحث باسم الملف")}
					value={query}
					onChange={(e) => {
						setQuery(e.target.value);
						setLimit(STEP);
					}}
					className="rounded-lg border border-stone-300 px-3 py-2 text-sm"
				/>
				<div className="ms-auto">
					<UploadButton onPending={setUploading} onUploaded={(list) => setAdded((a) => [...list.map((m) => m.path), ...a])} />
				</div>
			</div>
			{added.length ? (
				<p role="status" className="text-sm text-emerald-700">
					{t("Uploaded:", "تم الرفع:")} {added.join(t(", ", "، "))}
				</p>
			) : null}
			<PendingUploads items={uploading} size={120} />
			<SaveStatus state={del.state} />
			<p className="text-xs text-stone-500">{photosText(t, matching.length)}</p>
			<ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
				{shown.map((m) => (
					<li key={m.path} className="grid gap-1 rounded-lg border border-stone-200 bg-white p-2 text-xs" data-testid={`media-${m.path}`}>
						<a href={mediaUrl(supabaseBase(), m.path)} target="_blank" rel="noreferrer" aria-label={t(`Open ${m.path}`, `فتح ${m.path}`)}>
							<Thumb path={m.path} size={160} className="!h-auto aspect-square !w-full" />
						</a>
						<span className="truncate font-medium" title={m.path}>
							{m.path}
						</span>
						<span className="text-stone-500">
							{m.width && m.height ? `${m.width} × ${m.height} · ` : ""}
							{kb(m.bytes)}
						</span>
						<span className={cx("truncate", m.usage.length ? "text-emerald-700" : "text-stone-400")} title={m.usage.map((u) => usageLabel(t, u)).join(t(", ", "، "))}>
							{m.usage.length ? m.usage.map((u) => usageLabel(t, u)).join(t(", ", "، ")) : t("Not used", "غير مستخدمة")}
						</span>
						{!m.source && !m.usage.length ? (
							confirm === m.path ? (
								<div className="flex gap-1">
									<Button
										variant="danger"
										disabled={del.pending}
										onClick={() =>
											del.run(() => deleteMedia(m.path), () => setConfirm(null), t(`Deleted ${m.path}.`, `تم حذف ${m.path}.`), () => hide(m.path))
										}
									>
										{t("Delete for good", "حذف نهائي")}
									</Button>
									<Button onClick={() => setConfirm(null)}>{t("Cancel", "إلغاء")}</Button>
								</div>
							) : (
								<Button variant="ghost" className="justify-start text-red-600" onClick={() => setConfirm(m.path)} aria-label={t(`Delete ${m.path}`, `حذف ${m.path}`)}>
									{t("Delete", "حذف")}
								</Button>
							)
						) : null}
					</li>
				))}
			</ul>
			{matching.length > shown.length ? (
				<div className="flex justify-center">
					<Button onClick={() => setLimit((n) => n + STEP)}>
						{t(`Show more (${matching.length - shown.length} left)`, `عرض المزيد (متبقٍّ ${matching.length - shown.length})`)}
					</Button>
				</div>
			) : null}
		</div>
	);
}
