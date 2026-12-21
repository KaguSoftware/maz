import { type PerspectiveCamera, Vector3 } from "three";
import { lerp, ramp, smooth } from "./math";

/**
 * One camera position per step: an orbit around a target.
 * `dist` is the distance at which the subject fills a frame as tall as the
 * canvas; `aspect` is the subject's width / height, so the rig can fit it into
 * any zone (wide beside the copy on desktop, a band in the middle on phones).
 */
export interface Shot {
	/** Degrees around the plot: 0 looks from the street, positive from the right. */
	az: number;
	/** Degrees above the ground. */
	el: number;
	dist: number;
	x: number;
	y: number;
	z: number;
	aspect: number;
	/** Moves the picture down by this share of the zone height. */
	drop: number;
	/** The same on a phone, where the zone is a band between the copy and the photos. */
	dropNarrow?: number;
}

export const SHOTS: readonly Shot[] = [
	// 0 Intro: the whole plot, three-quarter view. No photos yet, so it may sit lower and larger.
	{ az: 36, el: 27, dist: 53, x: 0, y: 2.2, z: 0.4, aspect: 1.6, drop: 0.1, dropNarrow: 0.34 },
	// 1 Hardscape: over the forecourt.
	{ az: 16, el: 50, dist: 59, x: 0, y: 0.4, z: 0.6, aspect: 1.6, drop: 0.03 },
	// 2 Stone & decor: low, outside the street wall.
	{ az: -25, el: 11, dist: 37.5, x: 0, y: 3, z: 0, aspect: 2.1, drop: 0 },
	// 3 Facades: facing the villa front.
	{ az: 29, el: 13, dist: 42, x: 0.2, y: 2.4, z: -2.2, aspect: 1.6, drop: 0 },
	// 4 Raised floors: looking down into the x-ray house.
	{ az: 40, el: 35, dist: 54, x: 0, y: 1.6, z: -0.6, aspect: 1.6, drop: 0 },
	// 5 Renovation: the whole villa again, a little more head-on than the intro.
	{ az: 25, el: 23, dist: 54, x: 0, y: 2.4, z: 0.4, aspect: 1.6, drop: 0 },
];

/** Share of a transition the camera takes to arrive, so the wave lands in a settled frame. */
const ARRIVE = 0.78;

/** The area of the canvas the model should sit in, in CSS pixels. */
export interface Zone {
	cx: number;
	cy: number;
	w: number;
	h: number;
}

const target = new Vector3();
const RAD = Math.PI / 180;

/** Places the camera for story progress `p` (0..5). Pure apart from the camera it writes to. */
export function poseCamera(
	camera: PerspectiveCamera,
	p: number,
	zone: Zone,
	width: number,
	height: number,
	offsetAz: number,
	offsetEl: number,
	/** False when nothing but the zone is free (the static layout): the picture stays centred in it. */
	mayDrop: boolean,
): void {
	const max = SHOTS.length - 1;
	const clamped = p < 0 ? 0 : p > max ? max : p;
	const i = Math.min(Math.floor(clamped), max - 1);
	const e = smooth(ramp(clamped - i, 0, ARRIVE));
	const a = SHOTS[i];
	const b = SHOTS[i + 1];

	const az = (lerp(a.az, b.az, e) + offsetAz) * RAD;
	const el = (lerp(a.el, b.el, e) + offsetEl) * RAD;
	const aspect = lerp(a.aspect, b.aspect, e);
	const fit = Math.max(120, Math.min(zone.h, zone.w / aspect));
	const dist = (lerp(a.dist, b.dist, e) * height) / fit;

	target.set(lerp(a.x, b.x, e), lerp(a.y, b.y, e), lerp(a.z, b.z, e));
	camera.position.set(
		target.x + dist * Math.cos(el) * Math.sin(az),
		target.y + dist * Math.sin(el),
		target.z + dist * Math.cos(el) * Math.cos(az),
	);
	camera.lookAt(target);

	// Shift the picture so the target sits in the middle of the zone.
	const sx = Math.round(zone.cx - width / 2);
	const narrow = zone.w > width * 0.9;
	const drop = lerp(narrow ? (a.dropNarrow ?? a.drop) : a.drop, narrow ? (b.dropNarrow ?? b.drop) : b.drop, e);
	const sy = Math.round(zone.cy - height / 2 + (mayDrop ? drop * zone.h : 0));
	const view = camera.view;
	if (
		!view ||
		!view.enabled ||
		view.offsetX !== -sx ||
		view.offsetY !== -sy ||
		view.fullWidth !== width ||
		view.fullHeight !== height
	) {
		camera.setViewOffset(width, height, -sx, -sy, width, height);
	}
}
