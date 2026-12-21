import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/src/lib/cn";

export interface Stat {
	label: string;
	value: ReactNode;
	hint?: ReactNode;
	href?: string;
	tone?: "default" | "good" | "warn" | "bad";
}

const TONE = {
	default: "border-stone-200",
	good: "border-emerald-300 bg-emerald-50/50",
	warn: "border-amber-300 bg-amber-50/60",
	bad: "border-red-300 bg-red-50/60",
};

/** A row of figures. Server component. */
export function Stats({ items, className }: { items: Stat[]; className?: string }) {
	return (
		<ul className={cn("grid gap-3 sm:grid-cols-2 lg:grid-cols-4", className)}>
			{items.map((s) => {
				const body = (
					<>
						<span className="block text-xs font-medium text-stone-500">{s.label}</span>
						<span className="mt-1 block text-xl font-bold tabular-nums text-stone-900">{s.value}</span>
						{s.hint ? <span className="mt-0.5 block text-xs text-stone-500">{s.hint}</span> : null}
					</>
				);
				const cls = cn("block h-full rounded-xl border bg-white p-4 shadow-sm", TONE[s.tone ?? "default"]);
				return (
					<li key={s.label}>
						{s.href ? (
							<Link href={s.href} className={cn(cls, "hover:border-stone-500")}>
								{body}
							</Link>
						) : (
							<div className={cls}>{body}</div>
						)}
					</li>
				);
			})}
		</ul>
	);
}

/** Section wrapper for management pages (server-safe twin of ui.tsx's Card). */
export function Section({ title, description, children, id, actions }: { title: string; description?: ReactNode; children: ReactNode; id?: string; actions?: ReactNode }) {
	return (
		<section id={id} className="scroll-mt-6 rounded-xl border border-stone-200 bg-white p-5 shadow-sm">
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

/** Received out of total, as a bar. */
export function Progress({ value, total, label }: { value: number; total: number; label: string }) {
	const pct = total > 0 ? Math.max(0, Math.min(100, (value / total) * 100)) : 0;
	return (
		<div role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)} className="h-2 w-full min-w-16 overflow-hidden rounded-full bg-stone-200">
			<div className="h-full rounded-full bg-emerald-600" style={{ width: `${pct}%` }} />
		</div>
	);
}
