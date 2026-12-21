"use server";

import { revalidatePath, updateTag } from "next/cache";
import { MGMT_TAG } from "@/src/lib/admin/cache";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import { type ActionResult, getAdminDb, getAdminSession } from "@/src/lib/admin/auth";
import { firstIssue } from "@/src/lib/admin/schemas";
import { FIELDS, MANAGE_TABLES, type ManageTable, RECORD_NAME, recordText } from "@/src/lib/admin/manage/model";
import { type Bi, type Lang, pick, translator } from "@/src/lib/admin/i18n";
import { getLang } from "@/src/lib/admin/i18n-server";
import { MANAGE_SCHEMAS, recordId } from "@/src/lib/admin/manage/schemas";

/*
 * Each save is ONE database round trip: the admin check and the write run at the same time.
 * That is safe because every mgmt_* table is admin-only under row level security: a write by
 * anyone else changes nothing. What the save used to do in extra calls (pricing days worked,
 * moving a job along when a quote changes) is done by database triggers in the same statement.
 */

const tableSchema = z.enum(MANAGE_TABLES);

/**
 * After a write: expire the cached management reads (src/lib/admin/cache.ts), which also
 * re-renders the current page in the action's response, then re-render the management pages.
 * Route-group path, as revalidatePath requires with "layout".
 */
function afterManageSave() {
	updateTag(MGMT_TAG);
	revalidatePath("/admin/(panel)/manage", "layout");
}

type DbResult = { data: Array<{ id: number }> | null; error: { code?: string; message: string } | null };

/** Runs the write next to the admin check; turns every failure into a message for the form. */
async function asAdminWrite(table: ManageTable, lang: Lang, write: (db: SupabaseClient) => PromiseLike<DbResult>): Promise<ActionResult<{ id: number }>> {
	const t = translator(lang);
	try {
		const db = await getAdminDb();
		const [session, result] = await Promise.all([getAdminSession(), write(db)]);
		if (!session.user || !session.isAdmin) return { ok: false, error: t("Your session has ended. Sign in again.", "انتهت جلستك. سجّل الدخول مرة أخرى.") };
		if (result.error) return { ok: false, error: dbError(result.error, table, lang) };
		if (!result.data?.length) return { ok: false, error: recordText(table, lang).gone };
		afterManageSave();
		return { ok: true, data: { id: result.data[0].id } };
	} catch (error) {
		if (error && typeof error === "object" && "digest" in error) throw error;
		console.error("[admin] manage action failed:", error instanceof Error ? error.message : error);
		return { ok: false, error: t("Something went wrong. Nothing was saved.", "حدث خطأ، ولم يُحفظ شيء.") };
	}
}

export async function saveRecord(table: ManageTable, id: number | null, input: Record<string, unknown>): Promise<ActionResult<{ id: number }>> {
	const lang = await getLang();
	const tr = translator(lang);
	const t = tableSchema.safeParse(table);
	if (!t.success) return { ok: false, error: tr("Unknown record type.", "نوع السجل غير معروف.") };
	const rowId = id === null ? null : recordId.safeParse(id);
	if (rowId && !rowId.success) return { ok: false, error: tr("Unknown record.", "السجل غير معروف.") };
	const parsed = MANAGE_SCHEMAS[t.data].safeParse(input);
	if (!parsed.success) return { ok: false, error: firstIssue(parsed.error, lang, fieldLabel(t.data, lang)) };
	const values = parsed.data as Record<string, unknown>;

	return asAdminWrite(t.data, lang, (db) =>
		(rowId ? db.from(t.data).update(values).eq("id", rowId.data) : db.from(t.data).insert(values)).select("id") as PromiseLike<DbResult>,
	);
}

export async function deleteRecord(table: ManageTable, id: number): Promise<ActionResult<{ id: number }>> {
	const lang = await getLang();
	const t = tableSchema.safeParse(table);
	const rowId = recordId.safeParse(id);
	if (!t.success || !rowId.success) return { ok: false, error: translator(lang)("Unknown record.", "السجل غير معروف.") };
	return asAdminWrite(t.data, lang, (db) => db.from(t.data).delete().eq("id", rowId.data).select("id") as PromiseLike<DbResult>);
}

/** Form label for a zod issue path: "rate", or "items.2.qty" → "Priced items, item 3". */
function fieldLabel(table: ManageTable, lang: Lang) {
	return (path: string): string | undefined => {
		const [name, row] = path.split(".");
		const field = FIELDS[table].find((f) => f.name === name);
		if (!field) return undefined;
		const label = pick(lang, field.label);
		return row && /^\d+$/.test(row) ? `${label}, ${translator(lang)("item", "البند")} ${Number(row) + 1}` : label;
	};
}

/** What still points at a record, for "This client still has jobs" (Arabic: "…مرتبطًا بمشاريع"). */
const BLOCKERS: Partial<Record<ManageTable, Bi>> = {
	mgmt_jobs: { en: "payments received, expenses or work entries", ar: "بدفعات مستلمة أو مصروفات أو سجلات عمل" },
	mgmt_clients: { en: "jobs", ar: "بمشاريع" },
	mgmt_workers: { en: "work entries or wage payments", ar: "بسجلات عمل أو دفعات أجور" },
	mgmt_suppliers: { en: "expenses", ar: "بمصروفات" },
};

/** Arabic for the messages the database triggers raise (after "mgmt: "). Unknown ones stay in English. */
const DB_MESSAGE_AR: Record<string, string> = {
	"This worker no longer exists.": "لم يعد هذا العامل موجودًا.",
	"This worker is paid a fixed price per job: enter what they earned.": "أجر هذا العامل مبلغ مقطوع لكل مشروع: أدخل المبلغ الذي استحقه.",
};

/** Turns database errors the admin can fix into plain sentences. */
function dbError(error: { code?: string; message: string }, table: ManageTable, lang: Lang): string {
	const t = translator(lang);
	const { en: name, ar } = RECORD_NAME[table];
	if (error.code === "23503") {
		const blockers = BLOCKERS[table];
		if (!blockers) return t("The linked record no longer exists. Reload the page and try again.", "السجل المرتبط لم يعد موجودًا. أعد تحميل الصفحة وحاول مرة أخرى.");
		return t(
			`This ${name} still has ${blockers.en}. Delete or move those first.`,
			`${ar.fem ? "لا تزال هذه" : "لا يزال هذا"} ${ar.the} ${ar.fem ? "مرتبطة" : "مرتبطًا"} ${blockers.ar}. احذفها أو انقلها أولًا.`,
		);
	}
	if (error.code === "23514") return t(`Some values are out of range for a ${name}. Check the amounts and dates.`, "بعض القيم خارج النطاق المسموح. راجع المبالغ والتواريخ.");
	// Messages written for the admin by the database triggers.
	if (error.code === "P0001" && error.message.startsWith("mgmt: ")) {
		const message = error.message.slice("mgmt: ".length);
		return lang === "ar" ? (DB_MESSAGE_AR[message] ?? message) : message;
	}
	console.error(`[admin] ${table}:`, error.message);
	return t("Something went wrong. Nothing was saved.", "حدث خطأ، ولم يُحفظ شيء.");
}
