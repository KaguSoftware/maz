"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useMotionValueEvent, useScroll } from "motion/react";
import { Link, usePathname } from "@/src/i18n/routing";
import { WhatsAppIcon } from "@/src/components/ui/WhatsAppIcon";
import { cn } from "@/src/lib/cn";
import { isActive, type NavItem } from "./links";
import { LocaleSwitch } from "./LocaleSwitch";
import { MobileMenu } from "./MobileMenu";
import { ThemeToggle } from "./ThemeToggle";

export interface NavBarProps {
	brand: string;
	home: NavItem;
	links: NavItem[];
	labels: {
		menu: string;
		close: string;
		locale: string;
		localeAria: string;
		whatsapp: string;
		email: string;
		toLight: string;
		toDark: string;
	};
	whatsapp: { href: string; display: string };
	email: string;
}

type NavState = "top" | "pinned" | "hidden";

/** Below this the bar is transparent and part of the page. */
const TOP = 16;
/** Scrolling down from the top, the bar only leaves after this. */
const LEAVE = 96;
/** Scroll movement smaller than this is ignored. */
const JITTER = 4;
/**
 * Scrolling up must cover this much, since the last change of direction,
 * before the bar comes back: a little more than one wheel notch. Without it a
 * reader hesitating (a little up, a little down) slides the bar in and out on
 * every change of direction, right over the hero's copy.
 */
const REVEAL = 120;
/** Scrolling down this much sends a returned bar away again. */
const CONCEAL = 40;

/**
 * Transparent at the top of a page, in the theme's text colour. Further down
 * it hides on scroll down and returns on scroll up as a compact bar on the
 * theme surface. The start-colour hint and overlay mode are pure CSS
 * (globals.css, ".nav").
 */
export function NavBar({ brand, home, links, labels, whatsapp, email }: NavBarProps) {
	const pathname = usePathname();
	const [open, setOpen] = useState(false);
	const header = useRef<HTMLElement>(null);
	const menuButton = useRef<HTMLButtonElement>(null);
	const lastY = useRef(0);
	/** Where the scroll last changed direction, and which way it goes since: 1 down, -1 up. */
	const turn = useRef({ y: 0, dir: 0 });
	const { scrollY } = useScroll();

	// The state lives on the element, not in React: scrolling never re-renders.
	const apply = useCallback((y: number) => {
		const el = header.current;
		if (!el) return;
		const current = (el.dataset.state as NavState | undefined) ?? "top";
		const delta = y - lastY.current;
		if (y > TOP && Math.abs(delta) < JITTER) return;
		lastY.current = y;

		const dir = delta > 0 ? 1 : -1;
		if (dir !== turn.current.dir) turn.current = { y: y - delta, dir };
		const travel = Math.abs(y - turn.current.y);

		let next: NavState = current;
		if (y <= TOP) next = "top";
		else if (dir < 0) next = current === "hidden" && travel < REVEAL ? "hidden" : "pinned";
		else if (current === "top") next = y <= LEAVE ? "top" : "hidden";
		else if (travel >= CONCEAL) next = "hidden";
		if (next !== current) el.dataset.state = next;
	}, []);

	useMotionValueEvent(scrollY, "change", apply);

	// A reload or a back navigation can start mid-page.
	useEffect(() => {
		const y = window.scrollY;
		lastY.current = y;
		if (y > TOP && header.current) header.current.dataset.state = "pinned";
	}, []);

	const close = useCallback((restoreFocus = true) => {
		setOpen(false);
		if (restoreFocus) menuButton.current?.focus();
	}, []);

	// The menu only exists below 860px, and never survives a history move.
	useEffect(() => {
		if (!open) return;
		const wide = window.matchMedia("(min-width: 53.75rem)");
		const shut = () => setOpen(false);
		wide.addEventListener("change", shut);
		window.addEventListener("popstate", shut);
		return () => {
			wide.removeEventListener("change", shut);
			window.removeEventListener("popstate", shut);
		};
	}, [open]);

	return (
		<>
			<header
				ref={header}
				data-shell
				data-state="top"
				className="nav fixed inset-x-0 top-0 z-50"
			>
				<div aria-hidden className="nav-bg absolute inset-0 border-b border-rule bg-surface" />
				<div className="nav-row wrap relative flex items-center gap-2 min-[22.5rem]:gap-3 wide:gap-4">
					<Link
						href={home.href}
						dir="ltr"
						aria-label={`${brand}, ${home.label}`}
						className="t-wordmark -mx-1 px-1 py-2 text-[1.45rem]"
					>
						{brand}
					</Link>

					<nav aria-label={labels.menu} className="ms-auto hidden items-center gap-7 wide:flex">
						<ul className="flex items-center gap-7">
							{links.map((link) => {
								const active = isActive(pathname, link.href);
								return (
									<li key={link.href}>
										<Link
											href={link.href}
											aria-current={active ? "page" : undefined}
											className="group/nav relative block py-2 leading-[1.3] font-semibold"
										>
											{link.label}
											<span
												aria-hidden
												className={cn(
													"absolute inset-x-0 bottom-0 h-[2.5px] origin-left rounded-full bg-current transition-transform duration-500 ease-out-expo rtl:origin-right",
													active ? "scale-x-100" : "scale-x-0 group-hover/nav:scale-x-100",
												)}
											/>
										</Link>
									</li>
								);
							})}
						</ul>
					</nav>

					{/* The link has the other language's direction, so the margin sits on a wrapper. */}
					<span className="ms-auto flex shrink-0 wide:ms-0">
						<LocaleSwitch
							label={labels.locale}
							ariaLabel={labels.localeAria}
							compact
							className="min-h-[44px] wide:min-h-[38px]"
						/>
					</span>

					{/* Below 860px the toggle is in the menu; above it there is no menu. */}
					<span className="hidden wide:flex">
						<ThemeToggle labels={labels} />
					</span>

					{/* The glyph alone until there is room for its name. */}
					<a
						href={whatsapp.href}
						target="_blank"
						rel="noopener noreferrer"
						aria-label={labels.whatsapp}
						className="inline-flex size-[44px] shrink-0 items-center justify-center gap-2 rounded-full border-[1.5px] border-current text-[0.94rem] leading-[1.2] font-bold whitespace-nowrap transition-transform duration-200 ease-out hover:-translate-y-0.5 active:translate-y-px wide:size-[38px] lg:w-auto lg:px-4"
					>
						<WhatsAppIcon className="shrink-0 wide:size-[17px]" />
						<span className="hidden lg:inline">{labels.whatsapp}</span>
					</a>

					<button
						ref={menuButton}
						type="button"
						aria-haspopup="dialog"
						aria-expanded={open}
						aria-controls="site-menu"
						onClick={() => setOpen(true)}
						className="inline-flex min-h-[44px] items-center rounded-full border-[1.5px] border-current px-5 leading-[1.2] font-bold transition-transform duration-200 ease-out active:translate-y-px wide:hidden"
					>
						{labels.menu}
					</button>
				</div>
			</header>

			<MobileMenu
				open={open}
				onClose={close}
				pathname={pathname}
				brand={brand}
				items={[home, ...links]}
				labels={labels}
				whatsapp={whatsapp}
				email={email}
			/>
		</>
	);
}
