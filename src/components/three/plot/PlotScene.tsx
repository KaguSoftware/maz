"use client";

import { type RefObject, useEffect, useLayoutEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import type { MotionValue } from "motion/react";
import type { PerspectiveCamera, Scene, WebGLRenderer } from "three";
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

export interface PlotSceneProps {
	/** Story progress, 0 (intro) to 5 (renovation). Read every frame, never through React state. */
	progress: MotionValue<number>;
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
 * The villa plot. Everything is a pure function of `progress`, plus a slow
 * idle drift and a little pointer parallax on top.
 */
export function PlotScene({ progress, colors, theme, zone, mirrored, still, roomBelow, onReady }: PlotSceneProps) {
	const gl = useThree((state) => state.gl);
	const scene = useThree((state) => state.scene);
	const invalidate = useThree((state) => state.invalidate);
	const size = useThree((state) => state.size);

	const model = useRef<PlotModel | null>(null);
	const stage = useRef<PlotStage | null>(null);
	const area = useRef<Zone>({ cx: 0, cy: 0, w: 0, h: 0 });
	const pointer = useRef({ x: 0, y: 0, sx: 0, sy: 0 });
	const frames = useRef(0);
	const ready = useRef(onReady);
	const room = useRef(roomBelow);

	useEffect(() => {
		ready.current = onReady;
	}, [onReady]);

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
		if (!m) return;
		if (m.update(progress.get())) state.gl.shadowMap.needsUpdate = true;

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
				progress.get(),
				zoneNow,
				state.size.width,
				state.size.height,
				az,
				el,
				room.current,
			);
		}

		// The first frame compiles the shaders; the second is the one worth showing.
		frames.current += 1;
		if (frames.current < 2) state.invalidate();
		if (frames.current === 2) ready.current?.();
	});

	return null;
}
