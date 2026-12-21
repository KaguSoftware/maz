"use server";

import { type ActionResult, asAdmin } from "@/src/lib/admin/auth";
import {
	type LegalSection,
	type TradeInput,
	contactFormSettingsSchema,
	factoryPhotosSchema,
	firstIssue,
	legalDocSchema,
	mediaPathSchema,
	placesSchema,
	siteInfoSchema,
	textRowsSchema,
	tradeOrderSchema,
	tradeSchema,
} from "@/src/lib/admin/schemas";
import { legalRows, legalPrefix } from "@/src/lib/admin/legal";
import { getLang, getT } from "@/src/lib/admin/i18n-server";
import { afterSave, check } from "./shared";

// ---------- site text ----------

export async function saveText(rows: Array<{ key: string; en: string; ar: string }>): Promise<ActionResult<{ saved: number }>> {
	return asAdmin(async ({ db }) => {
		const [lang, t] = await Promise.all([getLang(), getT()]);
		const parsed = textRowsSchema.safeParse(rows);
		if (!parsed.success) return { ok: false, error: firstIssue(parsed.error, lang) };

		// Only existing keys: the design decides which texts exist.
		const keys = parsed.data.map((r) => r.key);
		const { data: existing } = check(await db.from("site_text").select("key").in("key", keys), "read text");
		const known = new Set((existing ?? []).map((r) => r.key));
		const unknown = keys.filter((k) => !known.has(k));
		if (unknown.length) return { ok: false, error: t(`Unknown text: ${unknown.slice(0, 3).join(", ")}`, `نصوص غير معروفة: ${unknown.slice(0, 3).join("، ")}`) };

		check(
			await db.from("site_text").upsert(parsed.data.map((r) => ({ ...r, source: "edited" }))),
			"save text",
		);
		afterSave();
		return { ok: true, data: { saved: parsed.data.length } };
	});
}

// ---------- legal ----------

export async function saveLegal(input: { doc: string; sections: LegalSection[] }): Promise<ActionResult> {
	return asAdmin(async ({ db }) => {
		const lang = await getLang();
		const parsed = legalDocSchema.safeParse(input);
		if (!parsed.success) return { ok: false, error: firstIssue(parsed.error, lang) };
		const { doc, sections } = parsed.data;
		check(
			await db.rpc("replace_translations", { p_prefix: legalPrefix(doc), p_rows: legalRows(doc, sections) }),
			"save legal sections",
		);
		afterSave();
		return { ok: true };
	});
}

// ---------- trades ----------

export async function saveTrade(input: TradeInput): Promise<ActionResult> {
	return asAdmin(async ({ db }) => {
		const [lang, t] = await Promise.all([getLang(), getT()]);
		const parsed = tradeSchema.safeParse(input);
		if (!parsed.success) return { ok: false, error: firstIssue(parsed.error, lang) };
		const trade = parsed.data;

		const { data: projects } = check(
			await db.from("site_projects").select("id, trade").in("id", trade.hero_project_ids.length ? trade.hero_project_ids : [""]),
			"read projects",
		);
		const wrong = trade.hero_project_ids.filter((id) => !projects?.some((p) => p.id === id && p.trade === trade.key));
		if (wrong.length) return { ok: false, error: t(`Hero projects must belong to this trade: ${wrong.join(", ")}`, `يجب أن تنتمي مشاريع الواجهة الرئيسية إلى هذا التخصص: ${wrong.join("، ")}`) };

		let heroImages: string[] | null = null;
		if (trade.hero_images.length) {
			if (trade.hero_project_ids.length !== 1) {
				return { ok: false, error: t("Hero photos can only be picked when the trade has exactly one hero project.", "لا يمكن اختيار صور الواجهة إلا إذا كان للتخصص مشروع واحد فقط في الواجهة الرئيسية.") };
			}
			const { data: gallery } = check(
				await db.from("site_project_images").select("path").eq("project_id", trade.hero_project_ids[0]),
				"read gallery",
			);
			const own = new Set((gallery ?? []).map((g) => g.path));
			if (trade.hero_images.some((p) => !own.has(p))) {
				return { ok: false, error: t("Hero photos must come from the hero project's gallery.", "يجب أن تكون صور الواجهة من معرض صور مشروع الواجهة.") };
			}
			heroImages = trade.hero_images;
		}

		check(
			await db
				.from("site_trades")
				.update({ color: trade.color.toUpperCase(), hero_project_ids: trade.hero_project_ids, hero_images: heroImages })
				.eq("key", trade.key),
			"save trade",
		);
		check(
			await db.from("site_text").upsert([
				{ key: `common.trades.${trade.key}.name`, en: trade.name_en, ar: trade.name_ar, source: "edited" },
				{ key: `common.trades.${trade.key}.line`, en: trade.line_en, ar: trade.line_ar, source: "edited" },
			]),
			"save trade text",
		);
		afterSave();
		return { ok: true };
	});
}

