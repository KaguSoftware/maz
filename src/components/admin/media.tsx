"use client";

import Image from "next/image";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { listLibrary, registerMedia } from "@/src/lib/admin/actions/media";
import { type T, translator } from "@/src/lib/admin/i18n";
import { ALLOWED_IMAGE_TYPES, MAX_UPLOAD_BYTES, uploadPath } from "@/src/lib/admin/schemas";
import { mediaUrl } from "@/src/lib/content/model";
import { createClient } from "@/src/lib/supabase/client";
import { useT } from "./i18n";
import { Button, cx } from "./ui";

export interface MediaItem {
	path: string;
	width: number | null;
	height: number | null;
}

export const supabaseBase = () => process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";

/** "3 photos" in either language, with Arabic number agreement. `oblique`: after a noun or preposition (صورتين). */
export function photosText(t: T, n: number, oblique = false) {
	const ar = n === 1 ? "صورة واحدة" : n === 2 ? (oblique ? "صورتين" : "صورتان") : n >= 3 && n <= 10 ? `${n} صور` : `${n} صورة`;
	return t(`${n} photo${n === 1 ? "" : "s"}`, ar);
}

export function Thumb({ path, alt = "", size = 96, className }: { path: string; alt?: string; size?: number; className?: string }) {
	if (!path) return <span className={cx("block rounded-md bg-stone-200", className)} style={{ width: size, height: size }} />;
	const isRaster = !/\.(svg|ico)$/i.test(path);
	return (
		<Image
			src={mediaUrl(supabaseBase(), path)}
			alt={alt}
			width={size}
			height={size}
			sizes={`${size}px`}
			unoptimized={!isRaster}
			className={cx("rounded-md bg-stone-200 object-cover", className)}
			style={{ width: size, height: size }}
		/>
	);
}

