import {
	BackSide,
	BoxGeometry,
	Color,
	DoubleSide,
	LineBasicMaterial,
	Mesh,
	MeshBasicMaterial,
	MeshStandardMaterial,
	PMREMGenerator,
	Scene,
	ShaderMaterial,
	SphereGeometry,
	type Texture,
	type WebGLRenderer,
} from "three";
import { INNER, MAIN, PANEL_T, PANEL_W, PLAZA, WING } from "./plan";

/** The model's material colour (DESIGN.md `clay`). */
export const CLAY = "#F1EFEA";

/** Uniforms shared by every patched material, so one write moves them all. */
export interface PlotUniforms {
	/** Height the renovation coat has reached. */
	uSweepY: { value: number };
	uSweepColor: { value: Color };
	/** Strength of the fake ambient occlusion, per theme. */
	uAo: { value: number };
}

const skin = PANEL_W + PANEL_T / 2;

const VERTEX_PARS = /* glsl */ `
varying vec3 vPlotPos;
varying float vPlotUp;
`;

const VERTEX_MAIN = /* glsl */ `
vec4 plotPos = vec4( transformed, 1.0 );
vec3 plotNormal = objectNormal;
#ifdef USE_INSTANCING
	plotPos = instanceMatrix * plotPos;
	plotNormal = mat3( instanceMatrix ) * plotNormal;
#endif
plotPos = modelMatrix * plotPos;
vPlotPos = plotPos.xyz;
vPlotUp = normalize( mat3( modelMatrix ) * plotNormal ).y;
`;

/**
 * Fake ambient occlusion from the plan: the ground darkens towards the foot
 * of the house and of the compound wall, walls darken towards the ground and
 * roofs towards their parapet. No extra pass, no noise.
 */
const FRAGMENT_PARS = /* glsl */ `
varying vec3 vPlotPos;
varying float vPlotUp;
uniform float uAo;
uniform float uSweepY;
uniform vec3 uSweepColor;

float plotBox( vec2 p, vec2 c, vec2 h ) {
	vec2 d = abs( p - c ) - h;
	return length( max( d, 0.0 ) ) + min( max( d.x, d.y ), 0.0 );
}

float plotAo() {
	vec2 p = vPlotPos.xz;
	float house = min(
		plotBox( p, vec2( ${((MAIN.x0 + MAIN.x1) / 2).toFixed(4)}, ${((MAIN.z0 + MAIN.z1) / 2).toFixed(4)} ), vec2( ${((MAIN.x1 - MAIN.x0) / 2 + skin).toFixed(4)}, ${((MAIN.z1 - MAIN.z0) / 2 + skin).toFixed(4)} ) ),
		plotBox( p, vec2( ${((WING.x0 + WING.x1) / 2).toFixed(4)}, ${((WING.z0 + WING.z1) / 2).toFixed(4)} ), vec2( ${((WING.x1 - WING.x0) / 2 + skin).toFixed(4)}, ${((WING.z1 - WING.z0) / 2 + skin).toFixed(4)} ) )
	);
	float wall = min( ${INNER.x.toFixed(4)} - abs( p.x ), min( p.y - ( ${INNER.back.toFixed(4)} ), ${INNER.front.toFixed(4)} - p.y ) );
	float up = smoothstep( 0.35, 0.9, vPlotUp );
	float low = 1.0 - smoothstep( 0.25, 1.3, vPlotPos.y );
	float ground = up * low * ( 0.46 * exp( -max( house, 0.0 ) * 1.5 ) + 0.3 * exp( -max( wall, 0.0 ) * 2.4 ) );
	float roof = up * ( 1.0 - low ) * 0.3 * exp( min( house, 0.0 ) * 2.6 ) * step( house, 0.0 );
	float side = ( 1.0 - up ) * 0.3 * exp( -max( vPlotPos.y, 0.0 ) * 1.25 );
	return 1.0 - uAo * clamp( ground + roof + side, 0.0, 0.7 );
}
`;

