import type { CSSProperties } from "react";
import type { Discipline } from "@/src/lib/content/types";

/** The theme token (CSS custom property) behind each trade key (see globals.css). */
export const TRADE_TOKEN: Record<Discipline, string> = {
	Hardscape: "--color-trade-hardscape",
	FinishingDecor: "--color-trade-stone",
	Facades: "--color-trade-facades",
	RaisedFloor: "--color-trade-floors",
	Renovation: "--color-trade-reno",
};

export const TRADE_VAR = Object.fromEntries(
	Object.entries(TRADE_TOKEN).map(([key, token]) => [key, `var(${token})`]),
) as Record<Discipline, string>;

const HEX = /^#[0-9A-Fa-f]{6}$/;

/** `:root { --color-trade-…: #… }` for the colours saved in /admin. Non-hex values are skipped. */
export function tradeColorCss(trades: Array<{ key: Discipline; color: string }>): string {
	const decls = trades
		.filter((trade) => HEX.test(trade.color))
		.map((trade) => `${TRADE_TOKEN[trade.key]}:${trade.color}`);
	return decls.length ? `:root{${decls.join(";")}}` : "";
}

export interface TradeColorProps {
	/** Trade key. Preferred: resolves to the theme token. */
	trade?: Discipline;
	/** Any CSS colour (e.g. `tradeColor(key)`). Wins over `trade`. */
	color?: string;
}

/** Inline style that sets `--trade` for a subtree, or undefined when no colour was given. */
export function tradeStyle({ trade, color }: TradeColorProps): CSSProperties | undefined {
	const value = color ?? (trade ? TRADE_VAR[trade] : undefined);
	return value ? ({ "--trade": value } as CSSProperties) : undefined;
}
