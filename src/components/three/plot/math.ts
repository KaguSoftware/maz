/** Small numeric helpers shared by the plot scene. No allocations. */

export function clamp01(x: number): number {
	return x < 0 ? 0 : x > 1 ? 1 : x;
}

/** Smoothstep on 0..1. */
export function smooth(x: number): number {
	const t = clamp01(x);
	return t * t * (3 - 2 * t);
}

export function lerp(a: number, b: number, t: number): number {
	return a + (b - a) * t;
}

/** Linear ramp: 0 at `from`, 1 at `to`, clamped. */
export function ramp(x: number, from: number, to: number): number {
	return clamp01((x - from) / (to - from));
}

export function easeInOut(x: number): number {
	const t = clamp01(x);
	return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/**
 * The life of trade `k` (0..4) along the story progress `p` (0..5).
 * A trade arrives while p runs k..k+1, is settled at k+1 and leaves during
 * k+1..k+2. `wave` is the arrival (0..1), `hold` how much colour is left (1..0).
 */
export interface Phase {
	wave: number;
	hold: number;
}

/** Share of a transition the camera needs before the wave may finish. */
const WAVE_LEAD = 0.14;
/** Share of the next transition after which the colour has drained. */
const DRAIN = 0.42;

export function phaseOf(p: number, k: number, out: Phase): Phase {
	const d = p - k;
	if (d <= 0 || d >= 2) {
		out.wave = 0;
		out.hold = 0;
	} else if (d <= 1) {
		out.wave = ramp(d, WAVE_LEAD, 1);
		out.hold = 1;
	} else {
		out.wave = 1;
		out.hold = 1 - ramp(d - 1, 0, DRAIN);
	}
	return out;
}
