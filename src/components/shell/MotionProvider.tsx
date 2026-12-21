"use client";

import type { ReactNode } from "react";
import { MotionConfig } from "motion/react";

/** Site-wide Motion defaults: transforms are dropped when the visitor asks for reduced motion. */
export function MotionProvider({ children }: { children: ReactNode }) {
	return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}
