"use client";

import { type CSSProperties, useEffect, useRef } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Link } from "@/src/i18n/routing";
import { cn } from "@/src/lib/cn";
import { isActive, type NavItem } from "./links";
import { lockScroll, unlockScroll } from "./scroll";
import { ThemeToggle } from "./ThemeToggle";

export interface MobileMenuProps {
	open: boolean;
	/** `restoreFocus` false when the page is about to change. */
	onClose: (restoreFocus?: boolean) => void;
	pathname: string;
	brand: string;
	items: NavItem[];
	labels: {
		menu: string;
		close: string;
		whatsapp: string;
		email: string;
		toLight: string;
		toDark: string;
	};
	whatsapp: { href: string; display: string };
	email: string;
}

const EASE = [0.16, 1, 0.3, 1] as const;

/** One trade colour per link, in story order. */
const DOTS = [
	"bg-trade-hardscape",
	"bg-trade-stone",
	"bg-trade-facades",
	"bg-trade-floors",
	"bg-trade-reno",
] as const;

const FOCUSABLE = 'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';

const list = {
	hidden: {},
	shown: { transition: { staggerChildren: 0.06, delayChildren: 0.18 } },
};

const item = {
	hidden: { opacity: 0, y: 36 },
	shown: { opacity: 1, y: 0, transition: { duration: 0.7, ease: EASE } },
};

/** Full-screen menu below 860px: ink surface, display-size links, focus trap, Escape, scroll lock. */
export function MobileMenu({
	open,
	onClose,
	pathname,
	brand,
	items,
	labels,
	whatsapp,
	email,
}: MobileMenuProps) {
	const reduce = useReducedMotion();
	const panel = useRef<HTMLDivElement>(null);
	const closeButton = useRef<HTMLButtonElement>(null);
	// Labels are edited in /admin, so the type size follows the longest word: it has to fit one line.
	const longest = Math.max(1, ...items.flatMap((link) => link.label.split(/\s+/)).map((word) => word.length));

	useEffect(() => {
		if (!open) return;
		lockScroll();
		closeButton.current?.focus();

		const onKeyDown = (event: KeyboardEvent) => {
			if (event.key === "Escape") {
				event.preventDefault();
				onClose();
				return;
			}
			if (event.key !== "Tab" || !panel.current) return;
			const focusable = Array.from(panel.current.querySelectorAll<HTMLElement>(FOCUSABLE));
			if (focusable.length === 0) return;
			const first = focusable[0];
			const last = focusable[focusable.length - 1];
			const active = document.activeElement;
			if (event.shiftKey && (active === first || !panel.current.contains(active))) {
				event.preventDefault();
				last.focus();
			} else if (!event.shiftKey && (active === last || !panel.current.contains(active))) {
				event.preventDefault();
				first.focus();
			}
		};

		document.addEventListener("keydown", onKeyDown);
		return () => {
			document.removeEventListener("keydown", onKeyDown);
			unlockScroll();
		};
	}, [open, onClose]);

	const wipe = reduce
		? { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 } }
		: {
				initial: { clipPath: "inset(0% 0% 100% 0%)" },
				animate: { clipPath: "inset(0% 0% 0% 0%)" },
				exit: { clipPath: "inset(0% 0% 100% 0%)" },
			};

	return (
		<AnimatePresence>
			{open ? (
				<motion.div
					key="site-menu"
					ref={panel}
					id="site-menu"
					role="dialog"
					aria-modal="true"
					aria-label={labels.menu}
					data-shell
					data-surface="ink"
					data-lenis-prevent
					className="fixed inset-0 z-[60] flex flex-col overflow-x-hidden overflow-y-auto overscroll-contain wide:hidden"
					{...wipe}
					transition={{ duration: reduce ? 0.15 : 0.55, ease: EASE }}
				>
					<div className="wrap flex h-[var(--nav-h)] shrink-0 items-center justify-between gap-6">
						<Link
							href="/"
							dir="ltr"
							onClick={() => onClose(false)}
							className="t-wordmark -mx-1 px-1 py-2 text-[1.45rem]"
						>
							{brand}
						</Link>
						<span className="flex items-center gap-2 min-[22.5rem]:gap-3">
							<ThemeToggle labels={labels} className="size-[44px]" />
							<button
								ref={closeButton}
								type="button"
								onClick={() => onClose()}
								className="inline-flex min-h-[44px] items-center rounded-full border-[1.5px] border-current bg-on-surface px-5 leading-[1.2] font-bold text-surface transition-transform duration-200 ease-out focus-visible:outline-on-surface active:translate-y-px"
							>
								{labels.close}
							</button>
						</span>
					</div>

					<motion.nav
						aria-label={labels.menu}
						className="wrap flex flex-1 flex-col justify-center py-6"
						variants={list}
						initial="hidden"
						animate="shown"
					>
						<ul style={{ "--longest": longest } as CSSProperties}>
							{items.map((link, i) => {
								const active = isActive(pathname, link.href);
								return (
									<motion.li key={link.href} variants={item} className="border-b-[1.5px] border-rule">
										<Link
											href={link.href}
											aria-current={active ? "page" : undefined}
											onClick={() => onClose(false)}
											className="group/item flex min-h-[64px] items-center justify-between gap-5 py-[clamp(8px,1.6dvh,16px)]"
										>
											{/* 36px is the gap and the dot; 0.7em is a wide character of the display face. */}
											<span className="t-display min-w-0 text-[length:min(clamp(2.3rem,min(12vw,8.4dvh),4.6rem),calc((100vw-2*var(--gutter)-36px)/(var(--longest)*0.7)))] wrap-anywhere">
												{link.label}
											</span>
											<span
												aria-hidden
												className={cn(
													"h-4 min-w-4 rounded-full",
													DOTS[i % DOTS.length],
													active ? "w-14" : "w-4 shrink-0",
												)}
											/>
										</Link>
									</motion.li>
								);
							})}
						</ul>
					</motion.nav>

					<motion.div
						className="wrap flex shrink-0 flex-wrap justify-between gap-x-6 gap-y-4 pt-2 pb-[max(24px,env(safe-area-inset-bottom))]"
						initial={{ opacity: 0 }}
						animate={{ opacity: 1 }}
						transition={{ duration: 0.5, delay: reduce ? 0 : 0.5 }}
					>
						<a
							href={whatsapp.href}
							target="_blank"
							rel="noopener noreferrer"
							className="grid gap-0.5"
						>
							<span className="t-tag text-soft">{labels.whatsapp}</span>
							<span dir="ltr" className="t-num text-[length:min(1.35rem,5.9vw)]">
								{whatsapp.display}
							</span>
						</a>
						<a href={`mailto:${email}`} className="grid gap-0.5">
							<span className="t-tag text-soft">{labels.email}</span>
							<span dir="ltr" className="t-num text-[length:min(1.35rem,5.9vw)] break-all">
								{email}
							</span>
						</a>
					</motion.div>
				</motion.div>
			) : null}
		</AnimatePresence>
	);
}
