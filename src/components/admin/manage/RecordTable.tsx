"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useOptimistic, useState } from "react";
import { deleteRecord, saveRecord } from "@/src/lib/admin/actions/manage";
import { formatDate, formatMoney, num } from "@/src/lib/admin/manage/finance";
import { type Bi, type Lang, pick } from "@/src/lib/admin/i18n";
import { CURRENCY_LABEL, FIELDS, type FieldDef, type ManageTable, type QuoteItem, recordText, today } from "@/src/lib/admin/manage/model";
import { lineTotal, quoteTotal } from "@/src/lib/admin/manage/schemas";
import { useLang, useT } from "../i18n";
import { Button, Checkbox, Field, SaveStatus, Select, cx, same, useOptimisticBaseline, useSave } from "../ui";

export type Option = { value: string; label: string };
export type Row = Record<string, unknown> & { id: number };

export interface Column {
	key: string;
	label: string;
	type?: "text" | "money" | "date" | "badge" | "number" | "link";
	/** Display names for coded values (status, method...), in both languages. */
	labels?: Record<string, Bi>;
	/** Link target; {id} and {key} are replaced from the row. */
	href?: string;
	/** Fixed link text for type "link". */
	text?: string;
	/** Sum this column in the footer. */
	total?: boolean;
	/** Colour negative amounts red (balances). */
	signed?: boolean;
}

export interface MaterialPick {
	id: number;
	name: string;
	unit: string;
	unit_price: number;
}

const TONES: Record<string, string> = {
	accepted: "bg-emerald-100 text-emerald-800",
	approved: "bg-emerald-100 text-emerald-800",
	completed: "bg-emerald-100 text-emerald-800",
	won: "bg-sky-100 text-sky-800",
	in_progress: "bg-sky-100 text-sky-800",
	sent: "bg-violet-100 text-violet-800",
	quoted: "bg-violet-100 text-violet-800",
	negotiating: "bg-amber-100 text-amber-900",
	pending: "bg-amber-100 text-amber-900",
	lost: "bg-red-100 text-red-800",
	rejected: "bg-red-100 text-red-800",
	cancelled: "bg-stone-200 text-stone-600",
	superseded: "bg-stone-200 text-stone-600",
};

export function Badge({ value, label }: { value: string; label: string }) {
	return <span className={cx("inline-block rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap", TONES[value] ?? "bg-stone-100 text-stone-700")}>{label}</span>;
}

/** Fills {key} placeholders from the row; null when one is empty (no link to make). */
function fill(template: string, row: Row): string | null {
	let missing = false;
	const href = template.replace(/\{(\w+)\}/g, (_, k: string) => {
		const v = row[k];
		if (v === null || v === undefined || v === "") missing = true;
		return encodeURIComponent(String(v ?? ""));
	});
	return missing ? null : href;
}

function Cell({ column, row, lang }: { column: Column; row: Row; lang: Lang }) {
	const value = row[column.key];
	const label = (v: unknown) => (column.labels?.[String(v)] ? pick(lang, column.labels[String(v)]) : String(v ?? ""));
	switch (column.type) {
		case "money": {
			if (value === null || value === undefined || value === "") return <span className="text-stone-400">—</span>;
			const n = num(value);
			return <span className={cx("tabular-nums whitespace-nowrap", column.signed && n > 0 && "font-medium text-amber-800", column.signed && n < 0 && "text-red-700")}>{formatMoney(n, lang)}</span>;
		}
		case "number":
			return <span className="tabular-nums">{value === null || value === undefined ? "" : num(value).toLocaleString("en-US")}</span>;
		case "date":
			return <span className="whitespace-nowrap">{formatDate(value as string | null, lang)}</span>;
		case "badge":
			return value ? <Badge value={String(value)} label={label(value)} /> : null;
		case "link": {
			const href = column.href && !row._pending ? fill(column.href, row) : null;
			return href ? (
				<Link href={href} className="whitespace-nowrap text-stone-700 underline hover:text-stone-950">
					{column.text ?? String(value ?? "")}
				</Link>
			) : null;
		}
		default: {
			const text = label(value);
			const href = column.href && !row._pending ? fill(column.href, row) : null;
			return href ? (
				<Link href={href} className="font-medium text-stone-900 hover:underline">
					{text || (lang === "ar" ? "بلا عنوان" : "Untitled")}
				</Link>
			) : (
				<span className="line-clamp-2">{text}</span>
			);
		}
	}
}

