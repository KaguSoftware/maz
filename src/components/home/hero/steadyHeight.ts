import { type RefObject, useEffect } from "react";

/** More than any browser's toolbars take: a bigger change is a real one (split screen, unfolding). */
const TOOLBARS = 180;

/**
 * Holds `--view-h` on the story at one pixel height while a phone browser's
 * toolbars slide in and out. The CSS default is 100svh, which should already be
 * constant, but Chrome on iOS resizes the page itself with its toolbars, and
 * every viewport unit follows. Without this the model jumps on each change of
 * scroll direction.
 *
 * The height kept is the smallest one seen (toolbars showing), so nothing ends
 * up under a toolbar. It starts over when the width changes (rotation).
 * `probe` is an element that is 100svh tall.
 */
export function useSteadyHeight(story: RefObject<HTMLElement | null>, probe: RefObject<HTMLElement | null>): void {
	useEffect(() => {
		const element = story.current;
		const ruler = probe.current;
		// Mouse devices have no sliding toolbars: the hero follows the window there.
		if (!element || !ruler || !window.matchMedia("(pointer: coarse)").matches) return;

		let width = 0;
		let height = 0;
		const observer = new ResizeObserver(() => {
			const w = document.documentElement.clientWidth;
			const h = ruler.offsetHeight;
			if (h === 0 || (w === width && h >= height && h <= height + TOOLBARS)) return;
			width = w;
			height = h;
			element.style.setProperty("--view-h", `${h}px`);
		});
		observer.observe(ruler);
		return () => {
			observer.disconnect();
			element.style.removeProperty("--view-h");
		};
	}, [story, probe]);
}
