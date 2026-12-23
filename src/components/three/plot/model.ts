import {
	type BufferGeometry,
	Color,
	DynamicDrawUsage,
	EdgesGeometry,
	Group,
	InstancedMesh,
	LineSegments,
	type Material,
	Matrix4,
	Mesh,
	MeshDepthMaterial,
	type WebGLRenderer,
} from "three";
import { buildHouse, unitBox } from "./geometry/house";
import { type Piece, gridPavers, plazaRings, wallBlocks } from "./geometry/layouts";
import { SCAFFOLD_TOP, buildScaffold, writeScaffold } from "./geometry/scaffold";
import { buildSite } from "./geometry/site";
import { CLAY, type PlotMaterials, createMaterials } from "./materials";
import { type Phase, clamp01, easeInOut, lerp, phaseOf, ramp, smooth } from "./math";
import { TOP } from "./plan";

/** How far the wave is spread over the pieces: higher = more of them in the air at once. */
const SPREAD = 1.5;

/** A trade part: an instanced mesh whose pieces hop in sequence and take the trade colour. */
class PieceSet {
	readonly mesh: InstancedMesh;
	private readonly cos: Float32Array;
	private readonly sin: Float32Array;
	private lastWave = -1;
	private lastHold = -1;
	private readonly color = new Color();

	constructor(
		geometry: BufferGeometry,
		material: Material,
		private readonly items: Piece[],
		private readonly amplitude: number,
	) {
		this.mesh = new InstancedMesh(geometry, material, items.length);
		this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
		this.mesh.frustumCulled = false;
		this.mesh.castShadow = true;
		this.mesh.receiveShadow = true;
		this.cos = new Float32Array(items.length);
		this.sin = new Float32Array(items.length);
		const white = new Color(1, 1, 1);
		items.forEach((item, i) => {
			this.cos[i] = Math.cos(item.ry);
			this.sin[i] = Math.sin(item.ry);
			this.mesh.setColorAt(i, white);
		});
		this.mesh.instanceColor?.setUsage(DynamicDrawUsage);
	}

	setColor(hex: string): void {
		this.color.set(hex);
		this.lastWave = -1;
	}

	/** Writes every instance for an arrival `wave` (0..1) and a colour `hold` (0..1). Skips when nothing moved. */
	update(phase: Phase, clay: Color): boolean {
		const { wave, hold } = phase;
		if (wave === this.lastWave && hold === this.lastHold) return false;
		this.lastWave = wave;
		this.lastHold = hold;

		const matrices = this.mesh.instanceMatrix.array as Float32Array;
		const colors = (this.mesh.instanceColor as NonNullable<InstancedMesh["instanceColor"]>).array as Float32Array;
		const { items, cos, sin, color, amplitude } = this;
		const settled = smooth(hold);

		for (let i = 0; i < items.length; i++) {
			const p = items[i];
			const u = clamp01(wave * (1 + SPREAD) - Math.min(p.ph, 1) * SPREAD);
			let hop = Math.sin(Math.PI * u) * amplitude * p.amp;
			if (p.lift > 0) hop += p.lift * 0.6 * smooth(ramp(u, 0.55, 1)) * settled;
			const k = smooth(Math.min(u * 2, hold));

			const o = i * 16;
			const c = cos[i];
			const s = sin[i];
			matrices[o] = p.sx * c;
			matrices[o + 1] = 0;
			matrices[o + 2] = -p.sx * s;
			matrices[o + 3] = 0;
			matrices[o + 4] = 0;
			matrices[o + 5] = p.sy;
			matrices[o + 6] = 0;
			matrices[o + 7] = 0;
			matrices[o + 8] = p.sz * s;
			matrices[o + 9] = 0;
			matrices[o + 10] = p.sz * c;
			matrices[o + 11] = 0;
			matrices[o + 12] = p.x + p.hx * hop;
			matrices[o + 13] = p.y + p.hy * hop;
			matrices[o + 14] = p.z + p.hz * hop;
			matrices[o + 15] = 1;

			const q = i * 3;
			colors[q] = lerp(clay.r * p.sh, color.r * p.tone, k);
			colors[q + 1] = lerp(clay.g * p.sh, color.g * p.tone, k);
			colors[q + 2] = lerp(clay.b * p.sh, color.b * p.tone, k);
		}
		this.mesh.instanceMatrix.needsUpdate = true;
		if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
		return true;
	}
}