async function sha256(file: File): Promise<string> {
	const digest = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
	return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

async function dimensions(file: File): Promise<{ width: number; height: number }> {
	// createImageBitmap applies EXIF orientation, so these are display dimensions.
	const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
	const size = { width: bitmap.width, height: bitmap.height };
	bitmap.close();
	return size;
}

/** Uploads files to the media bucket and records them. Returns the new items in order; throws with a readable message. */
export async function uploadImages(files: File[], t: T = translator("en")): Promise<MediaItem[]> {
	const supabase = createClient();
	const uploaded: MediaItem[] = [];
	for (const file of files) {
		if (!(ALLOWED_IMAGE_TYPES as readonly string[]).includes(file.type)) {
			throw new Error(`${file.name}: ${t("use a JPEG, PNG, WebP, AVIF or GIF image.", "استخدم صورة بصيغة JPEG أو PNG أو WebP أو AVIF أو GIF.")}`);
		}
		if (file.size > MAX_UPLOAD_BYTES) throw new Error(`${file.name}: ${t("images must be under 15 MB.", "يجب أن يقل حجم الصورة عن 15 ميغابايت.")}`);
		const [hash, size] = await Promise.all([sha256(file), dimensions(file)]);
		const path = uploadPath(file.name);
		const { error } = await supabase.storage.from("media").upload(path, file, {
			contentType: file.type,
			cacheControl: "31536000",
			upsert: false,
		});
		if (error) throw new Error(`${file.name}: ${t("upload failed", "تعذّر الرفع")} (${error.message}).`);
		const result = await registerMedia({ path, bytes: file.size, sha256: hash, ...size });
		if (!result.ok) throw new Error(`${file.name}: ${result.error}`);
		uploaded.push({ path, ...size });
	}
	return uploaded;
}

export interface PendingUpload {
	name: string;
	/** Local object URL: a preview shown before the upload finishes. */
	url: string;
}

/** Local previews of files being uploaded, rendered at once (optimistic). */
export function PendingUploads({ items, size = 72 }: { items: PendingUpload[]; size?: number }) {
	const t = useT();
	if (!items.length) return null;
	return (
		<ul aria-label={t("Uploading", "جارٍ الرفع")} className="flex flex-wrap gap-2">
			{items.map((item) => (
				<li key={item.url} className="relative" title={item.name}>
					{/* eslint-disable-next-line @next/next/no-img-element -- local blob preview, not an optimizable URL */}
					<img src={item.url} alt="" width={size} height={size} className="rounded-md object-cover opacity-60" style={{ width: size, height: size }} />
					<span className="absolute inset-0 flex items-center justify-center text-[10px] font-semibold text-stone-800">{t("Uploading…", "جارٍ الرفع…")}</span>
				</li>
			))}
		</ul>
	);
}

/**
 * A file input styled as a button. Calls onPending with local previews as soon as files are
 * chosen (and with [] when done), then onUploaded with the new library items.
 */
export function UploadButton({
	onUploaded,
	onPending,
	multiple = true,
	label,
}: {
	onUploaded: (items: MediaItem[]) => void;
	onPending?: (items: PendingUpload[]) => void;
	multiple?: boolean;
	label?: string;
}) {
	const t = useT();
	const text = label ?? t("Upload photos", "رفع صور");
	const input = useRef<HTMLInputElement>(null);
	const [busy, setBusy] = useState(false);
	// Disabled until hydrated: a file picked before React attaches onChange would be silently lost.
	const hydrated = useSyncExternalStore(
		() => () => {},
		() => true,
		() => false,
	);
	const [error, setError] = useState<string | null>(null);

	async function onFiles(list: FileList | null) {
		if (!list?.length) return;
		const files = Array.from(list);
		const previews = files.map((file) => ({ name: file.name, url: URL.createObjectURL(file) }));
		setBusy(true);
		setError(null);
		onPending?.(previews);
		try {
			onUploaded(await uploadImages(files, t));
		} catch (e) {
			setError(e instanceof Error ? e.message : t("Upload failed.", "تعذّر الرفع."));
		} finally {
			setBusy(false);
			onPending?.([]);
			previews.forEach((p) => URL.revokeObjectURL(p.url));
			if (input.current) input.current.value = "";
		}
	}

	return (
		<div className="grid gap-1">
			<label className={cx("inline-flex min-h-9 cursor-pointer items-center justify-center rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm font-medium text-stone-800 hover:bg-stone-50", (busy || !hydrated) && "pointer-events-none opacity-50")}>
				{busy ? t("Uploading…", "جارٍ الرفع…") : text}
				<input
					ref={input}
					type="file"
					accept={ALLOWED_IMAGE_TYPES.join(",")}
					multiple={multiple}
					disabled={!hydrated || busy}
					className="sr-only"
					aria-label={text}
					onChange={(e) => onFiles(e.target.files)}
				/>
			</label>
			{error ? (
				<p role="alert" className="text-xs font-medium text-red-700">
					{error}
				</p>
			) : null}
		</div>
	);
}

/** Photos shown per step in the picker; "Show more" adds the next step. */
const PICKER_STEP = 60;

/**
 * Pick one or more photos from the library, or upload new ones. Without `library`, the list is
 * loaded when the picker opens, so pages do not carry the whole library just in case.
 */
export function ImagePicker({
	library,
	onPick,
	onClose,
	multiple = false,
	title,
	exclude = [],
}: {
	library?: MediaItem[];
	onPick: (paths: string[]) => void;
	onClose: () => void;
	multiple?: boolean;
	title?: string;
	exclude?: string[];
}) {
	const t = useT();
	const heading = title ?? t("Choose a photo", "اختر صورة");
	const [query, setQuery] = useState("");
	const [items, setItems] = useState<MediaItem[] | null>(library ?? null);
	const [loadError, setLoadError] = useState<string | null>(null);
	const [limit, setLimit] = useState(PICKER_STEP);
	const [selected, setSelected] = useState<string[]>([]);

	useEffect(() => {
		if (library) return;
		let live = true;
		listLibrary()
			.then((r) => {
				if (!live) return;
				if (r.ok) setItems((current) => [...(current ?? []), ...(r.data ?? [])]);
				else setLoadError(r.error);
			})
			.catch(() => live && setLoadError(t("Could not load the library.", "تعذّر تحميل المكتبة.")));
		return () => {
			live = false;
		};
		// Loaded once per opening.
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []);

	const matching = useMemo(() => {
		const q = query.trim().toLowerCase();
		return (items ?? [])
			.filter((m) => !exclude.includes(m.path) && !/\.(svg|ico)$/i.test(m.path))
			.filter((m) => !q || m.path.toLowerCase().includes(q))
			.sort((a, b) => Number(b.path.startsWith("uploads/")) - Number(a.path.startsWith("uploads/")) || a.path.localeCompare(b.path));
	}, [items, query, exclude]);
	const shown = matching.slice(0, limit);

	const toggle = (path: string) => {
		if (!multiple) return onPick([path]);
		setSelected((s) => (s.includes(path) ? s.filter((p) => p !== path) : [...s, path]));
	};

	return (
		<div role="dialog" aria-modal="true" aria-label={heading} className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
			<div className="flex max-h-[90vh] w-full max-w-4xl flex-col rounded-xl bg-white shadow-xl">
				<div className="flex flex-wrap items-center gap-3 border-b border-stone-200 p-4">
					<h2 className="me-auto text-lg font-semibold">{heading}</h2>
					<input
						type="search"
						value={query}
						onChange={(e) => {
							setQuery(e.target.value);
							setLimit(PICKER_STEP);
						}}
						placeholder={t("Search by file name", "بحث باسم الملف")}
						aria-label={t("Search photos", "بحث في الصور")}
						className="w-56 rounded-lg border border-stone-300 px-3 py-1.5 text-sm"
					/>
					<UploadButton
						multiple={multiple}
						onUploaded={(added) => {
							setItems((list) => [...added, ...(list ?? [])]);
							if (multiple) setSelected((s) => [...s, ...added.map((a) => a.path)]);
							else if (added[0]) onPick([added[0].path]);
						}}
					/>
					<Button onClick={onClose} variant="ghost" aria-label={t("Close", "إغلاق")}>
						✕
					</Button>
				</div>
				{items === null ? (
					<p role="status" className="p-4 text-sm text-stone-500">
						{loadError ?? t("Loading the library…", "جارٍ تحميل المكتبة…")}
					</p>
				) : null}
				<ul className="grid flex-1 grid-cols-3 gap-2 overflow-y-auto p-4 sm:grid-cols-5 md:grid-cols-6">
					{shown.map((m) => {
						const on = selected.includes(m.path);
						return (
							<li key={m.path}>
								<button
									type="button"
									onClick={() => toggle(m.path)}
									aria-pressed={multiple ? on : undefined}
									aria-label={t(`Choose ${m.path}`, `اختيار ${m.path}`)}
									className={cx("group grid w-full gap-1 rounded-lg p-1 text-start", on ? "bg-stone-900 text-white" : "hover:bg-stone-100")}
								>
									<Thumb path={m.path} size={120} className="!h-auto aspect-square !w-full" />
									<span className="truncate text-[11px]">{m.path}</span>
								</button>
							</li>
						);
					})}
					{matching.length > shown.length ? (
						<li className="col-span-full flex justify-center">
							<Button onClick={() => setLimit((n) => n + PICKER_STEP)}>
								{t(`Show more (${matching.length - shown.length} left)`, `عرض المزيد (متبقٍّ ${matching.length - shown.length})`)}
							</Button>
						</li>
					) : null}
				</ul>
				{multiple ? (
					<div className="flex items-center justify-end gap-3 border-t border-stone-200 p-4">
						<span className="text-sm text-stone-500">{t(`${selected.length} selected`, `المحدّد: ${selected.length}`)}</span>
						<Button variant="primary" disabled={!selected.length} onClick={() => onPick(selected)}>
							{selected.length ? t(`Add ${photosText(t, selected.length)}`, `إضافة ${photosText(t, selected.length, true)}`) : t("Add photos", "إضافة صور")}
						</Button>
					</div>
				) : null}
			</div>
		</div>
	);
}
