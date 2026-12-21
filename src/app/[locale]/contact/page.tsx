import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Enter, EnterText } from "@/src/components/about/Enter";
import { ContactForm } from "@/src/components/contact/ContactForm";
import { PageClosing } from "@/src/components/shell/PageClosing";
import { Button } from "@/src/components/ui/Button";
import { Container } from "@/src/components/ui/Container";
import { Flood } from "@/src/components/ui/Flood";
import { getContent } from "@/src/lib/content/fetch";

interface PageProps {
	params: Promise<{ locale: string }>;
}

/** Underline that appears on hover, as on the closing band. */
const link =
	"underline decoration-transparent decoration-[0.08em] underline-offset-[0.18em] transition-[text-decoration-color] duration-300 ease-out hover:decoration-current focus-visible:decoration-current";

const value = "t-display text-[clamp(1.2rem,1.9vw,1.6rem)]";

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
	const { locale } = await params;
	const t = await getTranslations({ locale, namespace: "contact" });
	return { title: t("metaTitle"), description: t("metaDescription") };
}

export default async function ContactPage({ params }: PageProps) {
	const { locale } = await params;
	setRequestLocale(locale);
	const t = await getTranslations("contact");
	const c = await getTranslations("common");
	const { site: SITE } = await getContent();

	return (
		<>
			{/* This page is the closing scene: the layout's band is not shown. */}
			<PageClosing hide />

			<Flood trade="FinishingDecor" data-nav-start="ink" aria-labelledby="contact-title">
				<Container className="under-nav flex min-h-[100dvh] flex-col justify-between gap-y-[clamp(40px,6vw,88px)] pb-[clamp(28px,4vw,56px)]">
					<EnterText
						as="h1"
						id="contact-title"
						text={t("headline")}
						className="t-display text-[clamp(3.4rem,19vw,9rem)] wide:text-[clamp(7rem,13.4vw,12.5rem)]"
					/>

					<div className="grid gap-y-[clamp(24px,3vw,40px)]">
						<Enter delay={0.3} className="grid justify-items-start gap-[clamp(16px,2vw,28px)]">
							<p className="grid gap-1.5">
								<span className="t-tag">{c("contact.whatsapp")}</span>
								<a
									href={SITE.whatsappHref}
									target="_blank"
									rel="noopener noreferrer"
									dir="ltr"
									className={`t-display inline-block text-[clamp(1.5rem,7.6vw,7.2rem)] ${link}`}
								>
									{SITE.phoneDisplay}
								</a>
							</p>
							<Button href="#message">{c("actions.sendMessage")}</Button>
						</Enter>

						<Enter
							as="dl"
							delay={0.45}
							className="grid gap-x-[clamp(24px,4vw,64px)] border-t-[1.5px] border-rule wide:grid-cols-[auto_auto_auto] wide:justify-between"
						>
							<div className="grid gap-1 border-b-[1.5px] border-rule py-4 wide:border-b-0 wide:pb-0">
								<dt className="t-tag">{c("contact.email")}</dt>
								<dd>
									<a href={`mailto:${SITE.email}`} dir="ltr" className={`${value} ${link} break-all`}>
										{SITE.email}
									</a>
								</dd>
							</div>
							<div className="grid gap-1 border-b-[1.5px] border-rule py-4 wide:border-b-0 wide:pb-0">
								<dt className="t-tag">{c("contact.office")}</dt>
								<dd className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
									<span className={value}>{c("contact.officeValue")}</span>
									<a
										href={SITE.mapUrl}
										target="_blank"
										rel="noopener noreferrer"
										className="font-bold underline decoration-[0.09em] underline-offset-[0.22em] transition-[text-decoration-color] duration-300 ease-out hover:decoration-transparent"
									>
										{c("contact.map")}
									</a>
								</dd>
							</div>
							<div className="grid gap-1 py-4 wide:pb-0">
								<dt className="t-tag">{c("contact.social")}</dt>
								<dd dir="ltr" className={`${value} rtl:text-right`}>
									{SITE.social}
								</dd>
							</div>
						</Enter>
					</div>
				</Container>
			</Flood>

			<Container
				as="section"
				section
				id="message"
				aria-labelledby="form-title"
				className="grid gap-x-[clamp(24px,4vw,64px)] gap-y-[clamp(24px,3vw,40px)] wide:grid-cols-12"
			>
				<h2 id="form-title" className="t-display text-title wide:sticky wide:top-28 wide:col-span-5 wide:self-start">
					{t("form.title")}
				</h2>
				<div className="wide:col-span-7">
					<ContactForm whatsappHref={SITE.whatsappHref} whatsappLabel={c("actions.whatsapp")} />
				</div>
			</Container>
		</>
	);
}
