"use client";

import Link from "next/link";
import { useOptimistic, useState } from "react";
import { reorderProjects, setPublished } from "@/src/lib/admin/actions/projects";
import { useT } from "./i18n";
import { Thumb, photosText } from "./media";
import { Button, OrderControls, SaveBar, SaveStatus, move, useOptimisticBaseline, useSave } from "./ui";

interface Row {
	id: string;
	name: string;
	trade: string;
	published: boolean;
	cover: string;
	photos: number;
}

export function ProjectList({ projects }: { projects: Row[] }) {
	const t = useT();
	const [rows, setRows] = useState(projects);
	const order = useSave();
	const publish = useSave();
	const [savedOrder, markOrderSaved] = useOptimisticBaseline(projects.map((p) => p.id).join());
	const dirty = rows.map((r) => r.id).join() !== savedOrder;

	// Published state comes from the server; a toggle shows at once and falls back if it fails.
	const [published, showPublished] = useOptimistic(
		Object.fromEntries(projects.map((p) => [p.id, p.published])) as Record<string, boolean>,
		(state, change: { id: string; published: boolean }) => ({ ...state, [change.id]: change.published }),
	);

	function togglePublished(row: Row) {
		const next = !published[row.id];
		publish.run(
			() => setPublished(row.id, next),
			undefined,
			next ? t(`${row.id} is published.`, `نُشر ${row.id}.`) : t(`${row.id} is now a draft.`, `أصبح ${row.id} مسودة.`),
			() => showPublished({ id: row.id, published: next }),
		);
	}

	function saveOrder() {
		const ids = rows.map((r) => r.id);
		order.run(() => reorderProjects(ids), undefined, t("Saved.", "تم الحفظ."), () => markOrderSaved(ids.join()));
	}

	return (
		<div className="rounded-xl border border-stone-200 bg-white shadow-sm">
			<SaveStatus state={publish.state} />
			<ol className="divide-y divide-stone-100">
				{rows.map((row, i) => (
					<li key={row.id} className="flex flex-wrap items-center gap-3 p-3" data-testid={`project-row-${row.id}`}>
						<span className="w-12 text-xs text-stone-400 tabular-nums">P-{String(i + 1).padStart(2, "0")}</span>
						<Thumb path={row.cover} size={56} alt="" />
						<div className="min-w-0 flex-1">
							<Link href={`/admin/projects/${encodeURIComponent(row.id)}`} className="font-medium hover:underline">
								{row.name || row.id}
							</Link>
							<p className="text-xs text-stone-500">
								{row.id} · {row.trade} · {photosText(t, row.photos)}
							</p>
						</div>
						<Button
							onClick={() => togglePublished(row)}
							variant={published[row.id] ? "secondary" : "primary"}
							aria-label={published[row.id] ? t(`Unpublish ${row.id}`, `إلغاء نشر ${row.id}`) : t(`Publish ${row.id}`, `نشر ${row.id}`)}
						>
							{published[row.id] ? t("Published ✓", "منشور ✓") : t("Draft · Publish", "مسودة · نشر")}
						</Button>
						<OrderControls index={i} count={rows.length} label={row.id} onMove={(d) => setRows((list) => move(list, i, d))} />
					</li>
				))}
			</ol>
			<div className="px-3 pb-3">
				<SaveBar label={t("Save order", "حفظ الترتيب")} dirty={dirty} state={order.state} pending={order.pending} onSave={saveOrder} />
			</div>
		</div>
	);
}
