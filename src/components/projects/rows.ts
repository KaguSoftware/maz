/**
 * Justified rows for a project gallery, worked out from the image manifest.
 *
 * Every photo keeps its own aspect ratio: in a row each photo's width is
 * proportional to its ratio, so the row has one height and nothing is cropped.
 * A panorama takes a row to itself. The row breaks are chosen so that row
 * heights alternate between a tall and a short target (mixed sizes), and so
 * that no photo is shown much larger than its pixels allow.
 */

export interface RowPhoto {
	/** Index in the project's image list (the lightbox index). */
	index: number;
	width: number;
	height: number;
}

export interface RowItem {
	index: number;
	/** width / height. */
	ratio: number;
	/** Share of the container width this photo takes at full size, 0 to 1. */
	share: number;
}

export interface GalleryRow {
	items: RowItem[];
	/** 1 for a full-bleed row. Less when filling the width would oversize the photos. */
	fill: number;
}

/** Container width the layout is tuned for (1440 less the gutters). */
const WIDTH = 1328;
const PANORAMA = 2;
const MAX_PER_ROW = 5;
/** No row is taller than this at the reference width. */
const MAX_HEIGHT = 640;
/** A photo may be shown at most this much larger than its pixel size. */
const UPSCALE = 1.25;

function measure(photos: RowPhoto[]) {
	const sum = photos.reduce((total, photo) => total + photo.width / photo.height, 0);
	const cap = Math.min(MAX_HEIGHT, UPSCALE * Math.min(...photos.map((photo) => photo.height)));
	return { sum, height: WIDTH / sum, cap };
}

function toRow(photos: RowPhoto[]): GalleryRow {
	const { sum, height, cap } = measure(photos);
	const fill = height > cap ? (cap * sum) / WIDTH : 1;
	return {
		fill,
		items: photos.map((photo) => {
			const ratio = photo.width / photo.height;
			return { index: photo.index, ratio, share: (ratio / sum) * fill };
		}),
	};
}

/** Cost of one row against its target height. Overshooting the cap is what we avoid most. */
function cost(photos: RowPhoto[], target: number): number {
	const { height, cap } = measure(photos);
	const off = (height - target) / target;
	// The gallery should dominate the page: a row that is too short costs more than one that is too tall.
	const miss = off < 0 ? 2.5 * off ** 2 : off ** 2;
	return height > cap ? miss + 2 + 6 * (height / cap - 1) : miss;
}

/** Best row breaks for a run of photos with no panorama in it. */
function breakRun(run: RowPhoto[], targets: [number, number]): RowPhoto[][] {
	const n = run.length;
	// best[i][p]: cheapest way to lay out the first i photos in a number of rows with parity p.
	const best: Array<Array<{ cost: number; from: number } | null>> = Array.from({ length: n + 1 }, () => [
		null,
		null,
	]);
	best[0][0] = { cost: 0, from: -1 };

	for (let end = 1; end <= n; end++) {
		for (let start = Math.max(0, end - MAX_PER_ROW); start < end; start++) {
			for (const parity of [0, 1]) {
				const before = best[start][parity];
				if (!before) continue;
				const target = targets[parity];
				const total = before.cost + cost(run.slice(start, end), target);
				const slot = best[end][1 - parity];
				if (!slot || total < slot.cost) best[end][1 - parity] = { cost: total, from: start };
			}
		}
	}

	const [even, odd] = best[n];
	let parity = !odd || (even && even.cost <= odd.cost) ? 0 : 1;
	const rows: RowPhoto[][] = [];
	for (let end = n; end > 0; ) {
		const step = best[end][parity];
		if (!step) break;
		rows.unshift(run.slice(step.from, end));
		end = step.from;
		parity = 1 - parity;
	}
	return rows;
}

export function buildRows(photos: RowPhoto[]): GalleryRow[] {
	// Few photos: let them be large. Many: tighter rows.
	const targets: [number, number] = photos.length <= 5 ? [600, 480] : [520, 400];
	const isPanorama = (photo: RowPhoto) => photo.width / photo.height >= PANORAMA;

	// All other photos are broken into rows as one run, so a panorama in the
	// middle never strands a pair that cannot fill a row.
	const run = photos.filter((photo) => !isPanorama(photo));
	const rows = run.length > 0 ? breakRun(run, targets) : [];

	// Each panorama then drops in at the row boundary nearest its place in the sequence.
	for (const panorama of photos.filter(isPanorama)) {
		const at = rows.findIndex((row) => row[0].index > panorama.index);
		rows.splice(at === -1 ? rows.length : at, 0, [panorama]);
	}

	return rows.map(toRow);
}
