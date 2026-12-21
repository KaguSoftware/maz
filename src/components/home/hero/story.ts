/**
 * Scroll to story mapping. The pinned sequence has six steps (0 = intro,
 * 1..5 = the trades). Scrolling does not move through them evenly: each step
 * has a plateau where everything is settled and readable, with the travel
 * between plateaus in between.
 */

export const STEP_COUNT = 6;

/** Lengths in arbitrary scroll units; only their ratios matter. */
const INTRO_DWELL = 0.3;
const TRAVEL = 0.64;
const DWELL = 0.52;
const LAST_DWELL = 0.62;

interface Stop {
	/** Scroll progress, 0..1. */
	at: number;
	/** Story step, 0..5. */
	step: number;
}

function buildStops(): Stop[] {
	const stops: Stop[] = [
		{ at: 0, step: 0 },
		{ at: INTRO_DWELL, step: 0 },
	];
	let cursor = INTRO_DWELL;
	for (let step = 1; step < STEP_COUNT; step++) {
		cursor += TRAVEL;
		stops.push({ at: cursor, step });
		cursor += step === STEP_COUNT - 1 ? LAST_DWELL : DWELL;
		stops.push({ at: cursor, step });
	}
	return stops.map((stop) => ({ at: stop.at / cursor, step: stop.step }));
}

const STOPS = buildStops();

/** Story step (0..5, fractional while travelling) for a scroll progress of 0..1. */
export function stepAt(progress: number): number {
	if (progress <= 0) return 0;
	if (progress >= 1) return STEP_COUNT - 1;
	for (let i = 1; i < STOPS.length; i++) {
		const b = STOPS[i];
		if (progress <= b.at) {
			const a = STOPS[i - 1];
			if (a.step === b.step || b.at === a.at) return b.step;
			return a.step + ((progress - a.at) / (b.at - a.at)) * (b.step - a.step);
		}
	}
	return STEP_COUNT - 1;
}

/** Scroll progress at which a step is settled: a little way into its plateau. */
export function progressAt(step: number): number {
	if (step <= 0) return 0;
	const index = STOPS.findIndex((stop) => stop.step === step);
	if (index < 0) return 1;
	const from = STOPS[index].at;
	const to = STOPS[index + 1]?.at ?? 1;
	return from + (to - from) * 0.3;
}
