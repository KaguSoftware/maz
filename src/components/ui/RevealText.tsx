"use client";

import { motion, useReducedMotion } from "motion/react";
import { cn } from "@/src/lib/cn";

const EASE = [0.16, 1, 0.3, 1] as const;

export interface RevealTextProps {
	/** The text. "\n" starts a new line. */
	text: string;
	as?: "h1" | "h2" | "h3" | "p" | "span" | "div";
	/** Rise word by word (default) or line by line. Never by letter: Arabic joins must stay whole. */
	by?: "word" | "line";
	/** Seconds before the first piece moves. */
	delay?: number;
	/** Seconds between pieces. */
	stagger?: number;
	/** `view` (default): once, when scrolled into view. `mount`: straight away. */
	trigger?: "view" | "mount";
	id?: string;
	/** Type classes go here: "t-display text-title". */
	className?: string;
}

/* The mask clips the rising piece. Padding keeps ascenders, descenders and
   Arabic marks inside it; the negative margin gives the space back. */
const MASK = "overflow-hidden py-[0.22em] -my-[0.22em] px-[0.06em] -mx-[0.06em]";

/**
 * Display text that rises out of a mask in a short stagger.
 * Screen readers get the plain string; the animated copy is hidden from them.
 */
export function RevealText({
	text,
	as: Tag = "span",
	by = "word",
	delay = 0,
	stagger = 0.07,
	trigger = "view",
	id,
	className,
}: RevealTextProps) {
	const reduce = useReducedMotion();
	const lines = text.split("\n");
	const piece = {
		hidden: { y: "115%" },
		shown: {
			y: "0%",
			transition: reduce ? { duration: 0 } : { duration: 0.9, ease: EASE },
		},
	};
	const group = {
		hidden: {},
		shown: {
			transition: reduce
				? { staggerChildren: 0 }
				: { staggerChildren: stagger, delayChildren: delay },
		},
	};
	const play =
		trigger === "mount"
			? { animate: "shown" }
			: { whileInView: "shown", viewport: { once: true, amount: 0.5 } };

	return (
		<Tag id={id} className={className}>
			<span className="sr-only">{lines.join(" ")}</span>
			<motion.span aria-hidden className="block" variants={group} initial="hidden" {...play}>
				{lines.map((line, i) =>
					by === "line" ? (
						<span key={i} className={cn("block", MASK)}>
							<motion.span className="block" variants={piece}>
								{line}
							</motion.span>
						</span>
					) : (
						<span key={i} className="block">
							{line.split(/\s+/).filter(Boolean).map((word, j, words) => (
								<span key={j}>
									<span className={cn("inline-block align-bottom", MASK)}>
										<motion.span className="inline-block" variants={piece}>
											{word}
										</motion.span>
									</span>
									{j < words.length - 1 ? " " : null}
								</span>
							))}
						</span>
					),
				)}
			</motion.span>
		</Tag>
	);
}