type Change = { type: "upsert"; row: Row; isNew: boolean } | { type: "delete"; id: number };

/** An open form: the record being edited (null = new), and after a failed save, what was typed and why it failed. */
interface Editing {
	row: Row | null;
	values?: Values;
	error?: string;
	attempt: number;
}

export function RecordTable({
	table,
	rows: input,
	columns,
	refs = {},
	fixed = {},
	materials,
	empty,
	search = input.length > 8,
	filter,
	addLabel,
	readOnly,
	startAdding,
	openAfterCreate,
}: {
	table: ManageTable;
	rows: ReadonlyArray<{ id: number }>;
	columns: Column[];
	/** Choices for reference fields: { client_id: [...], job_id: [...] }. */
	refs?: Record<string, Option[]>;
	/** Fields set by the page (e.g. job_id on a job's page): hidden in the form. */
	fixed?: Record<string, unknown>;
	materials?: MaterialPick[];
	empty?: string;
	search?: boolean;
	filter?: { key: string; label: string; options: Option[] };
	addLabel?: string;
	readOnly?: boolean;
	/** Open the "new" form straight away. */
	startAdding?: boolean;
	/** After adding, go to this page; {id} is the new record's id. */
	openAfterCreate?: string;
}) {
	const router = useRouter();
	const lang = useLang();
	const t = useT();
	const save = useSave();
	// Saves show at once: the form closes and the row appears, changes or goes. When the server
	// answers, the page's fresh rows replace these; if it refuses, the form reopens with the error.
	const [rows, apply] = useOptimistic(input as Row[], (state: Row[], change: Change) => {
		if (change.type === "delete") return state.filter((r) => r.id !== change.id);
		if (change.isNew) return [change.row, ...state];
		return state.map((r) => (r.id === change.row.id ? { ...r, ...change.row } : r));
	});
	const [editing, setEditing] = useState<Editing | null>(startAdding && !readOnly ? { row: null, attempt: 0 } : null);
	const [query, setQuery] = useState("");
	const [filterValue, setFilterValue] = useState("");
	const text = recordText(table, lang);

	function submit(values: Values) {
		if (!editing) return;
		const target = editing;
		const isNew = !target.row;
		const payload = { ...values, ...fixed };
		const items = Array.isArray(values.items) ? (values.items as QuoteItem[]) : [];
		const preview: Row = {
			...(target.row ?? {}),
			...payload,
			...(table === "mgmt_quotes" && items.length ? { amount: quoteTotal(items), lines: items.length } : {}),
			id: target.row?.id ?? -Date.now(),
			_pending: true,
		};
		setEditing(null);
		save.run(
			() => saveRecord(table, target.row?.id ?? null, payload),
			(result) => {
				if (!result.ok) setEditing({ row: target.row, values, error: result.error, attempt: target.attempt + 1 });
				else if (isNew && openAfterCreate) router.push(openAfterCreate.replace("{id}", String(result.data!.id)));
			},
			isNew ? text.added : t("Saved.", "تم الحفظ."),
			() => apply({ type: "upsert", row: preview, isNew }),
		);
	}

	function remove() {
		if (!editing?.row) return;
		const target = editing;
		const id = target.row!.id;
		setEditing(null);
		save.run(
			() => deleteRecord(table, id),
			(result) => {
				if (!result.ok) setEditing({ ...target, error: result.error, attempt: target.attempt + 1 });
			},
			t("Deleted.", "تم الحذف."),
			() => apply({ type: "delete", id }),
		);
	}

	const visible = useMemo(() => {
		const q = query.trim().toLowerCase();
		return rows.filter((row) => {
			if (filter && filterValue && String(row[filter.key]) !== filterValue) return false;
			if (!q) return true;
			return Object.values(row).some((v) => typeof v === "string" && v.toLowerCase().includes(q));
		});
	}, [rows, query, filter, filterValue]);

	const hasTotals = columns.some((c) => c.total) && visible.length > 1;

	return (
		<div className="grid gap-3">
			<div className="flex flex-wrap items-center gap-3">
				{readOnly ? null : (
					<Button variant="primary" onClick={() => setEditing({ row: null, attempt: 0 })} disabled={editing !== null && !editing.row}>
						+ {addLabel ?? text.add}
					</Button>
				)}
				{search ? (
					<input
						type="search"
						value={query}
						onChange={(e) => setQuery(e.target.value)}
						placeholder={t("Search…", "بحث…")}
						aria-label={text.search}
						className="min-h-9 w-48 rounded-lg border border-stone-300 bg-white px-3 text-sm"
					/>
				) : null}
				{filter ? (
					<label className="flex items-center gap-2 text-sm text-stone-600">
						{filter.label}
						<select value={filterValue} onChange={(e) => setFilterValue(e.target.value)} className="min-h-9 rounded-lg border border-stone-300 bg-white px-2 text-sm">
							<option value="">{t("All", "الكل")}</option>
							{filter.options.map((o) => (
								<option key={o.value} value={o.value}>
									{o.label}
								</option>
							))}
						</select>
					</label>
				) : null}
				{/* The change is already on screen; failures reopen the form with the reason. */}
				{save.state.status === "saved" ? <SaveStatus state={save.state} /> : null}
			</div>

			{editing ? (
				<RecordForm
					key={`${editing.row?.id ?? "new"}-${editing.attempt}`}
					table={table}
					row={editing.row}
					initialValues={editing.values}
					error={editing.error}
					refs={refs}
					fixed={fixed}
					materials={materials}
					onSubmit={submit}
					onDelete={remove}
					onCancel={() => setEditing(null)}
				/>
			) : null}

			{visible.length ? (
				<div className="overflow-x-auto rounded-lg border border-stone-200 bg-white">
					<table className="w-full text-start text-sm">
						<thead className="bg-stone-50 text-xs text-stone-500">
							<tr>
								{columns.map((c) => (
									<th key={c.key} scope="col" className={cx("px-3 py-2 font-medium", (c.type === "money" || c.type === "number") && "text-end")}>
										{c.label}
									</th>
								))}
								{readOnly ? null : (
									<th scope="col" className="w-px px-3 py-2">
										<span className="sr-only">{t("Edit", "تعديل")}</span>
									</th>
								)}
							</tr>
						</thead>
						<tbody className="divide-y divide-stone-100">
							{visible.map((row) => (
								<tr
									key={row.id}
									aria-busy={row._pending ? true : undefined}
									className={cx("align-top transition-opacity", editing?.row?.id === row.id && "bg-amber-50", Boolean(row._pending) && "opacity-60")}
								>
									{columns.map((c) => (
										<td key={c.key} className={cx("px-3 py-2", (c.type === "money" || c.type === "number") && "text-end")}>
											<Cell column={c} row={row} lang={lang} />
										</td>
									))}
									{readOnly ? null : (
										<td className="px-2 py-1.5 text-end">
											<Button variant="ghost" onClick={() => setEditing({ row, attempt: 0 })} disabled={Boolean(row._pending)} aria-label={`${text.edit} ${row.id}`}>
												{t("Edit", "تعديل")}
											</Button>
										</td>
									)}
								</tr>
							))}
						</tbody>
						{hasTotals ? (
							<tfoot className="border-t-2 border-stone-200 bg-stone-50 font-semibold">
								<tr>
									{columns.map((c, i) => (
										<td key={c.key} className={cx("px-3 py-2", c.total && "text-end")}>
											{c.total ? <Cell column={c} row={{ id: 0, [c.key]: visible.reduce((s, r) => s + num(r[c.key]), 0) }} lang={lang} /> : i === 0 ? t(`Total (${visible.length})`, `الإجمالي (${visible.length})`) : null}
										</td>
									))}
									{readOnly ? null : <td />}
								</tr>
							</tfoot>
						) : null}
					</table>
				</div>
			) : (
				<p className="rounded-lg border border-dashed border-stone-300 p-4 text-sm text-stone-500">{rows.length ? t("Nothing matches.", "لا نتائج مطابقة.") : (empty ?? text.none)}</p>
			)}
		</div>
	);
}

