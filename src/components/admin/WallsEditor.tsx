"use client";

import { useState } from "react";
import { saveGrid, saveWorkWall } from "@/src/lib/admin/actions/projects";
import type { Bi } from "@/src/lib/admin/i18n";
import { TILE_SIZES, type TileSize } from "@/src/lib/content/types";
import { useT } from "./i18n";
import { Thumb } from "./media";
import { Card, OrderControls, SaveBar, Select, move, same, useOptimisticBaseline, useSave } from "./ui";

interface Row {
	id: string;
	name: string;
	published: boolean;
	cover: string;
	wall: number | null;
	grid: number | null;
	size: TileSize;
	position: number;
}

const nullsLast = (get: (r: Row) => number | null) => (a: Row, b: Row) =>
	(get(a) ?? Infinity) - (get(b) ?? Infinity) || a.position - b.position;

const SIZE_LABEL: Record<TileSize, Bi> = {
	big: { en: "Big 2 × 2", ar: "كبير 2 × 2" },
	tall: { en: "Tall 1 × 2", ar: "طولي 1 × 2" },
	wide: { en: "Wide 2 × 1", ar: "عريض 2 × 1" },
	small: { en: "Small 1 × 1", ar: "صغير 1 × 1" },
};

export function WallsEditor({ projects }: { projects: Row[] }) {
	const t = useT();
	const initialWall = [...projects].filter((p) => p.wall !== null).sort(nullsLast((p) => p.wall)).map((p) => p.id);
	const initialGrid = [...projects].sort(nullsLast((p) => p.grid)).map((p) => ({ id: p.id, size: p.size }));
	const byId = new Map(projects.map((p) => [p.id, p]));

	const [wall, setWall] = useState(initialWall);
	const [grid, setGrid] = useState(initialGrid);
	const [adding, setAdding] = useState("");
	const wallSave = useSave();
	const gridSave = useSave();
	const notOnWall = projects.filter((p) => !wall.includes(p.id));
	const [savedWall, markWallSaved] = useOptimisticBaseline(initialWall);
	const [savedGrid, markGridSaved] = useOptimisticBaseline(initialGrid);

	return (
		<div className="grid gap-6">
			<Card
				title={t("Home page: Work wall", "الصفحة الرئيسية: جدار الأعمال")}
				description={t(
					"The projects on the home page wall, in order. The design is made for eight; drafts are skipped on the site.",
					"المشاريع المعروضة على جدار الصفحة الرئيسية بالترتيب. التصميم معدّ لثمانية مشاريع، ولا تظهر المسودات في الموقع.",
				)}
			>
				<ol className="grid gap-2" aria-label={t("Work wall", "جدار الأعمال")}>
					{wall.map((id, i) => {
						const p = byId.get(id);
						return (
							<li key={id} className="flex items-center gap-3 rounded-lg border border-stone-100 p-2">
								<span className="w-6 text-xs text-stone-400">{i + 1}</span>
								<Thumb path={p?.cover ?? ""} size={48} />
								<span className="flex-1 text-sm">
									{p?.name ?? id} {p && !p.published ? <em className="text-xs text-amber-700">{t("(draft, hidden)", "(مسودة، مخفي)")}</em> : null}
								</span>
								<OrderControls
									index={i}
									count={wall.length}
									label={id}
									onMove={(d) => setWall((l) => move(l, i, d))}
									onRemove={() => setWall((l) => l.filter((x) => x !== id))}
								/>
							</li>
						);
					})}
				</ol>
				{notOnWall.length ? (
					<div className="mt-3 flex flex-wrap items-end gap-2">
						<div className="w-72">
							<Select
								label={t("Add a project to the wall", "إضافة مشروع إلى الجدار")}
								value={adding}
								onChange={setAdding}
								options={[{ value: "", label: t("Choose…", "اختر…") }, ...notOnWall.map((p) => ({ value: p.id, label: p.name }))]}
							/>
						</div>
						<button
							type="button"
							disabled={!adding}
							onClick={() => {
								setWall((l) => [...l, adding]);
								setAdding("");
							}}
							className="min-h-9 rounded-lg border border-stone-300 px-3 text-sm disabled:opacity-50"
						>
							{t("Add", "إضافة")}
						</button>
					</div>
				) : null}
				<SaveBar
					label={t("Save work wall", "حفظ جدار الأعمال")}
					dirty={wall.join() !== savedWall.join()}
					state={wallSave.state}
					pending={wallSave.pending}
					onSave={() => wallSave.run(() => saveWorkWall(wall), undefined, t("Saved.", "تم الحفظ."), () => markWallSaved(wall))}
				/>
			</Card>

			<Card
				title={t("Projects page wall", "جدار صفحة المشاريع")}
				description={t(
					"Every published project appears once. Set the order and each tile's size; the wall packs them into three columns.",
					"يظهر كل مشروع منشور مرة واحدة. حدّد الترتيب وحجم كل مربع، ويوزّعها الجدار على ثلاثة أعمدة.",
				)}
			>
				<ol className="grid gap-2" aria-label={t("Projects page wall", "جدار صفحة المشاريع")}>
					{grid.map((row, i) => {
						const p = byId.get(row.id);
						return (
							<li key={row.id} className="flex flex-wrap items-center gap-3 rounded-lg border border-stone-100 p-2">
								<span className="w-6 text-xs text-stone-400">{i + 1}</span>
								<Thumb path={p?.cover ?? ""} size={48} />
								<span className="min-w-40 flex-1 text-sm">
									{p?.name ?? row.id} {p && !p.published ? <em className="text-xs text-amber-700">{t("(draft, hidden)", "(مسودة، مخفي)")}</em> : null}
								</span>
								<label className="text-xs text-stone-600">
									<span className="sr-only">{t(`Tile size for ${row.id}`, `حجم مربع ${row.id}`)}</span>
									<select
										aria-label={t(`Tile size for ${row.id}`, `حجم مربع ${row.id}`)}
										value={row.size}
										onChange={(e) => setGrid((g) => g.map((r) => (r.id === row.id ? { ...r, size: e.target.value as TileSize } : r)))}
										className="rounded-lg border border-stone-300 px-2 py-1.5 text-sm"
									>
										{TILE_SIZES.map((s) => (
											<option key={s} value={s}>
												{t(SIZE_LABEL[s].en, SIZE_LABEL[s].ar)}
											</option>
										))}
									</select>
								</label>
								<OrderControls index={i} count={grid.length} label={row.id} onMove={(d) => setGrid((g) => move(g, i, d))} />
							</li>
						);
					})}
				</ol>
				<SaveBar
					label={t("Save projects wall", "حفظ جدار المشاريع")}
					dirty={!same(grid, savedGrid)}
					state={gridSave.state}
					pending={gridSave.pending}
					onSave={() => gridSave.run(() => saveGrid(grid), undefined, t("Saved.", "تم الحفظ."), () => markGridSaved(grid))}
				/>
			</Card>
		</div>
	);
}
