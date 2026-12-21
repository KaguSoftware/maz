import { getTranslations } from "next-intl/server";
import { getContent } from "@/src/lib/content/fetch";
import { Link } from "@/src/i18n/routing";
import { WhatsAppIcon } from "@/src/components/ui/WhatsAppIcon";
import { LEGAL_DOCS, NAV_LINKS } from "./links";
import { LocaleSwitch } from "./LocaleSwitch";
import { PageEnd } from "./PageEnd";

/**
 * The end of every page, on ink (always dark; lifted off the page in the dark
 * theme). Phone first: wordmark and one WhatsApp button, the pages, then legal
 * links, locale switch, role and rights. Email lives on the contact page.
 */
export async function Footer() {
	const t = await getTranslations("common");
	const { site: SITE } = await getContent();
	const legal = await getTranslations("legal");
	const year = new Date().getFullYear();

	return (
		<footer data-shell data-surface="ink">
			<PageEnd />
			<div className="wrap grid gap-5 pt-8 pb-[max(28px,env(safe-area-inset-bottom))] wide:gap-7 wide:pt-14">
				<div className="flex items-center justify-between gap-3">
					<Link
						href="/"
						dir="ltr"
						aria-label={`${SITE.brand}, ${t("nav.home")}`}
						className="t-wordmark text-[2.5rem] wide:text-[3.4rem]"
					>
						{SITE.brand}
					</Link>
					<a
						href={SITE.whatsappHref}
						target="_blank"
						rel="noopener noreferrer"
						className="inline-flex min-h-[46px] shrink-0 items-center gap-2 rounded-full bg-trade-hardscape px-[18px] text-[0.97rem] leading-[1.2] font-bold whitespace-nowrap text-ink transition-transform duration-200 ease-out hover:-translate-y-0.5 focus-visible:outline-on-surface active:translate-y-px"
					>
						<WhatsAppIcon size={19} className="shrink-0" />
						{t("contact.whatsapp")}
					</a>
				</div>

				<ul className="grid grid-cols-[2fr_3fr] gap-x-4 font-semibold wide:flex wide:gap-x-8">
					{NAV_LINKS.map(({ key, href }) => (
						<li key={href}>
							<Link
								href={href}
								className="group/foot flex min-h-[44px] items-center leading-[1.3]"
							>
								<span className="relative py-1">
									{t(`nav.${key}`)}
									<span
										aria-hidden
										className="absolute inset-x-0 bottom-0 h-0.5 origin-left scale-x-0 rounded-full bg-current transition-transform duration-500 ease-out-expo group-hover/foot:scale-x-100 rtl:origin-right"
									/>
								</span>
							</Link>
						</li>
					))}
				</ul>

				<div className="border-t-[1.5px] border-rule pt-3 text-[0.85rem] text-soft">
					<div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
						<nav aria-label={legal("label")}>
							<ul className="flex flex-wrap gap-x-4 wide:gap-x-6">
								{LEGAL_DOCS.map((doc) => (
									<li key={doc}>
										<Link
											href={`/legal/${doc}`}
											className="flex min-h-[44px] items-center underline decoration-transparent underline-offset-[0.22em] transition-[color,text-decoration-color] duration-300 ease-out hover:text-on-surface hover:decoration-current"
										>
											{legal(`docs.${doc}.nav`)}
										</Link>
									</li>
								))}
							</ul>
						</nav>
						<LocaleSwitch
							label={t("locale.switch")}
							ariaLabel={t("locale.switchLabel")}
							className="min-h-[44px] text-on-surface"
						/>
					</div>
					<div className="mt-2 leading-[1.6] text-pretty wide:flex wide:justify-between wide:gap-6">
						<p>{t("footer.role")}</p>
						<p>{t("footer.rights", { year: String(year) })}</p>
					</div>
				</div>
			</div>
		</footer>
	);
}
