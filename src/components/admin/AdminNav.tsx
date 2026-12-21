"use client";

import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import { type Bi, type Lang, pick } from "@/src/lib/admin/i18n";
import { useLang } from "./i18n";
import { cx } from "./ui";

interface NavLink {
	href: string;
	label: Bi;
	/** Active only on this exact path (section home pages). */
	exact?: boolean;
}

interface Section {
	key: "manage" | "website";
	label: Bi;
	home: string;
	groups: ReadonlyArray<{ label: Bi; links: readonly NavLink[] }>;
}

/** Two separate panels: Management (the main one) and Website. The sidebar shows one at a time. */
export const ADMIN_SECTIONS: readonly Section[] = [
	{
		key: "manage",
		label: { en: "Management", ar: "الإدارة" },
		home: "/admin/manage",
		groups: [
			{
				label: { en: "Work", ar: "العمل" },
				links: [
					{ href: "/admin/manage", label: { en: "Dashboard", ar: "لوحة المتابعة" }, exact: true },
					{ href: "/admin/manage/jobs", label: { en: "Jobs", ar: "المشاريع" } },
					{ href: "/admin/manage/quotes", label: { en: "Quotes", ar: "عروض الأسعار" } },
				],
			},
			{
				label: { en: "Money", ar: "المالية" },
				links: [
					{ href: "/admin/manage/payments", label: { en: "Client payments", ar: "دفعات العملاء" } },
					{ href: "/admin/manage/expenses", label: { en: "Expenses", ar: "المصروفات" } },
					{ href: "/admin/manage/workers", label: { en: "Workers & wages", ar: "العمال والأجور" } },
				],
			},
			{
				label: { en: "Directory", ar: "الدليل" },
				links: [
					{ href: "/admin/manage/clients", label: { en: "Clients", ar: "العملاء" } },
					{ href: "/admin/manage/suppliers", label: { en: "Suppliers", ar: "الموردون" } },
					{ href: "/admin/manage/materials", label: { en: "Material prices", ar: "أسعار المواد" } },
				],
			},
		],
	},
	{
		key: "website",
		label: { en: "Website", ar: "الموقع" },
		home: "/admin",
		groups: [
			{
				label: { en: "Content", ar: "المحتوى" },
				links: [
					{ href: "/admin", label: { en: "Overview", ar: "نظرة عامة" }, exact: true },
					{ href: "/admin/projects", label: { en: "Projects", ar: "المشاريع المعروضة" } },
					{ href: "/admin/walls", label: { en: "Layout", ar: "ترتيب الصفحات" } },
					{ href: "/admin/trades", label: { en: "Trades", ar: "التخصصات" } },
				],
			},
			{
				label: { en: "Text & settings", ar: "النصوص والإعدادات" },
				links: [
					{ href: "/admin/text", label: { en: "Page text", ar: "نصوص الصفحات" } },
					{ href: "/admin/legal", label: { en: "Legal pages", ar: "الصفحات القانونية" } },
					{ href: "/admin/settings", label: { en: "Settings & photos", ar: "الإعدادات والصور" } },
					{ href: "/admin/media", label: { en: "Media library", ar: "مكتبة الوسائط" } },
				],
			},
		],
	},
];

export const sectionOf = (pathname: string) => (pathname === "/admin/manage" || pathname.startsWith("/admin/manage/") ? ADMIN_SECTIONS[0] : ADMIN_SECTIONS[1]);

const isActive = (link: NavLink, pathname: string) => (link.exact ? pathname === link.href : pathname === link.href || pathname.startsWith(`${link.href}/`));

export function AdminNav() {
	const pathname = usePathname();
	const lang = useLang();
	const current = sectionOf(pathname);

	return (
		<div className="flex min-h-0 min-w-0 flex-col gap-4">
			{/* Section switch: each section is its own panel. */}
			<nav aria-label={lang === "ar" ? "أقسام لوحة التحكم" : "Admin sections"} className="grid grid-cols-2 gap-1 rounded-xl bg-stone-100 p-1">
				{ADMIN_SECTIONS.map((s) => {
					const active = s.key === current.key;
					return (
						<Link
							key={s.key}
							href={s.home}
							aria-current={active ? "true" : undefined}
							className={cx(
								"min-w-0 truncate rounded-lg px-1 py-1.5 text-center text-[13px] font-medium transition",
								active ? "bg-white text-stone-900 shadow-sm" : "text-stone-500 hover:text-stone-900",
							)}
						>
							{pick(lang, s.label)}
						</Link>
					);
				})}
			</nav>

			<nav aria-label={pick(lang, current.label)} className="min-h-0 min-w-0 md:overflow-y-auto">
				{/* Phones: one scrolling row. Larger screens: short groups. */}
				<ul className="-mx-4 flex gap-1 overflow-x-auto px-4 pb-1 md:hidden">
					{current.groups.flatMap((g) => g.links).map((link) => (
						<li key={link.href} className="shrink-0">
							<NavItem link={link} active={isActive(link, pathname)} lang={lang} />
						</li>
					))}
				</ul>
				<div className="hidden gap-5 md:grid">
					{current.groups.map((group) => (
						<div key={group.label.en} className="grid gap-1">
							<p id={`nav-${current.key}-${group.label.en}`} className="px-3 text-[11px] font-semibold text-stone-400 ltr:tracking-wider ltr:uppercase rtl:text-xs">
								{pick(lang, group.label)}
							</p>
							<ul aria-labelledby={`nav-${current.key}-${group.label.en}`} className="grid gap-0.5">
								{group.links.map((link) => (
									<li key={link.href}>
										<NavItem link={link} active={isActive(link, pathname)} lang={lang} />
									</li>
								))}
							</ul>
						</div>
					))}
				</div>
			</nav>
		</div>
	);
}

/**
 * No full prefetch here: a prefetch that reads the database while a save is running can store
 * the old rows after the save expired the cache. Admin pages come from the server cache, so a
 * click is fast anyway; the dot shows while it loads.
 */
function NavItem({ link, active, lang }: { link: NavLink; active: boolean; lang: Lang }) {
	return (
		<Link
			href={link.href}
			aria-current={active ? "page" : undefined}
			className={cx("flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm whitespace-nowrap", active ? "bg-stone-900 font-medium text-white" : "text-stone-700 hover:bg-stone-100")}
		>
			{pick(lang, link.label)}
			<PendingDot />
		</Link>
	);
}

/** Shown on a clicked link until its page is there (only when it was not prefetched yet). */
function PendingDot() {
	const { pending } = useLinkStatus();
	return <span aria-hidden className={cx("size-1.5 shrink-0 rounded-full bg-current transition-opacity", pending ? "animate-pulse opacity-70" : "opacity-0")} />;
}
