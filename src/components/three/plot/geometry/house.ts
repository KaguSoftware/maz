import { BoxGeometry, type BufferGeometry, CylinderGeometry } from "three";
import {
	FFL,
	MAIN,
	MAIN_BACK,
	MAIN_FRONT,
	MAIN_LEFT,
	MAIN_RIGHT,
	PANEL_T,
	PANEL_W,
	ROW,
	WALL_T,
	WING,
	WING_BACK,
	WING_FRONT,
	WING_RIGHT,
} from "../plan";
import { Bag, type Face, type Rect, faceAngle, faceBox, faceNormal, facePoint, wallWithOpenings } from "./build";
import { type Piece, hash, piece } from "./layouts";

type OpeningKind = "window" | "tall" | "slider" | "entry";

/** An opening in cladding cells: columns c0..c1 and rows r0..r1, inclusive. */
interface Opening {
	c0: number;
	c1: number;
	r0: number;
	r1: number;
	kind: OpeningKind;
}

interface FaceSpec {
	face: Face;
	cols: number;
	rows: number;
	openings: Opening[];
	/** Cells that carry a cladding panel. Default: all. No function at all: bare wall. */
	clad?: (c: number, r: number) => boolean;
	/** Where this face sits in the sideways sweep of the wave, 0..1 at u = 0 and at u = width. */
	sweep: [number, number];
}

const all = () => true;

const FACES: FaceSpec[] = [
	{
		face: MAIN_FRONT,
		cols: 10,
		rows: MAIN.rows,
		clad: all,
		sweep: [0.3, 0.7],
		openings: [
			{ c0: 4, c1: 5, r0: 0, r1: 2, kind: "entry" },
			{ c0: 4, c1: 5, r0: 4, r1: 6, kind: "tall" },
			{ c0: 1, c1: 2, r0: 1, r1: 2, kind: "window" },
			{ c0: 1, c1: 2, r0: 5, r1: 6, kind: "window" },
			{ c0: 7, c1: 8, r0: 1, r1: 2, kind: "window" },
			{ c0: 7, c1: 8, r0: 5, r1: 6, kind: "window" },
		],
	},
	{
		face: MAIN_LEFT,
		cols: 7,
		rows: MAIN.rows,
		clad: all,
		sweep: [0, 0.3],
		openings: [
			{ c0: 2, c1: 3, r0: 1, r1: 2, kind: "window" },
			{ c0: 2, c1: 4, r0: 5, r1: 6, kind: "window" },
		],
	},
	{
		face: MAIN_RIGHT,
		cols: 7,
		rows: MAIN.rows,
		// Only what shows above and in front of the wing.
		clad: (c, r) => c === 0 || r >= WING.rows,
		sweep: [0.7, 0.8],
		openings: [{ c0: 3, c1: 4, r0: 5, r1: 6, kind: "window" }],
	},
	{ face: MAIN_BACK, cols: 10, rows: MAIN.rows, sweep: [0, 0], openings: [] },
	{
		face: WING_FRONT,
		cols: 6,
		rows: WING.rows,
		clad: all,
		sweep: [0.72, 0.92],
		openings: [{ c0: 1, c1: 4, r0: 0, r1: 3, kind: "slider" }],
	},
	{
		face: WING_RIGHT,
		cols: 6,
		rows: WING.rows,
		clad: all,
		sweep: [0.92, 1],
		openings: [
			{ c0: 1, c1: 2, r0: 1, r1: 2, kind: "window" },
			{ c0: 4, c1: 4, r0: 1, r1: 2, kind: "window" },
		],
	},
	{ face: WING_BACK, cols: 6, rows: WING.rows, sweep: [0, 0], openings: [] },
];

export interface HouseGeometry {
	/** Walls with real openings, roofs, copings, canopy: takes the renovation coat, goes x-ray. */
	shell: BufferGeometry;
	/** Window frames, sills, door, pergola, terrace furniture: stays white. */
	trim: BufferGeometry;
	glass: BufferGeometry;
	/** Floor slabs and the stair, seen only through the x-ray. */
	interior: BufferGeometry;
	/** One raised-floor pedestal, 0.28 high, standing on y = 0. */
	pedestal: BufferGeometry;
	panels: Piece[];
	tiles: Piece[];
	pedestals: Array<[number, number, number]>;
}

const GLASS_W = -0.2;
const FRAME = 0.08;

