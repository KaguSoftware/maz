import type { CSSProperties, ElementType, ReactNode } from "react";
import { cn } from "@/src/lib/cn";
import styles from "./enter.module.css";

/**
 * The page entrance of the factory, about and contact pages: CSS animations
 * that play once on load, so the first screen never waits for JavaScript.
 * (Below the fold, use the shell's `Reveal`, which plays in view.)
 * Reduced motion and print: no animation, everything is simply there.
 */

/** The class of one entrance move, for elements that cannot take a wrapper. */
export const enter = {
	rise: styles.rise,
	fade: styles.fade,
	wipe: styles.wipe,
	grow: styles.grow,
} as const;

/** Inline style for the delay (seconds) and, for staggers, the index (70ms steps). */
export function enterStyle(delay = 0, index?: number): CSSProperties {
	return {
		"--enter-delay": `${delay}s`,
		...(index === undefined ? null : { "--i": index }),
	} as CSSProperties;
}

export interface EnterProps {
	children: ReactNode;
	/** `rise` (default): fade up 28px. `fade`: opacity only. `wipe`: clip from the top edge, for photos. */
	kind?: "rise" | "fade" | "wipe";
	/** Seconds after load. */
	delay?: number;
	as?: ElementType;
	className?: string;
}

export function Enter({ children, kind = "rise", delay = 0, as, className }: EnterProps) {
	const Tag: ElementType = as ?? "div";
	return (
		<Tag className={cn(enter[kind], className)} style={enterStyle(delay)}>
			{children}
		</Tag>
	);
}

export interface EnterTextProps {
	text: string;
	as?: "h1" | "h2" | "p" | "span";
	/** Seconds before the first word moves. */
	delay?: number;
	id?: string;
	/** Type classes: "t-display text-mega". */
	className?: string;
}

/**
 * Display text whose words rise out of a mask in a short stagger. Whole words
 * only, so Arabic joins stay intact. Screen readers get the plain string.
 */
export function EnterText({ text, as: Tag = "span", delay = 0, id, className }: EnterTextProps) {
	const words = text.split(/\s+/).filter(Boolean);
	return (
		<Tag id={id} className={className}>
			<span className="sr-only">{text}</span>
			<span aria-hidden className="block">
				{words.map((word, i) => (
					<span key={i}>
						<span className={styles.mask}>
							<span className={styles.word} style={enterStyle(delay, i)}>
								{word}
							</span>
						</span>
						{i < words.length - 1 ? " " : null}
					</span>
				))}
			</span>
		</Tag>
	);
}