const FRAGMENT_COLOR = /* glsl */ `
#ifdef PLOT_SWEEP
	float plotCoat = 1.0 - smoothstep( uSweepY - 0.035, uSweepY + 0.035, vPlotPos.y );
	diffuseColor.rgb = mix( diffuseColor.rgb, uSweepColor, plotCoat );
#endif
#ifdef PLOT_CUT
	if ( distance( vPlotPos.xz, vec2( ${PLAZA.x.toFixed(3)}, ${PLAZA.z.toFixed(3)} ) ) < ${(PLAZA.radius - 0.02).toFixed(3)} ) discard;
#endif
`;

const FRAGMENT_AO = /* glsl */ `
float plotOcclusion = plotAo();
reflectedLight.indirectDiffuse *= plotOcclusion;
reflectedLight.directDiffuse *= mix( 1.0, plotOcclusion, 0.6 );
`;

interface PatchOptions {
	/** Takes the renovation coat below `uSweepY`. */
	sweep?: boolean;
	/** Square pavers: cut away inside the plaza circle. */
	cut?: boolean;
}

function patch<T extends MeshStandardMaterial>(material: T, uniforms: PlotUniforms, options: PatchOptions = {}): T {
	const defines: Record<string, unknown> = { ...(material.defines ?? {}) };
	if (options.sweep) defines.PLOT_SWEEP = "";
	if (options.cut) defines.PLOT_CUT = "";
	material.defines = defines;
	material.onBeforeCompile = (shader) => {
		shader.uniforms.uSweepY = uniforms.uSweepY;
		shader.uniforms.uSweepColor = uniforms.uSweepColor;
		shader.uniforms.uAo = uniforms.uAo;
		shader.vertexShader = shader.vertexShader
			.replace("#include <common>", `#include <common>\n${VERTEX_PARS}`)
			.replace("#include <begin_vertex>", `#include <begin_vertex>\n${VERTEX_MAIN}`);
		shader.fragmentShader = shader.fragmentShader
			.replace("#include <common>", `#include <common>\n${FRAGMENT_PARS}`)
			.replace("#include <color_fragment>", `#include <color_fragment>\n${FRAGMENT_COLOR}`)
			.replace("#include <aomap_fragment>", `#include <aomap_fragment>\n${FRAGMENT_AO}`);
	};
	material.customProgramCacheKey = () => `plot:${options.sweep ? 1 : 0}${options.cut ? 1 : 0}`;
	return material;
}

export interface PlotMaterials {
	uniforms: PlotUniforms;
	/** Static clay. */
	site: MeshStandardMaterial;
	/** Instanced clay parts: colour comes per instance. */
	pieces: MeshStandardMaterial;
	/** Square pavers, cut to the plaza circle. */
	grid: MeshStandardMaterial;
	shell: MeshStandardMaterial;
	panels: MeshStandardMaterial;
	trim: MeshStandardMaterial;
	glass: MeshStandardMaterial;
	water: MeshStandardMaterial;
	/** Floor slabs, pedestals, tiles: lit evenly, never in the house's own shadow. */
	interior: MeshStandardMaterial;
	tiles: MeshStandardMaterial;
	scaffold: MeshStandardMaterial;
	edges: LineBasicMaterial;
	/** Every material that fades when the house goes x-ray. */
	ghosts: MeshStandardMaterial[];
	dispose(): void;
}

