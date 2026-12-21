"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import Lenis from "lenis";
import { registerLenis, resetScroll } from "./scroll";

/**
 * Lenis in its default mode: it eases the wheel but still scrolls the real
 * window, so `position: sticky`, Motion `useScroll`, anchors, the scrollbar
 * and keyboard scrolling all behave natively. Off under reduced motion.
 */
export function SmoothScroll() {
	const pathname = usePathname();

	useEffect(() => {
		const query = window.matchMedia("(prefers-reduced-motion: reduce)");
		let instance: Lenis | null = null;

		const sync = () => {
			if (query.matches) {
				instance?.destroy();
				instance = null;
			} else if (!instance) {
				instance = new Lenis({
					autoRaf: true,
					anchors: true,
					lerp: 0.12,
					stopInertiaOnNavigate: true,
				});
			}
			registerLenis(instance);
		};

		sync();
		query.addEventListener("change", sync);
		return () => {
			query.removeEventListener("change", sync);
			instance?.destroy();
			registerLenis(null);
		};
	}, []);

	// The router scrolls on navigation: drop any eased scroll still in flight.
	useEffect(() => {
		resetScroll();
	}, [pathname]);

	return null;
}
