"use client";

import { motion } from "motion/react";

/** The trade-colour bar along the bottom edge of a cover photo. Wipes in from the inline start. */
export function CoverBar() {
	return (
		<motion.span
			aria-hidden
			initial={{ scaleX: 0 }}
			animate={{ scaleX: 1 }}
			transition={{ duration: 1, ease: [0.16, 1, 0.3, 1], delay: 0.2 }}
			className="pointer-events-none absolute inset-x-0 bottom-0 block h-3 origin-left bg-trade wide:h-3.5 rtl:origin-right"
		/>
	);
}
