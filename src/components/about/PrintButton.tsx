"use client";

import { Button } from "@/src/components/ui/Button";

/** Opens the browser's print dialog. The print styles are in cv.module.css. */
export function PrintButton({ label }: { label: string }) {
	return (
		<Button variant="outline" onClick={() => window.print()}>
			{label}
		</Button>
	);
}
