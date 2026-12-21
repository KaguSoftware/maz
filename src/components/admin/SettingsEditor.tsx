"use client";

import { useState } from "react";
import { changePassword } from "@/src/lib/admin/actions/auth";
import { saveContactFormSettings, saveFactoryPhotos, savePlaces, savePortrait, saveSiteInfo } from "@/src/lib/admin/actions/content";
import type { Bi } from "@/src/lib/admin/i18n";
import type { SiteInfo } from "@/src/lib/content/types";
import { useT } from "./i18n";
import { ImagePicker, Thumb } from "./media";
import { Bilingual, Button, Card, Field, OrderControls, SaveBar, move, same, useOptimisticBaseline, useSave } from "./ui";

const SLOT_NAMES: Bi[] = [
	{ en: "Large photo (top)", ar: "الصورة الكبيرة (في الأعلى)" },
	{ en: "Wall (beside the specs)", ar: "الجدار (بجانب المواصفات)" },
	{ en: "Yard (beside the header photo)", ar: "الساحة (بجانب صورة الترويسة)" },
	{ en: "Kerb (beside the specs)", ar: "الرصيف (بجانب المواصفات)" },
];

function SiteInfoCard({ initial }: { initial: SiteInfo }) {
	const t = useT();
	const [v, setV] = useState(initial);
	const save = useSave();
	const set = (key: keyof SiteInfo) => (value: string) => setV((s) => ({ ...s, [key]: value }));
	const [saved, markSaved] = useOptimisticBaseline(initial);
	return (
		<Card
			title={t("Contact details", "بيانات التواصل")}
			description={t("Shown in the menu, footer, contact page, CV and every WhatsApp button.", "تظهر في القائمة والتذييل وصفحة التواصل والسيرة الذاتية وكل زر واتساب.")}
		>
			<div className="grid gap-4 sm:grid-cols-2">
				<Field label={t("Full name", "الاسم الكامل")} value={v.name} onChange={set("name")} required />
				<Field label={t("Brand (logo text)", "العلامة (نص الشعار)")} value={v.brand} onChange={set("brand")} required />
				<Field label={t("Phone as shown", "رقم الهاتف كما يظهر")} value={v.phoneDisplay} onChange={set("phoneDisplay")} required dir="ltr" hint={t("For example +966 504 413 053", "مثال: \u2066+966 504 413 053\u2069")} />
				<Field
						label={t("Phone for links (with country code)", "رقم الهاتف للروابط (مع رمز الدولة)")}
						value={v.phone}
						onChange={set("phone")}
						required
						dir="ltr"
						hint={t("Digits only, e.g. 966504413053. Used for call and WhatsApp links.", "أرقام فقط، مثل 966504413053. يُستخدم في روابط الاتصال وواتساب.")}
					/>
				<Field label={t("Email", "البريد الإلكتروني")} type="email" value={v.email} onChange={set("email")} required dir="ltr" />
				<Field label={t("Google Maps link", "رابط خرائط Google")} type="url" value={v.mapUrl} onChange={set("mapUrl")} required dir="ltr" />
				<Field label={t("Social handle", "حساب التواصل الاجتماعي")} value={v.social} onChange={set("social")} dir="ltr" />
				<Field label={t("Licence number", "رقم الترخيص")} value={v.licence} onChange={set("licence")} />
			</div>
			<SaveBar
				label={t("Save contact details", "حفظ بيانات التواصل")}
				dirty={!same(v, saved)}
				state={save.state}
				pending={save.pending}
				onSave={() => save.run(() => saveSiteInfo(v), undefined, t("Saved.", "تم الحفظ."), () => markSaved(v))}
			/>
		</Card>
	);
}

function ContactFormCard({ initial }: { initial: { to: string[]; from: string } }) {
	const t = useT();
	const [to, setTo] = useState(initial.to.join(", "));
	const [from, setFrom] = useState(initial.from);
	const save = useSave();
	const recipients = to.split(/[,\s]+/).map((s) => s.trim()).filter(Boolean);
	const [saved, markSaved] = useOptimisticBaseline(initial);
	return (
		<Card
			title={t("Contact form", "نموذج التواصل")}
			description={t("Where messages from the contact form are sent. Private: never shown on the site.", "العنوان الذي تصل إليه رسائل نموذج التواصل. خاص، ولا يظهر في الموقع أبدًا.")}
		>
			<div className="grid gap-4 sm:grid-cols-2">
				<Field label={t("Send messages to", "إرسال الرسائل إلى")} value={to} onChange={setTo} dir="ltr" hint={t("One or more email addresses, separated by commas.", "عنوان بريد إلكتروني أو أكثر، تفصل بينها فواصل.")} />
				<Field
					label={t("Sender", "المُرسِل")}
					value={from}
					onChange={setFrom}
					dir="ltr"
					hint={t(
						"Must be a sender your Resend account may use, e.g. Contact Form <onboarding@resend.dev>.",
						"يجب أن يكون مُرسِلًا مسموحًا له في حسابك على Resend، مثل: \u2066Contact Form <onboarding@resend.dev>\u2069.",
					)}
				/>
			</div>
			<SaveBar
				label={t("Save contact form", "حفظ نموذج التواصل")}
				dirty={recipients.join() !== saved.to.join() || from !== saved.from}
				state={save.state}
				pending={save.pending}
				onSave={() => save.run(() => saveContactFormSettings({ to: recipients, from }), undefined, t("Saved.", "تم الحفظ."), () => markSaved({ to: recipients, from }))}
			/>
		</Card>
	);
}

