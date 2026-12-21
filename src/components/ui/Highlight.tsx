import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/src/lib/cn";
import { tradeStyle, type TradeColorProps } from "./trade";

export interface HighlightProps extends TradeColorProps {
	/** The trade word. A string is highlighted word by word, so it can wrap. */
	children: ReactNode;
	/** false: bar wiped out (light surfaces) / word in the text colour (dark surfaces). Default true. */
	active?: boolean;
	className?: string;
}

/**
 * A trade word that is right on every surface.
 * Light surface: the text keeps its colour and a thick trade-colour bar sits
 * behind its lower third; `active` wipes it in from the inline start.
 * Dark surface: no bar, the word itself takes the trade colour.
 * Which one applies comes from the surface it sits on, in CSS (.highlight).
 */
export function Highlight({ children, active = true, className, trade, color }: HighlightProps) {
	const words = typeof children === "string" ? children.split(/\s+/).filter(Boolean) : null;

	return (
		<span
			className={cn("highlight", className)}
			data-active={active}
			style={tradeStyle({ trade, color })}
		>
			{words ? (
				words.map((word, i) => (
					<span key={i}>
						<span className="highlight-word" style={{ "--i": i } as CSSProperties}>
							<span aria-hidden className="highlight-bar" />
							{word}
						</span>
						{i < words.length - 1 ? " " : null}
					</span>
				))
			) : (
				<span className="highlight-word">
					<span aria-hidden className="highlight-bar" />
					{children}
				</span>
			)}
		</span>
	);
}
