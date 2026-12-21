import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { LEGAL_DOCS, isLegalDoc } from "@/src/components/shell/links";
import { PageClosing } from "@/src/components/shell/PageClosing";
import { Container } from "@/src/components/ui/Container";
import { getContent } from "@/src/lib/content/fetch";
import { Link, routing } from "@/src/i18n/routing";
import { cn } from "@/src/lib/cn";

interface LegalPageProps {
	params: Promise<{ locale: string; doc: string }>;
}

/** One section of a legal document in messages/{locale}/legal.json: paragraphs, a list, paragraphs. */
interface Section {
	title: string;
	body?: string[];
	items?: string[];
	after?: string[];
}

export function generateStaticParams() {
	return routing.locales.flatMap((locale) => LEGAL_DOCS.map((doc) => ({ locale, doc })));
}

export const dynamicParams = false;

export async function generateMetadata({ params }: LegalPageProps): Promise<Metadata> {
	const { locale, doc } = await params;
	if (!isLegalDoc(doc)) return {};
	const t = await getTranslations({ locale, namespace: "legal" });
	return { title: t(`docs.${doc}.title`), description: t(`docs.${doc}.metaDescription`) };
}

const link =
	"font-bold underline decoration-[0.09em] underline-offset-[0.22em] transition-[text-decoration-color] duration-300 ease-out hover:decoration-transparent";

/** Privacy policy, terms of use and cookie policy: a sticky title column and the text, in both locales. */
export default async function LegalPage({ params }: LegalPageProps) {
	const { locale, doc } = await params;
	if (!isLegalDoc(doc)) notFound();
	setRequestLocale(locale);
	const t = await getTranslations("legal");
	const c = await getTranslations("common");
	const { site: SITE } = await getContent();
	const sections = t.raw(`docs.${doc}.sections`) as Section[];

	return (
		<>
			<PageClosing hide />

			<Container className="under-nav grid gap-x-[clamp(24px,4vw,64px)] gap-y-[clamp(28px,4vw,48px)] pb-[var(--section-y)] wide:grid-cols-12">
				<header className="grid content-start gap-5 wide:sticky wide:top-28 wide:col-span-4 wide:self-start">
					<p className="t-tag text-soft">{t("label")}</p>
					<h1 className="t-display text-[clamp(2.2rem,4.6vw,4rem)]">{t(`docs.${doc}.title`)}</h1>
					<p className="text-[0.95rem] font-medium text-soft">
						{t("updated")}: {t("updatedDate")}
					</p>
					<nav aria-label={t("label")}>
						<ul className="flex flex-wrap gap-2">
							{LEGAL_DOCS.map((key) => {
								const current = key === doc;
								return (
									<li key={key}>
										<Link
											href={`/legal/${key}`}
											aria-current={current ? "page" : undefined}
											className={cn(
												"inline-flex min-h-[44px] items-center rounded-full border-[1.5px] border-on-surface px-4.5 font-bold transition-colors duration-200 ease-out",
												current
													? "bg-on-surface text-surface"
													: "hover:bg-on-surface hover:text-surface",
											)}
										>
											{t(`docs.${key}.nav`)}
										</Link>
									</li>
								);
							})}
						</ul>
					</nav>
				</header>

				<article className="grid max-w-[68ch] gap-[clamp(28px,3vw,40px)] text-[1.05rem] leading-[var(--body-leading)] wide:col-span-7 wide:col-start-6">
					<p className="text-lead font-medium">{t(`docs.${doc}.intro`)}</p>

					{sections.map((section) => (
						<section key={section.title} className="grid gap-3">
							<h2 className="text-[1.3rem] leading-[1.3] font-bold">{section.title}</h2>
							{section.body?.map((p) => <p key={p}>{p}</p>)}
							{section.items ? (
								<ul className="grid gap-2 ps-5 marker:text-soft [list-style:disc]">
									{section.items.map((item) => (
										<li key={item} className="ps-1">
											{item}
										</li>
									))}
								</ul>
							) : null}
							{section.after?.map((p) => <p key={p}>{p}</p>)}
						</section>
					))}

					<section className="grid gap-3 border-t-[1.5px] border-rule pt-[clamp(28px,3vw,40px)]">
						<h2 className="text-[1.3rem] leading-[1.3] font-bold">{t("contactTitle")}</h2>
						<p>{t("owner")}</p>
						<dl className="grid gap-1.5">
							<div className="flex flex-wrap gap-x-3">
								<dt className="text-soft">{c("contact.email")}</dt>
								<dd>
									<a href={`mailto:${SITE.email}`} dir="ltr" className={cn(link, "break-all")}>
										{SITE.email}
									</a>
								</dd>
							</div>
							<div className="flex flex-wrap gap-x-3">
								<dt className="text-soft">{c("contact.whatsapp")}</dt>
								<dd>
									<a
										href={SITE.whatsappHref}
										target="_blank"
										rel="noopener noreferrer"
										dir="ltr"
										className={link}
									>
										{SITE.phoneDisplay}
									</a>
								</dd>
							</div>
							<div className="flex flex-wrap gap-x-3">
								<dt className="text-soft">{c("contact.office")}</dt>
								<dd>{c("contact.officeValue")}</dd>
							</div>
						</dl>
						<p className="mt-3 text-[0.95rem] text-soft">{t("prevails")}</p>
					</section>
				</article>
			</Container>
		</>
	);
}
