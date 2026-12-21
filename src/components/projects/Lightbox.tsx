"use client";

import {
	createContext,
	useCallback,
	useContext,
	useEffect,
	useLayoutEffect,
	useMemo,
	useRef,
	useState,
} from "react";
import type { ReactNode } from "react";
import { createPortal, preload } from "react-dom";
import Image, { getImageProps } from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { ArrowLeft, ArrowRight, X } from "lucide-react";
import {
	AnimatePresence,
	animate,
	motion,
	useMotionTemplate,
	useMotionValue,
	useReducedMotion,
} from "motion/react";
import type { PanInfo } from "motion/react";
import { lockScroll, unlockScroll } from "@/src/components/shell/scroll";
import type { PhotoImage } from "@/src/components/ui/Photo";
import { cn } from "@/src/lib/cn";

/* --------------------------------------------------------------------------
   Context: any photo on the page can open the viewer at its index.
   -------------------------------------------------------------------------- */

interface LightboxApi {
	open: (index: number) => void;
	register: (index: number, element: HTMLElement | null) => void;
}

const LightboxContext = createContext<LightboxApi | null>(null);

interface Opening {
	index: number;
	/** The thumbnail's loaded source: shown at once while the large photo loads. */
	thumb?: string;
}

const EASE = [0.16, 1, 0.3, 1] as const;
const FOCUSABLE = "button:not([disabled])";
/** Resting corner radius of the photo in the viewer (rounded-photo-sm). */
const RADIUS = 14;
const SIZES = "100vw";

function loadedSource(trigger: HTMLElement | undefined): string | undefined {
	const img = trigger?.querySelector("img");
	return img?.complete && img.naturalWidth > 0 ? img.currentSrc || undefined : undefined;
}

/**
 * Holds the project's photos and renders the viewer. Wrap the page content in
 * it and open the viewer from a `PhotoButton`.
 */
export function LightboxProvider({ photos, children }: { photos: PhotoImage[]; children: ReactNode }) {
	const triggers = useRef(new Map<number, HTMLElement>());
	const returnTo = useRef<HTMLElement | null>(null);
	const [opening, setOpening] = useState<Opening | null>(null);

	const register = useCallback((index: number, element: HTMLElement | null) => {
		if (element) triggers.current.set(index, element);
		else triggers.current.delete(index);
	}, []);

	const open = useCallback((index: number) => {
		setOpening({ index, thumb: loadedSource(triggers.current.get(index)) });
	}, []);

	const triggerOf = useCallback((index: number) => triggers.current.get(index), []);

	const handleClosed = useCallback((index: number) => {
		returnTo.current = triggers.current.get(index) ?? null;
		setOpening(null);
	}, []);

	// After the viewer has unmounted (and released the scroll lock), focus goes
	// back to the photo that was showing, which also brings it into view.
	useEffect(() => {
		if (opening !== null || !returnTo.current) return;
		returnTo.current.focus();
		returnTo.current = null;
	}, [opening]);

	const api = useMemo(() => ({ open, register }), [open, register]);

	return (
		<LightboxContext.Provider value={api}>
			{children}
			{opening ? (
				<Viewer photos={photos} start={opening} triggerOf={triggerOf} onClosed={handleClosed} />
			) : null}
		</LightboxContext.Provider>
	);
}

export interface PhotoButtonProps {
	/** Index in the provider's photo list. */
	index: number;
	/** Accessible name. Omit to use the photo's alt text. */
	label?: string;
	className?: string;
	children: ReactNode;
}

/** A photo that opens the viewer. Put a `Photo` inside. */
export function PhotoButton({ index, label, className, children }: PhotoButtonProps) {
	const lightbox = useContext(LightboxContext);
	const ref = useCallback(
		(element: HTMLButtonElement | null) => lightbox?.register(index, element),
		[lightbox, index],
	);

	return (
		<button
			ref={ref}
			type="button"
			aria-label={label}
			aria-haspopup="dialog"
			onClick={() => lightbox?.open(index)}
			className={cn("block w-full cursor-zoom-in rounded-photo text-start", className)}
		>
			{children}
		</button>
	);
}

