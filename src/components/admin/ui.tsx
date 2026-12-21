"use client";

import { type ReactNode, useId, useOptimistic, useState, useTransition } from "react";
import type { ActionResult } from "@/src/lib/admin/auth";
import { cn } from "@/src/lib/cn";
import { useT } from "./i18n";

/** Class joiner for admin client components. Server components import cn from src/lib/cn directly. */
export const cx = cn;

export function Card({ title, description, children, actions }: { title: string; description?: ReactNode; children: ReactNode; actions?: ReactNode }) {
	return (
		<section className="rounded-xl border border-stone-200 bg-white p-5 shadow-sm">
			<div className="mb-4 flex flex-wrap items-start justify-between gap-3">
				<div>
					<h2 className="text-lg font-semibold text-stone-900">{title}</h2>
					{description ? <p className="mt-1 max-w-prose text-sm text-stone-500">{description}</p> : null}
				</div>
				{actions}
			</div>
			{children}
		</section>
	);
}

export function PageHeader({ title, description, actions }: { title: string; description?: ReactNode; actions?: ReactNode }) {
	return (
		<header className="mb-6 flex flex-wrap items-end justify-between gap-4">
			<div>
				<h1 className="text-2xl font-bold text-stone-900">{title}</h1>
				{description ? <p className="mt-1 max-w-prose text-sm text-stone-500">{description}</p> : null}
			</div>
			{actions}
		</header>
	);
}

const inputClass =
	"w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 shadow-sm focus:border-stone-500 focus:outline-none focus:ring-2 focus:ring-stone-200 disabled:bg-stone-100";

interface FieldProps {
	label: string;
	value: string;
	onChange: (value: string) => void;
	type?: string;
	multiline?: boolean;
	rows?: number;
	dir?: "ltr" | "rtl";
	hint?: ReactNode;
	required?: boolean;
	placeholder?: string;
	maxLength?: number;
	name?: string;
}

export function Field({ label, value, onChange, type = "text", multiline, rows = 3, dir, hint, required, placeholder, maxLength, name }: FieldProps) {
	const id = useId();
	return (
		<div className="grid gap-1">
			<label htmlFor={id} className="text-xs font-medium text-stone-600">
				{label}
				{required ? <span className="text-red-600"> *</span> : null}
			</label>
			{multiline ? (
				<textarea
					id={id}
					name={name}
					dir={dir}
					rows={rows}
					value={value}
					maxLength={maxLength}
					placeholder={placeholder}
					onChange={(e) => onChange(e.target.value)}
					className={cx(inputClass, "resize-y leading-relaxed")}
				/>
			) : (
				<input
					id={id}
					name={name}
					dir={dir}
					type={type}
					value={value}
					maxLength={maxLength}
					placeholder={placeholder}
					onChange={(e) => onChange(e.target.value)}
					className={inputClass}
				/>
			)}
			{hint ? <p className="text-xs text-stone-500">{hint}</p> : null}
		</div>
	);
}

export function Select({ label, value, onChange, options, hint }: { label: string; value: string; onChange: (value: string) => void; options: Array<{ value: string; label: string }>; hint?: ReactNode }) {
	const id = useId();
	return (
		<div className="grid gap-1">
			<label htmlFor={id} className="text-xs font-medium text-stone-600">
				{label}
			</label>
			<select id={id} value={value} onChange={(e) => onChange(e.target.value)} className={inputClass}>
				{options.map((o) => (
					<option key={o.value} value={o.value}>
						{o.label}
					</option>
				))}
			</select>
			{hint ? <p className="text-xs text-stone-500">{hint}</p> : null}
		</div>
	);
}

export function Checkbox({ label, checked, onChange, hint }: { label: string; checked: boolean; onChange: (checked: boolean) => void; hint?: ReactNode }) {
	const id = useId();
	return (
		<div className="grid gap-1">
			<label htmlFor={id} className="inline-flex items-center gap-2 text-sm font-medium text-stone-800">
				<input id={id} type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="h-4 w-4 rounded border-stone-400" />
				{label}
			</label>
			{hint ? <p className="text-xs text-stone-500">{hint}</p> : null}
		</div>
	);
}

/** English and Arabic side by side. Labels read "<label> (English)" and "<label> (Arabic)". */
export function Bilingual({
	label,
	value,
	onChange,
	multiline,
	rows,
	required,
	maxLength,
}: {
	label: string;
	value: { en: string; ar: string };
	onChange: (value: { en: string; ar: string }) => void;
	multiline?: boolean;
	rows?: number;
	required?: boolean;
	maxLength?: number;
}) {
	const t = useT();
	return (
		<div className="grid gap-3 sm:grid-cols-2">
			<Field label={`${label} (${t("English", "بالإنجليزية")})`} value={value.en} onChange={(en) => onChange({ ...value, en })} multiline={multiline} rows={rows} required={required} maxLength={maxLength} dir="ltr" />
			<Field label={`${label} (${t("Arabic", "بالعربية")})`} value={value.ar} onChange={(ar) => onChange({ ...value, ar })} multiline={multiline} rows={rows} required={required} maxLength={maxLength} dir="rtl" />
		</div>
	);
}

