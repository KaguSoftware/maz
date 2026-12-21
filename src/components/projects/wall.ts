import type { Discipline, TileSize } from "@/src/lib/content/types";

export type { TileSize };

/**
 * The projects wall is a three-column grid of fixed-size tiles. A tile's size
 * belongs to the project (it follows the cover's shape and resolution) and
 * never changes when the wall is filtered, so a filter only moves tiles.
 *
 *   big   2 x 2   landscape covers that can carry the size
 *   tall  1 x 2   portrait covers, shown whole
 *   wide  2 x 1   a long horizontal subject
 *   small 1 x 1   everything else
 */

export const COLUMNS = 3;

const SHAPE: Record<TileSize, { cols: number; rows: number }> = {
	big: { cols: 2, rows: 2 },
	tall: { cols: 1, rows: 2 },
	wide: { cols: 2, rows: 1 },
	small: { cols: 1, rows: 1 },
};

// Display order and tile size per project are content: site_projects.grid_position and tile_size,
// edited in /admin (Projects page layout).

export interface Placement {
	/** CSS grid-column value: "1 / span 2". */
	column: string;
	/** CSS grid-row value. */
	row: string;
}

export interface WallItem {
	id: string;
	size: TileSize;
	trade: Discipline;
}

const WEIGHT: Record<TileSize, number> = { big: 0, tall: 1, wide: 2, small: 3 };

/**
 * The tiles of one filter state, in DOM order, each with its grid cell.
 * The full wall keeps the designed order. A single trade is packed largest
 * first, which closes every trade into a block with at most one free cell.
 */
export function arrange<T extends WallItem>(
	items: T[],
	trade: Discipline | null,
): Array<{ item: T; place: Placement }> {
	const visible =
		trade === null
			? items
			: items
					.filter((item) => item.trade === trade)
					.map((item, index) => ({ item, index }))
					.sort((a, b) => WEIGHT[a.item.size] - WEIGHT[b.item.size] || a.index - b.index)
					.map(({ item }) => item);

	// First fit, row by row: occupied[row][column].
	const occupied: boolean[][] = [];
	const free = (row: number, col: number) => !occupied[row]?.[col];

	return visible.map((item) => {
		const { cols, rows } = SHAPE[item.size];
		for (let row = 0; ; row++) {
			for (let col = 0; col + cols <= COLUMNS; col++) {
				let fits = true;
				for (let r = row; r < row + rows && fits; r++) {
					for (let c = col; c < col + cols && fits; c++) fits = free(r, c);
				}
				if (!fits) continue;
				for (let r = row; r < row + rows; r++) {
					occupied[r] ??= [];
					for (let c = col; c < col + cols; c++) occupied[r][c] = true;
				}
				return {
					item,
					place: { column: `${col + 1} / span ${cols}`, row: `${row + 1} / span ${rows}` },
				};
			}
		}
	});
}
