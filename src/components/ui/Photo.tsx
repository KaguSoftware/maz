import Image from "next/image";
import { cn } from "@/src/lib/cn";
import { Reveal } from "./Reveal";

export interface PhotoImage {
	src: string;
	width: number;
	height: number;
	alt: string;
}

export interface PhotoProps {
	/** `{ ...content.image(path), alt }` from getContent(). */
	image: PhotoImage;
	/** next/image `sizes`. Required: every photo is responsive. */
	sizes: string;
	/** Frame ratio, e.g. "4/3". Default: the photo's own ratio. "auto" lets `className` size the frame. */
	ratio?: string;
	radius?: "sm" | "md" | "lg";
	/** Slow scale to 1.05 on hover. Default true. */
	zoom?: boolean;
	/** Clip reveal once in view. Never on the LCP image. */
	reveal?: boolean;
	priority?: boolean;
	/** Frame classes: grid span, height, margins. */
	className?: string;
}

const radii = {
	sm: "rounded-photo-sm",
	md: "rounded-photo",
	lg: "rounded-photo-lg",
} as const;

/** A photo in a rounded, clipped frame. Never darkened, always cover. */
export function Photo({
	image,
	sizes,
	ratio,
	radius = "md",
	zoom = true,
	reveal = false,
	priority = false,
	className,
}: PhotoProps) {
	const aspectRatio = ratio === "auto" ? undefined : (ratio ?? `${image.width}/${image.height}`);
	const frame = cn("group/photo relative block overflow-hidden bg-rule", radii[radius]);
	const img = (
		<Image
			src={image.src}
			width={image.width}
			height={image.height}
			alt={image.alt}
			sizes={sizes}
			preload={priority}
			loading={priority ? "eager" : undefined}
			fetchPriority={priority ? "high" : undefined}
			className={cn(
				"h-full w-full object-cover",
				zoom &&
					"transition-transform duration-[1100ms] ease-out-expo group-hover/photo:scale-105",
			)}
		/>
	);

	if (reveal) {
		return (
			<Reveal variant="clip" as="span" className={cn("block", className)} style={{ aspectRatio }}>
				<span className={cn(frame, "h-full w-full")}>{img}</span>
			</Reveal>
		);
	}

	return (
		<span className={cn(frame, className)} style={{ aspectRatio }}>
			{img}
		</span>
	);
}
