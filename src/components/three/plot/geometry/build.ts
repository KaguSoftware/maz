import {
	BoxGeometry,
	BufferGeometry,
	CylinderGeometry,
	ExtrudeGeometry,
	Matrix4,
	Path,
	Shape,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/**
 * Collects many small geometries and merges them into one draw call.
 * Everything is stored non-indexed with position + normal only, so boxes,
 * extrusions, lathes and hand-built strips can be mixed freely.
 */
export class Bag {
	private parts: BufferGeometry[] = [];

	/** Takes ownership of `geometry` (it is disposed after merging). */
	add(geometry: BufferGeometry): this {
		let part = geometry;
		if (part.index) {
			part = geometry.toNonIndexed();
			geometry.dispose();
		}
		for (const name of Object.keys(part.attributes)) {
			if (name !== "position" && name !== "normal") part.deleteAttribute(name);
		}
		this.parts.push(part);
		return this;
	}

	/** Axis-aligned box by size and centre, optionally turned around Y. */
	box(w: number, h: number, d: number, x: number, y: number, z: number, ry = 0): this {
		const geometry = new BoxGeometry(w, h, d);
		if (ry !== 0) geometry.rotateY(ry);
		geometry.translate(x, y, z);
		return this.add(geometry);
	}

	/** Box given by its two corners. */
	span(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): this {
		return this.box(
			Math.abs(x1 - x0),
			Math.abs(y1 - y0),
			Math.abs(z1 - z0),
			(x0 + x1) / 2,
			(y0 + y1) / 2,
			(z0 + z1) / 2,
		);
	}

	/** Upright cylinder (or cone frustum) from y0 to y1. */
	cylinder(rTop: number, rBottom: number, x: number, y0: number, y1: number, z: number, segments = 24): this {
		const geometry = new CylinderGeometry(rTop, rBottom, y1 - y0, segments);
		geometry.translate(x, (y0 + y1) / 2, z);
		return this.add(geometry);
	}

	get empty(): boolean {
		return this.parts.length === 0;
	}

	merged(): BufferGeometry {
		const merged = mergeGeometries(this.parts, false);
		for (const part of this.parts) part.dispose();
		this.parts = [];
		if (!merged) throw new Error("[plot] could not merge geometry");
		merged.computeBoundingSphere();
		return merged;
	}
}

/**
 * A vertical face of a building: a local frame with `u` running along the
 * wall, `v` up and `w` out of the wall. Used to place walls, openings,
 * cladding panels and glass with the same numbers.
 */
export interface Face {
	/** World position of u = 0, v = 0 on the outer surface. */
	ox: number;
	oy: number;
	oz: number;
	/** Unit direction of u in the XZ plane. */
	ux: number;
	uz: number;
	width: number;
	height: number;
}

/** Outward normal of a face (u cross up). */
export function faceNormal(face: Face): [number, number] {
	return [face.uz === 0 ? 0 : -face.uz, face.ux === 0 ? 0 : face.ux];
}

/** Rotation around Y that turns local +x into the face's u and local +z into its normal. */
export function faceAngle(face: Face): number {
	return Math.atan2(-face.uz, face.ux);
}

export function facePoint(face: Face, u: number, v: number, w: number): [number, number, number] {
	const [nx, nz] = faceNormal(face);
	return [face.ox + face.ux * u + nx * w, face.oy + v, face.oz + face.uz * u + nz * w];
}

const scratch = new Matrix4();

/** Moves a geometry built in face space (x = u, y = v, z = w) into the world. */
export function toFace(geometry: BufferGeometry, face: Face): BufferGeometry {
	geometry.rotateY(faceAngle(face));
	scratch.makeTranslation(face.ox, face.oy, face.oz);
	geometry.applyMatrix4(scratch);
	return geometry;
}

/** A box in face space: centre (u, v, w), size along u, v and w. */
export function faceBox(
	face: Face,
	su: number,
	sv: number,
	sw: number,
	u: number,
	v: number,
	w: number,
): BufferGeometry {
	const geometry = new BoxGeometry(su, sv, sw);
	geometry.translate(u, v, w);
	return toFace(geometry, face);
}

export interface Rect {
	u0: number;
	v0: number;
	u1: number;
	v1: number;
}

/** A wall slab with real rectangular openings, `thickness` deep behind the face. */
export function wallWithOpenings(face: Face, thickness: number, openings: Rect[]): BufferGeometry {
	const shape = new Shape();
	shape.moveTo(0, 0);
	shape.lineTo(face.width, 0);
	shape.lineTo(face.width, face.height);
	shape.lineTo(0, face.height);
	shape.closePath();
	for (const o of openings) {
		const hole = new Path();
		hole.moveTo(o.u0, o.v0);
		hole.lineTo(o.u0, o.v1);
		hole.lineTo(o.u1, o.v1);
		hole.lineTo(o.u1, o.v0);
		hole.closePath();
		shape.holes.push(hole);
	}
	const geometry = new ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false, curveSegments: 1 });
	geometry.translate(0, 0, -thickness);
	return toFace(geometry, face);
}
