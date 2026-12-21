import { z } from "zod";
import { DISCIPLINES, TILE_SIZES } from "@/src/lib/content/types";
import type { Lang } from "./i18n";

/** Project id: the URL segment. Letters, digits, dash and underscore. */
export const projectIdSchema = z
	.string()
	.trim()
	.regex(/^[A-Za-z0-9_-]{1,64}$/, "Use 1 to 64 letters, digits, dashes or underscores, no spaces.");

/** Place key under projects.places.* */
export const placeKeySchema = z
	.string()
	.trim()
	.regex(/^[a-z][a-z0-9-]{0,39}$/, "Use lowercase letters, digits and dashes, starting with a letter.");

const text = (max: number) => z.string().max(max, `At most ${max} characters.`);
const required = (max: number) => text(max).trim().min(1, "Required.");

export const projectSchema = z.object({
	id: projectIdSchema,
	trade: z.enum(DISCIPLINES),
	place: z.union([placeKeySchema, z.literal("")]).transform((v) => (v === "" ? null : v)),
	published: z.boolean(),
	tile_size: z.enum(TILE_SIZES),
	name_en: required(200),
	name_ar: required(200),
	scope_en: text(300),
	scope_ar: text(300),
	details_en: text(5000),
	details_ar: text(5000),
	cover_alt_en: text(500),
	cover_alt_ar: text(500),
});
export type ProjectInput = z.input<typeof projectSchema>;
export type ProjectValues = z.output<typeof projectSchema>;

export const mediaPathSchema = z
	.string()
	.min(1)
	.max(512)
	.refine((p) => !p.startsWith("/") && !p.includes("..") && !p.includes("\\"), "Invalid file path.");

export const gallerySchema = z.object({
	projectId: projectIdSchema,
	paths: z.array(mediaPathSchema).max(200),
});

export const idListSchema = z.array(projectIdSchema).max(500);

export const gridSchema = z
	.array(z.object({ id: projectIdSchema, size: z.enum(TILE_SIZES) }))
	.max(500);