function addOpening(spec: FaceSpec, o: Opening, rect: Rect, trim: Bag, glass: Bag): void {
	const { face } = spec;
	const ow = rect.u1 - rect.u0;
	const oh = rect.v1 - rect.v0;
	const uc = (rect.u0 + rect.u1) / 2;
	const vc = (rect.v0 + rect.v1) / 2;

	glass.add(faceBox(face, ow, oh, 0.04, uc, vc, GLASS_W));

	// Frame, set back in the reveal.
	const fw = GLASS_W + 0.05;
	trim.add(faceBox(face, ow, FRAME, 0.12, uc, rect.v1 - FRAME / 2, fw));
	trim.add(faceBox(face, ow, FRAME, 0.12, uc, rect.v0 + FRAME / 2, fw));
	trim.add(faceBox(face, FRAME, oh, 0.12, rect.u0 + FRAME / 2, vc, fw));
	trim.add(faceBox(face, FRAME, oh, 0.12, rect.u1 - FRAME / 2, vc, fw));

	if (o.kind === "window") {
		if (ow > 1.6) trim.add(faceBox(face, 0.06, oh, 0.1, uc, vc, fw));
		// Sill, proud of the cladding.
		trim.add(faceBox(face, ow, 0.07, 0.46, uc, rect.v0 + 0.035, -0.01));
	} else if (o.kind === "tall") {
		trim.add(faceBox(face, 0.06, oh, 0.1, uc, vc, fw));
		trim.add(faceBox(face, ow, 0.06, 0.1, uc, rect.v0 + oh * 0.34, fw));
		trim.add(faceBox(face, ow, 0.07, 0.46, uc, rect.v0 + 0.035, -0.01));
	} else if (o.kind === "slider") {
		for (const t of [0.25, 0.5, 0.75]) {
			trim.add(faceBox(face, 0.07, oh, 0.1, rect.u0 + ow * t, vc, fw));
		}
	} else {
		// Front door: two solid leaves between glazed side lights, long pull handles.
		const side = 0.3;
		const leaf = (ow - side * 2 - FRAME * 2) / 2;
		const top = 0.42;
		const lh = oh - FRAME - top;
		for (const s of [-1, 1]) {
			trim.add(faceBox(face, leaf - 0.02, lh, 0.07, uc + s * (leaf / 2 + 0.01), rect.v0 + lh / 2, fw));
			trim.add(faceBox(face, 0.045, 1.05, 0.07, uc + s * 0.12, rect.v0 + 1.1, fw + 0.07));
			trim.add(faceBox(face, 0.06, oh, 0.1, uc + s * (leaf + 0.03), vc, fw));
		}
		trim.add(faceBox(face, ow, 0.06, 0.1, uc, rect.v0 + lh + 0.03, fw));
	}
}

function pedestalGeometry(): BufferGeometry {
	const bag = new Bag();
	bag.box(0.2, 0.02, 0.2, 0, 0.01, 0);
	const stem = new CylinderGeometry(0.036, 0.036, 0.24, 8);
	stem.translate(0, 0.14, 0);
	bag.add(stem);
	bag.box(0.17, 0.02, 0.17, 0, 0.27, 0);
	return bag.merged();
}