/* --------------------------------------------------------------------------
   Viewer
   -------------------------------------------------------------------------- */

interface ViewerProps {
	photos: PhotoImage[];
	start: Opening;
	triggerOf: (index: number) => HTMLElement | undefined;
	onClosed: (index: number) => void;
}

const control =
	"inline-flex size-12 items-center justify-center rounded-full border-[1.5px] border-on-surface text-on-surface " +
	"transition-[transform,background-color,color] duration-200 ease-out " +
	"hover:bg-on-surface hover:text-surface active:translate-y-px focus-visible:outline-on-surface";

const slide = {
	enter: (from: number) => ({ opacity: 0, x: from * 64 }),
	center: { opacity: 1, x: 0 },
	exit: (from: number) => ({ opacity: 0, x: from * -64 }),
};

/** Largest width a photo is shown at: its pixels, with a little headroom. */
function maxWidth(photo: PhotoImage): number {
	return Math.round(photo.width * 1.5);
}

function Viewer({ photos, start, triggerOf, onClosed }: ViewerProps) {
	const t = useTranslations("projects.lightbox");
	const rtl = useLocale() === "ar";
	const reduce = useReducedMotion();
	const count = photos.length;
	/** +1 when "next" lies to the right (LTR), -1 when it lies to the left (RTL). */
	const sign = rtl ? -1 : 1;

	const [view, setView] = useState({ index: start.index, from: 0, thumb: start.thumb });
	const photo = photos[view.index];

	const dialog = useRef<HTMLDivElement>(null);
	const box = useRef<HTMLDivElement>(null);
	const closeButton = useRef<HTMLButtonElement>(null);
	const closing = useRef(false);

	// Open and close: the photo travels between its place on the page and the stage.
	const x = useMotionValue(0);
	const y = useMotionValue(0);
	const scale = useMotionValue(1);
	const insetX = useMotionValue(0);
	const insetY = useMotionValue(0);
	const radius = useMotionValue(RADIUS);
	const fade = useMotionValue(0);
	const photoOpacity = useMotionValue(1);
	const clipPath = useMotionTemplate`inset(${insetY}% ${insetX}% round ${radius}px)`;

	/**
	 * Where the photo at `index` sits on the page, as a transform of its place
	 * on the stage. Null when its thumbnail is off screen (or missing).
	 */
	const travel = useCallback(
		(index: number) => {
			const trigger = triggerOf(index);
			const stage = box.current;
			if (!trigger || !stage) return null;
			const thumb = trigger.getBoundingClientRect();
			if (thumb.width === 0 || thumb.bottom <= 0 || thumb.top >= window.innerHeight) return null;

			// The stage frame, worked out rather than measured: it may be mid-transform.
			const area = stage.getBoundingClientRect();
			const target = photos[index];
			const ratio = target.width / target.height;
			const width = Math.min(area.width, area.height * ratio, maxWidth(target));
			const height = width / ratio;
			if (width === 0) return null;

			// The thumbnail is cropped to cover its frame: match it, then clip the overflow.
			const s = Math.max(thumb.width / width, thumb.height / height);
			return {
				x: thumb.left + thumb.width / 2 - (area.left + area.width / 2),
				y: thumb.top + thumb.height / 2 - (area.top + area.height / 2),
				scale: s,
				insetX: Math.max(0, (1 - thumb.width / (width * s)) * 50),
				insetY: Math.max(0, (1 - thumb.height / (height * s)) * 50),
				radius: parseFloat(getComputedStyle(trigger).borderRadius || "16") / s,
			};
		},
		[photos, triggerOf],
	);

	useLayoutEffect(() => {
		const from = reduce ? null : travel(start.index);
		const spring = { duration: 0.6, ease: EASE };
		const controls = [animate(fade, 1, { duration: reduce ? 0.15 : 0.35, ease: "easeOut" })];
		if (from) {
			x.jump(from.x);
			y.jump(from.y);
			scale.jump(from.scale);
			insetX.jump(from.insetX);
			insetY.jump(from.insetY);
			radius.jump(from.radius);
			controls.push(
				animate(x, 0, spring),
				animate(y, 0, spring),
				animate(scale, 1, spring),
				animate(insetX, 0, spring),
				animate(insetY, 0, spring),
				animate(radius, RADIUS, spring),
			);
		} else {
			photoOpacity.jump(0);
			controls.push(animate(photoOpacity, 1, { duration: reduce ? 0.15 : 0.3, ease: "easeOut" }));
			if (!reduce) {
				scale.jump(0.96);
				controls.push(animate(scale, 1, spring));
			}
		}
		return () => controls.forEach((item) => item.stop());
		// Runs once, for the photo the viewer opened on.
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []);

	const close = useCallback(async () => {
		if (closing.current) return;
		closing.current = true;
		const to = reduce ? null : travel(view.index);
		const out = { duration: 0.45, ease: EASE };
		if (to) {
			await Promise.all([
				animate(x, to.x, out),
				animate(y, to.y, out),
				animate(scale, to.scale, out),
				animate(insetX, to.insetX, out),
				animate(insetY, to.insetY, out),
				animate(radius, to.radius, out),
				animate(fade, 0, { duration: 0.3, ease: "easeOut" }),
			]);
		} else {
			const quick = { duration: reduce ? 0.12 : 0.22, ease: "easeOut" as const };
			await Promise.all([
				animate(fade, 0, quick),
				animate(photoOpacity, 0, quick),
				...(reduce ? [] : [animate(scale, 0.97, quick)]),
			]);
		}
		onClosed(view.index);
	}, [fade, insetX, insetY, onClosed, photoOpacity, radius, reduce, scale, travel, view.index, x, y]);

	const go = useCallback(
		(delta: number) => {
			if (count < 2 || closing.current) return;
			setView((current) => {
				const index = (current.index + delta + count) % count;
				return { index, from: delta * sign, thumb: loadedSource(triggerOf(index)) };
			});
		},
		[count, sign, triggerOf],
	);

	// Scroll lock and first focus.
	useEffect(() => {
		lockScroll();
		closeButton.current?.focus({ preventScroll: true });
		return () => unlockScroll();
	}, []);

	// Keyboard: Escape, arrows (mirrored in Arabic), Home / End, and the focus trap.
	useEffect(() => {
		const onKeyDown = (event: KeyboardEvent) => {
			switch (event.key) {
				case "Escape":
					event.preventDefault();
					void close();
					return;
				case "ArrowRight":
					event.preventDefault();
					go(sign);
					return;
				case "ArrowLeft":
					event.preventDefault();
					go(-sign);
					return;
				case "Tab": {
					const root = dialog.current;
					if (!root) return;
					const focusable = Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE));
					if (focusable.length === 0) return;
					const first = focusable[0];
					const last = focusable[focusable.length - 1];
					const active = document.activeElement;
					if (event.shiftKey && (active === first || !root.contains(active))) {
						event.preventDefault();
						last.focus();
					} else if (!event.shiftKey && (active === last || !root.contains(active))) {
						event.preventDefault();
						first.focus();
					}
				}
			}
		};
		document.addEventListener("keydown", onKeyDown);
		return () => document.removeEventListener("keydown", onKeyDown);
	}, [close, go, sign]);

	// The neighbours are fetched ahead, at the size the stage will ask for.
	useEffect(() => {
		if (count < 2) return;
		for (const delta of [1, -1]) {
			const next = photos[(view.index + delta + count) % count];
			const { props } = getImageProps({
				src: next.src,
				width: next.width,
				height: next.height,
				alt: "",
				sizes: SIZES,
			});
			preload(props.src, { as: "image", imageSrcSet: props.srcSet, imageSizes: props.sizes });
		}
	}, [count, photos, view.index]);

	const onDragEnd = (_: unknown, info: PanInfo) => {
		const push = info.offset.x + info.velocity.x * 0.2;
		if (Math.abs(push) < 90) return;
		// Dragging the photo away to the left brings the one from the right.
		go(push < 0 ? sign : -sign);
	};

	const ratio = photo.width / photo.height;

	return createPortal(
		<div
			ref={dialog}
			role="dialog"
			aria-modal="true"
			aria-label={t("label")}
			data-surface="ink"
			data-lenis-prevent
			className="fixed inset-0 z-[70] grid grid-rows-[auto_minmax(0,1fr)_auto] overscroll-contain"
			// The surface colour is painted by the backdrop below, so it can fade on its own.
			style={{ backgroundColor: "transparent" }}
		>
			<motion.div aria-hidden className="absolute inset-0 bg-surface" style={{ opacity: fade }} />

			<motion.div
				className="relative flex h-16 items-center justify-between ps-[max(var(--gutter),env(safe-area-inset-left,0px))] pe-[max(calc(var(--gutter)-6px),env(safe-area-inset-right,0px))] wide:h-[72px]"
				style={{ opacity: fade }}
			>
				<p aria-live="polite" aria-atomic="true" className="t-tag text-[0.9rem]">
					{t("counter", { n: String(view.index + 1), total: String(count) })}
				</p>
				<button
					ref={closeButton}
					type="button"
					onClick={() => void close()}
					aria-label={t("close")}
					className={control}
				>
					<X aria-hidden size={22} strokeWidth={1.75} />
				</button>
			</motion.div>

			<div className="relative min-h-0 px-3 wide:px-[calc(var(--gutter)+68px)]">
				<div
					ref={box}
					className="h-full w-full [container-type:size]"
					onClick={(event) => {
						// A click on the empty stage closes; a click on the photo does not.
						if (!(event.target as HTMLElement).closest("[data-photo]")) void close();
					}}
				>
					<motion.div
						className="grid h-full w-full place-items-center"
						style={{ x, y, scale, opacity: photoOpacity }}
					>
						<AnimatePresence initial={false} custom={view.from}>
							<motion.div
								key={view.index}
								data-photo
								custom={view.from}
								variants={slide}
								initial="enter"
								animate="center"
								exit="exit"
								transition={{
									x: { duration: 0.55, ease: EASE },
									opacity: { duration: 0.3, ease: "easeOut" },
								}}
								drag={count > 1 ? "x" : false}
								dragConstraints={{ left: 0, right: 0 }}
								dragElastic={0.55}
								onDragEnd={onDragEnd}
								className="relative col-start-1 row-start-1 cursor-grab bg-rule bg-cover bg-center active:cursor-grabbing"
								style={{
									width: `min(100cqw, calc(100cqh * ${ratio}), ${maxWidth(photo)}px)`,
									aspectRatio: ratio,
									clipPath,
									backgroundImage: view.thumb ? `url("${view.thumb}")` : undefined,
								}}
							>
								<Image
									src={photo.src}
									width={photo.width}
									height={photo.height}
									alt={photo.alt}
									sizes={SIZES}
									loading="eager"
									draggable={false}
									className="h-full w-full object-cover select-none"
								/>
							</motion.div>
						</AnimatePresence>
					</motion.div>
				</div>
			</div>

			{/* Below the photo on phones; beside it, centred on the stage, from 860px. */}
			<motion.div
				className="relative flex items-center justify-center gap-3 pt-3 pb-[max(16px,env(safe-area-inset-bottom,0px))] wide:static wide:h-6 wide:p-0"
				style={{ opacity: fade }}
			>
				{count > 1 ? (
					<>
						<div className="wide:absolute wide:start-[var(--gutter)] wide:top-1/2 wide:-translate-y-1/2">
							<button type="button" onClick={() => go(-1)} aria-label={t("previous")} className={control}>
								<ArrowLeft aria-hidden size={22} strokeWidth={1.75} className="rtl:-scale-x-100" />
							</button>
						</div>
						<div className="wide:absolute wide:end-[var(--gutter)] wide:top-1/2 wide:-translate-y-1/2">
							<button type="button" onClick={() => go(1)} aria-label={t("next")} className={control}>
								<ArrowRight aria-hidden size={22} strokeWidth={1.75} className="rtl:-scale-x-100" />
							</button>
						</div>
					</>
				) : null}
			</motion.div>
		</div>,
		document.body,
	);
}
