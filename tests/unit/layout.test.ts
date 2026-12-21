import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { buildRows } from "@/src/components/projects/rows";
import { arrange, COLUMNS } from "@/src/components/projects/wall";
import { TRADE_TOKEN, TRADE_VAR, tradeColorCss, tradeStyle } from "@/src/components/ui/trade";
import { DISCIPLINES, type Discipline, type TileSize } from "@/src/lib/content/types";

const ROOT = path.resolve(import.meta.dirname, "../..");
const structure = JSON.parse(fs.readFileSync(path.join(ROOT, "content-snapshot/redesign/structure.json"), "utf8"));

const items: Array<{ id: string; size: TileSize; trade: Discipline }> = structure.projectsWall.map((w: { id: string; size: TileSize }) => ({
	...w,
	trade: structure.projects.find((p: { id: string }) => p.id === w.id).discipline,
}));

function cells(placed: ReturnType<typeof arrange>) {
	const grid = new Set<string>();
	let rows = 0;
	for (const { place } of placed) {
		const [col, colSpan] = place.column.split(" / span ").map(Number);
		const [row, rowSpan] = place.row.split(" / span ").map(Number);
		for (let r = row; r < row + rowSpan; r++)
			for (let c = col; c < col + colSpan; c++) {
				const key = `${r}:${c}`;
				expect(grid.has(key), `overlap at ${key}`).toBe(false);
				grid.add(key);
				rows = Math.max(rows, r);
			}
	}
	return { filled: grid.size, rows };
}

describe("projects wall", () => {
	it("packs the designed wall into an exact 3 × 11 rectangle with no overlap", () => {
		const placed = arrange(items, null);
		expect(placed.map((p) => p.item.id)).toEqual(items.map((i) => i.id));
		expect(cells(placed)).toEqual({ filled: 33, rows: 11 });
	});

	it.each(DISCIPLINES)("filtering by %s shows only that trade, packed from the top left without overlap", (trade) => {
		const placed = arrange(items, trade);
		expect(placed.length).toBe(items.filter((i) => i.trade === trade).length);
		expect(placed.every((p) => p.item.trade === trade)).toBe(true);
		expect(placed[0].place.column.startsWith("1 /")).toBe(true);
		expect(placed[0].place.row.startsWith("1 /")).toBe(true);
		const { filled } = cells(placed);
		expect(filled).toBeLessThanOrEqual(COLUMNS * 11);
	});

	it("keeps working when a project is added", () => {
		const placed = arrange([...items, { id: "new", size: "big", trade: "Hardscape" }], null);
		expect(placed.at(-1)!.item.id).toBe("new");
		cells(placed);
	});
});

describe("gallery rows", () => {
	it("keeps every photo once, in order, and puts a panorama on its own row", () => {
		const photos = [
			{ index: 0, width: 1200, height: 800 },
			{ index: 1, width: 800, height: 1200 },
			{ index: 2, width: 3000, height: 1000 },
			{ index: 3, width: 1200, height: 900 },
			{ index: 4, width: 1000, height: 1000 },
		];
		const rows = buildRows(photos);
		expect(rows.flatMap((r) => r.items.map((i) => i.index))).toEqual([0, 1, 2, 3, 4]);
		expect(rows.find((r) => r.items.some((i) => i.index === 2))!.items).toHaveLength(1);
		for (const r of rows) {
			expect(r.fill).toBeGreaterThan(0);
			expect(r.fill).toBeLessThanOrEqual(1);
			expect(r.items.reduce((s, i) => s + i.share, 0)).toBeCloseTo(r.fill, 5);
		}
	});

	it("handles a single photo and an empty gallery", () => {
		expect(buildRows([])).toEqual([]);
		expect(buildRows([{ index: 0, width: 800, height: 600 }])).toHaveLength(1);
	});
});

describe("trade colours", () => {
	it("maps every trade to a theme token", () => {
		for (const key of DISCIPLINES) {
			expect(TRADE_TOKEN[key]).toMatch(/^--color-trade-/);
			expect(TRADE_VAR[key]).toBe(`var(${TRADE_TOKEN[key]})`);
		}
	});

	it("writes saved colours as CSS overrides and skips anything that is not a hex colour", () => {
		expect(
			tradeColorCss([
				{ key: "Hardscape", color: "#2BD576" },
				{ key: "Facades", color: "red;} body{display:none" },
			]),
		).toBe(":root{--color-trade-hardscape:#2BD576}");
		expect(tradeColorCss([])).toBe("");
	});

	it("tradeStyle sets --trade from a key or a colour", () => {
		expect(tradeStyle({ trade: "Renovation" })).toEqual({ "--trade": "var(--color-trade-reno)" });
		expect(tradeStyle({ color: "#000000" })).toEqual({ "--trade": "#000000" });
		expect(tradeStyle({})).toBeUndefined();
	});
});
