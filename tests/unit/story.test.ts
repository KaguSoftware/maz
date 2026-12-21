import { describe, expect, it } from "vitest";
import { cameraAt, progressAt, STEP_COUNT, stepAt } from "@/src/components/home/hero/story";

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

	it("keeps the camera close to the step that is showing", () => {
		for (let step = 0; step < STEP_COUNT; step++) {
			expect(stepAt(progressAt(step))).toBe(step);
			expect(Math.abs(cameraAt(progressAt(step)) - step)).toBeLessThan(0.15);
		}
	});
});
