"use client";

import type { CSSProperties, ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";

const EASE = [0.16, 1, 0.3, 1] as const;

const STATES = {
	rise: { hidden: { opacity: 0, y: 28 }, shown: { opacity: 1, y: 0 } },
	clip: {
		hidden: { clipPath: "inset(0% 0% 100% 0%)" },
		shown: { clipPath: "inset(0% 0% 0% 0%)" },
	},
	fade: { hidden: { opacity: 0 }, shown: { opacity: 1 } },
} as const;

export interface RevealProps {
	children: ReactNode;
	/** `rise` (default): fade up 28px. `clip`: wipe from the top edge. `fade`: opacity only. */
	variant?: keyof typeof STATES;
	/** Seconds. For short staggers: index * 0.07. */
	delay?: number;
	as?: "div" | "span" | "li" | "section" | "figure";
	className?: string;
	style?: CSSProperties;
}

/**
 * Reveals its children once, when they scroll into view.
 * The hidden state is server-rendered, so never wrap the LCP element.
 * Reduced motion: no movement, the content just appears.
 */
export function Reveal({
	children,
	variant = "rise",
	delay = 0,
	as = "div",
	className,
	style,
}: RevealProps) {
	const reduce = useReducedMotion();
	const Tag = motion[as];
	const transition = reduce
		? { duration: 0 }
		: { duration: variant === "clip" ? 1 : 0.8, ease: EASE, delay };
	const viewport = { once: true, amount: 0.15 };

	// A clipped element has no visible area, so it would never count as "in
	// view": the outer box is observed and an inner box carries the wipe.
	if (variant === "clip") {
		const Inner = as === "span" ? motion.span : motion.div;
		return (
			<Tag
				className={className}
				style={style}
				initial="hidden"
				whileInView="shown"
				viewport={viewport}
			>
				<Inner className="block h-full w-full" variants={STATES.clip} transition={transition}>
					{children}
				</Inner>
			</Tag>
		);
	}

	return (
		<Tag
			className={className}
			style={style}
			initial={STATES[variant].hidden}
			whileInView={STATES[variant].shown}
			viewport={viewport}
			transition={transition}
		>
			{children}
		</Tag>
	);
}