export interface PlotModel {
	group: Group;
	materials: PlotMaterials;
	/** The five trade colours, story order. */
	setColors(colors: readonly string[]): void;
	/** Colour and strength of the x-ray outline, per theme. */
	setEdges(hex: string, opacity: number): void;
	/** Poses the whole model for story progress `p` (0..5). Returns true when anything changed (shadows need a refresh). */
	update(p: number): boolean;
	dispose(): void;
}

/** Opacity of each ghost material when the house is fully x-ray. */
const GHOST = { shell: 0.07, panels: 0.06, trim: 0.22, glass: 0.14 } as const;

export function createModel(renderer: WebGLRenderer): PlotModel {
	const materials = createMaterials(renderer);
	const group = new Group();
	const geometries: BufferGeometry[] = [];
	const own = <T extends BufferGeometry>(geometry: T): T => {
		geometries.push(geometry);
		return geometry;
	};

	const clay = new Color(CLAY);
	const box = own(unitBox());
	const site = buildSite();
	const house = buildHouse();

	const solid = (geometry: BufferGeometry, material: Material, cast = true, receive = true) => {
		const mesh = new Mesh(own(geometry), material);
		mesh.castShadow = cast;
		mesh.receiveShadow = receive;
		group.add(mesh);
		return mesh;
	};

	solid(site.clay, materials.site);
	solid(site.water, materials.water, false, true);

	// Trade 1: paving. Trade 2: the stone street wall.
	const rings = new PieceSet(box, materials.pieces, plazaRings(), 0.7);
	const grid = new PieceSet(box, materials.grid, gridPavers(), 0.7);
	const blocks = new PieceSet(box, materials.pieces, wallBlocks(), 0.85);
	group.add(rings.mesh, grid.mesh, blocks.mesh);

	// The house.
	const shell = solid(house.shell, materials.shell);
	const trim = solid(house.trim, materials.trim);
	const glass = solid(house.glass, materials.glass, false, true);
	// Trade 3: cladding panels.
	const panels = new PieceSet(box, materials.panels, house.panels, 0.75);
	group.add(panels.mesh);
	shell.renderOrder = 3;
	panels.mesh.renderOrder = 4;
	trim.renderOrder = 5;
	glass.renderOrder = 2;

	// Trade 4: raised floors, behind the x-ray.
	const inside = new Group();
	group.add(inside);
	const slabs = new Mesh(own(house.interior), materials.interior);
	// A copy, not the slabs' material: three keeps one shader program per material, and drawing a
	// plain mesh and an instanced one with the same material re-derived it twice a frame.
	const pedestalMaterial = materials.interior.clone();
	const pedestals = new InstancedMesh(own(house.pedestal), pedestalMaterial, house.pedestals.length);
	const scratch = new Matrix4();
	house.pedestals.forEach(([x, y, z], i) => pedestals.setMatrixAt(i, scratch.makeTranslation(x, y, z)));
	pedestals.frustumCulled = false;
	const tiles = new PieceSet(box, materials.tiles, house.tiles, 0.5);
	tiles.mesh.castShadow = false;
	tiles.mesh.receiveShadow = false;
	inside.add(slabs, pedestals, tiles.mesh);

	// X-ray outline of the house.
	const edges = new LineSegments(own(new EdgesGeometry(house.shell, 30)), materials.edges);
	edges.renderOrder = 6;
	edges.visible = false;
	group.add(edges);

	// Trade 5: scaffolding for the renovation coat.
	const tubes = buildScaffold();
	const scaffold = new InstancedMesh(box, materials.scaffold, tubes.length);
	scaffold.instanceMatrix.setUsage(DynamicDrawUsage);
	scaffold.frustumCulled = false;
	scaffold.castShadow = true;
	scaffold.visible = false;
	group.add(scaffold);

	const sets = [rings, grid, blocks, panels, tiles] as const;

	// The shadow pass draws every caster with one shared depth material, and three re-derives its
	// shader program whenever two casters in a row differ in kind (plain, instanced, instanced
	// with colours): several times on every frame the model moves. One per kind avoids that.
	const depthPieces = new MeshDepthMaterial();
	const depthScaffold = new MeshDepthMaterial();
	for (const set of sets) set.mesh.customDepthMaterial = depthPieces;
	scaffold.customDepthMaterial = depthScaffold;

	const phase: Phase = { wave: 0, hold: 0 };
	let last = Number.NaN;
	let ghosted = false;
	let lastBuild = -1;
	let edgeOpacity = 0.5;

	function setGhost(x: number): void {
		const on = x > 0.001;
		if (on !== ghosted) {
			ghosted = on;
			for (const material of materials.ghosts) {
				material.transparent = on;
				material.needsUpdate = true;
			}
		}
		materials.shell.opacity = lerp(1, GHOST.shell, x);
		materials.panels.opacity = lerp(1, GHOST.panels, x);
		materials.trim.opacity = lerp(1, GHOST.trim, x);
		materials.glass.opacity = lerp(1, GHOST.glass, x);
		const write = x < 0.5;
		for (const material of materials.ghosts) material.depthWrite = write;
		materials.edges.opacity = x * edgeOpacity;
		edges.visible = on;
		inside.visible = on;
	}

	return {
		group,
		materials,

		setColors(colors) {
			rings.setColor(colors[0]);
			grid.setColor(colors[0]);
			blocks.setColor(colors[1]);
			panels.setColor(colors[2]);
			tiles.setColor(colors[3]);
			materials.scaffold.color.set(colors[4]);
			materials.uniforms.uSweepColor.value.set(colors[4]);
			last = Number.NaN;
		},

		setEdges(hex, opacity) {
			materials.edges.color.set(hex);
			edgeOpacity = opacity;
			last = Number.NaN;
		},

		update(p) {
			if (p === last) return false;
			last = p;

			phaseOf(p, 0, phase);
			rings.update(phase, clay);
			grid.update(phase, clay);
			phaseOf(p, 1, phase);
			blocks.update(phase, clay);
			phaseOf(p, 2, phase);
			panels.update(phase, clay);

			// Raised floors: the house fades to a ghost early, so the wave is seen, and returns quickly.
			const d3 = p - 3;
			const ghost = d3 <= 0 ? 0 : d3 <= 1 ? smooth(ramp(d3, 0.04, 0.5)) : 1 - smooth(ramp(d3 - 1, 0, 0.3));
			setGhost(ghost);
			if (ghost > 0.001) {
				phaseOf(p, 3, phase);
				// The floor starts once the house is see-through.
				phase.wave = d3 <= 1 ? ramp(d3, 0.3, 1) : 1;
				tiles.update(phase, clay);
			}

			// Renovation: scaffold up, coat sweeps to the roof, scaffold struck.
			const d4 = p - 4;
			const build = d4 <= 0 ? 0 : smooth(ramp(d4, 0.1, 0.42)) * (1 - smooth(ramp(d4, 0.74, 0.98)));
			if (build !== lastBuild) {
				lastBuild = build;
				scaffold.visible = build > 0.001;
				if (scaffold.visible) {
					writeScaffold(tubes, build * SCAFFOLD_TOP, scaffold.instanceMatrix.array as Float32Array);
					scaffold.instanceMatrix.needsUpdate = true;
				}
			}
			materials.uniforms.uSweepY.value = d4 <= 0.34 ? -10 : lerp(-0.3, TOP, easeInOut(ramp(d4, 0.34, 0.8)));
			return true;
		},

		dispose() {
			for (const geometry of geometries) geometry.dispose();
			for (const set of sets) set.mesh.dispose();
			pedestals.dispose();
			scaffold.dispose();
			pedestalMaterial.dispose();
			depthPieces.dispose();
			depthScaffold.dispose();
			materials.dispose();
		},
	};
}
