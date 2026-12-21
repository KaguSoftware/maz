import { getTranslations } from "next-intl/server";
import { getContent } from "@/src/lib/content/fetch";
import { Link } from "@/src/i18n/routing";
import { LEGAL_DOCS, NAV_LINKS } from "./links";
import { LocaleSwitch } from "./LocaleSwitch";
import { ThemeToggle } from "./ThemeToggle";

/** Footer row on ink (always dark; lifted off the page in the dark theme): wordmark, role, links, locale and theme switches, rights. */
export async function Footer() {
	const t = await getTranslations("common");
	const { site: SITE } = await getContent();
	const legal = await getTranslations("legal");
	const year = new Date().getFullYear();

	return (
		<footer data-shell data-surface="ink">
			<div className="wrap grid gap-x-10 gap-y-8 pt-[clamp(32px,4.5vw,56px)] pb-[clamp(24px,3vw,36px)] wide:grid-cols-[minmax(0,1fr)_auto] wide:items-end">
				<div className="grid gap-3">
					<Link
						href="/"
						dir="ltr"
						aria-label={`${SITE.brand}, ${t("nav.home")}`}
						className="t-wordmark justify-self-start text-[clamp(2.4rem,5vw,3.6rem)]"
					>
						{SITE.brand}
					</Link>
					<p className="max-w-[44ch] font-medium text-soft">{t("footer.role")}</p>
				</div>

				<ul className="flex flex-wrap items-center gap-x-7 gap-y-2 font-semibold">
					{NAV_LINKS.map(({ key, href }) => (
						<li key={href}>
							<Link
								href={href}
								className="group/foot relative block py-2.5 leading-[1.3]"
							>
								{t(`nav.${key}`)}
								<span
									aria-hidden
									className="absolute inset-x-0 bottom-1 h-0.5 origin-left scale-x-0 rounded-full bg-current transition-transform duration-500 ease-out-expo group-hover/foot:scale-x-100 rtl:origin-right"
								/>
							</Link>
						</li>
					))}
					<li className="flex items-center gap-2.5">
						<LocaleSwitch label={t("locale.switch")} ariaLabel={t("locale.switchLabel")} />
						<ThemeToggle
							labels={{ toLight: t("theme.toLight"), toDark: t("theme.toDark") }}
						/>
					</li>
				</ul>
			</div>
			<div className="wrap">
				<div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 border-t-[1.5px] border-rule pt-3 pb-[max(16px,env(safe-area-inset-bottom))] text-[0.9rem] text-soft">
					<p className="py-2.5">{t("footer.rights", { year: String(year) })}</p>
					<nav aria-label={legal("label")}>
						<ul className="flex flex-wrap gap-x-5">
							{LEGAL_DOCS.map((doc) => (
								<li key={doc}>
									<Link
										href={`/legal/${doc}`}
										className="inline-block py-2.5 underline decoration-transparent underline-offset-[0.22em] transition-[color,text-decoration-color] duration-300 ease-out hover:text-on-surface hover:decoration-current"
									>
										{legal(`docs.${doc}.nav`)}
									</Link>
								</li>
							))}
						</ul>
					</nav>
				</div>
			</div>
		</footer>
	);
}
