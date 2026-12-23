/**
 * Scroll to story mapping. The pinned sequence has six steps (0 = intro,
 * 1..5 = the trades). Scrolling does not move through them evenly: each step
 * has a plateau where everything is settled and readable, with the travel
 * between plateaus in between.
 *
 * The camera has its own mapping, which never stands still: on a plateau it
 * glides on slowly, so there is no stretch where scrolling does nothing.
 */

export const STEP_COUNT = 6;

/** Lengths in arbitrary scroll units; only their ratios matter. */
const INTRO_DWELL = 0.1;
const TRAVEL = 0.64;
const DWELL = 0.24;
const LAST_DWELL = 0.2;

/** Share of a transition the camera needs to arrive, so the wave lands in a nearly settled frame. */
const CAMERA_ARRIVE = 0.8;
/** How far either side of a step, in steps, the camera glides while the step is showing. */
const GLIDE = 0.08;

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

/** Camera knots: [scroll progress, camera step, slope]. The slopes make a monotone cubic through the points. */
function buildCamera(): Array<[at: number, step: number, slope: number]> {
	const points: Array<[number, number]> = [[0, 0]];
	for (let i = 1; i < STOPS.length; i += 2) {
		const leave = STOPS[i];
		const arrive = STOPS[i + 1];
		if (!arrive) break;
		const last = arrive.step === STEP_COUNT - 1;
		points.push([leave.at, leave.step + GLIDE]);
		// Nothing follows the last step, so its whole glide comes before it.
		points.push([leave.at + (arrive.at - leave.at) * CAMERA_ARRIVE, arrive.step - (last ? 2 : 1) * GLIDE]);
	}
	points.push([1, STEP_COUNT - 1]);

	const secant = (i: number) => (points[i + 1][1] - points[i][1]) / (points[i + 1][0] - points[i][0]);
	return points.map(([at, step], i) => {
		if (i === 0) return [at, step, secant(0)];
		if (i === points.length - 1) return [at, step, secant(i - 1)];
		const before = secant(i - 1);
		const after = secant(i);
		return [at, step, (2 * before * after) / (before + after)];
	});
}

const CAMERA = buildCamera();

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

/** Camera step (0..5) for a scroll progress of 0..1. Always moving: strictly increasing. */
export function cameraAt(progress: number): number {
	if (progress <= 0) return 0;
	if (progress >= 1) return STEP_COUNT - 1;
	let i = 1;
	while (progress > CAMERA[i][0]) i++;
	const [x0, y0, m0] = CAMERA[i - 1];
	const [x1, y1, m1] = CAMERA[i];
	const h = x1 - x0;
	const t = (progress - x0) / h;
	const u = 1 - t;
	return u * u * ((1 + 2 * t) * y0 + t * h * m0) + t * t * ((3 - 2 * t) * y1 - u * h * m1);
}

/**
 * How far past the midpoint between two steps the story must travel before the
 * copy swaps, in steps. Without it, a reader hesitating at the midpoint (a
 * little scroll up, a little down) swaps the words, photos and chips back and
 * forth on every change of direction.
 */
const SWAP_MARGIN = 0.15;

/** The step whose copy should show, for a story step and the one showing now. */
export function activeAt(step: number, current: number): number {
	const nearest = Math.round(step);
	if (nearest === current) return current;
	return Math.abs(step - current) > 0.5 + SWAP_MARGIN ? nearest : current;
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
