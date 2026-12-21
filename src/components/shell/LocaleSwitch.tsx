"use client";

import type { MouseEvent } from "react";
import { useLocale } from "next-intl";
import { Link, usePathname, useRouter } from "@/src/i18n/routing";
import { cn } from "@/src/lib/cn";

export interface LocaleSwitchProps {
	/** Name of the other language, in that language (common.locale.switch). */
	label: string;
	/** Accessible name in the current language (common.locale.switchLabel). */
	ariaLabel: string;
	className?: string;
}

/** Link to the same page in the other language. Query and hash are kept. */
export function LocaleSwitch({ label, ariaLabel, className }: LocaleSwitchProps) {
	const locale = useLocale();
	const pathname = usePathname();
	const router = useRouter();
	const other = locale === "ar" ? "en" : "ar";

	const keepQuery = (event: MouseEvent<HTMLAnchorElement>) => {
		const extra = window.location.search + window.location.hash;
		if (!extra || event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
		event.preventDefault();
		router.replace(`${pathname}${extra}`, { locale: other });
	};

	return (
		<Link
			href={pathname}
			locale={other}
			hrefLang={other}
			lang={other}
			dir={other === "ar" ? "rtl" : "ltr"}
			aria-label={ariaLabel}
			onClick={keepQuery}
			className={cn(
				"inline-flex min-h-[38px] items-center rounded-full border-[1.5px] border-current px-4 text-[0.94rem] leading-[1.2] font-bold whitespace-nowrap",
				"transition-transform duration-200 ease-out hover:-translate-y-0.5 active:translate-y-px",
				className,
			)}
		>
			{label}
		</Link>
	);
}
