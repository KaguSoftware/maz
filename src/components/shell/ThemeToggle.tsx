"use client";

import type { MouseEvent } from "react";
import { Moon, Sun } from "lucide-react";
import { cn } from "@/src/lib/cn";
import { getTheme, setTheme, useTheme } from "./theme";

export interface ThemeToggleProps {
	/** common.theme.toLight / common.theme.toDark */
	labels: { toLight: string; toDark: string };
	className?: string;
}

/**
 * Sun in the dark theme, moon in the light one. The icons are swapped by CSS
 * from <html data-theme>, so the first paint is right without JavaScript.
 * Where the browser can, the new theme opens in a circle from the button.
 */
export function ThemeToggle({ labels, className }: ThemeToggleProps) {
	const theme = useTheme();

	const toggle = (event: MouseEvent<HTMLButtonElement>) => {
		const next = getTheme() === "dark" ? "light" : "dark";
		const root = document.documentElement;
		const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
		if (reduce || typeof document.startViewTransition !== "function") {
			setTheme(next);
			return;
		}

		const box = event.currentTarget.getBoundingClientRect();
		const x = box.left + box.width / 2;
		const y = box.top + box.height / 2;
		const radius = Math.hypot(
			Math.max(x, window.innerWidth - x),
			Math.max(y, window.innerHeight - y),
		);

		root.setAttribute("data-theme-switch", "");
		const transition = document.startViewTransition(() => setTheme(next));
		transition.ready
			.then(() => {
				root.animate(
					{
						clipPath: [
							`circle(0px at ${x}px ${y}px)`,
							`circle(${radius}px at ${x}px ${y}px)`,
						],
					},
					{
						duration: 700,
						easing: "cubic-bezier(0.16, 1, 0.3, 1)",
						pseudoElement: "::view-transition-new(root)",
					},
				);
			})
			.catch(() => {});
		transition.finished.finally(() => root.removeAttribute("data-theme-switch"));
	};

	return (
		<button
			type="button"
			onClick={toggle}
			aria-label={theme === "dark" ? labels.toLight : labels.toDark}
			className={cn(
				"inline-flex size-[38px] shrink-0 items-center justify-center rounded-full border-[1.5px] border-current",
				"transition-transform duration-200 ease-out hover:-translate-y-0.5 active:translate-y-px",
				className,
			)}
		>
			<Moon aria-hidden size={18} strokeWidth={1.75} className="dark:hidden" />
			<Sun aria-hidden size={18} strokeWidth={1.75} className="hidden dark:block" />
		</button>
	);
}
