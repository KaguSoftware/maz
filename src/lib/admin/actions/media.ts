"use server";

import { type ActionResult, asAdmin } from "@/src/lib/admin/auth";
import { loadMedia, loadMediaUsage } from "@/src/lib/admin/queries";
import { firstIssue, mediaPathSchema, mediaUploadSchema } from "@/src/lib/admin/schemas";
import { getLang, getT } from "@/src/lib/admin/i18n-server";
import { afterSave, check } from "./shared";

/** Records a file the browser has just uploaded to the media bucket. */
export async function registerMedia(input: unknown): Promise<ActionResult<{ path: string }>> {
	return asAdmin(async ({ db }) => {
		const [lang, t] = await Promise.all([getLang(), getT()]);
		const parsed = mediaUploadSchema.safeParse(input);
		if (!parsed.success) return { ok: false, error: firstIssue(parsed.error, lang) };
		const m = parsed.data;

		// The object must really be in the bucket.
		const folder = m.path.slice(0, m.path.lastIndexOf("/"));
		const name = m.path.slice(m.path.lastIndexOf("/") + 1);
		const { data: found } = await db.storage.from("media").list(folder, { search: name, limit: 1 });
		if (!found?.some((f) => f.name === name)) return { ok: false, error: t("The upload did not reach storage. Try again.", "لم يصل الملف المرفوع إلى التخزين. حاول مرة أخرى.") };

		check(await db.from("site_media").insert({ ...m, source: null }), "record upload");
		afterSave();
		return { ok: true, data: { path: m.path } };
	});
}

/** Deletes an uploaded file that nothing uses. Files from the published site are kept for good. */
export async function deleteMedia(path: string): Promise<ActionResult> {
	return asAdmin(async ({ db }) => {
		const t = await getT();
		const parsed = mediaPathSchema.safeParse(path);
		if (!parsed.success) return { ok: false, error: t("Unknown file.", "الملف غير معروف.") };

		const { data: media } = await db.from("site_media").select("path, source").eq("path", parsed.data).maybeSingle();
		if (!media) return { ok: false, error: t("This file is not in the library.", "هذا الملف غير موجود في مكتبة الوسائط.") };
		if (media.source) return { ok: false, error: t("Photos from the published site are kept and cannot be deleted.", "صور الموقع المنشور محفوظة دائمًا ولا يمكن حذفها.") };

		const usage = (await loadMediaUsage(db)).get(parsed.data);
		if (usage?.length) return { ok: false, error: t(`In use: ${usage.join(", ")}. Remove it there first.`, `الملف مستخدم في: ${usage.join("، ")}. أزله من هناك أولًا.`) };

		check(await db.storage.from("media").remove([parsed.data]), "delete file");
		check(await db.from("site_media").delete().eq("path", parsed.data), "delete record");
		afterSave();
		return { ok: true };
	});
}

/** The photo library for the picker, loaded when the picker opens (from the server cache). */
export async function listLibrary(): Promise<ActionResult<Array<{ path: string; width: number | null; height: number | null }>>> {
	return asAdmin(async ({ db }) => {
		const media = await loadMedia(db);
		return { ok: true, data: media.map(({ path, width, height }) => ({ path, width, height })) };
	});
}
