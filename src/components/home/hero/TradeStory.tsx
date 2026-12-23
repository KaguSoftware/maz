"use client";

import {
	Component,
	type CSSProperties,
	memo,
	type ReactNode,
	useCallback,
	useEffect,
	useMemo,
	useRef,
	useState,
	useSyncExternalStore,
} from "react";
import dynamic from "next/dynamic";
import { ArrowRight } from "lucide-react";
import { useMotionValue, useMotionValueEvent } from "motion/react";
import { scrollTo } from "@/src/components/shell/scroll";
import { useTheme } from "@/src/components/shell/theme";
import { Highlight } from "@/src/components/ui/Highlight";
import { Photo } from "@/src/components/ui/Photo";
import { TradeChip } from "@/src/components/ui/TradeChip";
import { Link } from "@/src/i18n/routing";
import { cn } from "@/src/lib/cn";
import { useSteadyHeight } from "./steadyHeight";
import { activeAt, cameraAt, progressAt, stepAt } from "./story";
import styles from "./TradeStory.module.css";
import type { TradeStoryProps, TradeStoryTrade } from "./types";

export type { TradeStoryProps } from "./types";

const PlotCanvas = dynamic(() => import("@/src/components/three/plot/PlotCanvas"), { ssr: false });

/** Must match the pinned media query in TradeStory.module.css. */
const PINNED_QUERY = "(prefers-reduced-motion: no-preference) and (min-height: 30.0625rem)";

function subscribePinned(onChange: () => void): () => void {
	const query = window.matchMedia(PINNED_QUERY);
	query.addEventListener("change", onChange);
	return () => query.removeEventListener("change", onChange);
}

/** True while the story is the pinned scroll sequence, false while it is the static list. */
function usePinned(): boolean {
	return useSyncExternalStore(
		subscribePinned,
		() => window.matchMedia(PINNED_QUERY).matches,
		() => true,
	);
}

function supportsWebGL(): boolean {
	try {
		const canvas = document.createElement("canvas");
		const gl = canvas.getContext("webgl2");
		if (!gl) return false;
		gl.getExtension("WEBGL_lose_context")?.loseContext();
		return true;
	} catch {
		return false;
	}
}

/** If the scene throws, the page carries on with the copy and the photos. */
class SceneBoundary extends Component<{ onError: () => void; children: ReactNode }, { failed: boolean }> {
	state = { failed: false };

	static getDerivedStateFromError() {
		return { failed: true };
	}

	componentDidCatch() {
		this.props.onError();
	}

	render() {
		return this.state.failed ? null : this.props.children;
	}
}

/** Where the story starts relative to the viewport, and how far the stage travels while pinned. */
function measureTrack(story: HTMLElement | null, stage: HTMLElement | null): { top: number; range: number } | null {
	if (!story || !stage) return null;
	const range = story.offsetHeight - stage.offsetHeight;
	return range > 0 ? { top: story.getBoundingClientRect().top, range } : null;
}

interface Track {
	/** The story's top, in page coordinates. */
	top: number;
	/** How far the stage travels while pinned. 0 when the story is not pinned. */
	range: number;
}

/**
 * One trade. Memoised: when the story moves on, only the two slides whose
 * `shown` changed render again, not every slide and its photos.
 */
const TradeSlide = memo(function TradeSlide({
	trade,
	step,
	shown,
	onFocusStep,
}: {
	trade: TradeStoryTrade;
	step: number;
	shown: boolean;
	/** Set while the story is live: tabbing into a step that is not on screen brings it on screen. */
	onFocusStep?: (step: number, immediate: boolean) => void;
}) {
	return (
		<article
			className={styles.slide}
			data-active={shown}
			onFocusCapture={onFocusStep && !shown ? () => onFocusStep(step, true) : undefined}
		>
			<div className={styles.copy}>
				<p className="t-tag text-soft">{trade.counter}</p>
				<h2 className={cn("t-display", styles.word)}>
					<Highlight color={trade.color} active={shown}>
						{trade.name}
					</Highlight>
				</h2>
				<p className="t-body text-lead font-medium">{trade.line}</p>
				<Link href={trade.href} className={cn("group/count", styles.count)}>
					<span>{trade.countLabel}</span>
					<ArrowRight
						aria-hidden
						size={18}
						strokeWidth={1.75}
						className="shrink-0 transition-transform duration-300 ease-out-expo group-hover/count:translate-x-1 rtl:-scale-x-100 rtl:group-hover/count:-translate-x-1"
					/>
				</Link>
			</div>
			<ul className={styles.shots}>
				{trade.photos.map((photo, i) => (
					<li key={photo.image.src} className={styles.shot} style={{ "--i": i } as CSSProperties}>
						<Link href={photo.href} className={styles.shotLink}>
							<Photo
								image={photo.image}
								ratio="4/3"
								radius="sm"
								sizes="(min-width: 860px) 236px, 31vw"
							/>
							<span className={styles.caption}>{photo.caption}</span>
						</Link>
					</li>
				))}
			</ul>
		</article>
	);
});

