/**
 * Management: the contracting business behind the site. Shared by server pages, server actions and
 * client editors, so everything here is plain data (no functions in the field definitions).
 */

import type { Bi, Lang } from "../i18n";

export const CURRENCY = "SAR";
/** How the currency reads in each language. */
export const CURRENCY_LABEL: Bi = { en: "SAR", ar: "ر.س" };

export const MANAGE_TABLES = [
	"mgmt_clients",
	"mgmt_suppliers",
	"mgmt_workers",
	"mgmt_jobs",
	"mgmt_quotes",
	"mgmt_job_events",
	"mgmt_variations",
	"mgmt_milestones",
	"mgmt_receipts",
	"mgmt_materials",
	"mgmt_expenses",
	"mgmt_work_logs",
	"mgmt_worker_payments",
] as const;
export type ManageTable = (typeof MANAGE_TABLES)[number];

type Options = ReadonlyArray<{ value: string; label: Bi }>;
const options = <T extends Record<string, Bi>>(labels: T) =>
	Object.entries(labels).map(([value, label]) => ({ value, label })) as Options;

/** A label map in one language: { lead: "Lead", ... } or { lead: "عميل محتمل", ... }. */
export const labelsIn = (labels: Record<string, Bi>, lang: Lang): Record<string, string> =>
	Object.fromEntries(Object.entries(labels).map(([k, v]) => [k, v[lang]]));

export const JOB_STATUS = {
	lead: { en: "Lead", ar: "عميل محتمل" },
	quoted: { en: "Price sent", ar: "أُرسل السعر" },
	negotiating: { en: "Negotiating", ar: "قيد التفاوض" },
	won: { en: "Won, not started", ar: "تمت الترسية ولم يبدأ" },
	in_progress: { en: "In progress", ar: "قيد التنفيذ" },
	completed: { en: "Completed", ar: "مكتمل" },
	lost: { en: "Lost", ar: "لم يُرسَ علينا" },
	cancelled: { en: "Cancelled", ar: "ملغى" },
} as const satisfies Record<string, Bi>;
export type JobStatus = keyof typeof JOB_STATUS;
export const JOB_STATUSES = Object.keys(JOB_STATUS) as JobStatus[];
/** Still being won. */
export const PIPELINE_STATUSES: readonly JobStatus[] = ["lead", "quoted", "negotiating"];
/** Signed: money is owed on these. */
export const CONTRACTED_STATUSES: readonly JobStatus[] = ["won", "in_progress", "completed"];

export const QUOTE_STATUS = {
	draft: { en: "Draft", ar: "مسودة" },
	sent: { en: "Sent", ar: "مُرسَل" },
	negotiating: { en: "Negotiating", ar: "قيد التفاوض" },
	accepted: { en: "Accepted", ar: "مقبول" },
	rejected: { en: "Rejected", ar: "مرفوض" },
	superseded: { en: "Replaced by a newer price", ar: "استُبدل بسعر أحدث" },
} as const satisfies Record<string, Bi>;
export type QuoteStatus = keyof typeof QUOTE_STATUS;
export const OPEN_QUOTE_STATUSES: readonly QuoteStatus[] = ["sent", "negotiating"];

export const EVENT_KIND = {
	call: { en: "Call", ar: "مكالمة" },
	meeting: { en: "Meeting", ar: "اجتماع" },
	site_visit: { en: "Site visit", ar: "زيارة موقع" },
	message: { en: "Message", ar: "رسالة" },
	offer: { en: "Offer / counter-offer", ar: "عرض / عرض مقابل" },
	note: { en: "Note", ar: "ملاحظة" },
} as const satisfies Record<string, Bi>;

export const VARIATION_STATUS = {
	pending: { en: "Pending", ar: "بانتظار الموافقة" },
	approved: { en: "Approved", ar: "معتمد" },
	rejected: { en: "Rejected", ar: "مرفوض" },
} as const satisfies Record<string, Bi>;

export const PAY_METHOD = {
	bank_transfer: { en: "Bank transfer", ar: "تحويل بنكي" },
	cash: { en: "Cash", ar: "نقدًا" },
	cheque: { en: "Cheque", ar: "شيك" },
	other: { en: "Other", ar: "أخرى" },
} as const satisfies Record<string, Bi>;

