"use client";

import { useMemo, useState } from "react";
import { saveText } from "@/src/lib/admin/actions/content";
import type { Bi } from "@/src/lib/admin/i18n";
import { useT } from "./i18n";
import { Button, Field, SaveStatus, cx, useOptimisticBaseline, useSave } from "./ui";

interface Row {
	key: string;
	en: string;
	ar: string;
	source: "published" | "redesign" | "edited";
}

const GROUPS: Record<string, Bi> = {
	common: { en: "Shared: menu, buttons, footer, trade names", ar: "نصوص مشتركة: القائمة والأزرار والتذييل وأسماء التخصصات" },
	home: { en: "Home page", ar: "الصفحة الرئيسية" },
	projects: { en: "Projects pages", ar: "صفحات المشاريع" },
	factory: { en: "Factory page", ar: "صفحة المصنع" },
	about: { en: "About page", ar: "صفحة «عنّي»" },
	contact: { en: "Contact page", ar: "صفحة التواصل" },
	legal: { en: "Legal pages: titles and intros", ar: "الصفحات القانونية: العناوين والمقدمات" },
};

const SOURCE_LABEL: Record<Row["source"], Bi> = {
	published: { en: "From the published site", ar: "من الموقع المنشور" },
	redesign: { en: "New design copy, not reviewed", ar: "نص التصميم الجديد، لم يُراجَع" },
	edited: { en: "Edited here", ar: "عُدّل هنا" },
};

/** Arabic count phrase: 1 نص واحد، 2 نصّين، 3–10 نصوص، 11–99 نصًّا، 100+ نص. */
function countAr(n: number, w: { one: string; two: string; few: string; many: string; base: string }) {
	if (n === 1) return w.one;
	if (n === 2) return w.two;
	const r = n % 100;
	if (r >= 3 && r <= 10) return `${n} ${w.few}`;
	if (r >= 11) return `${n} ${w.many}`;
	return `${n} ${w.base}`;
}
const TEXTS_AR = { one: "نص واحد", two: "نصّين", few: "نصوص", many: "نصًّا", base: "نص" };
const CHANGES_AR = { one: "تغيير واحد", two: "تغييرين", few: "تغييرات", many: "تغييرًا", base: "تغيير" };

const SOURCE_CLASS: Record<Row["source"], string> = {
	published: "bg-sky-50 text-sky-800",
	redesign: "bg-amber-50 text-amber-800",
	edited: "bg-emerald-50 text-emerald-800",
};