function PortraitCard({ initial }: { initial: string }) {
	const t = useT();
	const [path, setPath] = useState(initial);
	const [picking, setPicking] = useState(false);
	const save = useSave();
	const [saved, markSaved] = useOptimisticBaseline(initial);
	return (
		<Card
			title={t("Portrait", "الصورة الشخصية")}
			description={t(
				"The photo on the home page and the About page. Its description is under Page text (home.who.portraitAlt, about.portraitAlt).",
				"الصورة في الصفحة الرئيسية وصفحة «عنّي». وصفها في «نصوص الصفحات» (home.who.portraitAlt، about.portraitAlt).",
			)}
		>
			<div className="flex flex-wrap items-center gap-4">
				<Thumb path={path} size={120} alt={t("Current portrait", "الصورة الشخصية الحالية")} />
				<Button onClick={() => setPicking(true)}>{t("Change portrait", "تغيير الصورة الشخصية")}</Button>
			</div>
			<SaveBar
				label={t("Save portrait", "حفظ الصورة الشخصية")}
				dirty={path !== saved}
				state={save.state}
				pending={save.pending}
				onSave={() => save.run(() => savePortrait(path), undefined, t("Saved.", "تم الحفظ."), () => markSaved(path))}
			/>
			{picking ? <ImagePicker title={t("Choose the portrait", "اختيار الصورة الشخصية")} onClose={() => setPicking(false)} onPick={([p]) => { setPath(p); setPicking(false); }} /> : null}
		</Card>
	);
}

type Slot = { path: string; alt_en: string; alt_ar: string };

function FactoryCard({ initial }: { initial: Slot[] }) {
	const t = useT();
	const [slots, setSlots] = useState(initial);
	const [picking, setPicking] = useState<number | null>(null);
	const save = useSave();
	const [saved, markSaved] = useOptimisticBaseline(initial);
	return (
		<Card
			title={t("Factory page photos", "صور صفحة المصنع")}
			description={t("Four photos in fixed places on the factory page. Each needs a description for screen readers.", "أربع صور في أماكن ثابتة في صفحة المصنع، ولكل صورة وصف لقارئات الشاشة.")}
		>
			<ol className="grid gap-4">
				{slots.map((slot, i) => (
					<li key={i} className="grid gap-3 rounded-lg border border-stone-100 p-3">
						<div className="flex flex-wrap items-center gap-3">
							<Thumb path={slot.path} size={80} />
							<div className="flex-1">
								<p className="text-sm font-medium">{t(SLOT_NAMES[i].en, SLOT_NAMES[i].ar)}</p>
								<p className="text-xs text-stone-500">{slot.path || t("No photo", "لا توجد صورة")}</p>
							</div>
							<Button onClick={() => setPicking(i)}>{t(`Change photo ${i + 1}`, `تغيير الصورة ${i + 1}`)}</Button>
						</div>
						<Bilingual
							label={t(`Photo ${i + 1} description`, `وصف الصورة ${i + 1}`)}
							value={{ en: slot.alt_en, ar: slot.alt_ar }}
							onChange={(p) => setSlots((s) => s.map((x, j) => (j === i ? { ...x, alt_en: p.en, alt_ar: p.ar } : x)))}
							multiline
							rows={2}
							required
						/>
					</li>
				))}
			</ol>
			<SaveBar
				label={t("Save factory photos", "حفظ صور المصنع")}
				dirty={!same(slots, saved)}
				state={save.state}
				pending={save.pending}
				onSave={() => save.run(() => saveFactoryPhotos(slots), undefined, t("Saved.", "تم الحفظ."), () => markSaved(slots))}
			/>
			{picking !== null ? (
				<ImagePicker
					title={t(`Choose: ${SLOT_NAMES[picking].en}`, `اختيار: ${SLOT_NAMES[picking].ar}`)}
					onClose={() => setPicking(null)}
					onPick={([p]) => {
						setSlots((s) => s.map((x, j) => (j === picking ? { ...x, path: p } : x)));
						setPicking(null);
					}}
				/>
			) : null}
		</Card>
	);
}

