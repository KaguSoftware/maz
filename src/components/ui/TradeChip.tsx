import type { MouseEventHandler } from "react";
import { Link } from "@/src/i18n/routing";
import { cn } from "@/src/lib/cn";
import { tradeStyle, type TradeColorProps } from "./trade";

export interface TradeChipProps extends TradeColorProps {
	label: string;
	/** Small number after the label. */
	count?: number;
	/** Selected state: the chip fills with the text colour. */
	pressed?: boolean;
	/** Renders a locale-aware link instead of a button. */
	href?: string;
	/** Link only: keep the scroll position on navigation (filters). */
	scroll?: boolean;
	onClick?: MouseEventHandler<HTMLElement>;
	className?: string;
}

const base =
	"inline-flex min-h-[44px] items-center gap-[9px] rounded-full border-[1.5px] border-on-surface px-4 text-base leading-[1.2] font-bold whitespace-nowrap select-none " +
	"transition-[transform,background-color,color] duration-200 ease-out active:translate-y-px focus-visible:outline-on-surface";

/** Pill with a trade-colour dot, a name and an optional count. Without `trade`/`color` the dot is omitted. */
export function TradeChip({
	label,
	count,
	pressed = false,
	href,
	scroll,
	onClick,
	className,
	trade,
	color,
}: TradeChipProps) {
	const style = tradeStyle({ trade, color });
	const classes = cn(
		base,
		pressed
			? "bg-on-surface text-surface"
			: "bg-transparent text-on-surface hover:bg-on-surface hover:text-surface",
		className,
	);
	const content = (
		<>
			{style ? (
				<span
					aria-hidden
					className="size-[11px] shrink-0 rounded-full bg-trade shadow-[0_0_0_1.5px_currentColor]"
				/>
			) : null}
			<span>{label}</span>
			{count !== undefined ? (
				<span className="text-[0.82rem] font-semibold opacity-70">{count}</span>
			) : null}
		</>
	);

	if (href !== undefined) {
		return (
			<Link
				href={href}
				scroll={scroll}
				onClick={onClick}
				aria-current={pressed ? "true" : undefined}
				className={classes}
				style={style}
			>
				{content}
			</Link>
		);
	}

	return (
		<button type="button" aria-pressed={pressed} onClick={onClick} className={classes} style={style}>
			{content}
		</button>
	);
}