export const SUPPLIER_KIND = {
	supplier: { en: "Materials supplier", ar: "مورد مواد" },
	subcontractor: { en: "Subcontractor", ar: "مقاول باطن" },
	equipment: { en: "Equipment hire", ar: "تأجير معدات" },
	services: { en: "Services", ar: "خدمات" },
} as const satisfies Record<string, Bi>;

export const EXPENSE_CATEGORY = {
	materials: { en: "Materials", ar: "مواد" },
	subcontractor: { en: "Subcontractor", ar: "مقاول باطن" },
	equipment: { en: "Equipment hire", ar: "تأجير معدات" },
	transport: { en: "Transport", ar: "نقل" },
	permits: { en: "Permits & fees", ar: "تصاريح ورسوم" },
	other: { en: "Other", ar: "أخرى" },
} as const satisfies Record<string, Bi>;

export const PAY_BASIS = {
	daily: { en: "Per day", ar: "باليوم" },
	monthly: { en: "Per month", ar: "بالشهر" },
	fixed: { en: "Fixed per job", ar: "مبلغ مقطوع لكل مشروع" },
} as const satisfies Record<string, Bi>;

/** A priced line on a quote. */
export interface QuoteItem {
	description: string;
	unit: string;
	qty: number | string;
	rate: number | string;
}

export type FieldType = "text" | "textarea" | "money" | "number" | "date" | "select" | "checkbox" | "items";

export interface FieldDef {
	name: string;
	label: Bi;
	type: FieldType;
	/** Fixed choices; reference fields (client_id, job_id...) get theirs from the page. */
	options?: Options;
	required?: boolean;
	hint?: Bi;
	/** Spans the full form width. */
	wide?: boolean;
	/** Starting value for a new record. "today" means the current date. */
	initial?: string | boolean;
	/** Reference field that may be left empty, shown as this label. */
	emptyLabel?: Bi;
}

const L = (en: string, ar: string): Bi => ({ en, ar });
const NAME = L("Name", "الاسم");
const NOTES = L("Notes", "ملاحظات");
const PHONE_WA = L("Phone / WhatsApp", "الجوال / واتساب");
const EMAIL = L("Email", "البريد الإلكتروني");
const JOB = L("Job", "المشروع");
const DATE = L("Date", "التاريخ");
const AMOUNT = L("Amount", "المبلغ");
const STATUS = L("Status", "الحالة");
const METHOD = L("Method", "طريقة الدفع");

