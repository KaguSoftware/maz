"use client";

import { useEffect, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { PlotScene, type PlotSceneProps } from "./PlotScene";

export interface PlotCanvasProps extends PlotSceneProps {
	/** Render only while this is true (the stage is on screen). */
	active: boolean;
	/** Touch device: cap the pixel ratio at 1.5. */
	coarse: boolean;
	/** The WebGL context was lost: the page should carry on without the model. */
	onLost?: () => void;
}

/**
 * Drops the pixel ratio a step when the frame rate stays low, so an integrated
 * GPU on a large retina screen still holds its frame rate. Never steps back up:
 * a flip-flopping resolution is worse than a slightly softer picture.
 */
function Governor({ onSlow }: { onSlow: () => void }) {
	const window = useRef({ time: 0, frames: 0, slow: 0 });
	useFrame((_, delta) => {
		// A throttled or hidden tab is not a slow GPU.
		if (delta > 0.2) {
			window.current.time = 0;
			window.current.frames = 0;
			return;
		}
		const w = window.current;
		w.time += delta;
		w.frames += 1;
		if (w.frames < 45) return;
		const fps = w.frames / w.time;
		w.time = 0;
		w.frames = 0;
		w.slow = fps < 48 ? w.slow + 1 : 0;
		if (w.slow >= 2) {
			w.slow = 0;
			onSlow();
		}
	});
	return null;
}

/** The WebGL canvas of the villa plot. Load it with `next/dynamic` and `ssr: false`. */
export default function PlotCanvas({ active, coarse, onLost, still, ...scene }: PlotCanvasProps) {
	const max = coarse ? 1.5 : 2;
	const [cap, setCap] = useState(max);
	const lost = useRef(onLost);
	useEffect(() => {
		lost.current = onLost;
	}, [onLost]);

	return (
		<Canvas
			aria-hidden
			flat
			shadows="percentage"
			dpr={[1, Math.min(cap, max)]}
			frameloop={active ? (still ? "demand" : "always") : "never"}
			gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
			camera={{ fov: 26, near: 2, far: 400, position: [34, 30, 46] }}
			resize={{ debounce: { scroll: 50, resize: 0 } }}
			style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
			onCreated={({ gl }) => {
				gl.setClearColor(0x000000, 0);
				gl.domElement.addEventListener(
					"webglcontextlost",
					(event) => {
						event.preventDefault();
						lost.current?.();
					},
					{ once: true },
				);
			}}
		>
			<PlotScene still={still} {...scene} />
			{still ? null : <Governor onSlow={() => setCap((value) => Math.max(1, value - 0.25))} />}
		</Canvas>
	);
}