type Scene = "waiting" | "mounted" | "ready" | "off";

/**
 * The home hero: a white model of a villa plot and, step by step, the five
 * trades. The model part of each trade comes alive in the trade colour while
 * its name, one line and its project photos swap in.
 */
export function TradeStory({ dir, label, intro, trades, freeze }: TradeStoryProps) {
	const container = useRef<HTMLElement>(null);
	const stage = useRef<HTMLDivElement>(null);
	const zone = useRef<HTMLDivElement>(null);
	const probe = useRef<HTMLDivElement>(null);
	const chips = useRef<HTMLDivElement>(null);

	const theme = useTheme();
	const pinned = usePinned();
	const frozen = freeze !== undefined;
	const live = pinned && !frozen;

	useSteadyHeight(container, probe);

	const progress = useMotionValue(freeze ?? 0);
	const camera = useMotionValue(freeze ?? 0);
	const [active, setActive] = useState(frozen ? Math.round(freeze) : 0);

	// Measured once per layout change, so a scroll sample is one read of scrollY: cheap
	// enough for every frame, and never a forced layout. Measured against the stage, not
	// the window: the window's height changes as a phone browser's toolbars slide, which
	// would move the story without any scrolling.
	const track = useRef<Track>({ top: 0, range: 0 });

	// Brings the story up to the scroll position of this moment. Called on scroll, and by the
	// render loop at the start of each frame, so the model is drawn for the scroll of the very
	// frame it is shown in, not for one a frame or two old.
	const sync = useCallback(() => {
		const { top, range } = track.current;
		if (frozen || !pinned) {
			progress.set(freeze ?? 0);
			camera.set(freeze ?? 0);
		} else if (range > 0) {
			const scrolled = (window.scrollY - top) / range;
			progress.set(stepAt(scrolled));
			camera.set(cameraAt(scrolled));
		}
	}, [frozen, freeze, pinned, progress, camera]);

	useEffect(() => {
		const measure = () => {
			const story = container.current;
			const now = measureTrack(story, stage.current);
			track.current =
				story && now ? { top: now.top + window.scrollY, range: now.range } : { top: 0, range: 0 };
			sync();
		};
		measure();
		const observer = new ResizeObserver(measure);
		if (container.current) observer.observe(container.current);
		if (stage.current) observer.observe(stage.current);
		// Anything above the story changing height would move it.
		observer.observe(document.body);
		window.addEventListener("scroll", sync, { passive: true });
		return () => {
			observer.disconnect();
			window.removeEventListener("scroll", sync);
		};
	}, [sync]);

	// The only React state the scroll touches: which step is showing. It changes once per
	// step, not per frame, and with some hysteresis, so hesitating at a handover does not
	// swap the copy back and forth.
	useMotionValueEvent(progress, "change", (step) => setActive((current) => activeAt(step, current)));

	// The canvas: after first paint, only with WebGL, only while the stage is on screen.
	const [scene, setScene] = useState<Scene>("waiting");
	const [inView, setInView] = useState(true);
	const [coarse, setCoarse] = useState(false);

	useEffect(() => {
		let second = 0;
		const first = requestAnimationFrame(() => {
			second = requestAnimationFrame(() => {
				setCoarse(window.matchMedia("(pointer: coarse)").matches);
				setScene(supportsWebGL() ? "mounted" : "off");
			});
		});
		return () => {
			cancelAnimationFrame(first);
			cancelAnimationFrame(second);
		};
	}, []);

	useEffect(() => {
		const element = stage.current;
		if (!element) return;
		const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), {
			rootMargin: "15% 0px",
		});
		observer.observe(element);
		return () => observer.disconnect();
	}, []);

	// Draw every hidden slide once, almost invisibly, as soon as its photos are in. The first
	// time a browser draws a new kind of thing (huge type, rounded photos, a fading layer) it
	// compiles GPU pipelines for it, which froze the first scroll for 100 ms or more. Done
	// here, while the intro stands still, nobody sees it. See .story[data-prime] in the CSS.
	useEffect(() => {
		const story = container.current;
		if (!live || !story) return;
		let stale = false;
		let frame = 0;
		const images = [...story.querySelectorAll("img")].map((img) => img.decode().catch(() => undefined));
		const enough = new Promise((resolve) => setTimeout(resolve, 4000));
		const prime = (count: number) => {
			if (count === 0) {
				delete story.dataset.prime;
				return;
			}
			frame = requestAnimationFrame(() => prime(count - 1));
		};
		void Promise.race([Promise.all(images), enough]).then(() => {
			if (stale) return;
			story.dataset.prime = "";
			prime(3);
		});
		return () => {
			stale = true;
			cancelAnimationFrame(frame);
			delete story.dataset.prime;
		};
	}, [live]);

	const onReady = useCallback(() => setScene((value) => (value === "mounted" ? "ready" : value)), []);
	const onLost = useCallback(() => setScene("off"), []);

	const goTo = useCallback((step: number, immediate = false) => {
		const track = measureTrack(container.current, stage.current);
		if (!track) return;
		scrollTo(window.scrollY + track.top + progressAt(step) * track.range, { immediate, duration: 1.3 });
	}, []);

	// Keep the pressed chip in view in the scrollable row on phones.
	// Measured once the frame is painted: read right after the slides swap, the sizes forced a
	// layout of the whole page in the middle of the scroll, on every step, even where the row
	// does not scroll at all.
	useEffect(() => {
		const row = chips.current;
		if (!row || active === 0) return;
		let timer = 0;
		const frame = requestAnimationFrame(() => {
			timer = window.setTimeout(() => {
				if (row.scrollWidth <= row.clientWidth) return;
				const chip = row.children[active - 1];
				if (!(chip instanceof HTMLElement)) return;
				const target = chip.offsetLeft - (row.clientWidth - chip.offsetWidth) / 2;
				row.scrollTo({ left: target, behavior: "smooth" });
			});
		});
		return () => {
			cancelAnimationFrame(frame);
			window.clearTimeout(timer);
		};
	}, [active]);

	const colors = useMemo(() => trades.map((trade) => trade.color), [trades]);
	const showing = (index: number) => !pinned || active === index;

	return (
		<section ref={container} aria-label={label} className={styles.story}>
			<div ref={probe} className={styles.probe} aria-hidden />
			<div ref={stage} className={styles.stage}>
				<div
					className={styles.canvas}
					data-ready={scene === "ready"}
					data-mirrored={dir === "rtl"}
					aria-hidden
				>
					{scene === "mounted" || scene === "ready" ? (
						<SceneBoundary onError={onLost}>
							<PlotCanvas
								progress={progress}
								camera={camera}
								sample={live ? sync : undefined}
								colors={colors}
								theme={theme}
								zone={zone}
								mirrored={dir === "rtl"}
								still={!live}
								roomBelow={pinned}
								active={inView}
								coarse={coarse}
								onReady={onReady}
								onLost={onLost}
							/>
						</SceneBoundary>
					) : null}
				</div>
				<div ref={zone} className={styles.zone} aria-hidden />

				<div className={cn("wrap", styles.overlay)}>
					<div className={styles.frame}>
						<div className={cn(styles.slide, styles.intro)} data-active={showing(0)}>
							<div className={styles.copy}>
								<p className="t-tag text-soft">{intro.kicker}</p>
								<h1 className={cn("t-display", styles.title)}>{intro.title}</h1>
								<p className="t-body text-lead font-medium">{intro.sub}</p>
							</div>
						</div>

						{trades.map((trade, index) => (
							<TradeSlide
								key={trade.key}
								trade={trade}
								step={index + 1}
								shown={showing(index + 1)}
								onFocusStep={live ? goTo : undefined}
							/>
						))}

						<div ref={chips} className={styles.chips} role="group" aria-label={label}>
							{trades.map((trade, index) => (
								<TradeChip
									key={trade.key}
									label={trade.name}
									color={trade.color}
									pressed={active === index + 1}
									onClick={() => goTo(index + 1)}
								/>
							))}
						</div>
					</div>
				</div>
			</div>
		</section>
	);
}
