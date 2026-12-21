import { Link } from "@/src/i18n/routing";
import { cn } from "@/src/lib/cn";

export interface SectionTitleProps {
	title: string;
	/** Heading level. Default h2. */
	as?: "h1" | "h2" | "h3";
	/** Optional link at the end of the row ("All 14 projects"). */
	link?: { href: string; label: string };
	id?: string;
	className?: string;
}

/** Display title with an optional end-side link, bottom-aligned. */
export function SectionTitle({ title, as: Tag = "h2", link, id, className }: SectionTitleProps) {
	return (
		<div
			className={cn(
				"mb-[clamp(20px,3vw,40px)] flex flex-wrap items-end justify-between gap-x-6 gap-y-3",
				className,
			)}
		>
			<Tag id={id} className="t-display text-title">
				{title}
			</Tag>
			{link ? (
				<Link
					href={link.href}
					className="group/link relative pb-1 leading-[1.3] font-bold"
				>
					{link.label}
					<span
						aria-hidden
						className="absolute inset-x-0 bottom-0 h-0.5 origin-left rtl:origin-right bg-current transition-transform duration-500 ease-out-expo group-hover/link:scale-x-[0.4]"
					/>
				</Link>
			) : null}
		</div>
	);
}
