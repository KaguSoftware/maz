export type NavTone = "ink" | "paper";

/**
 * Overlay mode for the nav. While a tone is set on <html data-nav-tone>, the
 * nav stays visible and transparent and takes that text colour. Pass `null`
 * to hand control back (always do so when the scene unmounts or scrolls away).
 * Safe to call every frame: it only touches the DOM when the value changes.
 */
export function setNavTone(tone: NavTone | null): void {
	if (typeof document === "undefined") return;
	const root = document.documentElement;
	const current = root.getAttribute("data-nav-tone");
	if (tone === null) {
		if (current !== null) root.removeAttribute("data-nav-tone");
	} else if (current !== tone) {
		root.setAttribute("data-nav-tone", tone);
	}
}