type Variant = "primary" | "secondary" | "danger" | "ghost";
const variants: Record<Variant, string> = {
	primary: "bg-stone-900 text-white hover:bg-stone-700",
	secondary: "border border-stone-300 bg-white text-stone-800 hover:bg-stone-50",
	danger: "bg-red-600 text-white hover:bg-red-500",
	ghost: "text-stone-600 hover:bg-stone-100",
};

export function Button({
	children,
	onClick,
	variant = "secondary",
	disabled,
	type = "button",
	title,
	className,
	"aria-label": ariaLabel,
}: {
	children: ReactNode;
	onClick?: () => void;
	variant?: Variant;
	disabled?: boolean;
	type?: "button" | "submit";
	title?: string;
	className?: string;
	"aria-label"?: string;
}) {
	return (
		<button
			type={type}
			onClick={onClick}
			disabled={disabled}
			title={title}
			aria-label={ariaLabel}
			className={cx(
				"inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-50",
				variants[variant],
				className,
			)}
		>
			{children}
		</button>
	);
}

export type SaveState = { status: "idle" | "saving" | "saved" | "error"; message?: string };

/** Runs a server action with a pending state and a result message. */
export function useSave() {
	const t = useT();
	const [state, setState] = useState<SaveState>({ status: "idle" });
	const [pending, startTransition] = useTransition();

	/**
	 * `optimistic` runs first, inside the transition: use it to show the result at once
	 * (see useOptimisticBaseline). React drops optimistic state when the transition ends,
	 * so on failure the UI falls back to the server's state by itself.
	 */
	function run<T>(
		action: () => Promise<ActionResult<T>>,
		onDone?: (result: ActionResult<T>) => void,
		savedMessage = t("Saved.", "تم الحفظ."),
		optimistic?: () => void,
	) {
		setState({ status: "saving" });
		startTransition(async () => {
			optimistic?.();
			try {
				const result = await action();
				setState(result.ok ? { status: "saved", message: savedMessage } : { status: "error", message: result.error });
				onDone?.(result);
			} catch {
				setState({ status: "error", message: t("Could not reach the server. Nothing was saved.", "تعذّر الاتصال بالخادم، ولم يُحفظ شيء.") });
			}
		});
	}
	return { state, pending, run, setState };
}

/**
 * The last saved value of an editor, updated optimistically: call `markSaved(value)` when a
 * save starts and the editor reads as saved at once. When the save finishes, the baseline
 * becomes the server's value again: the new one on success, the old one on failure (so the
 * edits show as unsaved again, next to the error).
 */
export function useOptimisticBaseline<T>(saved: T) {
	const [baseline, markSaved] = useOptimistic(saved, (_current: T, next: T) => next);
	return [baseline, markSaved] as const;
}

/** Deep comparison for editor state (plain JSON data). */
export const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

export function SaveStatus({ state }: { state: SaveState }) {
	const t = useT();
	if (state.status === "idle") return null;
	return (
		<p
			role={state.status === "error" ? "alert" : "status"}
			className={cx(
				"text-sm",
				state.status === "error" && "font-medium text-red-700",
				state.status === "saved" && "text-emerald-700",
				state.status === "saving" && "text-stone-500",
			)}
		>
			{state.status === "saving" ? t("Saving…", "جارٍ الحفظ…") : state.message}
		</p>
	);
}

/** Save button plus its status line. */
export function SaveBar({ label, onSave, state, pending, dirty = true }: { label?: string; onSave: () => void; state: SaveState; pending: boolean; dirty?: boolean }) {
	const t = useT();
	return (
		<div className="mt-5 flex flex-wrap items-center gap-3 border-t border-stone-100 pt-4">
			<Button variant="primary" onClick={onSave} disabled={pending || !dirty}>
				{pending ? t("Saving…", "جارٍ الحفظ…") : (label ?? t("Save", "حفظ"))}
			</Button>
			<SaveStatus state={state} />
			{!dirty && state.status === "idle" ? <span className="text-xs text-stone-400">{t("No changes", "لا تغييرات")}</span> : null}
		</div>
	);
}

export function move<T>(list: T[], index: number, delta: number): T[] {
	const target = index + delta;
	if (target < 0 || target >= list.length) return list;
	const next = [...list];
	[next[index], next[target]] = [next[target], next[index]];
	return next;
}

/** Up / down / remove buttons for an ordered list row. */
export function OrderControls({ index, count, onMove, onRemove, label }: { index: number; count: number; onMove: (delta: number) => void; onRemove?: () => void; label: string }) {
	const t = useT();
	return (
		<div className="flex shrink-0 items-center gap-1">
			<Button variant="ghost" onClick={() => onMove(-1)} disabled={index === 0} aria-label={t(`Move ${label} up`, `نقل ${label} إلى الأعلى`)} title={t("Move up", "إلى الأعلى")}>
				↑
			</Button>
			<Button variant="ghost" onClick={() => onMove(1)} disabled={index === count - 1} aria-label={t(`Move ${label} down`, `نقل ${label} إلى الأسفل`)} title={t("Move down", "إلى الأسفل")}>
				↓
			</Button>
			{onRemove ? (
				<Button variant="ghost" onClick={onRemove} aria-label={t(`Remove ${label}`, `إزالة ${label}`)} title={t("Remove", "إزالة")} className="text-red-600">
					✕
				</Button>
			) : null}
		</div>
	);
}