export function TextEditor({ rows, initialSource, initialQuery }: { rows: Row[]; initialSource: string; initialQuery: string }) {
	const t = useT();
	const [values, setValues] = useState<Record<string, { en: string; ar: string }>>(() =>
		Object.fromEntries(rows.map((r) => [r.key, { en: r.en, ar: r.ar }])),
	);
	const [query, setQuery] = useState(initialQuery);
	const [source, setSource] = useState(initialSource);
	const save = useSave();
	// The last saved text: moves to the edited values as soon as Save is clicked.
	const [savedRows, markSaved] = useOptimisticBaseline(rows);
	const original = useMemo(() => new Map(savedRows.map((r) => [r.key, r])), [savedRows]);

	const changed = savedRows.filter((r) => values[r.key] && (values[r.key].en !== r.en || values[r.key].ar !== r.ar));
	const shown = rows.filter((r) => {
		if (source !== "all" && r.source !== source) return false;
		const q = query.trim().toLowerCase();
		if (!q) return true;
		const v = values[r.key];
		return r.key.toLowerCase().includes(q) || v.en.toLowerCase().includes(q) || v.ar.includes(query.trim());
	});
	const groups = Object.keys(GROUPS)
		.map((ns) => ({ ns, rows: shown.filter((r) => r.key.split(".")[0] === ns) }))
		.filter((g) => g.rows.length > 0);

	function onSave() {
		const payload = changed.map((r) => ({ key: r.key, ...values[r.key] }));
		save.run(
			() => saveText(payload),
			undefined,
			t(`Saved ${payload.length} text${payload.length === 1 ? "" : "s"}.`, `تم حفظ ${countAr(payload.length, TEXTS_AR)}.`),
			() => markSaved(rows.map((r) => (values[r.key] ? { ...r, ...values[r.key], source: changed.some((c) => c.key === r.key) ? "edited" : r.source } : r))),
		);
	}

	return (
		<div className="grid gap-6">
			<div className="sticky top-0 z-10 -mx-4 flex flex-wrap items-end gap-3 border-b border-stone-200 bg-stone-100/95 px-4 py-3 backdrop-blur md:-mx-8 md:px-8">
				<div className="w-64">
					<Field label={t("Search text", "البحث في النصوص")} value={query} onChange={setQuery} placeholder={t("Words or key", "كلمات أو مفتاح النص")} />
				</div>
				<div className="grid gap-1">
					<label htmlFor="source-filter" className="text-xs font-medium text-stone-600">
						{t("Show", "عرض")}
					</label>
					<select id="source-filter" value={source} onChange={(e) => setSource(e.target.value)} className="rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm">
						<option value="all">{t("All text", "كل النصوص")} ({rows.length})</option>
						<option value="redesign">{t("New design copy, not reviewed", "نصوص التصميم الجديد، لم تُراجَع")} ({rows.filter((r) => r.source === "redesign").length})</option>
						<option value="published">{t("From the published site", "من الموقع المنشور")} ({rows.filter((r) => r.source === "published").length})</option>
						<option value="edited">{t("Edited here", "عُدّلت هنا")} ({rows.filter((r) => r.source === "edited").length})</option>
					</select>
				</div>
				<div className="ms-auto flex items-center gap-3">
					<SaveStatus state={save.state} />
					<Button variant="primary" onClick={onSave} disabled={save.pending || changed.length === 0}>
						{save.pending
							? t("Saving…", "جارٍ الحفظ…")
							: changed.length
								? t(`Save ${changed.length} change${changed.length === 1 ? "" : "s"}`, `حفظ ${countAr(changed.length, CHANGES_AR)}`)
								: t("No changes", "لا تغييرات")}
					</Button>
				</div>
			</div>

			{groups.length === 0 ? <p className="text-sm text-stone-500">{t("Nothing matches.", "لا نتائج مطابقة.")}</p> : null}
			{groups.map((g) => (
				<section key={g.ns} className="rounded-xl border border-stone-200 bg-white p-5 shadow-sm">
					<h2 className="mb-4 text-lg font-semibold">{t(GROUPS[g.ns].en, GROUPS[g.ns].ar)}</h2>
					<ul className="grid gap-5">
						{g.rows.map((r) => {
							const v = values[r.key];
							const long = Math.max(r.en.length, r.ar.length) > 90;
							const isChanged = v.en !== original.get(r.key)?.en || v.ar !== original.get(r.key)?.ar;
							const hasPlaceholder = /\{[^}]+\}/.test(r.en);
							return (
								<li key={r.key} className={cx("grid gap-2 border-s-4 ps-3", isChanged ? "border-stone-900" : "border-transparent")}>
									<div className="flex flex-wrap items-center gap-2">
										<code className="text-xs text-stone-500">{r.key}</code>
										<span className={cx("rounded px-1.5 py-0.5 text-[11px]", SOURCE_CLASS[r.source])}>{t(SOURCE_LABEL[r.source].en, SOURCE_LABEL[r.source].ar)}</span>
										{hasPlaceholder ? <span className="text-[11px] text-stone-500">{t("Keep words in {braces} exactly as they are.", "أبقِ الكلمات بين الأقواس {} كما هي تمامًا.")}</span> : null}
									</div>
									<div className="grid gap-3 sm:grid-cols-2">
										<Field label={`${r.key} (${t("English", "بالإنجليزية")})`} value={v.en} onChange={(en) => setValues((s) => ({ ...s, [r.key]: { ...s[r.key], en } }))} multiline={long} rows={long ? 4 : 1} dir="ltr" />
										<Field label={`${r.key} (${t("Arabic", "بالعربية")})`} value={v.ar} onChange={(ar) => setValues((s) => ({ ...s, [r.key]: { ...s[r.key], ar } }))} multiline={long} rows={long ? 4 : 1} dir="rtl" />
									</div>
								</li>
							);
						})}
					</ul>
				</section>
			))}
		</div>
	);
}
