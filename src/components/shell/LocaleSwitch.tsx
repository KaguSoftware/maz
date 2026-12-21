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
	/** Below 375px, a round button with the short name (EN / ع). */
	compact?: boolean;
	className?: string;
}

const SHORT = { ar: "ع", en: "EN" } as const;

/** Link to the same page in the other language. Query and hash are kept. */
export function LocaleSwitch({ label, ariaLabel, compact, className }: LocaleSwitchProps) {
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
				compact && "max-[23.4375rem]:w-[44px] max-[23.4375rem]:justify-center max-[23.4375rem]:px-0",
				className,
			)}
		>
			{compact ? (
				<>
					<span className="max-[23.4375rem]:hidden">{label}</span>
					<span className="hidden max-[23.4375rem]:inline">{SHORT[other]}</span>
				</>
			) : (
				label
			)}
		</Link>
	);
}
