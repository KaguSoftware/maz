import { GATE, GRID, INNER, PITS, PLAZA, PLOT, STEPS } from "../plan";

/**
 * One instance of a trade part: its rest transform, where it hops, when it
 * hops in the wave (`ph`, 0..1) and how it is shaded.
 */
export interface Piece {
	x: number;
	y: number;
	z: number;
	ry: number;
	sx: number;
	sy: number;
	sz: number;
	/** Hop direction (unit vector). */
	hx: number;
	hy: number;
	hz: number;
	/** Order in the wave, 0 first. */
	ph: number;
	/** Hop height factor. 0 pins the piece (something stands on it). */
	amp: number;
	/** Clay shade at rest, so the pattern reads in white. */
	sh: number;
	/** Shade of the trade colour, so the pattern still reads in colour. */
	tone: number;
	/** Extra lift that stays while the trade is settled (open floor tiles). */
	lift: number;
}

export function piece(partial: Partial<Piece> & Pick<Piece, "x" | "y" | "z">): Piece {
	return {
		ry: 0,
		sx: 1,
		sy: 1,
		sz: 1,
		hx: 0,
		hy: 1,
		hz: 0,
		ph: 0,
		amp: 1,
		sh: 1,
		tone: 1,
		lift: 0,
		...partial,
	};
}

/** Deterministic 0..1 noise from two integers. */
export function hash(a: number, b: number): number {
	const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
	return s - Math.floor(s);
}

/** Things standing on the paving: the pavers under them take the colour but do not hop. */
export const PINNED: ReadonlyArray<[x: number, z: number, radius: number]> = [
	[-11.2, 4.9, 1.25], // bench
	[1.3, 8.6, 0.7], // figure
	[-6.9, 2.2, 0.7], // figure
	[4.5, 9.4, 1.5], // gate leaf
	[7.1, 9.5, 1.3], // gate leaf
];

function pinned(x: number, z: number): boolean {
	for (const [px, pz, r] of PINNED) {
		if (Math.hypot(x - px, z - pz) < r) return true;
	}
	return false;
}

const FAR = 17.2;

/** Concentric rings of the round plaza, from the fountain outwards. */
export function plazaRings(): Piece[] {
	const out: Piece[] = [];
	const rings: Array<{ r: number; depth: number; raise: number; sh: number; tone: number }> = [];
	for (let k = 0; k < 5; k++) {
		rings.push({ r: 1.8 + 0.6 * k, depth: 0.55, raise: 0, sh: k % 2 ? 0.9 : 1, tone: k % 2 ? 0.86 : 1 });
	}
	rings.push({ r: PLAZA.radius - 0.33, depth: 0.66, raise: 0.035, sh: 0.94, tone: 0.92 });

	rings.forEach((ring, k) => {
		const count = Math.round((Math.PI * 2 * ring.r) / (k === rings.length - 1 ? 0.98 : 0.64));
		const length = (Math.PI * 2 * ring.r) / count - 0.045;
		const offset = (k % 2) * 0.5;
		for (let i = 0; i < count; i++) {
			const a = ((i + offset) / count) * Math.PI * 2;
			const x = PLAZA.x + Math.cos(a) * ring.r;
			const z = PLAZA.z + Math.sin(a) * ring.r;
			out.push(
				piece({
					x,
					y: GRID.top / 2 + ring.raise / 2,
					z,
					ry: Math.PI / 2 - a,
					sx: length,
					sy: GRID.top + ring.raise,
					sz: ring.depth,
					ph: ring.r / FAR,
					amp: pinned(x, z) ? 0 : 1,
					sh: ring.sh,
					tone: ring.tone,
				}),
			);
		}
	});
	return out;
}

