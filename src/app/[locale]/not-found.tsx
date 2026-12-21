import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Button } from "@/src/components/ui/Button";
import { Container } from "@/src/components/ui/Container";
import { Flood } from "@/src/components/ui/Flood";

export const metadata: Metadata = { title: "404" };

const DIGITS = [
	{ char: "4", color: "text-trade-hardscape" },
	{ char: "0", color: "text-trade-stone" },
	{ char: "4", color: "text-trade-reno" },
] as const;

/** 404: three digits in three trade colours on ink, two ways out. No sentence needed. */
export default async function NotFound() {
	const t = await getTranslations("common");

	return (
		<Flood tone="ink" data-nav-start="paper" className="flex min-h-[100dvh] flex-col">
			<Container className="under-nav flex flex-1 flex-col justify-end pb-[var(--section-y)]">
				<h1
					dir="ltr"
					className="t-wordmark flex text-[clamp(8rem,34vw,30rem)] leading-[0.8] tracking-[-0.04em] rtl:justify-end"
				>
					{DIGITS.map((digit, i) => (
						<span key={i} className={digit.color}>
							{digit.char}
						</span>
					))}
				</h1>
				<div className="mt-[clamp(28px,4vw,56px)] flex flex-wrap gap-2.5">
					<Button href="/projects" arrow>
						{t("actions.seeWork")}
					</Button>
					<Button href="/" variant="outline">
						{t("nav.home")}
					</Button>
				</div>
			</Container>
		</Flood>
	);
}
