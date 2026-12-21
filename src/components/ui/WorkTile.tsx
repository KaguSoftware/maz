import Image from "next/image";
import { Link } from "@/src/i18n/routing";
import { cn } from "@/src/lib/cn";
import type { PhotoImage } from "./Photo";
import { tradeStyle, type TradeColorProps } from "./trade";

export interface WorkTileProps extends TradeColorProps {
	href: string;
	image: PhotoImage;
	name: string;
	/** Small label after the name: trade, place. */
	label?: string;
	sizes: string;
	priority?: boolean;
	/** Frame ratio. Default "4/3". "auto" lets `frameClassName` set a height. */
	ratio?: string;
	/** Tile classes: grid span. */
	className?: string;
	/** Photo frame classes: height when `ratio="auto"`. */
	frameClassName?: string;
}

/** A project: photo, trade-colour bar that grows on hover, name and a small label. The whole tile is the link. */
export function WorkTile({
	href,
	image,
	name,
	label,
	sizes,
	priority = false,
	ratio = "4/3",
	className,
	frameClassName,
	trade,
	color,
}: WorkTileProps) {
	return (
		<Link
			href={href}
			className={cn("group/tile grid min-w-0 content-start gap-2.5", className)}
			style={tradeStyle({ trade, color })}
		>
			<span
				className={cn("relative block overflow-hidden rounded-photo bg-rule", frameClassName)}
				style={{ aspectRatio: ratio === "auto" ? undefined : ratio }}
			>
				<Image
					src={image.src}
					width={image.width}
					height={image.height}
					alt={image.alt}
					sizes={sizes}
					preload={priority}
					loading={priority ? "eager" : undefined}
					fetchPriority={priority ? "high" : undefined}
					className="h-full w-full object-cover transition-transform duration-[1100ms] ease-out-expo group-hover/tile:scale-105"
				/>
				{/* 8px bar that grows to 22px: scaled, never resized */}
				<span
					aria-hidden
					className="absolute inset-x-0 bottom-0 h-[22px] origin-bottom scale-y-[0.364] bg-trade transition-transform duration-[450ms] ease-out-expo group-hover/tile:scale-y-100 group-focus-visible/tile:scale-y-100"
				/>
			</span>
			<span className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 text-[1.05rem] leading-snug font-bold">
				<span>{name}</span>
				{label ? <span className="text-soft">{label}</span> : null}
			</span>
		</Link>
	);
}
