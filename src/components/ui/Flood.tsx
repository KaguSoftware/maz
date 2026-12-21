import type { ComponentPropsWithoutRef, ElementType } from "react";
import { tradeStyle, type TradeColorProps } from "./trade";

type FloodProps<T extends ElementType> = TradeColorProps & {
	as?: T;
	/**
	 * `trade` (default): flat trade colour with ink text, in both themes.
	 * `ink`: always dark. `paper`: always light. `page`: the theme surface.
	 */
	tone?: "trade" | "ink" | "paper" | "page";
} & Omit<ComponentPropsWithoutRef<T>, "as" | "color">;

/**
 * A section painted in one flat colour. Everything inside reads the surface
 * variables, so buttons, chips, rules and soft text adapt on their own.
 */
export function Flood<T extends ElementType = "section">({
	as,
	tone = "trade",
	trade,
	color,
	style,
	...rest
}: FloodProps<T>) {
	const Tag: ElementType = as ?? "section";
	return (
		<Tag
			data-surface={tone}
			style={tone === "trade" ? { ...tradeStyle({ trade, color }), ...style } : style}
			{...rest}
		/>
	);
}