export const FIELDS: Record<ManageTable, FieldDef[]> = {
	mgmt_clients: [
		{ name: "name", label: NAME, type: "text", required: true },
		{ name: "company", label: L("Company", "الشركة"), type: "text" },
		{ name: "phone", label: PHONE_WA, type: "text" },
		{ name: "email", label: EMAIL, type: "text" },
		{ name: "notes", label: NOTES, type: "textarea", wide: true },
	],
	mgmt_suppliers: [
		{ name: "name", label: NAME, type: "text", required: true },
		{ name: "kind", label: L("Type", "النوع"), type: "select", options: options(SUPPLIER_KIND), initial: "supplier" },
		{ name: "supplies", label: L("Supplies / does", "ما يورّده أو ينفّذه"), type: "text", hint: L("e.g. Riyadh limestone, excavation, crane hire", "مثل: حجر الرياض الجيري، أعمال الحفر، تأجير رافعة") },
		{ name: "contact_person", label: L("Contact person", "مسؤول التواصل"), type: "text" },
		{ name: "phone", label: PHONE_WA, type: "text" },
		{ name: "email", label: EMAIL, type: "text" },
		{ name: "notes", label: NOTES, type: "textarea", wide: true },
	],
	mgmt_workers: [
		{ name: "name", label: NAME, type: "text", required: true },
		{ name: "role", label: L("Role", "المهنة"), type: "text", hint: L("Mason, labourer, foreman, driver…", "بنّاء، عامل، مراقب، سائق…") },
		{ name: "phone", label: L("Phone", "الجوال"), type: "text" },
		{ name: "pay_basis", label: L("Paid", "طريقة الأجر"), type: "select", options: options(PAY_BASIS), initial: "daily" },
		{ name: "rate", label: L("Rate", "الأجر"), type: "money", hint: L("Per day, per month or per job, as chosen above. Used to price days worked.", "باليوم أو بالشهر أو لكل مشروع، حسب اختيارك أعلاه. يُحسب به أجر أيام العمل.") },
		{ name: "active", label: L("Currently working with me", "يعمل معي حاليًا"), type: "checkbox", initial: true },
		{ name: "notes", label: NOTES, type: "textarea", wide: true },
	],
	mgmt_jobs: [
		{ name: "title", label: JOB, type: "text", required: true, hint: L("e.g. Villa renovation, Al Nafl", "مثل: تجديد فيلا، حي النفل") },
		{ name: "code", label: L("Reference", "الرمز"), type: "text", hint: L("Your own code, e.g. J-26-04", "رمزك الخاص، مثل J-26-04") },
		{ name: "client_id", label: L("Client", "العميل"), type: "select", emptyLabel: L("No client yet", "لا عميل بعد") },
		{ name: "location", label: L("Site location", "موقع العمل"), type: "text" },
		{ name: "status", label: L("Stage", "المرحلة"), type: "select", options: options(JOB_STATUS), initial: "lead" },
		{ name: "contract_value", label: L("Agreed contract price", "قيمة العقد المتفق عليها"), type: "money", hint: L("Leave empty until agreed. An accepted quote fills it in.", "اتركه فارغًا حتى يُتفق عليه. يُعبَّأ تلقائيًا عند قبول عرض السعر.") },
		{ name: "start_date", label: L("Start date", "تاريخ البدء"), type: "date" },
		{ name: "end_date", label: L("End date (planned or actual)", "تاريخ الانتهاء (المخطط أو الفعلي)"), type: "date" },
		{ name: "notes", label: NOTES, type: "textarea", wide: true },
	],
	mgmt_quotes: [
		{ name: "job_id", label: JOB, type: "select", required: true },
		{ name: "ref", label: L("Quote number", "رقم العرض"), type: "text", hint: L("e.g. Q-26-011 rev 2", "مثل: Q-26-011 rev 2") },
		{ name: "status", label: STATUS, type: "select", options: options(QUOTE_STATUS), initial: "draft" },
		{ name: "sent_on", label: L("Sent on", "تاريخ الإرسال"), type: "date" },
		{ name: "valid_until", label: L("Valid until", "صالح حتى"), type: "date" },
		{ name: "items", label: L("Priced items", "البنود المسعّرة"), type: "items", wide: true },
		{ name: "amount", label: L("Total", "الإجمالي"), type: "money", hint: L("Calculated from the items when there are any.", "يُحسب من البنود إن وُجدت.") },
		{ name: "notes", label: L("Terms and notes", "الشروط والملاحظات"), type: "textarea", wide: true, hint: L("Printed on the quote: exclusions, payment terms, validity.", "تُطبع على العرض: الاستثناءات وشروط الدفع ومدة الصلاحية.") },
	],
	mgmt_job_events: [
		{ name: "job_id", label: JOB, type: "select", required: true },
		{ name: "happened_on", label: DATE, type: "date", initial: "today", required: true },
		{ name: "kind", label: L("Type", "النوع"), type: "select", options: options(EVENT_KIND), initial: "note" },
		{ name: "summary", label: L("What happened", "ما الذي حدث"), type: "textarea", required: true, wide: true, hint: L("e.g. Client asked for 8% off; offered 4% if paid 40% upfront.", "مثل: طلب العميل خصم 8%، فعرضتُ 4% إن دفع 40% مقدمًا.") },
	],
	mgmt_variations: [
		{ name: "job_id", label: JOB, type: "select", required: true },
		{ name: "raised_on", label: DATE, type: "date", initial: "today", required: true },
		{ name: "description", label: L("Change", "التغيير"), type: "text", required: true, wide: true },
		{ name: "amount", label: AMOUNT, type: "money", required: true, hint: L("Negative for work removed from the contract.", "بالسالب للأعمال المحذوفة من العقد.") },
		{ name: "status", label: STATUS, type: "select", options: options(VARIATION_STATUS), initial: "pending" },
	],
	mgmt_milestones: [
		{ name: "job_id", label: JOB, type: "select", required: true },
		{ name: "label", label: L("Payment", "الدفعة"), type: "text", required: true, hint: L("e.g. Advance 30%, On completion of paving, Retention", "مثل: دفعة مقدمة 30%، عند إنهاء التبليط، المبلغ المحتجز") },
		{ name: "amount", label: AMOUNT, type: "money", required: true },
		{ name: "due_on", label: L("Due on", "تاريخ الاستحقاق"), type: "date" },
	],
	mgmt_receipts: [
		{ name: "job_id", label: JOB, type: "select", required: true },
		{ name: "received_on", label: L("Received on", "تاريخ الاستلام"), type: "date", initial: "today", required: true },
		{ name: "amount", label: AMOUNT, type: "money", required: true },
		{ name: "method", label: METHOD, type: "select", options: options(PAY_METHOD), initial: "bank_transfer" },
		{ name: "reference", label: L("Reference", "المرجع"), type: "text", hint: L("Transfer or cheque number", "رقم الحوالة أو الشيك") },
		{ name: "notes", label: NOTES, type: "textarea", wide: true },
	],
	mgmt_materials: [
		{ name: "name", label: L("Material", "المادة"), type: "text", required: true, hint: L("e.g. Riyadh limestone 3 cm, honed", "مثل: حجر الرياض الجيري 3 سم، مطفي") },
		{ name: "category", label: L("Category", "الفئة"), type: "text", hint: L("Stone, cement, steel, tiles…", "حجر، إسمنت، حديد، بلاط…") },
		{ name: "unit", label: L("Unit", "الوحدة"), type: "text", initial: "m²", required: true },
		{ name: "unit_price", label: L("Price per unit", "سعر الوحدة"), type: "money", required: true },
		{ name: "supplier_id", label: L("Supplier", "المورد"), type: "select", emptyLabel: L("Not set", "غير محدد") },
		{ name: "priced_on", label: L("Price checked on", "تاريخ التحقق من السعر"), type: "date", initial: "today" },
		{ name: "notes", label: NOTES, type: "textarea", wide: true },
	],
	mgmt_expenses: [
		{ name: "spent_on", label: DATE, type: "date", initial: "today", required: true },
		{ name: "job_id", label: JOB, type: "select", emptyLabel: L("General overhead (no job)", "مصاريف عامة (بلا مشروع)") },
		{ name: "category", label: L("Category", "الفئة"), type: "select", options: options(EXPENSE_CATEGORY), initial: "materials" },
		{ name: "supplier_id", label: L("Supplier / vendor", "المورد / البائع"), type: "select", emptyLabel: L("None", "لا يوجد") },
		{ name: "description", label: L("What for", "البيان"), type: "text", required: true, wide: true, hint: L("e.g. 120 m² limestone 3 cm, 2 days excavator", "مثل: 120 م² حجر جيري 3 سم، حفّارة ليومين") },
		{ name: "amount", label: AMOUNT, type: "money", required: true },
		{ name: "paid", label: L("Paid so far", "المدفوع حتى الآن"), type: "money", hint: L("Less than the amount = still owed to the supplier.", "إن كان أقل من المبلغ فالباقي دَين للمورد.") },
		{ name: "due_on", label: L("Payment due on", "تاريخ استحقاق الدفع"), type: "date" },
		{ name: "notes", label: NOTES, type: "textarea", wide: true },
	],
	mgmt_work_logs: [
		{ name: "worker_id", label: L("Worker", "العامل"), type: "select", required: true },
		{ name: "job_id", label: JOB, type: "select", emptyLabel: L("No job", "بلا مشروع") },
		{ name: "worked_on", label: DATE, type: "date", initial: "today", required: true },
		{ name: "days", label: L("Days", "الأيام"), type: "number", initial: "1", required: true, hint: L("0.5 for half a day. For a week, enter 6 with the first day's date.", "0.5 لنصف يوم. وللأسبوع أدخل 6 بتاريخ اليوم الأول.") },
		{ name: "amount", label: L("Earned", "المستحق"), type: "money", hint: L("Leave empty: days × the worker's rate.", "اتركه فارغًا ليُحسب: الأيام × أجر العامل.") },
		{ name: "notes", label: NOTES, type: "text", wide: true },
	],
	mgmt_worker_payments: [
		{ name: "worker_id", label: L("Worker", "العامل"), type: "select", required: true },
		{ name: "paid_on", label: L("Paid on", "تاريخ الدفع"), type: "date", initial: "today", required: true },
		{ name: "amount", label: AMOUNT, type: "money", required: true },
		{ name: "method", label: METHOD, type: "select", options: options(PAY_METHOD), initial: "cash" },
		{ name: "notes", label: NOTES, type: "text", wide: true, hint: L("e.g. Advance, wages 1–15 Dec", "مثل: سلفة، أجور 1–15 ديسمبر") },
	],
};

