"use client";

import { type RefObject, useEffect, useLayoutEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import type { MotionValue } from "motion/react";
import type { Camera, PerspectiveCamera, Scene, WebGLRenderer } from "three";
import { type PlotModel, createModel } from "./model";
import { type Zone, poseCamera } from "./rig";
import { type PlotStage, type PlotTheme, createStage } from "./stage";

interface Plot {
	model: PlotModel;
	stage: PlotStage;
	dispose(): void;
}

/** Builds the model and its lighting into the scene. Shadows are refreshed by hand, only when something moved. */
function mountPlot(renderer: WebGLRenderer, scene: Scene): Plot {
	const model = createModel(renderer);
	const stage = createStage();
	scene.add(stage.group, model.group);
	renderer.shadowMap.autoUpdate = false;
	renderer.shadowMap.needsUpdate = true;
	return {
		model,
		stage,
		dispose() {
			scene.remove(stage.group, model.group);
			model.dispose();
			stage.dispose();
		},
	};
}

/**
 * Story steps that between them show everything the intro does not: the x-ray
 * house with its floors, and the scaffold.
 */
const WARM_UP = [3.5, 4.5] as const;

/**
 * Compiles the shaders of every step in the background, before the model is
 * shown. Left to the first visit, the x-ray house froze the scroll for half a
 * second on a fast GPU.
 */
async function compilePlot(renderer: WebGLRenderer, scene: Scene, camera: Camera, model: PlotModel): Promise<void> {
	for (const step of [0, ...WARM_UP]) {
		model.update(step);
		await renderer.compileAsync(scene, camera);
	}
}

/**
 * How fast the drawn story follows the scroll, per second. Light: the wheel is
 * already eased by Lenis, so this only irons out what is not, such as a finger
 * on a phone (whose scroll position reaches the page in uneven steps), the
 * scrollbar and the keyboard.
 */
const FOLLOW = 20;
/** Closer than this, in steps, the follow lands, so a settled scene stops re-rendering its shadows. */
const LAND = 4e-4;

function approach(from: number, to: number, k: number): number {
	const next = from + (to - from) * k;
	return Math.abs(to - next) < LAND ? to : next;
}

export interface PlotSceneProps {
	/** Story progress, 0 (intro) to 5 (renovation). Read every frame, never through React state. */
	progress: MotionValue<number>;
	/** The same for the camera, which also moves while a step is settled. */
	camera: MotionValue<number>;
	/**
	 * Called at the start of every frame, before `progress` and `camera` are read:
	 * brings them up to the scroll position of that very frame.
	 */
	sample?: () => void;
	/** The five trade colours, story order. */
	colors: readonly string[];
	theme: PlotTheme;
	/** The element the model should sit in. The canvas itself covers the whole stage. */
	zone: RefObject<HTMLElement | null>;
	/** The canvas is flipped with CSS for right-to-left pages: mirror the zone and the pointer with it. */
	mirrored: boolean;
	/** One still frame: no idle drift, no pointer parallax. */
	still: boolean;
	/** The stage is free below the zone at the intro (no photos yet), so the model may sit lower there. */
	roomBelow: boolean;
	/** Called once, after the first frame is on screen. */
	onReady?: () => void;
}

/**
 * The villa plot. Everything is a pure function of `progress` and `camera`, plus a slow
 * idle drift and a little pointer parallax on top.
 */
export function PlotScene({
	progress,
	camera,
	sample,
	colors,
	theme,
	zone,
	mirrored,
	still,
	roomBelow,
	onReady,
}: PlotSceneProps) {
	const gl = useThree((state) => state.gl);
	const scene = useThree((state) => state.scene);
	const view = useThree((state) => state.camera);
	const invalidate = useThree((state) => state.invalidate);
	const size = useThree((state) => state.size);

	const model = useRef<PlotModel | null>(null);
	const stage = useRef<PlotStage | null>(null);
	const area = useRef<Zone>({ cx: 0, cy: 0, w: 0, h: 0 });
	const pointer = useRef({ x: 0, y: 0, sx: 0, sy: 0 });
	const frames = useRef(0);
	const compiled = useRef(false);
	const ready = useRef(onReady);
	const room = useRef(roomBelow);
	const sampler = useRef(sample);
	/** The story as drawn: `progress` and `camera`, followed with a little damping. */
	const drawn = useRef({ p: 0, c: 0, placed: false });

	useEffect(() => {
		ready.current = onReady;
	}, [onReady]);

	useEffect(() => {
		sampler.current = sample;
	}, [sample]);

	useEffect(() => {
		room.current = roomBelow;
		invalidate();
	}, [roomBelow, invalidate]);

	// Build once per renderer, dispose everything on unmount.
	useLayoutEffect(() => {
		const plot = mountPlot(gl, scene);
		model.current = plot.model;
		stage.current = plot.stage;
		return () => {
			plot.dispose();
			model.current = null;
			stage.current = null;
		};
	}, [gl, scene]);

	// The model stays out of the picture until its shaders are ready. If compiling fails, the first frames do it.
	useEffect(() => {
		const m = model.current;
		if (!m) return;
		let stale = false;
		compiled.current = false;
		frames.current = 0;
		m.group.visible = false;
		const show = () => {
			if (stale) return;
			m.group.visible = true;
			compiled.current = true;
			invalidate();
		};
		compilePlot(gl, scene, view, m).then(show, show);
		return () => {
			stale = true;
		};
	}, [gl, scene, view, invalidate]);

	useLayoutEffect(() => {
		model.current?.setColors(colors);
		invalidate();
	}, [colors, invalidate]);

	useLayoutEffect(() => {
		const m = model.current;
		const s = stage.current;
		if (!m || !s) return;
		const look = s.setTheme(theme);
		m.materials.uniforms.uAo.value = look.ao;
		m.setEdges(look.edge, look.edgeOpacity);
		invalidate();
	}, [theme, invalidate]);

	// Where the model should sit, in canvas pixels.
	useLayoutEffect(() => {
		const element = zone.current;
		const canvas = gl.domElement;
		if (!element) return;
		const measure = () => {
			const c = canvas.getBoundingClientRect();
			const z = element.getBoundingClientRect();
			const left = mirrored ? c.right - z.right : z.left - c.left;
			area.current = { cx: left + z.width / 2, cy: z.top - c.top + z.height / 2, w: z.width, h: z.height };
			invalidate();
		};
		measure();
		const observer = new ResizeObserver(measure);
		observer.observe(element);
		observer.observe(canvas);
		return () => observer.disconnect();
	}, [zone, gl, mirrored, invalidate, size.width, size.height]);

	// Pointer parallax: mouse only, never on touch.
	useEffect(() => {
		if (still) return;
		const onMove = (event: PointerEvent) => {
			if (event.pointerType !== "mouse") return;
			const x = event.clientX / window.innerWidth - 0.5;
			pointer.current.x = mirrored ? -x : x;
			pointer.current.y = event.clientY / window.innerHeight - 0.5;
		};
		window.addEventListener("pointermove", onMove, { passive: true });
		return () => window.removeEventListener("pointermove", onMove);
	}, [still, mirrored]);

	useEffect(() => {
		if (!still) return;
		return progress.on("change", () => invalidate());
	}, [still, progress, invalidate]);

	useFrame((state, delta) => {
		const m = model.current;
		if (!m || !compiled.current) return;
		// The canvas is still hidden for the first frames: draw every step once, so its
		// buffers and shadows are on the GPU before anyone scrolls to it.
		const frame = frames.current++;

		sampler.current?.();
		const d = drawn.current;
		// Land at once for a still frame, the first frames, and after a pause (the canvas was
		// off screen or the tab hidden): nothing should be seen catching up.
		if (still || !d.placed || frame <= WARM_UP.length || delta > 0.25) {
			d.p = progress.get();
			d.c = camera.get();
			d.placed = true;
		} else {
			const k = 1 - Math.exp(-delta * FOLLOW);
			d.p = approach(d.p, progress.get(), k);
			d.c = approach(d.c, camera.get(), k);
		}

		if (m.update(WARM_UP[frame] ?? d.p)) state.gl.shadowMap.needsUpdate = true;

		let az = 0;
		let el = 0;
		if (!still) {
			const t = state.clock.elapsedTime;
			const ease = 1 - Math.exp(-Math.min(delta, 0.1) * 3.2);
			const ptr = pointer.current;
			ptr.sx += (ptr.x - ptr.sx) * ease;
			ptr.sy += (ptr.y - ptr.sy) * ease;
			az = Math.sin(t * 0.21) * 2.1 + ptr.sx * 6.5;
			el = Math.sin(t * 0.16 + 1.3) * 0.5 - ptr.sy * 2.6;
		}
		const zoneNow = area.current;
		if (zoneNow.w > 0 && zoneNow.h > 0) {
			poseCamera(
				state.camera as PerspectiveCamera,
				d.c,
				zoneNow,
				state.size.width,
				state.size.height,
				az,
				el,
				room.current,
			);
		}

		// The one after the warm-up is the first worth showing.
		if (frame <= WARM_UP.length) state.invalidate();
		if (frame === WARM_UP.length + 1) ready.current?.();
	});

	return null;
}