export async function saveTradeOrder(keys: string[]): Promise<ActionResult> {
	return asAdmin(async ({ db }) => {
		const lang = await getLang();
		const parsed = tradeOrderSchema.safeParse(keys);
		if (!parsed.success) return { ok: false, error: firstIssue(parsed.error, lang) };
		const results = await Promise.all(
			parsed.data.map((key, i) => db.from("site_trades").update({ position: i + 1 }).eq("key", key)),
		);
		results.forEach((r) => check(r, "save trade order"));
		afterSave();
		return { ok: true };
	});
}

// ---------- settings ----------

async function upsertConfig(
	db: Parameters<Parameters<typeof asAdmin>[0]>[0]["db"],
	key: string,
	value: unknown,
	isPublic: boolean,
) {
	check(await db.from("site_config").upsert({ key, value, is_public: isPublic }), `save ${key}`);
}

export async function saveSiteInfo(input: unknown): Promise<ActionResult> {
	return asAdmin(async ({ db }) => {
		const lang = await getLang();
		const parsed = siteInfoSchema.safeParse(input);
		if (!parsed.success) return { ok: false, error: firstIssue(parsed.error, lang) };
		await upsertConfig(db, "site", parsed.data, true);
		afterSave();
		return { ok: true };
	});
}

export async function saveContactFormSettings(input: unknown): Promise<ActionResult> {
	return asAdmin(async ({ db }) => {
		const lang = await getLang();
		const parsed = contactFormSettingsSchema.safeParse(input);
		if (!parsed.success) return { ok: false, error: firstIssue(parsed.error, lang) };
		await upsertConfig(db, "contactForm", parsed.data, false);
		afterSave();
		return { ok: true };
	});
}

export async function savePortrait(path: string): Promise<ActionResult> {
	return asAdmin(async ({ db }) => {
		const t = await getT();
		const parsed = mediaPathSchema.safeParse(path);
		if (!parsed.success) return { ok: false, error: t("Pick a photo.", "اختر صورة.") };
		const { data: media } = await db.from("site_media").select("path").eq("path", parsed.data).maybeSingle();
		if (!media) return { ok: false, error: t("That photo is not in the media library.", "هذه الصورة غير موجودة في مكتبة الوسائط.") };
		await upsertConfig(db, "portrait", parsed.data, true);
		afterSave();
		return { ok: true };
	});
}

export async function saveFactoryPhotos(rows: unknown): Promise<ActionResult> {
	return asAdmin(async ({ db }) => {
		const lang = await getLang();
		const parsed = factoryPhotosSchema.safeParse(rows);
		if (!parsed.success) return { ok: false, error: firstIssue(parsed.error, lang) };
		check(await db.rpc("set_factory_photos", { p_photos: parsed.data }), "save factory photos");
		afterSave();
		return { ok: true };
	});
}

export async function savePlaces(rows: unknown): Promise<ActionResult> {
	return asAdmin(async ({ db }) => {
		const [lang, t] = await Promise.all([getLang(), getT()]);
		const parsed = placesSchema.safeParse(rows);
		if (!parsed.success) return { ok: false, error: firstIssue(parsed.error, lang) };
		const keys = new Set(parsed.data.map((r) => r.key));
		const { data: inUse } = check(await db.from("site_projects").select("id, place").not("place", "is", null), "read projects");
		const orphans = (inUse ?? []).filter((p) => !keys.has(p.place));
		if (orphans.length) {
			return {
				ok: false,
				error: t(
					`These projects use a place you removed: ${orphans.map((p) => `${p.id} (${p.place})`).join(", ")}`,
					`تستخدم هذه المشاريع مكانًا حذفته: ${orphans.map((p) => `${p.id} (${p.place})`).join("، ")}`,
				),
			};
		}
		check(
			await db.rpc("replace_translations", {
				p_prefix: "projects.places.",
				p_rows: parsed.data.map((r) => ({ key: `projects.places.${r.key}`, en: r.en, ar: r.ar })),
			}),
			"save places",
		);
		afterSave();
		return { ok: true };
	});
}

