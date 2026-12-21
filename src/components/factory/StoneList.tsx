import { Reveal } from "@/src/components/ui/Reveal";

/**
 * The stones as large display words, one per row. Pointing at a row dims the
 * others, nudges the word and marks it in the stone yellow: a highlighter bar
 * on the light theme, the word itself on the dark theme (yellow text only
 * passes contrast on dark). Decorative only: the rows are not controls.
 */
export function StoneList({ stones }: { stones: string[] }) {
	return (
		<ul className="group/stones border-t-[1.5px] border-rule">
			{stones.map((name, i) => (
				<Reveal as="li" key={name} delay={i * 0.07}>
					<div className="group/stone flex items-baseline justify-between gap-x-6 border-b-[1.5px] border-rule py-[clamp(10px,1.5vw,20px)] transition-opacity duration-300 ease-out group-hover/stones:opacity-30 hover:opacity-100!">
						<span className="t-display relative isolate inline-block text-[clamp(2.3rem,9.4vw,8.4rem)] transition-[transform,color] duration-500 ease-out-expo group-hover/stone:translate-x-[0.1em] rtl:group-hover/stone:-translate-x-[0.1em] dark:group-hover/stone:text-trade-stone">
							<span
								aria-hidden
								className="absolute -inset-x-[0.08em] bottom-[var(--highlight-bottom)] -z-10 h-[0.36em] origin-left scale-x-0 bg-trade-stone transition-transform duration-700 ease-out-expo group-hover/stone:scale-x-100 rtl:origin-right dark:hidden"
							/>
							{name}
						</span>
						<span aria-hidden className="t-tag shrink-0 text-soft">
							{String(i + 1).padStart(2, "0")}
						</span>
					</div>
				</Reveal>
			))}
		</ul>
	);
}