/** How one record is named: English singular, and the Arabic forms the panel needs. */
interface RecordName {
	en: string;
	ar: {
		/** Indefinite: إضافة عميل */
		one: string;
		/** Definite: تعديل العميل */
		the: string;
		/** Feminine (agreement: جديدة، أُضيفت، هذه). */
		fem: boolean;
		/** Empty list. */
		none: string;
		/** Plural, for "search …". */
		many: string;
	};
}

const RN = (en: string, one: string, the: string, fem: boolean, many: string, none: string): RecordName => ({ en, ar: { one, the, fem, many, none } });

export const RECORD_NAME: Record<ManageTable, RecordName> = {
	mgmt_clients: RN("client", "عميل", "العميل", false, "العملاء", "لا يوجد عملاء بعد."),
	mgmt_suppliers: RN("supplier", "مورد", "المورد", false, "الموردين", "لا يوجد موردون بعد."),
	mgmt_workers: RN("worker", "عامل", "العامل", false, "العمال", "لا يوجد عمال بعد."),
	mgmt_jobs: RN("job", "مشروع", "المشروع", false, "المشاريع", "لا توجد مشاريع بعد."),
	mgmt_quotes: RN("quote", "عرض سعر", "عرض السعر", false, "عروض الأسعار", "لا توجد عروض أسعار بعد."),
	mgmt_job_events: RN("log entry", "قيد في السجل", "القيد", false, "السجل", "لا توجد قيود في السجل بعد."),
	mgmt_variations: RN("variation", "أمر تغيير", "أمر التغيير", false, "أوامر التغيير", "لا توجد أوامر تغيير بعد."),
	mgmt_milestones: RN("scheduled payment", "دفعة مجدولة", "الدفعة المجدولة", true, "الدفعات المجدولة", "لا توجد دفعات مجدولة بعد."),
	mgmt_receipts: RN("payment", "دفعة", "الدفعة", true, "الدفعات", "لا توجد دفعات بعد."),
	mgmt_materials: RN("material", "مادة", "المادة", true, "المواد", "لا توجد مواد بعد."),
	mgmt_expenses: RN("expense", "مصروف", "المصروف", false, "المصروفات", "لا توجد مصروفات بعد."),
	mgmt_work_logs: RN("work entry", "سجل عمل", "سجل العمل", false, "سجلات العمل", "لا توجد سجلات عمل بعد."),
	mgmt_worker_payments: RN("wage payment", "دفعة أجر", "دفعة الأجر", true, "دفعات الأجور", "لا توجد دفعات أجور بعد."),
};

