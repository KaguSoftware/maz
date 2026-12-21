import type { Discipline } from "@/src/lib/content/types";

export type PageClosingProps =
	| { trade: Discipline; hide?: undefined }
	| { hide: true; trade?: undefined };

/**
 * Steers the layout's ClosingBand from inside a page. Render it anywhere in
 * the page, it draws nothing.
 *
 *   <PageClosing trade="Renovation" />   the band floods in that trade colour
 *   <PageClosing hide />                 no band (the contact page is the closing scene)
 *
 * Works without JavaScript: the band reacts through `body:has([data-closing])`.
 */
export function PageClosing(props: PageClosingProps) {
	return <span hidden data-closing={props.hide ? "none" : props.trade} />;
}
