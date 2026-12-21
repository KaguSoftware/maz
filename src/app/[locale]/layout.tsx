import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Alexandria, Archivo } from "next/font/google";
import { notFound } from "next/navigation";
import { NextIntlClientProvider, hasLocale } from "next-intl";
import { getMessages, getTranslations, setRequestLocale } from "next-intl/server";
import "../globals.css";
import { ClosingBand } from "@/src/components/shell/ClosingBand";
import { Footer } from "@/src/components/shell/Footer";
import { MotionProvider } from "@/src/components/shell/MotionProvider";
import { Nav } from "@/src/components/shell/Nav";
import { SmoothScroll } from "@/src/components/shell/SmoothScroll";
import { THEME_SCRIPT } from "@/src/components/shell/themeScript";
import { tradeColorCss } from "@/src/components/ui/trade";
import { routing } from "@/src/i18n/routing";
import { getContent } from "@/src/lib/content/fetch";

// Latin: variable weight plus the width axis (display type is set at 125%).
const archivo = Archivo({
	subsets: ["latin"],
	axes: ["wdth"],
	variable: "--font-archivo",
	display: "swap",
});

// Arabic: variable weight 100 to 900.
const alexandria = Alexandria({
	subsets: ["arabic"],
	variable: "--font-alexandria",
	display: "swap",
});

/** Message paths used by client components (useTranslations in "use client" files). */
const CLIENT_MESSAGES = ["contact.form", "projects.lightbox"] as const;

type MessageTree = { [key: string]: unknown };

/** The subtrees at `paths` (dotted), nested as in the original. */
function pickMessages(messages: MessageTree, paths: readonly string[]): MessageTree {
	const out: MessageTree = {};
	for (const path of paths) {
		const parts = path.split(".");
		let src: unknown = messages;
		for (const part of parts) src = src && typeof src === "object" ? (src as MessageTree)[part] : undefined;
		if (src === undefined) continue;
		let dst = out;
		parts.slice(0, -1).forEach((part) => (dst = (dst[part] ??= {}) as MessageTree));
		dst[parts[parts.length - 1]] = src;
	}
	return out;
}

interface LayoutProps {
	children: ReactNode;
	params: Promise<{ locale: string }>;
}

export function generateStaticParams() {
	return routing.locales.map((locale) => ({ locale }));
}

export const viewport: Viewport = {
	themeColor: [
		{ media: "(prefers-color-scheme: light)", color: "#F5F3EE" },
		{ media: "(prefers-color-scheme: dark)", color: "#0E0E11" },
	],
	viewportFit: "cover",
};

export async function generateMetadata({ params }: Pick<LayoutProps, "params">): Promise<Metadata> {
	const { locale } = await params;
	if (!hasLocale(routing.locales, locale)) return {};
	const t = await getTranslations({ locale, namespace: "common.meta" });
	const title = t("title");
	const description = t("description");
	const { site: SITE } = await getContent();

	return {
		// Pages set a short `title`; it is rendered as "<title> | MAZ".
		title: { default: title, template: `%s | ${SITE.brand}` },
		description,
		openGraph: { type: "website", siteName: SITE.brand, title, description, locale },
	};
}

export default async function LocaleLayout({ children, params }: LayoutProps) {
	const { locale } = await params;
	if (!hasLocale(routing.locales, locale)) notFound();
	setRequestLocale(locale);

	const t = await getTranslations({ locale, namespace: "common" });
	const [{ trades }, messages] = await Promise.all([getContent(), getMessages()]);
	const tradeCss = tradeColorCss(trades);
	// Only the client components' text goes to the browser (ContactForm, Lightbox); everything
	// else is rendered on the server. Sending all messages added ~100 KB to every page.
	const clientMessages = pickMessages(messages, CLIENT_MESSAGES);

	return (
		<html
			lang={locale}
			dir={locale === "ar" ? "rtl" : "ltr"}
			className={`${archivo.variable} ${alexandria.variable}`}
			// data-theme is written by the inline script before hydration.
			suppressHydrationWarning
		>
			<head>
				<script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
				{/* Trade colours as saved in /admin; overrides the defaults in globals.css. */}
				{tradeCss ? <style dangerouslySetInnerHTML={{ __html: tradeCss }} /> : null}
			</head>
			<body>
				<NextIntlClientProvider messages={clientMessages}>
					<MotionProvider>
						<a
							href="#content"
							data-surface="ink"
							className="fixed start-4 top-3 z-[80] inline-flex min-h-[44px] -translate-y-[200%] items-center rounded-full px-5 font-bold focus-visible:translate-y-0"
						>
							{t("nav.skip")}
						</a>
						<Nav />
						<main id="content" tabIndex={-1}>
							{children}
							<ClosingBand />
						</main>
						<Footer />
						<SmoothScroll />
					</MotionProvider>
				</NextIntlClientProvider>
			</body>
		</html>
	);
}