type Values = Record<string, string | boolean | QuoteItem[]>;

function startValues(fields: FieldDef[], row: Row | null): Values {
	const values: Values = {};
	for (const f of fields) {
		const v = row ? row[f.name] : undefined;
		if (f.type === "checkbox") values[f.name] = row ? Boolean(v) : f.initial !== false && f.initial !== undefined ? Boolean(f.initial) : false;
		else if (f.type === "items") values[f.name] = Array.isArray(v) ? (v as QuoteItem[]).map((i) => ({ ...i, qty: String(i.qty), rate: String(i.rate) })) : [];
		else if (row) values[f.name] = v === null || v === undefined ? "" : String(v);
		else values[f.name] = f.initial === "today" ? today() : typeof f.initial === "string" ? f.initial : "";
	}
	return values;
}

/**
 * Add or edit one record.
 * - Inside RecordTable (onSubmit given): the table saves, optimistically.
 * - On its own (a job's or worker's details): saves itself; "Saved" shows at once and reverts if the server refuses.
 */
export function RecordForm({
	table,
	row,
	refs = {},
	fixed = {},
	materials,
	initialValues,
	error,
	onSubmit,
	onDelete,
	onCancel,
	afterDeleteHref,
	inline = true,
}: {
	table: ManageTable;
	row: { id: number } | null;
	refs?: Record<string, Option[]>;
	fixed?: Record<string, unknown>;
	materials?: MaterialPick[];
	/** What was typed before a failed save. */
	initialValues?: Values;
	/** Why the last save failed. */
	error?: string;
	onSubmit?: (values: Values) => void;
	onDelete?: () => void;
	onCancel?: () => void;
	/** Standalone: where to go after deleting (the page shows only this record). */
	afterDeleteHref?: string;
	inline?: boolean;
}) {
	const router = useRouter();
	const lang = useLang();
	const t = useT();
	const fields = FIELDS[table].filter((f) => !(f.name in fixed));
	const saved = useMemo(() => startValues(fields, row as Row | null), [row]); // eslint-disable-line react-hooks/exhaustive-deps
	const [values, setValues] = useState<Values>(() => initialValues ?? saved);
	const save = useSave();
	const remove = useSave();
	const [baseline, markSaved] = useOptimisticBaseline(saved);
	const [confirm, setConfirm] = useState(false);
	const text = recordText(table, lang);
	const set = (key: string, value: Values[string]) => setValues((v) => ({ ...v, [key]: value }));
	const items = (values.items as QuoteItem[] | undefined) ?? [];
	const standalone = !onSubmit;
	const dirty = !same(values, baseline);

	function onSave() {
		if (onSubmit) return onSubmit(values);
		const submitted = values;
		save.run(() => saveRecord(table, row?.id ?? null, { ...submitted, ...fixed }), undefined, t("Saved.", "تم الحفظ."), () => markSaved(submitted));
	}

	function onConfirmDelete() {
		if (onDelete) return onDelete();
		remove.run(
			() => deleteRecord(table, row!.id),
			(result) => {
				if (result.ok && afterDeleteHref) router.replace(afterDeleteHref);
			},
			t("Deleted.", "تم الحذف."),
		);
	}

	function renderField(f: FieldDef) {
		const value = values[f.name];
		const hint = f.hint ? pick(lang, f.hint) : undefined;
		const label = pick(lang, f.label);
		switch (f.type) {
			case "checkbox":
				return <Checkbox label={label} checked={Boolean(value)} onChange={(c) => set(f.name, c)} hint={hint} />;
			case "items":
				return <ItemsEditor items={items} onChange={(next) => set("items", next)} materials={materials} />;
			case "select": {
				const fixedOptions = f.options ? f.options.map((o) => ({ value: o.value, label: pick(lang, o.label) })) : (refs[f.name] ?? []);
				const opts = f.options ? fixedOptions : [{ value: "", label: f.emptyLabel ? pick(lang, f.emptyLabel) : t("Choose…", "اختر…") }, ...fixedOptions];
				return <Select label={f.required ? `${label} *` : label} value={String(value)} onChange={(v) => set(f.name, v)} options={[...opts]} hint={hint} />;
			}
			case "money":
				if (table === "mgmt_quotes" && f.name === "amount" && items.length) {
					return (
						<div className="grid gap-1">
							<span className="text-xs font-medium text-stone-600">{label}</span>
							<span className="py-2 text-lg font-semibold tabular-nums">{formatMoney(quoteTotal(items), lang)}</span>
							<span className="text-xs text-stone-500">{t("From the items above.", "من البنود أعلاه.")}</span>
						</div>
					);
				}
				return <Field label={`${label} (${pick(lang, CURRENCY_LABEL)})`} type="text" dir="ltr" value={String(value)} onChange={(v) => set(f.name, v)} required={f.required} hint={hint} placeholder="0.00" />;
			case "number":
				return <Field label={label} type="number" value={String(value)} onChange={(v) => set(f.name, v)} required={f.required} hint={hint} />;
			case "date":
				return <Field label={label} type="date" value={String(value)} onChange={(v) => set(f.name, v)} required={f.required} hint={hint} />;
			case "textarea":
				return <Field label={label} value={String(value)} onChange={(v) => set(f.name, v)} required={f.required} hint={hint} multiline rows={3} />;
			default:
				return <Field label={label} value={String(value)} onChange={(v) => set(f.name, v)} required={f.required} hint={hint} />;
		}
	}

	const status = standalone ? (save.state.status === "saving" ? null : save.state) : error ? ({ status: "error", message: error } as const) : null;

	return (
		<div role="group" aria-label={row ? text.edit : text.new} className={cx(inline && "rounded-xl border-2 border-stone-300 bg-white p-4 shadow-sm")}>
			{inline ? <h3 className="mb-3 font-semibold">{row ? text.edit : text.new}</h3> : null}
			<form
				onSubmit={(e) => {
					e.preventDefault();
					onSave();
				}}
				className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
			>
				{fields.map((f) => (
					<div key={f.name} className={cx(f.wide && "sm:col-span-2 lg:col-span-3")}>
						{renderField(f)}
					</div>
				))}
				<div className="flex flex-wrap items-center gap-3 sm:col-span-2 lg:col-span-3">
					<Button type="submit" variant="primary" disabled={standalone && !dirty}>
						{standalone ? (dirty ? t("Save", "حفظ") : t("Saved ✓", "تم الحفظ ✓")) : row ? t("Save", "حفظ") : text.add}
					</Button>
					{onCancel ? (
						<Button onClick={onCancel} variant="ghost">
								{t("Cancel", "إلغاء")}
						</Button>
					) : null}
					{status ? <SaveStatus state={status} /> : null}
					{row ? (
						<div className="ms-auto flex items-center gap-2">
							{confirm ? (
								<>
									<span className="text-sm text-red-700">{text.confirmDelete}</span>
									<Button variant="danger" onClick={onConfirmDelete} disabled={remove.pending}>
										{remove.pending ? t("Deleting…", "جارٍ الحذف…") : t("Yes, delete", "نعم، احذف")}
									</Button>
									<Button variant="ghost" onClick={() => setConfirm(false)}>
										{t("No", "لا")}
									</Button>
								</>
							) : (
								<Button variant="ghost" className="text-red-700" onClick={() => setConfirm(true)}>
									{t("Delete", "حذف")}
								</Button>
							)}
						</div>
					) : null}
				</div>
				{remove.state.status === "error" ? (
					<div className="sm:col-span-2 lg:col-span-3">
						<SaveStatus state={remove.state} />
					</div>
				) : null}
			</form>
		</div>
	);
}