/** The villa: a two-storey main house with a single-storey wing and roof terrace. */
export function buildHouse(): HouseGeometry {
	const shell = new Bag();
	const trim = new Bag();
	const glass = new Bag();
	const interior = new Bag();
	const panels: Piece[] = [];

	for (const spec of FACES) {
		const { face, cols, rows } = spec;
		const cw = face.width / cols;
		const rects: Rect[] = spec.openings.map((o) => ({
			u0: o.c0 * cw,
			u1: (o.c1 + 1) * cw,
			v0: o.r0 === 0 ? FFL : o.r0 * ROW,
			v1: (o.r1 + 1) * ROW,
		}));
		shell.add(wallWithOpenings(face, WALL_T, rects));
		spec.openings.forEach((o, i) => addOpening(spec, o, rects[i], trim, glass));

		if (!spec.clad) continue;
		const [nx, nz] = faceNormal(face);
		const ry = faceAngle(face);
		for (let c = 0; c < cols; c++) {
			for (let r = 0; r < rows; r++) {
				if (!spec.clad(c, r)) continue;
				if (spec.openings.some((o) => c >= o.c0 && c <= o.c1 && r >= o.r0 && r <= o.r1)) continue;
				const [x, y, z] = facePoint(face, (c + 0.5) * cw, (r + 0.5) * ROW, PANEL_W);
				const across = spec.sweep[0] + (spec.sweep[1] - spec.sweep[0]) * ((c + 0.5) / cols);
				const grain = hash(c * 13 + Math.round(face.ox * 7), r * 5 + Math.round(face.oz * 3));
				panels.push(
					piece({
						x,
						y,
						z,
						ry,
						sx: cw - 0.05,
						sy: ROW - 0.05,
						sz: PANEL_T,
						hx: nx,
						hy: 0,
						hz: nz,
						ph: (r / (MAIN.rows - 1)) * 0.74 + across * 0.26,
						sh: 0.965 + 0.035 * grain,
						tone: 0.9 + 0.1 * grain,
					}),
				);
			}
		}
	}

	// Roofs and copings.
	const lip = PANEL_W + PANEL_T / 2 + 0.06;
	const inner = WALL_T + 0.06;
	const copeH = 0.08;
	shell.span(MAIN.x0 + WALL_T, MAIN.roof - 0.2, MAIN.z0 + WALL_T, MAIN.x1 - WALL_T, MAIN.roof, MAIN.z1 - WALL_T);
	shell.span(MAIN.x0 - lip, MAIN.height, MAIN.z1 - inner, MAIN.x1 + lip, MAIN.height + copeH, MAIN.z1 + lip);
	shell.span(MAIN.x0 - lip, MAIN.height, MAIN.z0 - lip, MAIN.x1 + lip, MAIN.height + copeH, MAIN.z0 + inner);
	shell.span(MAIN.x0 - lip, MAIN.height, MAIN.z0 + inner, MAIN.x0 + inner, MAIN.height + copeH, MAIN.z1 - inner);
	shell.span(MAIN.x1 - inner, MAIN.height, MAIN.z0 + inner, MAIN.x1 + lip, MAIN.height + copeH, MAIN.z1 - inner);

	shell.span(WING.x0, WING.roof - 0.2, WING.z0 + WALL_T, WING.x1 - WALL_T, WING.roof, WING.z1 - WALL_T);
	shell.span(MAIN.x1 + lip, WING.height, WING.z1 - inner, WING.x1 + lip, WING.height + copeH, WING.z1 + lip);
	shell.span(MAIN.x1 + lip, WING.height, WING.z0 - lip, WING.x1 + lip, WING.height + copeH, WING.z0 + inner);
	shell.span(WING.x1 - inner, WING.height, WING.z0 + inner, WING.x1 + lip, WING.height + copeH, WING.z1 - inner);

	// Entrance canopy on two slim columns.
	shell.span(-4.95, 2.95, 0.11, -1.05, 3.13, 1.9);
	shell.box(0.18, 2.76, 0.18, -4.6, 0.19 + 1.38, 1.5);
	shell.box(0.18, 2.76, 0.18, -1.4, 0.19 + 1.38, 1.5);

	// Stair bulkhead and plant on the main roof.
	shell.span(-0.9, MAIN.roof, -7.4, 1.9, 8.72, -4.3);
	shell.span(-1.06, 8.72, -7.56, 2.06, 8.84, -4.14);
	for (const x of [-7.1, -5.75, -4.4]) shell.box(1, 0.72, 0.62, x, MAIN.roof + 0.36, -6.9);

	// Pergola and seating on the wing's roof terrace.
	const deck = WING.roof;
	const pg = { x0: 3.7, x1: 8.0, z0: -7.0, z1: -2.7, top: deck + 2.45 };
	for (const x of [pg.x0, pg.x1]) {
		for (const z of [pg.z0, pg.z1]) trim.box(0.14, pg.top - deck, 0.14, x, (deck + pg.top) / 2, z);
	}
	for (const z of [pg.z0, pg.z1]) trim.span(pg.x0 - 0.35, pg.top, z - 0.07, pg.x1 + 0.35, pg.top + 0.2, z + 0.07);
	const slats = 12;
	for (let i = 0; i < slats; i++) {
		const x = pg.x0 - 0.2 + ((pg.x1 - pg.x0 + 0.4) * i) / (slats - 1);
		trim.span(x - 0.04, pg.top + 0.2, pg.z0 - 0.4, x + 0.04, pg.top + 0.36, pg.z1 + 0.4);
	}
	trim.box(2.4, 0.38, 0.85, 5.9, deck + 0.19, -6.35);
	trim.box(2.4, 0.34, 0.16, 5.9, deck + 0.55, -6.7);
	trim.box(0.85, 0.38, 1.5, 7.1, deck + 0.19, -5.15);
	trim.box(0.16, 0.34, 1.5, 7.45, deck + 0.55, -5.15);
	trim.box(0.95, 0.28, 0.95, 5.55, deck + 0.14, -4.9);

	// Inside: floor slabs with a double-height hall, and the stair in it.
	const void0 = { x0: -5.4, x1: -0.6, z0: -3.9 };
	const ix0 = MAIN.x0 + WALL_T;
	const ix1 = MAIN.x1 - WALL_T;
	const iz0 = MAIN.z0 + WALL_T;
	const iz1 = MAIN.z1 - WALL_T;
	interior.span(ix0, 0.02, iz0, ix1, FFL, iz1);
	interior.span(WING.x0 + WALL_T, 0.02, WING.z0 + WALL_T, WING.x1 - WALL_T, FFL, WING.z1 - WALL_T);
	const f0 = MAIN.floor1 - 0.2;
	const f1 = MAIN.floor1;
	interior.span(ix0, f0, iz0, ix1, f1, void0.z0);
	interior.span(ix0, f0, void0.z0, void0.x0, f1, iz1);
	interior.span(void0.x1, f0, void0.z0, ix1, f1, iz1);
	const rise = (MAIN.floor1 - FFL) / 10;
	for (let i = 0; i < 10; i++) {
		const x = -1 - 0.36 * i;
		interior.span(x - 0.36, FFL, -3.7, x, FFL + rise * (i + 1), -2.5);
	}
	interior.span(void0.x0, f0, -3.7, -4.6, f1, -2.5);

	// Raised floor: tiles on pedestals, two plates in the house and one in the wing.
	const tiles: Piece[] = [];
	const pedestals = new Map<string, [number, number, number]>();
	const pitch = 0.8;
	const pedH = 0.28;
	const tileT = 0.07;
	const plate = (
		x0: number,
		z0: number,
		nx: number,
		nz: number,
		base: number,
		level: number,
		skip: (x: number, z: number) => boolean,
		open: (i: number, j: number) => boolean,
	) => {
		for (let i = 0; i < nx; i++) {
			for (let j = 0; j < nz; j++) {
				const x = x0 + pitch * i;
				const z = z0 + pitch * j;
				if (skip(x, z)) continue;
				const even = (i + j) % 2 === 0;
				const across = ((x - ix0) / (WING.x1 - ix0)) * 0.6 + ((iz1 - z) / (iz1 - iz0)) * 0.4;
				tiles.push(
					piece({
						x,
						y: base + pedH + tileT / 2,
						z,
						sx: pitch - 0.04,
						sy: tileT,
						sz: pitch - 0.04,
						ph: level + across * 0.72,
						sh: even ? 1 : 0.95,
						tone: even ? 1 : 0.9,
						lift: open(i, j) ? 1 : 0,
					}),
				);
				for (const dx of [-0.4, 0.4]) {
					for (const dz of [-0.4, 0.4]) {
						const px = x + dx;
						const pz = z + dz;
						pedestals.set(`${px.toFixed(2)}|${base}|${pz.toFixed(2)}`, [px, base, pz]);
					}
				}
			}
		}
	};
	const never = () => false;
	plate(
		-7.8,
		-7.2,
		13,
		9,
		FFL,
		0,
		(x, z) => x > -4.95 && x < -0.75 && z > -3.95 && z < -2.25,
		never,
	);
	plate(3.3, -7.1, 7, 7, FFL, 0.08, never, never);
	plate(
		-7.8,
		-7.2,
		13,
		9,
		MAIN.floor1,
		0.26,
		(x, z) => x > void0.x0 - 0.3 && x < void0.x1 + 0.3 && z > void0.z0 - 0.3,
		(i, j) => (i === 11 && (j === 6 || j === 7)) || (i === 10 && j === 7),
	);

	return {
		shell: shell.merged(),
		trim: trim.merged(),
		glass: glass.merged(),
		interior: interior.merged(),
		pedestal: pedestalGeometry(),
		panels,
		tiles,
		pedestals: [...pedestals.values()],
	};
}

/** Unit box shared by every instanced part. */
export function unitBox(): BufferGeometry {
	const geometry = new BoxGeometry(1, 1, 1);
	geometry.deleteAttribute("uv");
	return geometry;
}
