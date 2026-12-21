import type Lenis from "lenis";

/**
 * Scroll helpers that work with or without Lenis (it is off under reduced
 * motion). Client only.
 */

let lenis: Lenis | null = null;
let locks = 0;

/** Called by <SmoothScroll>. Not for pages. */
export function registerLenis(instance: Lenis | null): void {
	lenis = instance;
	if (instance && locks > 0) instance.stop();
}

/** Called by <SmoothScroll> on navigation: drops an eased scroll still in flight. */
export function resetScroll(): void {
	lenis?.reset();
}

/** Freeze page scroll (menu, lightbox). Calls nest: pair each with unlockScroll(). */
export function lockScroll(): void {
	locks += 1;
	document.documentElement.setAttribute("data-scroll-locked", "");
	lenis?.stop();
}

export function unlockScroll(): void {
	locks = Math.max(0, locks - 1);
	if (locks > 0) return;
	document.documentElement.removeAttribute("data-scroll-locked");
	lenis?.start();
}

export interface ScrollToOptions {
	/** Pixels added to the target (negative leaves room above it). */
	offset?: number;
	/** Jump without animating. Always true under reduced motion. */
	immediate?: boolean;
	/** Seconds. Lenis only. */
	duration?: number;
}

/** Scroll the page to a pixel position, a selector or an element. */
export function scrollTo(
	target: number | string | HTMLElement,
	{ offset = 0, immediate = false, duration }: ScrollToOptions = {},
): void {
	if (lenis) {
		lenis.scrollTo(target, { offset, immediate, duration });
		return;
	}
	const el = typeof target === "string" ? document.querySelector<HTMLElement>(target) : target;
	const top =
		typeof el === "number"
			? el
			: el
				? el.getBoundingClientRect().top + window.scrollY
				: null;
	if (top === null) return;
	const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
	window.scrollTo({ top: top + offset, behavior: immediate || reduce ? "auto" : "smooth" });
}
