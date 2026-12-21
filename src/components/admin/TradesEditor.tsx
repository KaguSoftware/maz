"use client";

import { useState } from "react";
import { saveTrade, saveTradeOrder } from "@/src/lib/admin/actions/content";
import type { TradeInput } from "@/src/lib/admin/schemas";
import { useLang, useT } from "./i18n";
import { Thumb } from "./media";
import { Bilingual, Button, Card, Field, OrderControls, SaveBar, move, same, useOptimisticBaseline, useSave } from "./ui";

type TradeValues = TradeInput;

interface ProjectOption {
	id: string;
	name: string;
	trade: string;
	published: boolean;
}

function TradeCard({ initial, projects, galleries }: { initial: TradeValues; projects: ProjectOption[]; galleries: Record<string, string[]> }) {
	const t = useT();
	const lang = useLang();
	const [v, setV] = useState(initial);
	const save = useSave();
	const own = projects.filter((p) => p.trade === v.key);
	const single = v.hero_project_ids.length === 1 ? v.hero_project_ids[0] : null;
	const gallery = single ? (galleries[single] ?? []) : [];
	const [saved, markSaved] = useOptimisticBaseline(initial);
	const dirty = !same(v, saved);
	const name = (id: string) => projects.find((p) => p.id === id)?.name ?? id;
	const title = (lang === "ar" ? v.name_ar || v.name_en : v.name_en) || v.key;

	return (
		<Card title={title} description={t(`Key: ${v.key}`, `المعرّف: ${v.key}`)}>
			<div className="grid gap-4">
				<div className="flex flex-wrap items-end gap-3">
					<div className="grid gap-1">
						<label htmlFor={`color-${v.key}`} className="text-xs font-medium text-stone-600">
							{t("Colour", "اللون")}
						</label>
						<input
							id={`color-${v.key}`}
							type="color"
							value={/^#[0-9A-Fa-f]{6}$/.test(v.color) ? v.color : "#000000"}
							onChange={(e) => setV({ ...v, color: e.target.value.toUpperCase() })}
							className="h-10 w-16 cursor-pointer rounded border border-stone-300"
						/>
					</div>
					<div className="w-36">
						<Field label={t(`Colour hex for ${v.key}`, `رمز اللون لـ ${v.key}`)} value={v.color} onChange={(color) => setV({ ...v, color })} maxLength={7} dir="ltr" />
					</div>
				</div>
				<Bilingual label={t("Name", "الاسم")} value={{ en: v.name_en, ar: v.name_ar }} onChange={(p) => setV({ ...v, name_en: p.en, name_ar: p.ar })} required maxLength={80} />
				<Bilingual label={t("Line", "السطر التعريفي")} value={{ en: v.line_en, ar: v.line_ar }} onChange={(p) => setV({ ...v, line_en: p.en, line_ar: p.ar })} maxLength={200} />

				<fieldset className="grid gap-2">
					<legend className="text-xs font-medium text-stone-600">{t("Home story: projects shown for this trade (strongest first)", "قصة الرئيسية: مشاريع هذا التخصص المعروضة (الأقوى أولًا)")}</legend>
					<ol className="grid gap-1">
						{v.hero_project_ids.map((id, i) => (
							<li key={id} className="flex items-center gap-2 rounded-lg border border-stone-100 px-2 py-1 text-sm">
								<span className="flex-1">{name(id)}</span>
								<OrderControls
									index={i}
									count={v.hero_project_ids.length}
									label={id}
									onMove={(d) => setV({ ...v, hero_project_ids: move(v.hero_project_ids, i, d) })}
									onRemove={() => setV({ ...v, hero_project_ids: v.hero_project_ids.filter((x) => x !== id), hero_images: [] })}
								/>
							</li>
						))}
					</ol>
					<div className="flex flex-wrap gap-2">
						{own
							.filter((p) => !v.hero_project_ids.includes(p.id))
							.map((p) => (
								<Button key={p.id} onClick={() => setV({ ...v, hero_project_ids: [...v.hero_project_ids, p.id], hero_images: [] })}>
									+ {p.name}
								</Button>
							))}
					</div>
					{v.hero_project_ids.length === 0 ? <p className="text-xs text-stone-500">{t("None picked: the first three projects of the trade are shown.", "لم تختر شيئًا، فتظهر أول ثلاثة مشاريع في التخصص.")}</p> : null}
				</fieldset>

				{single ? (
					<fieldset className="grid gap-2">
						<legend className="text-xs font-medium text-stone-600">
							{t(
								"Optional: with one project, show these of its photos instead of only its cover",
								"اختياري: إذا اخترت مشروعًا واحدًا، تظهر صوره المحددة هنا بدل صورة الغلاف وحدها",
							)}
						</legend>
						<ul className="flex flex-wrap gap-2">
							{gallery.map((path) => {
								const on = v.hero_images.includes(path);
								return (
									<li key={path}>
										<button
											type="button"
											aria-pressed={on}
											aria-label={t(`Hero photo ${path}`, `صورة الواجهة ${path}`)}
											onClick={() =>
												setV({ ...v, hero_images: on ? v.hero_images.filter((p) => p !== path) : [...v.hero_images, path] })
											}
											className={on ? "rounded-lg ring-4 ring-stone-900" : "rounded-lg opacity-70 hover:opacity-100"}
										>
											<Thumb path={path} size={72} />
										</button>
									</li>
								);
							})}
						</ul>
					</fieldset>
				) : null}
			</div>
			<SaveBar
				label={t(`Save ${v.name_en || v.key}`, `حفظ ${title}`)}
				dirty={dirty}
				state={save.state}
				pending={save.pending}
				onSave={() => save.run(() => saveTrade(v), undefined, t("Saved.", "تم الحفظ."), () => markSaved(v))}
			/>
		</Card>
	);
}

export function TradesEditor({ trades, projects, galleries }: { trades: TradeValues[]; projects: ProjectOption[]; galleries: Record<string, string[]> }) {
	const t = useT();
	const lang = useLang();
	const initialOrder = trades.map((tr) => tr.key);
	const [order, setOrder] = useState(initialOrder);
	const save = useSave();
	const [savedOrder, markOrderSaved] = useOptimisticBaseline(initialOrder);
	const byKey = new Map(trades.map((tr) => [tr.key, tr]));
	const tradeName = (key: TradeValues["key"]) => {
		const tr = byKey.get(key);
		return (tr && (lang === "ar" ? tr.name_ar || tr.name_en : tr.name_en)) || key;
	};

	return (
		<div className="grid gap-6">
			<Card
				title={t("Order of the home page story", "ترتيب قصة الصفحة الرئيسية")}
				description={t("Renovation is last in the design: the whole villa, everything at once.", "التجديد في آخر التصميم: الفيلا كاملة، كل شيء معًا.")}
			>
				<ol className="grid gap-1">
					{order.map((key, i) => (
						<li key={key} className="flex items-center gap-2 rounded-lg border border-stone-100 px-2 py-1 text-sm">
							<span className="h-4 w-4 rounded-full" style={{ background: byKey.get(key)?.color }} aria-hidden />
							<span className="flex-1">{tradeName(key)}</span>
							<OrderControls index={i} count={order.length} label={key} onMove={(d) => setOrder((o) => move(o, i, d))} />
						</li>
					))}
				</ol>
				<SaveBar
					label={t("Save order", "حفظ الترتيب")}
					dirty={order.join() !== savedOrder.join()}
					state={save.state}
					pending={save.pending}
					onSave={() => save.run(() => saveTradeOrder(order), undefined, t("Saved.", "تم الحفظ."), () => markOrderSaved(order))}
				/>
			</Card>
			{order.map((key) => (
				<TradeCard key={key} initial={byKey.get(key)!} projects={projects} galleries={galleries} />
			))}
		</div>
	);
}
