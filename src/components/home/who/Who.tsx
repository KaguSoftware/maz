import { getTranslations } from "next-intl/server";
import { Button } from "@/src/components/ui/Button";
import { Container } from "@/src/components/ui/Container";
import { FactList, FactRow } from "@/src/components/ui/FactRow";
import { Photo } from "@/src/components/ui/Photo";
import { Reveal } from "@/src/components/ui/Reveal";
import { getContent } from "@/src/lib/content/fetch";

const FACTS = ["years", "licence", "solo"] as const;

/** Home, section 3: the portrait, three big facts and the way to the CV. */
export async function Who() {
	const t = await getTranslations();
	const { image, portrait } = await getContent();

	return (
		<Container
			as="section"
			aria-labelledby="who-title"
			className="grid items-center gap-[clamp(24px,4vw,64px)] pb-(--section-y) sm:grid-cols-[minmax(0,4fr)_minmax(0,7fr)]"
		>
			<Photo
				image={{ ...image(portrait), alt: t("home.who.portraitAlt") }}
				sizes="(min-width: 1440px) 460px, (min-width: 640px) 34vw, (min-width: 448px) 416px, 100vw"
				ratio="4/5"
				radius="lg"
				zoom={false}
				reveal
				className="max-w-104 sm:max-w-none"
			/>
			<div>
				<h2 id="who-title" className="t-tag mb-1 text-soft">
					{t("home.who.title")}
				</h2>
				<Reveal>
					<FactList>
						{FACTS.map((key) => (
							<FactRow
								key={key}
								value={t(`home.who.facts.${key}.big`)}
								label={t(`home.who.facts.${key}.small`)}
							/>
						))}
					</FactList>
				</Reveal>
				<Reveal delay={0.12} className="mt-[clamp(20px,2.4vw,32px)]">
					<Button href="/aboutme" arrow>
						{t("common.actions.openCv")}
					</Button>
				</Reveal>
			</div>
		</Container>
	);
}
