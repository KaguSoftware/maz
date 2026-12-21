import type { ReactNode } from "react";
import { cn } from "@/src/lib/cn";

/** List of big fact rows. Children are `FactRow`s. */
export function FactList({ children, className }: { children: ReactNode; className?: string }) {
	return <ul className={className}>{children}</ul>;
}

export interface FactRowProps {
	/** The big words: "35 years". */
	value: ReactNode;
	/** The small label at the end of the row: "on site". */
	label?: ReactNode;
	className?: string;
}

/** Display-size words, a small label at the end of the row, a hairline under it. */
export function FactRow({ value, label, className }: FactRowProps) {
	return (
		<li
			className={cn(
				"flex flex-wrap items-baseline justify-between gap-x-5 gap-y-1 border-b-[1.5px] border-rule py-[clamp(12px,1.8vw,22px)]",
				className,
			)}
		>
			<b className="t-display text-fact leading-[var(--fact-leading)]">{value}</b>
			{label ? <span className="font-semibold text-soft">{label}</span> : null}
		</li>
	);
}
