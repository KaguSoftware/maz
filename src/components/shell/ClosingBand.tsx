import { getTranslations } from "next-intl/server";
import { getContent } from "@/src/lib/content/fetch";
import { Button } from "@/src/components/ui/Button";

const line =
	"t-num inline-block underline decoration-transparent decoration-[0.07em] underline-offset-[0.16em] transition-[text-decoration-color] duration-300 ease-out hover:decoration-current";

/**
 * The last scene of every page, rendered by the layout: a flood (yellow by
 * default), "Let's build.", WhatsApp and email as big text, one button.
 * A page recolours or removes it with <PageClosing> (see PageClosing.tsx).
 */
export async function ClosingBand() {
	const t = await getTranslations("common");
	const { site: SITE } = await getContent();

	return (
		<section
			data-shell
			data-surface="trade"
			aria-labelledby="closing-title"
			className="closing-band"
		>
			<div className="wrap section-y grid gap-x-10 gap-y-[clamp(24px,3.4vw,48px)] wide:grid-cols-[minmax(0,1fr)_auto] wide:items-end">
				<h2 id="closing-title" className="t-display text-mega">
					{t("closing.headline")}
				</h2>
				<div className="flex flex-wrap items-end gap-x-[clamp(32px,6vw,96px)] gap-y-6 wide:col-span-2">
					<p className="grid gap-1.5">
						<span className="t-tag">{t("closing.whatsapp")}</span>
						<a
							href={SITE.whatsappHref}
							target="_blank"
							rel="noopener noreferrer"
							dir="ltr"
							className={line}
						>
							{SITE.phoneDisplay}
						</a>
					</p>
					<p className="grid min-w-0 gap-1.5">
						<span className="t-tag">{t("closing.email")}</span>
						<a href={`mailto:${SITE.email}`} dir="ltr" className={`${line} break-all`}>
							{SITE.email}
						</a>
					</p>
				</div>
				{/* Last in the source (after the contact lines), beside the headline on wide screens */}
				<div className="wide:col-start-2 wide:row-start-1 wide:pb-[0.9vw]">
					<Button href="/contact" arrow>
						{t("closing.cta")}
					</Button>
				</div>
			</div>
		</section>
	);
}
