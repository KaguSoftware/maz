import { BoxGeometry, type BufferGeometry, ExtrudeGeometry, LatheGeometry, Shape, Vector2 } from "three";
import { GATE, GRID, INNER, PITS, PLAZA, PLOT, STEPS, pitCentre } from "../plan";
import { Bag } from "./build";
import { addPalm } from "./palm";

/** Right edge of the left side yard: just clear of the house cladding. */
const MAIN_LEFT_GAP = -8.75;

/** Revolves a profile ([radius, y] pairs) around a vertical axis with crisp edges between segments. */
function revolve(bag: Bag, profile: Array<[number, number]>, x: number, z: number, segments = 44): void {
	for (let i = 0; i < profile.length - 1; i++) {
		const [r0, y0] = profile[i];
		const [r1, y1] = profile[i + 1];
		const lathe = new LatheGeometry([new Vector2(r0, y0), new Vector2(r1, y1)], segments);
		lathe.translate(x, 0, z);
		bag.add(lathe);
	}
}

/** A flat card figure for scale, like the ones in an architect's model. */
function addFigure(bag: Bag, x: number, y: number, z: number, ry: number, scale = 1): void {
	const body = new Shape();
	body.moveTo(-0.2, 0);
	body.lineTo(-0.23, 0.92);
	body.lineTo(-0.27, 1.4);
	body.lineTo(-0.11, 1.5);
	body.lineTo(0.11, 1.5);
	body.lineTo(0.27, 1.4);
	body.lineTo(0.23, 0.92);
	body.lineTo(0.2, 0);
	body.lineTo(0.05, 0);
	body.lineTo(0, 0.82);
	body.lineTo(-0.05, 0);
	body.closePath();
	const head = new Shape();
	head.absarc(0, 1.66, 0.125, 0, Math.PI * 2, false);
	for (const shape of [body, head]) {
		const geometry = new ExtrudeGeometry(shape, { depth: 0.07, bevelEnabled: false, curveSegments: 10 });
		geometry.translate(0, 0, -0.035);
		geometry.scale(scale, scale, scale);
		geometry.rotateY(ry);
		geometry.translate(x, y, z);
		bag.add(geometry);
	}
}

/** One leaf of the slatted gate, hinged at (x, z), swung open by `angle`. */
function addGateLeaf(bag: Bag, x: number, z: number, angle: number): void {
	const width = 1.88;
	const height = 2.25;
	const base = 0.14;
	const parts: BoxGeometry[] = [];
	const bar = (w: number, h: number, d: number, cx: number, cy: number) => {
		const geometry = new BoxGeometry(w, h, d);
		geometry.translate(cx, cy, 0);
		parts.push(geometry);
	};
	bar(0.09, height, 0.09, 0.045, base + height / 2);
	bar(0.09, height, 0.09, width - 0.045, base + height / 2);
	bar(width, 0.09, 0.09, width / 2, base + 0.045);
	bar(width, 0.09, 0.09, width / 2, base + height - 0.045);
	const slats = 13;
	for (let i = 0; i < slats; i++) {
		bar(width - 0.18, 0.1, 0.035, width / 2, base + 0.09 + ((height - 0.18) * (i + 0.5)) / slats);
	}
	for (const part of parts) {
		part.rotateY(angle);
		part.translate(x, 0, z);
		bag.add(part);
	}
}

export interface SiteGeometry {
	/** Everything that stays clay white. */
	clay: BufferGeometry;
	/** The pool surface. */
	water: BufferGeometry;
}

