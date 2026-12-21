import type { MouseEventHandler, ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import { Link } from "@/src/i18n/routing";
import { cn } from "@/src/lib/cn";

interface ButtonBase {
	/** `solid` inverts the surface, `outline` is a 1.5px ring. */
	variant?: "solid" | "outline";
	/** Trailing arrow. Points to the inline end, so it flips in Arabic. */
	arrow?: boolean;
	className?: string;
	children: ReactNode;
}

interface ButtonAsLink extends ButtonBase {
	/** Internal path (locale is added) or a full URL / mailto: / tel:. */
	href: string;
	/** Open in a new tab. Defaults to true for http(s) URLs. */
	newTab?: boolean;
	onClick?: MouseEventHandler<HTMLAnchorElement>;
	"aria-label"?: string;
}

interface ButtonAsButton extends ButtonBase {
	href?: undefined;
	type?: "button" | "submit";
	disabled?: boolean;
	onClick?: MouseEventHandler<HTMLButtonElement>;
	"aria-label"?: string;
	"aria-busy"?: boolean;
}

export type ButtonProps = ButtonAsLink | ButtonAsButton;

const base =
	"group/btn inline-flex min-h-[50px] items-center justify-center gap-2.5 rounded-full border-[1.5px] border-on-surface px-6 text-base leading-[1.2] font-bold select-none " +
	"transition-[transform,background-color,color] duration-200 ease-out " +
	"hover:-translate-y-0.5 active:translate-y-px focus-visible:outline-on-surface " +
	"disabled:pointer-events-none disabled:opacity-45 aria-disabled:pointer-events-none aria-disabled:opacity-45";

const variants = {
	solid: "bg-on-surface text-surface",
	outline: "bg-transparent text-on-surface hover:bg-on-surface hover:text-surface",
} as const;

function Arrow() {
	return (
		<ArrowRight
			aria-hidden
			size={19}
			strokeWidth={1.75}
			className="shrink-0 transition-transform duration-300 ease-out-expo group-hover/btn:translate-x-1 rtl:-scale-x-100 rtl:group-hover/btn:-translate-x-1"
		/>
	);
}

/** Pill button. Renders a locale-aware link, a plain anchor or a button. */
export function Button(props: ButtonProps) {
	const { variant = "solid", arrow = false, className, children } = props;
	const classes = cn(base, variants[variant], className);
	const content = (
		<>
			<span>{children}</span>
			{arrow ? <Arrow /> : null}
		</>
	);

	if (props.href !== undefined) {
		const { href, newTab, onClick } = props;
		if (href.startsWith("/")) {
			return (
				<Link href={href} className={classes} onClick={onClick} aria-label={props["aria-label"]}>
					{content}
				</Link>
			);
		}
		const blank = newTab ?? /^https?:/.test(href);
		return (
			<a
				href={href}
				className={classes}
				onClick={onClick}
				aria-label={props["aria-label"]}
				{...(blank ? { target: "_blank", rel: "noopener noreferrer" } : null)}
			>
				{content}
			</a>
		);
	}

	return (
		<button
			type={props.type ?? "button"}
			disabled={props.disabled}
			onClick={props.onClick}
			aria-label={props["aria-label"]}
			aria-busy={props["aria-busy"]}
			className={classes}
		>
			{content}
		</button>
	);
}
