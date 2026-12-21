import type { CSSProperties } from "react";
import { Photo, type PhotoImage } from "@/src/components/ui/Photo";
import { Reveal } from "@/src/components/ui/Reveal";
import { PhotoButton } from "./Lightbox";
import { buildRows } from "./rows";

export interface ProjectGalleryProps {
	/** Every photo of the project, cover first: the index is the lightbox index. */
	photos: PhotoImage[];
	/** Accessible name of each photo's button, by index. */
	openLabels: string[];
	/** Accessible name of the list. */
	label: string;
}

const GAP = "gap-[clamp(10px,1.4vw,20px)]";

/**
 * The photos after the cover, in justified rows: nothing is cropped, portrait
 * photos stay portrait and a panorama gets the full width. One column on phones.
 */
export function ProjectGallery({ photos, openLabels, label }: ProjectGalleryProps) {
	const rows = buildRows(
		photos.slice(1).map((photo, i) => ({ index: i + 1, width: photo.width, height: photo.height })),
	);

	return (
		<div role="list" aria-label={label} className={`grid ${GAP}`}>
			{rows.map((row) => (
				<div
					key={row.items[0].index}
					role="none"
					className={`flex flex-col ${GAP} sm:w-[var(--fill)] sm:flex-row`}
					style={{ "--fill": `${(row.fill * 100).toFixed(2)}%` } as CSSProperties}
				>
					{row.items.map((item, column) => (
						<div
							key={item.index}
							role="listitem"
							className="min-w-0 sm:[flex:var(--ratio)_1_0%]"
							style={{ "--ratio": item.ratio.toFixed(4) } as CSSProperties}
						>
							<Reveal delay={column * 0.07}>
								<PhotoButton index={item.index} label={openLabels[item.index]}>
									<Photo
										image={photos[item.index]}
										sizes={`(min-width: 1440px) ${Math.ceil(1328 * item.share)}px, (min-width: 640px) ${Math.ceil(92 * item.share)}vw, 100vw`}
									/>
								</PhotoButton>
							</Reveal>
						</div>
					))}
				</div>
			))}
		</div>
	);
}
