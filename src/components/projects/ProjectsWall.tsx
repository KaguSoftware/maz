"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import type { PhotoImage } from "@/src/components/ui/Photo";
import { TradeChip } from "@/src/components/ui/TradeChip";
import { WorkTile } from "@/src/components/ui/WorkTile";
import { DISCIPLINES, type Discipline } from "@/src/lib/content/types";
import { arrange, type TileSize, type WallItem } from "./wall";

export interface WallTile extends WallItem {
	name: string;
	label: string;
	image: PhotoImage;
}

export interface WallFilter {
	/** null is "All". */
	trade: Discipline | null;
	label: string;
	count: number;
	/** The announced result: "4 projects". */
	result: string;
}

export interface ProjectsWallProps {
	title: string;
	filterLabel: string;
	filters: WallFilter[];
	tiles: WallTile[];
}

const EASE = [0.16, 1, 0.3, 1] as const;
const PARAM = "trade";

const BIG_SIZES = "(min-width: 1440px) 880px, (min-width: 860px) 62vw, 100vw";
const SMALL_SIZES = "(min-width: 1440px) 430px, (min-width: 860px) 31vw, 100vw";

/* Below 860px the wall is one column and each photo keeps a shape close to
   its own. From 860px the grid cell sets the shape. */
const FRAME: Record<TileSize, { frame: string; sizes: string }> = {
	big: { frame: "aspect-[4/3] wide:aspect-auto", sizes: BIG_SIZES },
	tall: { frame: "aspect-[4/5] wide:aspect-auto", sizes: SMALL_SIZES },
	wide: { frame: "aspect-[16/9] wide:aspect-auto", sizes: BIG_SIZES },
	small: { frame: "aspect-[3/2] wide:aspect-auto", sizes: SMALL_SIZES },
};

function parseTrade(value: string | null): Discipline | null {
	return DISCIPLINES.find((key) => key === value) ?? null;
}

/**
 * Follows the router's query string: deep links from the home hero, the back
 * button, the nav link. It sits in its own Suspense boundary so the wall
 * itself is prerendered (`useSearchParams` opts its boundary out).
 */
function TradeParam({ onChange }: { onChange: (trade: Discipline | null) => void }) {
	const value = useSearchParams().get(PARAM);
	useEffect(() => {
		onChange(parseTrade(value));
	}, [value, onChange]);
	return null;
}

/** The photo wall of all projects, filtered by trade. The filter lives in `?trade=`. */
export function ProjectsWall({ title, filterLabel, filters, tiles }: ProjectsWallProps) {
	const [trade, setTrade] = useState<Discipline | null>(null);
	// A chip was pressed and the router has not caught up yet: ignore the URL until it has.
	const pending = useRef<Discipline | null | undefined>(undefined);

	const fromUrl = useCallback((next: Discipline | null) => {
		if (pending.current !== undefined) {
			if (pending.current === next) pending.current = undefined;
			return;
		}
		setTrade(next);
	}, []);

	const select = (next: Discipline | null) => {
		if (next === trade) return;
		pending.current = next;
		setTrade(next);
		const url = new URL(window.location.href);
		if (next) url.searchParams.set(PARAM, next);
		else url.searchParams.delete(PARAM);
		// A history entry per filter: shareable, and Back returns to the previous view.
		window.history.pushState(null, "", url);
	};

	const placed = useMemo(() => arrange(tiles, trade), [tiles, trade]);
	const active = filters.find((filter) => filter.trade === trade) ?? filters[0];
	const first = tiles[0]?.id;

	return (
		<>
			<Suspense fallback={null}>
				<TradeParam onChange={fromUrl} />
			</Suspense>

			<div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
				<h1 className="t-display">{title}</h1>
				<p aria-live="polite" aria-atomic="true" className="t-tag pb-[0.5em] text-soft">
					{active.result}
				</p>
			</div>

			<div
				role="group"
				aria-label={filterLabel}
				className="mt-[clamp(20px,2.6vw,36px)] flex flex-wrap gap-2"
			>
				{filters.map((filter) => (
					<TradeChip
						key={filter.trade ?? "all"}
						label={filter.label}
						count={filter.count}
						trade={filter.trade ?? undefined}
						pressed={filter.trade === trade}
						onClick={() => select(filter.trade)}
					/>
				))}
			</div>

			<ul className="relative mt-[clamp(24px,3.4vw,48px)] grid gap-x-[clamp(12px,1.6vw,22px)] gap-y-8 wide:auto-rows-[min(calc(20.6vw+36px),334px)] wide:grid-cols-3 wide:gap-y-7">
				<AnimatePresence initial={false} mode="popLayout">
					{placed.map(({ item, place }) => (
						<motion.li
							key={item.id}
							layout="position"
							initial={{ opacity: 0, scale: 0.94 }}
							animate={{ opacity: 1, scale: 1 }}
							exit={{ opacity: 0, scale: 0.94, transition: { duration: 0.22, ease: "easeOut" } }}
							transition={{
								layout: { duration: 0.7, ease: EASE },
								opacity: { duration: 0.5, ease: "easeOut", delay: 0.12 },
								scale: { duration: 0.7, ease: EASE, delay: 0.12 },
							}}
							style={{ "--col": place.column, "--row": place.row } as CSSProperties}
							className="min-w-0 wide:[grid-column:var(--col)] wide:[grid-row:var(--row)]"
						>
							<WorkTile
								href={`/projects/${item.id}`}
								image={item.image}
								name={item.name}
								label={item.label}
								trade={item.trade}
								sizes={FRAME[item.size].sizes}
								priority={item.id === first}
								ratio="auto"
								className="h-full wide:grid-rows-[minmax(0,1fr)_auto]"
								frameClassName={FRAME[item.size].frame}
							/>
						</motion.li>
					))}
				</AnimatePresence>
			</ul>
		</>
	);
}
