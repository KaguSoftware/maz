"use client";

import { useEffect, useRef } from "react";

/**
 * Rendered inside the footer. While the footer is on screen, <html> carries
 * data-page-end and takes the footer's colour (globals.css), so what the
 * browser shows past the end of the page matches it: the strip behind iOS
 * Safari's toolbar and the overscroll. Elsewhere it stays the page colour, for
 * the overscroll at the top.
 */
export function PageEnd() {
	const marker = useRef<HTMLSpanElement>(null);

	useEffect(() => {
		const footer = marker.current?.parentElement;
		if (!footer) return;
		const root = document.documentElement;
		const observer = new IntersectionObserver(([entry]) => {
			root.toggleAttribute("data-page-end", entry.isIntersecting);
		});
		observer.observe(footer);
		return () => {
			observer.disconnect();
			root.removeAttribute("data-page-end");
		};
	}, []);

	return <span ref={marker} hidden />;
}
