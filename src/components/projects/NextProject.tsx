import { ArrowRight } from "lucide-react";
import { Container } from "@/src/components/ui/Container";
import { Flood } from "@/src/components/ui/Flood";
import { Photo, type PhotoImage } from "@/src/components/ui/Photo";
import type { Discipline } from "@/src/lib/content/types";
import { Link } from "@/src/i18n/routing";

export interface NextProjectProps {
	href: string;
	/** "Next project" */
	kicker: string;
	name: string;
	trade: Discipline;
	image: PhotoImage;
	/** Draw a hairline under the band: the closing band below has the same colour. */
	divider?: boolean;
}

/** The band that leads on: a flood in the next project's trade colour, its name huge. The whole band is the link. */
export function NextProject({ href, kicker, name, trade, image, divider = false }: NextProjectProps) {
	return (
		<Flood trade={trade} className={divider ? "border-b-[1.5px] border-rule" : undefined}>
			<Link href={href} className="group/next block focus-visible:-outline-offset-8">
				<Container
					section
					className="grid items-end gap-x-[clamp(12px,1.6vw,22px)] gap-y-8 wide:grid-cols-12"
				>
					<div className="wide:col-span-8">
						<h2>
							<span className="t-tag block">{kicker}</span>
							<span className="t-display mt-[clamp(10px,1.2vw,18px)] block">{name}</span>
						</h2>
						<ArrowRight
							aria-hidden
							strokeWidth={1.75}
							className="mt-[clamp(18px,2.4vw,36px)] size-[clamp(40px,5vw,68px)] transition-transform duration-500 ease-out-expo group-hover/next:translate-x-3 rtl:-scale-x-100 rtl:group-hover/next:-translate-x-3"
						/>
					</div>
					<Photo
						image={image}
						ratio="4/3"
						sizes="(min-width: 1440px) 430px, (min-width: 860px) 31vw, 100vw"
						className="wide:col-span-4"
					/>
				</Container>
			</Link>
		</Flood>
	);
}