/** A tiny procedural sky for the glass to reflect: no HDRI, rendered once. */
function buildEnvironment(renderer: WebGLRenderer): { texture: Texture; dispose(): void } {
	const scene = new Scene();
	const sky = new Mesh(
		new SphereGeometry(40, 32, 16),
		new ShaderMaterial({
			side: BackSide,
			depthWrite: false,
			vertexShader: /* glsl */ `
				varying vec3 vDir;
				void main() {
					vDir = normalize( position );
					gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
				}`,
			fragmentShader: /* glsl */ `
				varying vec3 vDir;
				void main() {
					float y = normalize( vDir ).y;
					vec3 ground = vec3( 0.27, 0.28, 0.31 );
					vec3 horizon = vec3( 0.78, 0.82, 0.9 );
					vec3 zenith = vec3( 0.34, 0.42, 0.56 );
					vec3 c = y < 0.0
						? mix( horizon * 0.55, ground, smoothstep( 0.0, -0.45, y ) )
						: mix( horizon, zenith, smoothstep( 0.0, 0.75, y ) );
					gl_FragColor = vec4( c, 1.0 );
				}`,
		}),
	);
	scene.add(sky);
	// Two soft boxes for glints as the camera moves.
	const box = new BoxGeometry(1, 1, 1);
	const light = new MeshBasicMaterial({ color: new Color(4, 4, 4) });
	const key = new Mesh(box, light);
	key.scale.set(14, 9, 0.5);
	key.position.set(-10, 12, 26);
	key.lookAt(0, 0, 0);
	const rim = new Mesh(box, light);
	rim.scale.set(8, 14, 0.5);
	rim.position.set(28, 9, 6);
	rim.lookAt(0, 0, 0);
	scene.add(key, rim);

	const generator = new PMREMGenerator(renderer);
	const target = generator.fromScene(scene, 0.03, 1, 100);
	generator.dispose();
	sky.geometry.dispose();
	sky.material.dispose();
	box.dispose();
	light.dispose();
	return {
		texture: target.texture,
		dispose: () => target.dispose(),
	};
}

export function createMaterials(renderer: WebGLRenderer): PlotMaterials {
	const uniforms: PlotUniforms = {
		uSweepY: { value: -10 },
		uSweepColor: { value: new Color("#FF5A1F") },
		uAo: { value: 1 },
	};
	const environment = buildEnvironment(renderer);
	const clay = new Color(CLAY);
	const base = { roughness: 0.96, metalness: 0 } as const;

	const site = patch(new MeshStandardMaterial({ ...base, color: clay }), uniforms);
	const pieces = patch(new MeshStandardMaterial({ ...base, color: 0xffffff }), uniforms);
	const grid = patch(new MeshStandardMaterial({ ...base, color: 0xffffff, side: DoubleSide }), uniforms, { cut: true });
	const shell = patch(new MeshStandardMaterial({ ...base, color: clay }), uniforms, { sweep: true });
	const panels = patch(new MeshStandardMaterial({ ...base, color: 0xffffff }), uniforms, { sweep: true });
	const trim = patch(new MeshStandardMaterial({ ...base, color: new Color("#F7F6F2") }), uniforms);
	const glass = new MeshStandardMaterial({
		color: new Color("#3B4350"),
		roughness: 0.08,
		metalness: 0.92,
		envMap: environment.texture,
		envMapIntensity: 1.15,
	});
	const water = new MeshStandardMaterial({
		color: new Color("#4A5868"),
		roughness: 0.05,
		metalness: 0.9,
		envMap: environment.texture,
		envMapIntensity: 1.2,
	});
	const interior = new MeshStandardMaterial({ ...base, color: clay });
	const tiles = new MeshStandardMaterial({ ...base, color: 0xffffff });
	const scaffold = new MeshStandardMaterial({ roughness: 0.7, metalness: 0, color: new Color("#FF5A1F") });
	const edges = new LineBasicMaterial({ color: 0x131316, transparent: true, opacity: 0, depthWrite: false });

	const all = [site, pieces, grid, shell, panels, trim, glass, water, interior, tiles, scaffold];
	return {
		uniforms,
		site,
		pieces,
		grid,
		shell,
		panels,
		trim,
		glass,
		water,
		interior,
		tiles,
		scaffold,
		edges,
		ghosts: [shell, panels, trim, glass],
		dispose() {
			for (const material of all) material.dispose();
			edges.dispose();
			environment.dispose();
		},
	};
}