/** The square grid of the forecourt. Pavers that cross the plaza circle are cut in the shader. */
export function gridPavers(): Piece[] {
	const out: Piece[] = [];
	const half = GRID.size / 2;
	for (let i = 0; i < GRID.cols; i++) {
		for (let j = 0; j < GRID.rows; j++) {
			// Hedge planters along both side walls.
			if (i === 0 || i === GRID.cols - 1) continue;
			if (i >= STEPS.col0 && i <= STEPS.col1 && j >= STEPS.row0 && j <= STEPS.row1) continue;
			if (PITS.some((pit) => (i === pit.col || i === pit.col + 1) && (j === pit.row || j === pit.row + 1))) continue;

			const x = GRID.x0 + GRID.pitch * i;
			const z = GRID.z0 + GRID.pitch * j;
			const dx = Math.abs(x - PLAZA.x) + half;
			const dz = Math.abs(z - PLAZA.z) + half;
			// Entirely inside the plaza circle: nothing would be left of it.
			if (Math.hypot(dx, dz) < PLAZA.radius) continue;

			const d = Math.hypot(x - PLAZA.x, z - PLAZA.z);
			const checker = (i + j) % 2 === 0;
			out.push(
				piece({
					x,
					y: GRID.top / 2,
					z,
					sx: GRID.size,
					sy: GRID.top,
					sz: GRID.size,
					ph: d / FAR,
					amp: pinned(x, z) ? 0 : 1,
					sh: checker ? 1 : 0.955,
					tone: checker ? 1 : 0.93,
				}),
			);
		}
	}
	return out;
}

/** Stone blocks of the street wall, the gate piers and their caps. */
export function wallBlocks(): Piece[] {
	const out: Piece[] = [];
	const z = PLOT.halfZ;
	const courseH = 0.4;
	const courses = 6;
	const joint = 0.03;
	const x0 = -INNER.x - PLOT.wallT / 2;
	const x1 = INNER.x + PLOT.wallT / 2;
	const span = x1 - x0;
	const segments: Array<[number, number]> = [
		[x0, GATE.x0 - GATE.pier],
		[GATE.x1 + GATE.pier, x1],
	];

	for (const [from, to] of segments) {
		for (let r = 0; r < courses; r++) {
			let cursor = from;
			let n = 0;
			while (cursor < to - 0.01) {
				const first = n === 0;
				let length = first && r % 2 === 1 ? 0.5 : 1;
				if (to - (cursor + length) < 0.3) length = to - cursor;
				const cx = cursor + length / 2;
				const relief = hash(Math.round(cx * 10), r) * 0.07;
				out.push(
					piece({
						x: cx,
						y: courseH * (r + 0.5),
						z: z + relief / 2,
						sx: length - joint,
						sy: courseH - joint,
						sz: 0.45 + relief,
						ph: ((cx - x0) / span) * 0.86 + r * 0.022,
						sh: 0.93 + 0.07 * hash(r * 7 + 3, Math.round(cx * 4)),
						tone: 0.9 + 0.1 * hash(r * 5 + 1, Math.round(cx * 4)),
					}),
				);
				cursor += length;
				n++;
			}
		}
		// Coping course.
		const copes = Math.round((to - from) / 1.25);
		const copeL = (to - from) / copes;
		for (let i = 0; i < copes; i++) {
			const cx = from + copeL * (i + 0.5);
			out.push(
				piece({
					x: cx,
					y: courseH * courses + 0.055,
					z,
					sx: copeL - joint,
					sy: 0.11,
					sz: 0.62,
					ph: ((cx - x0) / span) * 0.86 + courses * 0.022,
					sh: 1,
					tone: 1,
				}),
			);
		}
	}

	// Gate piers, a little taller and deeper than the wall.
	const pierCourses = 6;
	const pierCourseH = GATE.pierH / pierCourses;
	for (const cx of [GATE.x0 - GATE.pier / 2, GATE.x1 + GATE.pier / 2]) {
		const ph = ((cx - x0) / span) * 0.86;
		for (let r = 0; r < pierCourses; r++) {
			out.push(
				piece({
					x: cx,
					y: pierCourseH * (r + 0.5),
					z,
					sx: GATE.pier - joint,
					sy: pierCourseH - joint,
					sz: GATE.pier,
					ph: ph + r * 0.022,
					sh: 0.94 + 0.06 * hash(r, Math.round(cx * 3)),
					tone: 0.92 + 0.08 * hash(r + 9, Math.round(cx * 3)),
				}),
			);
		}
		out.push(
			piece({
				x: cx,
				y: GATE.pierH + 0.07,
				z,
				sx: GATE.pier + 0.2,
				sy: 0.14,
				sz: GATE.pier + 0.2,
				ph: ph + pierCourses * 0.022,
			}),
		);
		out.push(
			piece({
				x: cx,
				y: GATE.pierH + 0.14 + 0.19,
				z,
				sx: 0.42,
				sy: 0.38,
				sz: 0.42,
				ph: ph + (pierCourses + 1) * 0.022,
			}),
		);
	}
	return out;
}
