"use client";

import { useState } from "react";
import { Highlight } from "@/src/components/ui/Highlight";
import { TradeChip } from "@/src/components/ui/TradeChip";
import type { Discipline } from "@/src/lib/content/types";

/** Every trade name as a Highlight, with a chip that toggles `active` to replay the wipe. */
export function HighlightDemo({ trades }: { trades: { key: Discipline; name: string }[] }) {
	const [active, setActive] = useState(true);

	return (
		<div className="grid gap-5">
			<p className="t-display text-title">
				{trades.map((trade) => (
					<span key={trade.key} className="block">
						<Highlight trade={trade.key} active={active}>
							{trade.name}
						</Highlight>
					</span>
				))}
			</p>
			<div dir="ltr" className="flex rtl:justify-end">
				<TradeChip label="active" pressed={active} onClick={() => setActive((on) => !on)} />
			</div>
		</div>
	);
}
