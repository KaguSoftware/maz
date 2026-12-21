import { BufferAttribute, BufferGeometry, CylinderGeometry } from "three";
import type { Bag } from "./build";
import { hash } from "./layouts";

/**
 * A date palm cut from card: a ringed, slightly leaning trunk and a crown of
 * folded fronds that arch out and droop, young ones upright in the middle.
 */

function frond(
	out: number[],
	ox: number,
	oy: number,
	oz: number,
	azimuth: number,
	elevation: number,
	length: number,
	droop: number,
	width: number,
): void {
	const segments = 9;
	const dx = Math.cos(azimuth);
	const dz = Math.sin(azimuth);
	// Horizontal direction across the frond.
	const sx = -dz;
	const sz = dx;

	const centre: Array<[number, number, number]> = [];
	const left: Array<[number, number, number]> = [];
	const right: Array<[number, number, number]> = [];

	let h = 0;
	let y = 0;
	for (let i = 0; i <= segments; i++) {
		const s = i / segments;
		const e = elevation - droop * Math.pow(s, 1.25);
		if (i > 0) {
			const ds = length / segments;
			h += Math.cos(e) * ds;
			y += Math.sin(e) * ds;
		}
		const w = width * Math.pow(Math.sin(Math.PI * Math.min(1, s * 0.94 + 0.06)), 0.65);
		// Normal of the rib inside the vertical plane, pointing up.
		const nh = -Math.sin(e);
		const ny = Math.cos(e);
		const fold = w * 0.42;
		const cx = ox + dx * h;
		const cy = oy + y;
		const cz = oz + dz * h;
		centre.push([cx, cy, cz]);
		left.push([cx + sx * w * 0.5 + dx * nh * fold, cy + ny * fold, cz + sz * w * 0.5 + dz * nh * fold]);
		right.push([cx - sx * w * 0.5 + dx * nh * fold, cy + ny * fold, cz - sz * w * 0.5 + dz * nh * fold]);
	}

	const tri = (a: number[], b: number[], c: number[]) => {
		out.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
	};
	const quad = (a: number[], b: number[], c: number[], d: number[]) => {
		// Both sides: the card is visible from above and below.
		tri(a, b, c);
		tri(a, c, d);
		tri(c, b, a);
		tri(d, c, a);
	};
	for (let i = 0; i < segments; i++) {
		quad(centre[i], centre[i + 1], left[i + 1], left[i]);
		quad(centre[i + 1], centre[i], right[i], right[i + 1]);
	}
}

/** Adds one palm at (x, z) to the bag. `seed` varies height, lean and crown. */
export function addPalm(bag: Bag, x: number, z: number, seed: number, base = 0): void {
	const height = 4.3 + hash(seed, 1) * 1.5;
	const leanA = hash(seed, 2) * Math.PI * 2;
	const lean = 0.25 + hash(seed, 3) * 0.45;
	const rings = 11;

	// Trunk: stacked rings, each flaring upwards like cut frond bases.
	for (let i = 0; i < rings; i++) {
		const t0 = i / rings;
		const t1 = (i + 1) / rings;
		const tm = (t0 + t1) / 2;
		const off = lean * tm * tm;
		const r = 0.25 - 0.08 * tm + (i === 0 ? 0.06 : 0);
		const ring = new CylinderGeometry(r * 1.13, r * 0.9, (t1 - t0) * height, 9);
		ring.translate(x + Math.cos(leanA) * off, base + tm * height, z + Math.sin(leanA) * off);
		bag.add(ring);
	}
	const topX = x + Math.cos(leanA) * lean;
	const topZ = z + Math.sin(leanA) * lean;
	const topY = base + height;

	// Crown shaft.
	const shaft = new CylinderGeometry(0.16, 0.26, 0.5, 9);
	shaft.translate(topX, topY + 0.2, topZ);
	bag.add(shaft);

	const positions: number[] = [];
	const count = 22;
	for (let i = 0; i < count; i++) {
		const t = i / (count - 1); // 0 = youngest, upright; 1 = oldest, hanging
		const azimuth = i * 2.399963 + seed * 1.7;
		const elevation = 1.36 - 1.42 * Math.pow(t, 0.8) + (hash(seed, 10 + i) - 0.5) * 0.14;
		const length = 2.0 + 1.05 * Math.sin(Math.PI * Math.min(1, 0.25 + t * 0.85)) + (hash(seed, 40 + i) - 0.5) * 0.3;
		const droop = 0.75 + 0.95 * t;
		frond(positions, topX, topY + 0.38 - 0.3 * t, topZ, azimuth, elevation, length, droop, 0.56);
	}
	// Card has no dark side: both faces of a frond take the normal that points up,
	// so the crown reads as white paper from below as well as from above.
	const normals = new Float32Array(positions.length);
	for (let i = 0; i < positions.length; i += 9) {
		const ux = positions[i + 3] - positions[i];
		const uy = positions[i + 4] - positions[i + 1];
		const uz = positions[i + 5] - positions[i + 2];
		const vx = positions[i + 6] - positions[i];
		const vy = positions[i + 7] - positions[i + 1];
		const vz = positions[i + 8] - positions[i + 2];
		let nx = uy * vz - uz * vy;
		let ny = uz * vx - ux * vz;
		let nz = ux * vy - uy * vx;
		const length = Math.hypot(nx, ny, nz) || 1;
		const sign = ny < 0 ? -1 : 1;
		nx = (nx / length) * sign;
		ny = (ny / length) * sign;
		nz = (nz / length) * sign;
		for (let k = 0; k < 9; k += 3) {
			normals[i + k] = nx;
			normals[i + k + 1] = ny;
			normals[i + k + 2] = nz;
		}
	}
	const crown = new BufferGeometry();
	crown.setAttribute("position", new BufferAttribute(new Float32Array(positions), 3));
	crown.setAttribute("normal", new BufferAttribute(normals, 3));
	bag.add(crown);
}