export const tradeSchema = z.object({
	key: z.enum(DISCIPLINES),
	color: z.string().regex(/^#[0-9A-Fa-f]{6}$/, "Use a hex colour like #2BD576."),
	hero_project_ids: z.array(projectIdSchema).max(12),
	hero_images: z.array(mediaPathSchema).max(12),
	name_en: required(80),
	name_ar: required(80),
	line_en: text(200),
	line_ar: text(200),
});
export type TradeInput = z.input<typeof tradeSchema>;

export const tradeOrderSchema = z
	.array(z.enum(DISCIPLINES))
	.length(DISCIPLINES.length)
	.refine((keys) => new Set(keys).size === keys.length, "Each trade once.");

/** A site text key: dotted segments of letters, digits, dash and underscore. */
export const textKeySchema = z
	.string()
	.regex(/^[A-Za-z0-9_-]+(\.[A-Za-z0-9_-]+)+$/, "Invalid text key.")
	.max(200);

export const textRowsSchema = z
	.array(z.object({ key: textKeySchema, en: text(20000), ar: text(20000) }))
	.min(1)
	.max(1000);

export const LEGAL_DOCS = ["privacy", "terms", "cookies"] as const;
export type LegalDoc = (typeof LEGAL_DOCS)[number];

const paragraphs = z.array(z.object({ en: text(20000), ar: text(20000) })).max(100);

export const legalSectionSchema = z.object({
	title: z.object({ en: required(300), ar: required(300) }),
	body: paragraphs,
	items: paragraphs,
	after: paragraphs,
});
export type LegalSection = z.infer<typeof legalSectionSchema>;

export const legalDocSchema = z.object({
	doc: z.enum(LEGAL_DOCS),
	sections: z.array(legalSectionSchema).max(60),
});

export const siteInfoSchema = z.object({
	name: required(200),
	brand: required(60),
	phoneDisplay: required(40),
	phone: z
		.string()
		.transform((v) => v.replace(/\D/g, ""))
		.pipe(z.string().min(8, "Enter the number with country code, e.g. 966504413053.").max(15)),
	email: z.email("Enter a valid email address.").max(254),
	mapUrl: z.url("Enter a full link starting with https://.").max(2000),
	social: text(100),
	licence: text(60),
});
export type SiteInfoInput = z.input<typeof siteInfoSchema>;

export const contactFormSettingsSchema = z.object({
	to: z
		.array(z.email("Each recipient must be a valid email address."))
		.min(1, "Add at least one recipient.")
		.max(10),
	from: required(200),
});

export const factoryPhotosSchema = z
	.array(z.object({ path: mediaPathSchema, alt_en: required(500), alt_ar: required(500) }))
	.length(4, "The factory page has exactly four photo slots.");

export const placesSchema = z
	.array(z.object({ key: placeKeySchema, en: required(80), ar: required(80) }))
	.max(100)
	.refine((rows) => new Set(rows.map((r) => r.key)).size === rows.length, "Each place key once.");

export const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif", "image/gif"] as const;
export const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;

export const mediaUploadSchema = z.object({
	path: mediaPathSchema.refine((p) => p.startsWith("uploads/"), "Uploads go under uploads/."),
	bytes: z.number().int().positive().max(MAX_UPLOAD_BYTES),
	sha256: z.string().regex(/^[0-9a-f]{64}$/),
	width: z.number().int().positive().max(20000),
	height: z.number().int().positive().max(20000),
});

/** Turns a file name into a safe storage path under uploads/. */
export function uploadPath(fileName: string, now: number = Date.now(), random: string = Math.random().toString(36).slice(2, 8)): string {
	const dot = fileName.lastIndexOf(".");
	const ext = (dot > 0 ? fileName.slice(dot + 1) : "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
	const base = (dot > 0 ? fileName.slice(0, dot) : fileName)
		.normalize("NFKD")
		.replace(/[^\w-]+/g, "-")
		.replace(/-+/g, "-")
		.replace(/^-|-$/g, "")
		.slice(0, 60) || "image";
	return `uploads/${now.toString(36)}-${random}-${base}.${ext}`;
}

/** Arabic for the validation messages written in this file and in manage/schemas.ts (keyed by the English). */
const ISSUE_AR: Record<string, string> = {
	"Required.": "مطلوب.",
	"Use 1 to 64 letters, digits, dashes or underscores, no spaces.": "استخدم من 1 إلى 64 حرفًا لاتينيًا أو رقمًا أو شرطة (- أو _)، دون مسافات.",
	"Use lowercase letters, digits and dashes, starting with a letter.": "استخدم أحرفًا لاتينية صغيرة وأرقامًا وشرطات، على أن يبدأ بحرف.",
	"Invalid file path.": "مسار الملف غير صالح.",
	"Use a hex colour like #2BD576.": "أدخل اللون بصيغة hex، مثل #2BD576.",
	"Each trade once.": "يجب أن يرد كل تخصص مرة واحدة فقط.",
	"Invalid text key.": "مفتاح النص غير صالح.",
	"Enter the number with country code, e.g. 966504413053.": "أدخل الرقم مع رمز الدولة، مثل 966504413053.",
	"Enter a valid email address.": "أدخل بريدًا إلكترونيًا صالحًا.",
	"Enter a full link starting with https://.": "أدخل رابطًا كاملًا يبدأ بـ https://.",
	"Each recipient must be a valid email address.": "أدخل بريدًا إلكترونيًا صالحًا لكل مستلم.",
	"Add at least one recipient.": "أضف مستلمًا واحدًا على الأقل.",
	"The factory page has exactly four photo slots.": "لصفحة المصنع أربع خانات للصور بالضبط.",
	"Each place key once.": "يجب أن يرد معرّف كل مكان مرة واحدة فقط.",
	"Uploads go under uploads/.": "تُحفظ الملفات المرفوعة في المجلد uploads/.",
	"Use at least 12 characters.": "استخدم 12 حرفًا على الأقل.",
	// manage/schemas.ts
	"Enter a number.": "أدخل رقمًا.",
	"Cannot be negative.": "يجب ألا تكون القيمة سالبة.",
	"Too large.": "القيمة كبيرة جدًا.",
	"Must be more than zero.": "يجب أن تكون القيمة أكبر من صفر.",
	"Use a date like 2026-12-21.": "أدخل التاريخ بصيغة 2026-12-21.",
	"Choose one.": "اختر خيارًا.",
	"The end date is before the start date.": "تاريخ الانتهاء يسبق تاريخ البدء.",
	"A quote that has been sent needs a price.": "عرض السعر المُرسَل يحتاج إلى سعر.",
	"Paid is more than the amount.": "المدفوع أكبر من المبلغ.",
	"Between 0.5 and 366 days.": "من 0.5 إلى 366 يومًا.",
};

/** "N things" with Arabic number agreement (N >= 3): 3–10 plural, 11–99 accusative singular, else singular. */
function countAr(n: number, one: string, few: string, many: string): string {
	const r = n % 100;
	if (r >= 3 && r <= 10) return `${n} ${few}`;
	if (r >= 11) return `${n} ${many}`;
	return `${n} ${one}`;
}

/** Parametrised messages, plus zod's own defaults (which only reach the form on tampered input). */
const ISSUE_AR_PATTERNS: Array<[RegExp, (m: RegExpMatchArray) => string]> = [
	[/^At most (\d+) characters\.$/, (m) => `الحد الأقصى ${countAr(Number(m[1]), "حرف", "أحرف", "حرفًا")}.`],
	[/^At most (\d+) items\.$/, (m) => `الحد الأقصى ${countAr(Number(m[1]), "بند", "بنود", "بندًا")}.`],
	[/^Must be at least (-?[\d.]+)\.$/, (m) => `يجب ألا تقل القيمة عن ${m[1]}.`],
	[/^Too big\b/, () => "تجاوزت القيمة الحد المسموح."],
	[/^Too small\b/, () => "القيمة أقل من الحد المسموح."],
	[/^Invalid\b/, () => "قيمة غير صالحة."],
];

/** A validation message in the panel's language; unknown messages stay in English. */
export function issueText(message: string, lang: Lang = "en"): string {
	if (lang === "en") return message;
	const known = ISSUE_AR[message];
	if (known) return known;
	for (const [re, ar] of ISSUE_AR_PATTERNS) {
		const m = message.match(re);
		if (m) return ar(m);
	}
	return message;
}

/** First zod issue message, for a form-level error, prefixed with the field's label (or its path). */
export function firstIssue(error: z.ZodError, lang: Lang = "en", fieldLabel?: (path: string) => string | undefined): string {
	const issue = error.issues[0];
	if (!issue) return lang === "ar" ? "البيانات المدخلة غير صالحة." : "Invalid input.";
	const path = issue.path?.length ? issue.path.join(".") : "";
	const label = path ? (fieldLabel?.(path) ?? path) : "";
	return `${label ? `${label}: ` : ""}${issueText(issue.message, lang)}`;
}