type PlaceRow = { key: string; en: string; ar: string };

function PlacesCard({ initial }: { initial: PlaceRow[] }) {
	const t = useT();
	const [rows, setRows] = useState(initial);
	const save = useSave();
	const [saved, markSaved] = useOptimisticBaseline(initial);
	return (
		<Card
			title={t("Places", "الأماكن")}
			description={t(
				"The places a project can show (e.g. Riyadh). The key is internal: lowercase letters, digits and dashes.",
				"الأماكن التي يمكن أن يعرضها المشروع (مثل الرياض). المعرّف داخلي: أحرف إنجليزية صغيرة وأرقام وشرطات.",
			)}
		>
			<ol className="grid gap-3">
				{rows.map((row, i) => (
					<li key={i} className="grid gap-2 rounded-lg border border-stone-100 p-3 sm:grid-cols-[10rem_1fr_1fr_auto] sm:items-end">
						<Field label={t(`Place ${i + 1} key`, `معرّف المكان ${i + 1}`)} value={row.key} onChange={(key) => setRows((r) => r.map((x, j) => (j === i ? { ...x, key } : x)))} dir="ltr" />
						<Field label={t(`Place ${i + 1} (English)`, `المكان ${i + 1} (بالإنجليزية)`)} value={row.en} onChange={(en) => setRows((r) => r.map((x, j) => (j === i ? { ...x, en } : x)))} dir="ltr" />
						<Field label={t(`Place ${i + 1} (Arabic)`, `المكان ${i + 1} (بالعربية)`)} value={row.ar} onChange={(ar) => setRows((r) => r.map((x, j) => (j === i ? { ...x, ar } : x)))} dir="rtl" />
						<OrderControls index={i} count={rows.length} label={t(`place ${i + 1}`, `المكان ${i + 1}`)} onMove={(d) => setRows((r) => move(r, i, d))} onRemove={() => setRows((r) => r.filter((_, j) => j !== i))} />
					</li>
				))}
			</ol>
			<div className="mt-3">
				<Button onClick={() => setRows((r) => [...r, { key: "", en: "", ar: "" }])}>{t("+ Add place", "+ إضافة مكان")}</Button>
			</div>
			<SaveBar
				label={t("Save places", "حفظ الأماكن")}
				dirty={!same(rows, saved)}
				state={save.state}
				pending={save.pending}
				onSave={() => save.run(() => savePlaces(rows), undefined, t("Saved.", "تم الحفظ."), () => markSaved(rows))}
			/>
		</Card>
	);
}

function PasswordCard() {
	const t = useT();
	const [password, setPassword] = useState("");
	const [confirm, setConfirm] = useState("");
	const save = useSave();
	return (
		<Card title={t("Your password", "كلمة المرور")} description={t("Change the password you sign in with.", "غيّر كلمة المرور التي تسجّل الدخول بها.")}>
			<div className="grid gap-4 sm:grid-cols-2">
				<Field label={t("New password", "كلمة المرور الجديدة")} type="password" value={password} onChange={setPassword} hint={t("At least 12 characters.", "12 حرفًا على الأقل.")} />
				<Field label={t("Repeat new password", "تأكيد كلمة المرور الجديدة")} type="password" value={confirm} onChange={setConfirm} />
			</div>
			<SaveBar
				label={t("Change password", "تغيير كلمة المرور")}
				dirty={password.length > 0}
				state={save.state}
				pending={save.pending}
				onSave={() =>
					save.run(
						() => changePassword({ password, confirm }),
						(r) => {
							if (r.ok) {
								setPassword("");
								setConfirm("");
							}
						},
						t("Password changed.", "تم تغيير كلمة المرور."),
					)
				}
			/>
		</Card>
	);
}

export function SettingsEditor({
	site,
	contact,
	portrait,
	factory,
	places,
}: {
	site: SiteInfo;
	contact: { to: string[]; from: string };
	portrait: string;
	factory: Slot[];
	places: PlaceRow[];
}) {
	return (
		<div className="grid gap-6">
			<SiteInfoCard initial={site} />
			<ContactFormCard initial={contact} />
			<PortraitCard initial={portrait} />
			<FactoryCard initial={factory} />
			<PlacesCard initial={places} />
			<PasswordCard />
		</div>
	);
}
