import { describe, expect, it } from "vitest";
import { activeAt, cameraAt, progressAt, STEP_COUNT, stepAt } from "@/src/components/home/hero/story";

const SAMPLES = 4000;
const at = (i: number) => i / SAMPLES;

describe("trade story scroll mapping", () => {
	it("runs from the intro to the last trade and never goes back", () => {
		expect([stepAt(0), stepAt(1), cameraAt(0), cameraAt(1)]).toEqual([0, STEP_COUNT - 1, 0, STEP_COUNT - 1]);
		for (let i = 1; i <= SAMPLES; i++) expect(stepAt(at(i))).toBeGreaterThanOrEqual(stepAt(at(i - 1)));
	});

	it("moves the camera on every bit of scroll: no dead stretches", () => {
		// An even pace would be STEP_COUNT - 1 steps over the whole track.
		const even = (STEP_COUNT - 1) / SAMPLES;
		for (let i = 1; i <= SAMPLES; i++) {
			expect(cameraAt(at(i)) - cameraAt(at(i - 1)), `at ${at(i)}`).toBeGreaterThan(even * 0.2);
		}
	});

	it("swaps the copy once per crossing, not on every wiggle around the midpoint", () => {
		// Hesitating just past the midpoint between two steps keeps what is showing.
		expect(activeAt(0.55, 0)).toBe(0);
		expect(activeAt(0.45, 1)).toBe(1);
		// Well past it, the copy follows.
		expect(activeAt(0.7, 0)).toBe(1);
		expect(activeAt(0.3, 1)).toBe(0);
		// A jump (chip, scrollbar) lands on the nearest step at once.
		expect(activeAt(3.9, 1)).toBe(4);
		expect(activeAt(0.2, 4)).toBe(0);

		// Scroll down and back up across a midpoint with small wiggles: exactly two swaps.
		let current = 0;
		let swaps = 0;
		const path = [0.3, 0.52, 0.46, 0.58, 0.5, 0.8, 0.9, 0.42, 0.48, 0.36, 0.44, 0.2];
		for (const step of path) {
			const next = activeAt(step, current);
			if (next !== current) swaps++;
			current = next;
		}
		expect([current, swaps]).toEqual([0, 2]);
	});

	it("keeps the camera close to the step that is showing", () => {
		for (let step = 0; step < STEP_COUNT; step++) {
			expect(stepAt(progressAt(step))).toBe(step);
			expect(Math.abs(cameraAt(progressAt(step)) - step)).toBeLessThan(0.15);
		}
	});
});
