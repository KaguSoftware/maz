import type { Face } from "./geometry/build";

/**
 * The plot, in metres. +z is the street side (front), +y is up.
 * Every builder and the fake ambient occlusion in the shader read the same
 * numbers, so nothing here should be duplicated elsewhere.
 */

/** Compound wall centre lines, thickness and height. */
export const PLOT = {
	halfX: 13.75,
	halfZ: 10.75,
	wallT: 0.35,
	wallH: 2.5,
	/** The base board the model stands on. */
	plinthHalfX: 14.7,
	plinthHalfZ: 11.7,
	plinthH: 0.7,
} as const;

/** Inner faces of the compound wall. */
export const INNER = {
	x: PLOT.halfX - PLOT.wallT / 2,
	back: -(PLOT.halfZ - PLOT.wallT / 2),
	front: PLOT.halfZ - 0.225,
} as const;

/** Vehicle gate in the front wall. */
export const GATE = {
	x0: 3.8,
	x1: 7.6,
	pier: 0.8,
	pierH: 3,
} as const;

/** Cladding grid: every storey is a whole number of rows. */
export const ROW = 0.88;
export const PANEL_T = 0.1;
/** Panel centre in front of the wall face. */
export const PANEL_W = 0.062;
export const WALL_T = 0.3;
/** Finished floor level of the ground floor. */
export const FFL = 0.3;

export const MAIN = {
	x0: -8.5,
	x1: 2.5,
	z0: -8,
	z1: 0,
	rows: 8,
	height: 8 * ROW,
	/** Top of the first floor slab and of the roof slab. */
	floor1: 3.5,
	roof: 6.5,
} as const;

export const WING = {
	x0: 2.5,
	x1: 8.9,
	z0: -8,
	z1: -8 / 7,
	rows: 5,
	height: 5 * ROW,
	/** Top of the roof terrace. */
	roof: 3.9,
} as const;

export const MAIN_FRONT: Face = { ox: MAIN.x0, oy: 0, oz: MAIN.z1, ux: 1, uz: 0, width: 11, height: MAIN.height };
export const MAIN_LEFT: Face = { ox: MAIN.x0, oy: 0, oz: MAIN.z0, ux: 0, uz: 1, width: 8, height: MAIN.height };
export const MAIN_RIGHT: Face = { ox: MAIN.x1, oy: 0, oz: MAIN.z1, ux: 0, uz: -1, width: 8, height: MAIN.height };
export const MAIN_BACK: Face = { ox: MAIN.x1, oy: 0, oz: MAIN.z0, ux: -1, uz: 0, width: 11, height: MAIN.height };
export const WING_FRONT: Face = {
	ox: WING.x0,
	oy: 0,
	oz: WING.z1,
	ux: 1,
	uz: 0,
	width: WING.x1 - WING.x0,
	height: WING.height,
};
export const WING_RIGHT: Face = {
	ox: WING.x1,
	oy: 0,
	oz: WING.z1,
	ux: 0,
	uz: -1,
	width: WING.z1 - WING.z0,
	height: WING.height,
};
export const WING_BACK: Face = {
	ox: WING.x1,
	oy: 0,
	oz: WING.z0,
	ux: -1,
	uz: 0,
	width: WING.x1 - WING.x0,
	height: WING.height,
};

/** The round plaza in the forecourt, on the axis of the front door. */
export const PLAZA = {
	x: -3,
	z: 5.3,
	/** Outer radius of the border ring: square pavers are cut to this circle. */
	radius: 5.16,
	fountain: 1.3,
} as const;

/** Square paving grid of the forecourt. */
export const GRID = {
	pitch: 0.8,
	size: 0.76,
	x0: -13.2,
	cols: 34,
	z0: 0.5,
	rows: 13,
	/** Top of a paver. */
	top: 0.1,
} as const;

/** Palms that stand in tree pits of the forecourt (pit = 2 x 2 grid cells). `col`/`row` is the first cell. */
export const PITS: ReadonlyArray<{ col: number; row: number }> = [
	{ col: 2, row: 8 },
	{ col: 2, row: 2 },
	{ col: 5, row: 10 },
	{ col: 30, row: 8 },
	{ col: 30, row: 2 },
];

export function pitCentre(pit: { col: number; row: number }): [number, number] {
	return [GRID.x0 + GRID.pitch * (pit.col + 0.5), GRID.z0 + GRID.pitch * (pit.row + 0.5)];
}

/** Entrance steps: the paving cells they replace. */
export const STEPS = { col0: 11, col1: 15, row0: 0, row1: 1 } as const;

/** Highest point the renovation coat has to reach. */
export const TOP = 9.1;