const cellInput = "w-full rounded-md border border-stone-300 bg-white px-2 py-1.5 text-sm focus:border-stone-500 focus:outline-none";

/** Bill of quantities: description, unit, quantity, rate. */
function ItemsEditor({ items, onChange, materials = [] }: { items: QuoteItem[]; onChange: (items: QuoteItem[]) => void; materials?: MaterialPick[] }) {
	const lang = useLang();
	const t = useT();
	const update = (i: number, patch: Partial<QuoteItem>) => onChange(items.map((item, j) => (j === i ? { ...item, ...patch } : item)));
	const add = (item: QuoteItem = { description: "", unit: "m²", qty: "1", rate: "" }) => onChange([...items, item]);

	return (
		<fieldset className="grid gap-2">
			<legend className="mb-1 text-xs font-medium text-stone-600">{t("Priced items (bill of quantities)", "البنود المسعّرة (جدول الكميات)")}</legend>
			{items.length ? (
				<div className="overflow-x-auto">
					<table className="w-full min-w-[640px] text-sm">
						<thead className="text-xs text-stone-500">
							<tr>
								<th className="px-1 pb-1 text-start font-medium">{t("Description", "الوصف")}</th>
								<th className="w-20 px-1 pb-1 text-start font-medium">{t("Unit", "الوحدة")}</th>
								<th className="w-24 px-1 pb-1 text-end font-medium">{t("Qty", "الكمية")}</th>
								<th className="w-28 px-1 pb-1 text-end font-medium">{t("Rate", "سعر الوحدة")}</th>
								<th className="w-32 px-1 pb-1 text-end font-medium">{t("Amount", "المبلغ")}</th>
								<th className="w-8" />
							</tr>
						</thead>
						<tbody>
							{items.map((item, i) => (
								<tr key={i}>
									<td className="px-1 py-0.5">
										<input aria-label={t(`Item ${i + 1} description`, `وصف البند ${i + 1}`)} className={cellInput} value={item.description} onChange={(e) => update(i, { description: e.target.value })} />
									</td>
									<td className="px-1 py-0.5">
										<input aria-label={t(`Item ${i + 1} unit`, `وحدة البند ${i + 1}`)} className={cellInput} value={item.unit} onChange={(e) => update(i, { unit: e.target.value })} />
									</td>
									<td className="px-1 py-0.5">
										<input aria-label={t(`Item ${i + 1} quantity`, `كمية البند ${i + 1}`)} inputMode="decimal" dir="ltr" className={cx(cellInput, "text-end")} value={String(item.qty)} onChange={(e) => update(i, { qty: e.target.value })} />
									</td>
									<td className="px-1 py-0.5">
										<input aria-label={t(`Item ${i + 1} rate`, `سعر البند ${i + 1}`)} inputMode="decimal" dir="ltr" className={cx(cellInput, "text-end")} value={String(item.rate)} onChange={(e) => update(i, { rate: e.target.value })} />
									</td>
									<td className="px-1 py-0.5 text-end tabular-nums">{lineTotal(item).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
									<td className="px-1 py-0.5">
										<Button variant="ghost" className="text-red-600" aria-label={t(`Remove item ${i + 1}`, `إزالة البند ${i + 1}`)} onClick={() => onChange(items.filter((_, j) => j !== i))}>
											✕
										</Button>
									</td>
								</tr>
							))}
						</tbody>
						<tfoot>
							<tr className="font-semibold">
								<td colSpan={4} className="px-1 pt-2 text-end">
										{t("Total", "الإجمالي")}
								</td>
								<td className="px-1 pt-2 text-end tabular-nums">{formatMoney(quoteTotal(items), lang)}</td>
								<td />
							</tr>
						</tfoot>
					</table>
				</div>
			) : (
				<p className="text-sm text-stone-500">{t("No items: the quote uses the total you type below.", "لا بنود، فيعتمد العرض على الإجمالي الذي تكتبه أدناه.")}</p>
			)}
			<div className="flex flex-wrap items-center gap-2">
				<Button onClick={() => add()}>+ {t("Item", "بند")}</Button>
				{materials.length ? (
					<select
						aria-label={t("Add an item from the price list", "إضافة بند من قائمة الأسعار")}
						value=""
						onChange={(e) => {
							const m = materials.find((x) => String(x.id) === e.target.value);
							if (m) add({ description: m.name, unit: m.unit, qty: "1", rate: String(m.unit_price) });
						}}
						className="min-h-9 rounded-lg border border-stone-300 bg-white px-2 text-sm"
					>
						<option value="">+ {t("From the price list…", "من قائمة الأسعار…")}</option>
						{materials.map((m) => (
							<option key={m.id} value={m.id}>
								{m.name} · {formatMoney(m.unit_price, lang)}/{m.unit}
							</option>
						))}
					</select>
				) : null}
			</div>
		</fieldset>
	);
}