/** The static part of the model: base board, compound walls, gate, steps, fountain, planting, palms, pool, furniture. */
export function buildSite(): SiteGeometry {
	const bag = new Bag();
	const water = new Bag();

	// Base board.
	bag.span(-PLOT.plinthHalfX, -PLOT.plinthH, -PLOT.plinthHalfZ, PLOT.plinthHalfX, 0, PLOT.plinthHalfZ);

	// Compound wall: back and both sides, with a coping. The street side is stone (a trade part).
	const outer = PLOT.halfX + PLOT.wallT / 2;
	const back = -(PLOT.halfZ + PLOT.wallT / 2);
	const frontEnd = PLOT.halfZ + 0.225;
	bag.span(-outer, 0, back, outer, PLOT.wallH, INNER.back);
	bag.span(-outer, 0, INNER.back, -INNER.x, PLOT.wallH, frontEnd);
	bag.span(INNER.x, 0, INNER.back, outer, PLOT.wallH, frontEnd);
	const cope = 0.08;
	bag.span(-outer - cope, PLOT.wallH, back - cope, outer + cope, PLOT.wallH + 0.09, INNER.back + cope);
	bag.span(-outer - cope, PLOT.wallH, INNER.back + cope, -INNER.x + cope, PLOT.wallH + 0.09, frontEnd + cope);
	bag.span(INNER.x - cope, PLOT.wallH, INNER.back + cope, outer + cope, PLOT.wallH + 0.09, frontEnd + cope);
	// Pilasters on the inside of the side walls.
	for (const z of [-7, -3.4, 0.2, 3.8, 7.4]) {
		bag.span(-INNER.x, 0, z - 0.25, -INNER.x + 0.14, PLOT.wallH, z + 0.25);
		bag.span(INNER.x - 0.14, 0, z - 0.25, INNER.x, PLOT.wallH, z + 0.25);
	}

	// Gate: threshold, drive apron and two slatted leaves standing open.
	bag.span(GATE.x0, 0, INNER.front - 0.05, GATE.x1, GRID.top, PLOT.halfZ + 0.3);
	bag.span(GATE.x0 - 0.3, 0, PLOT.halfZ + 0.3, GATE.x1 + 0.3, 0.04, PLOT.plinthHalfZ);
	addGateLeaf(bag, GATE.x0 + 0.02, PLOT.halfZ, 1.08);
	addGateLeaf(bag, GATE.x1 - 0.02, PLOT.halfZ, Math.PI - 0.84);

	// Entrance steps.
	const half = GRID.size / 2;
	const sx0 = GRID.x0 + GRID.pitch * STEPS.col0 - half;
	const sx1 = GRID.x0 + GRID.pitch * STEPS.col1 + half;
	const sz1 = GRID.z0 + GRID.pitch * STEPS.row1 + half;
	bag.span(sx0, 0, 0.1, sx1, 0.19, sz1);
	bag.span(sx0 + 0.42, 0.19, 0.1, sx1 - 0.42, 0.36, sz1 - 0.42);

	// Fountain: basin, stem, bowl, finial.
	revolve(
		bag,
		[
			[PLAZA.fountain, 0],
			[PLAZA.fountain, 0.46],
			[PLAZA.fountain - 0.2, 0.46],
			[PLAZA.fountain - 0.2, 0.3],
			[0.34, 0.3],
			[0.26, 0.92],
			[0.82, 1.14],
			[0.82, 1.24],
			[0.68, 1.24],
			[0.68, 1.17],
			[0.13, 1.17],
			[0.13, 1.56],
			[0.23, 1.68],
			[0, 1.76],
		],
		PLAZA.x,
		PLAZA.z,
	);

	// Hedge planters along both side walls of the forecourt.
	for (const side of [-1, 1]) {
		const x0 = side * (INNER.x - 0.14);
		const x1 = side * (INNER.x - 0.78);
		bag.span(Math.min(x0, x1), 0, 0.14, Math.max(x0, x1), 0.2, INNER.front - 0.06);
		bag.span(Math.min(x0, x1) + 0.09, 0.2, 0.3, Math.max(x0, x1) - 0.09, 0.92, INNER.front - 0.22);
	}

	// Tree pits with a kerb, one palm each.
	PITS.forEach((pit, i) => {
		const [x, z] = pitCentre(pit);
		const r = GRID.pitch - 0.02;
		bag.span(x - r, 0, z - r, x + r, 0.17, z + r);
		bag.span(x - r + 0.14, 0.17, z - r + 0.14, x + r - 0.14, 0.2, z + r - 0.14);
		addPalm(bag, x, z, 3 + i * 7, 0.2);
	});

	// Bench between the two palms on the left.
	bag.box(0.56, 0.09, 2.3, -11.2, 0.5, 4.9);
	bag.box(0.46, 0.36, 0.14, -11.2, 0.28, 4.05);
	bag.box(0.46, 0.36, 0.14, -11.2, 0.28, 5.75);

	// Left side yard: lawn, stepping stones, hedge, a palm.
	bag.span(-INNER.x + 0.14, 0, INNER.back + 0.2, MAIN_LEFT_GAP, 0.07, -0.25);
	for (let i = 0; i < 8; i++) {
		bag.box(1.05, 0.05, 0.5, -10.2 + (i % 2) * 0.22, 0.095, -0.9 - i * 1.12);
	}
	bag.span(-INNER.x + 0.14, 0.07, INNER.back + 0.3, -INNER.x + 0.78, 0.92, -0.5);
	addPalm(bag, -11.9, -5.6, 41, 0.07);

	// Right side yard: pool deck, pool, two loungers.
	const pool = { x0: 10.3, x1: 12.9, z0: -8.9, z1: -2.3 };
	bag.span(9.25, 0, INNER.back + 0.2, INNER.x - 0.14, 0.07, -0.25);
	const kerb = 0.32;
	bag.span(pool.x0 - kerb, 0.07, pool.z0 - kerb, pool.x1 + kerb, 0.17, pool.z0);
	bag.span(pool.x0 - kerb, 0.07, pool.z1, pool.x1 + kerb, 0.17, pool.z1 + kerb);
	bag.span(pool.x0 - kerb, 0.07, pool.z0, pool.x0, 0.17, pool.z1);
	bag.span(pool.x1, 0.07, pool.z0, pool.x1 + kerb, 0.17, pool.z1);
	water.span(pool.x0, 0.07, pool.z0, pool.x1, 0.1, pool.z1);
	for (const z of [-0.95, -1.75]) {
		bag.box(1.9, 0.09, 0.62, 11.4, 0.36, z);
		bag.box(0.1, 0.26, 0.5, 10.7, 0.2, z);
		bag.box(0.1, 0.26, 0.5, 12.1, 0.2, z);
		const backrest = new BoxGeometry(0.72, 0.08, 0.62);
		backrest.rotateZ(-0.62);
		backrest.translate(12.62, 0.6, z);
		bag.add(backrest);
	}

	// Palms behind the house, for depth above the roof line.
	addPalm(bag, -4.6, -9.5, 57, 0);
	addPalm(bag, 6.4, -9.6, 73, 0);

	// People, for scale.
	addFigure(bag, 1.3, GRID.top, 8.6, 0.5);
	addFigure(bag, -6.9, GRID.top, 2.2, -0.7, 0.96);
	addFigure(bag, 5.6, 0.04, 11.25, 0.15, 1.02);

	return { clay: bag.merged(), water: water.merged() };
}