/** Ready-made phrases about one kind of record, in the panel's language. */
export function recordText(table: ManageTable, lang: Lang) {
	const { en, ar } = RECORD_NAME[table];
	const En = `${en[0].toUpperCase()}${en.slice(1)}`;
	if (lang === "en")
		return {
			add: `Add ${en}`,
			edit: `Edit ${en}`,
			new: `New ${en}`,
			added: `${En} added.`,
			confirmDelete: `Delete this ${en}?`,
			none: `No ${en}s yet.`,
			search: `Search ${en}s`,
			gone: `This ${en} no longer exists.`,
		};
	return {
		add: `إضافة ${ar.one}`,
		edit: `تعديل ${ar.the}`,
		new: `${ar.one} ${ar.fem ? "جديدة" : "جديد"}`,
		added: `${ar.fem ? "أُضيفت" : "أُضيف"} ${ar.the}.`,
		confirmDelete: `حذف ${ar.the}؟`,
		none: ar.none,
		search: `البحث في ${ar.many}`,
		gone: `لم ${ar.fem ? "تعد" : "يعد"} ${ar.the} موجود${ar.fem ? "ة" : "ًا"}.`,
	};
}

export function labelOf(labels: Record<string, Bi>, key: string | null | undefined, lang: Lang): string {
	return key ? (labels[key]?.[lang] ?? key) : "";
}

/** Today in Riyadh as YYYY-MM-DD. */
export function today(now: Date = new Date()): string {
	return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Riyadh" }).format(now);
}
