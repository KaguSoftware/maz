import { Euler, Matrix4, Quaternion, Vector3 } from "three";
import { MAIN, PANEL_T, PANEL_W, WING } from "../plan";

/**
 * Scaffolding around the visible sides of the villa, as thin square tubes.
 * It only exists while the renovation coat goes on: it is built up from the
 * ground, then struck again.
 */
export interface Tube {
	/** Full-size transform. */
	matrix: Matrix4;
	/** Uprights grow from `y0` to `y1`; everything else appears once the build reaches `y0`. */
	upright: boolean;
	x: number;
	z: number;
	y0: number;
	y1: number;
	size: number;
}

const TUBE = 0.075;
const INNER = 0.42;
const OUTER = 1.2;

interface Run {
	a: [number, number];
	b: [number, number];
	n: [number, number];
	height: number;
	lifts: number[];
	uprights: boolean;
}

const position = new Vector3();
const quaternion = new Quaternion();
const scale = new Vector3();
const euler = new Euler();

function tube(
	out: Tube[],
	x: number,
	y: number,
	z: number,
	sx: number,
	sy: number,
	sz: number,
	ry: number,
	rz: number,
	appear: number,
): void {
	position.set(x, y, z);
	euler.set(0, ry, rz);
	quaternion.setFromEuler(euler);
	scale.set(sx, sy, sz);
	out.push({
		matrix: new Matrix4().compose(position, quaternion, scale),
		upright: false,
		x,
		z,
		y0: appear,
		y1: appear,
		size: 1,
	});
}

function addRun(out: Tube[], run: Run): void {
	const [ax, az] = run.a;
	const [bx, bz] = run.b;
	const [nx, nz] = run.n;
	const length = Math.hypot(bx - ax, bz - az);
	const dx = (bx - ax) / length;
	const dz = (bz - az) / length;
	const ry = Math.atan2(-dz, dx);
	const bays = Math.max(1, Math.round(length / 1.9));
	const bay = length / bays;
	const mid = (INNER + OUTER) / 2;
	const cx = (ax + bx) / 2;
	const cz = (az + bz) / 2;

	if (run.uprights) {
		for (let k = 0; k <= bays; k++) {
			for (const off of [INNER, OUTER]) {
				const x = ax + dx * bay * k + nx * off;
				const z = az + dz * bay * k + nz * off;
				out.push({
					matrix: new Matrix4(),
					upright: true,
					x,
					z,
					y0: 0,
					y1: run.height,
					size: TUBE,
				});
				tube(out, x, 0.02, z, 0.22, 0.04, 0.22, ry, 0, 0);
			}
		}
	}

	run.lifts.forEach((y, li) => {
		// Ledgers along the run, inside and outside.
		for (const off of [INNER, OUTER]) {
			tube(out, cx + nx * off, y, cz + nz * off, length + 0.3, TUBE, TUBE, ry, 0, y);
		}
		// Transoms across, at every upright.
		for (let k = 0; k <= bays; k++) {
			tube(
				out,
				ax + dx * bay * k + nx * mid,
				y + TUBE,
				az + dz * bay * k + nz * mid,
				TUBE,
				TUBE,
				OUTER - INNER + 0.3,
				ry,
				0,
				y,
			);
		}
		// Deck boards.
		tube(out, cx + nx * mid, y + TUBE * 1.5 + 0.03, cz + nz * mid, length, 0.05, OUTER - INNER - 0.1, ry, 0, y + 0.15);
		// Guard rails on the outside.
		for (const up of [0.55, 1.05]) {
			if (y + up < run.height) {
				tube(out, cx + nx * OUTER, y + up, cz + nz * OUTER, length + 0.3, TUBE * 0.8, TUBE * 0.8, ry, 0, y + up);
			}
		}
		// Diagonal braces on the outside face, zig-zagging up.
		if (run.uprights) {
			const below = li === 0 ? 0 : run.lifts[li - 1];
			const dy = y - below;
			const slope = Math.atan2(dy, bay);
			for (let k = li % 2; k < bays; k += 2) {
				const flip = (k + li) % 4 < 2 ? 1 : -1;
				tube(
					out,
					ax + dx * bay * (k + 0.5) + nx * (OUTER + TUBE),
					below + dy / 2,
					az + dz * bay * (k + 0.5) + nz * (OUTER + TUBE),
					Math.hypot(bay, dy),
					TUBE * 0.75,
					TUBE * 0.75,
					ry,
					slope * flip,
					y,
				);
			}
		}
	});
}

export function buildScaffold(): Tube[] {
	const out: Tube[] = [];
	const skin = PANEL_W + PANEL_T / 2;
	const mainLifts = [1.9, 3.8, 5.7];
	const mainH = MAIN.height + 0.75;
	const wingLifts = [1.9, 3.6];
	const wingH = WING.height + 0.75;
	const front = MAIN.z1 + skin;
	const left = MAIN.x0 - skin;

	// Main front: a tower each side of the entrance, bridged above the canopy.
	addRun(out, { a: [-9.0, front], b: [-5.3, front], n: [0, 1], height: mainH, lifts: mainLifts, uprights: true });
	addRun(out, { a: [-0.7, front], b: [3.0, front], n: [0, 1], height: mainH, lifts: mainLifts, uprights: true });
	addRun(out, { a: [-5.3, front], b: [-0.7, front], n: [0, 1], height: mainH, lifts: [3.8, 5.7], uprights: false });
	// Main left side.
	addRun(out, { a: [left, -7.9], b: [left, -0.4], n: [-1, 0], height: mainH, lifts: mainLifts, uprights: true });
	// Wing front and side.
	const wingFront = WING.z1 + skin;
	const wingRight = WING.x1 + skin;
	addRun(out, { a: [3.9, wingFront], b: [9.6, wingFront], n: [0, 1], height: wingH, lifts: wingLifts, uprights: true });
	addRun(out, { a: [wingRight, -1.6], b: [wingRight, -7.9], n: [1, 0], height: wingH, lifts: wingLifts, uprights: true });
	return out;
}

/** Tallest upright: the build height the animation runs to. */
export const SCAFFOLD_TOP = MAIN.height + 0.75;

/**
 * Writes the instance matrices for a build height `h` (metres from the ground).
 * Pure: the same `h` always gives the same scaffold.
 */
export function writeScaffold(tubes: Tube[], h: number, array: Float32Array): void {
	for (let i = 0; i < tubes.length; i++) {
		const t = tubes[i];
		const o = i * 16;
		if (t.upright) {
			const top = Math.min(t.y1, h);
			const height = Math.max(0, top - t.y0);
			const s = height > 0.001 ? 1 : 0;
			array[o] = t.size * s;
			array[o + 1] = 0;
			array[o + 2] = 0;
			array[o + 3] = 0;
			array[o + 4] = 0;
			array[o + 5] = height;
			array[o + 6] = 0;
			array[o + 7] = 0;
			array[o + 8] = 0;
			array[o + 9] = 0;
			array[o + 10] = t.size * s;
			array[o + 11] = 0;
			array[o + 12] = t.x;
			array[o + 13] = t.y0 + height / 2;
			array[o + 14] = t.z;
			array[o + 15] = 1;
		} else {
			const d = (h - t.y0) / 0.55;
			const s = h <= 0.001 ? 0 : d <= 0 ? 0 : d >= 1 ? 1 : d * d * (3 - 2 * d);
			const e = t.matrix.elements;
			for (let k = 0; k < 12; k++) array[o + k] = e[k] * s;
			array[o + 12] = e[12];
			array[o + 13] = e[13];
			array[o + 14] = e[14];
			array[o + 15] = 1;
		}
	}
}
