"use client";

import { useState } from "react";
import { saveLegal } from "@/src/lib/admin/actions/content";
import type { LegalDoc, LegalSection } from "@/src/lib/admin/schemas";
import { useT } from "./i18n";
import { Bilingual, Button, OrderControls, SaveBar, move, same, useOptimisticBaseline, useSave } from "./ui";

type ListKey = "body" | "items" | "after";
/** Arabic: labelAr (heading), oneAr (indefinite, for "+ add"), theAr (definite, before a number). */
const LISTS: Array<{ key: ListKey; label: string; one: string; labelAr: string; oneAr: string; theAr: string }> = [
	{ key: "body", label: "Paragraphs", one: "Paragraph", labelAr: "الفقرات", oneAr: "فقرة", theAr: "الفقرة" },
	{ key: "items", label: "List items", one: "List item", labelAr: "عناصر القائمة", oneAr: "عنصر قائمة", theAr: "عنصر القائمة" },
	{ key: "after", label: "Paragraphs after the list", one: "Paragraph after the list", labelAr: "الفقرات بعد القائمة", oneAr: "فقرة بعد القائمة", theAr: "الفقرة بعد القائمة" },
];

const empty = () => ({ en: "", ar: "" });

export function LegalEditor({ doc, initial }: { doc: LegalDoc; initial: LegalSection[] }) {
	const t = useT();
	const [sections, setSections] = useState(initial);
	const save = useSave();
	const [saved, markSaved] = useOptimisticBaseline(initial);
	const dirty = !same(sections, saved);

	const update = (i: number, next: LegalSection) => setSections((s) => s.map((x, j) => (j === i ? next : x)));

	return (
		<div className="grid gap-4">
			{sections.map((section, i) => (
				<section key={i} aria-label={t(`Section ${i + 1}`, `القسم ${i + 1}`)} className="rounded-xl border border-stone-200 bg-white p-5 shadow-sm">
					<div className="mb-3 flex items-center justify-between gap-2">
						<h2 className="font-semibold">{t(`Section ${i + 1}`, `القسم ${i + 1}`)}</h2>
						<OrderControls
							index={i}
							count={sections.length}
							label={t(`section ${i + 1}`, `القسم ${i + 1}`)}
							onMove={(d) => setSections((s) => move(s, i, d))}
							onRemove={() => setSections((s) => s.filter((_, j) => j !== i))}
						/>
					</div>
					<div className="grid gap-4">
						<Bilingual label={t(`Section ${i + 1} title`, `عنوان القسم ${i + 1}`)} value={section.title} onChange={(title) => update(i, { ...section, title })} required />
						{LISTS.map(({ key, label, one, labelAr, oneAr, theAr }) => (
							<fieldset key={key} className="grid gap-3 rounded-lg bg-stone-50 p-3">
								<legend className="text-xs font-semibold text-stone-600">{t(label, labelAr)}</legend>
								{section[key].map((p, j) => (
									<div key={j} className="grid gap-2">
										<div className="flex items-center justify-between">
											<span className="text-xs text-stone-500">
												{t(`${one} ${j + 1}`, `${theAr} ${j + 1}`)}
											</span>
											<OrderControls
												index={j}
												count={section[key].length}
												label={t(`${one.toLowerCase()} ${j + 1} of section ${i + 1}`, `${theAr} ${j + 1} من القسم ${i + 1}`)}
												onMove={(d) => update(i, { ...section, [key]: move(section[key], j, d) })}
												onRemove={() => update(i, { ...section, [key]: section[key].filter((_, k) => k !== j) })}
											/>
										</div>
										<Bilingual
											label={t(`Section ${i + 1} ${one.toLowerCase()} ${j + 1}`, `القسم ${i + 1}، ${theAr} ${j + 1}`)}
											value={p}
											multiline
											rows={3}
											onChange={(next) => update(i, { ...section, [key]: section[key].map((x, k) => (k === j ? next : x)) })}
										/>
									</div>
								))}
								<div>
									<Button onClick={() => update(i, { ...section, [key]: [...section[key], empty()] })}>+ {t(one, oneAr)}</Button>
								</div>
							</fieldset>
						))}
					</div>
				</section>
			))}
			<div>
				<Button onClick={() => setSections((s) => [...s, { title: empty(), body: [empty()], items: [], after: [] }])}>{t("+ Add section", "+ إضافة قسم")}</Button>
			</div>
			<div className="sticky bottom-0 rounded-xl border border-stone-200 bg-white/95 px-5 pb-3 shadow-sm backdrop-blur">
				<SaveBar
					label={t("Save legal page", "حفظ الصفحة القانونية")}
					dirty={dirty}
					state={save.state}
					pending={save.pending}
					onSave={() => save.run(() => saveLegal({ doc, sections }), undefined, t("Saved.", "تم الحفظ."), () => markSaved(sections))}
				/>
			</div>
		</div>
	);
}
