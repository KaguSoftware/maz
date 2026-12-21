import {
	Color,
	DirectionalLight,
	Group,
	HemisphereLight,
	Mesh,
	PlaneGeometry,
	ShaderMaterial,
	ShadowMaterial,
	Vector2,
	Vector3,
} from "three";
import { PLOT } from "./plan";

export type PlotTheme = "light" | "dark";

/**
 * Light, ground shadow and occlusion for one theme. Intensities are in the
 * "albedo = 1 at intensity 1" scale and multiplied by pi for three's units.
 *
 * Daylight: white on off-white must not wash out, so the key light is strong
 * against a lower, cooler ambient and the ground shadow is firm.
 * Night: the model glows by contrast alone; a faint pool of reflected light on
 * the surface makes its shadow visible on the near-black page.
 */
interface Look {
	sky: string;
	bounce: string;
	ambient: number;
	key: number;
	keyColor: string;
	fill: number;
	fillColor: string;
	shadow: number;
	shadowColor: string;
	contact: number;
	pool: number;
	ao: number;
	edge: string;
	edgeOpacity: number;
}

const LOOKS: Record<PlotTheme, Look> = {
	light: {
		sky: "#FFFFFF",
		bounce: "#A8AAB8",
		ambient: 0.56,
		key: 0.84,
		keyColor: "#FFF4E6",
		fill: 0.1,
		fillColor: "#DCE6FF",
		shadow: 0.3,
		shadowColor: "#2A2620",
		contact: 0.36,
		pool: 0,
		ao: 1,
		edge: "#131316",
		edgeOpacity: 0.5,
	},
	dark: {
		sky: "#F4F6FF",
		bounce: "#6F7488",
		ambient: 0.5,
		key: 0.92,
		keyColor: "#FFF6EA",
		fill: 0.16,
		fillColor: "#BCCBFF",
		shadow: 0.72,
		shadowColor: "#000000",
		contact: 0.5,
		pool: 0.065,
		ao: 0.9,
		edge: "#F5F3EE",
		edgeOpacity: 0.6,
	},
};

/** Where the sun stands: front left, high. Faces towards the street are lit, the far side falls in shade. */
const SUN = new Vector3(-0.46, 0.76, 0.5).normalize();

export interface PlotStage {
	group: Group;
	/** Applies a theme. Returns the look for the parts the stage does not own. */
	setTheme(theme: PlotTheme): { ao: number; edge: string; edgeOpacity: number };
	dispose(): void;
}

export function createStage(): PlotStage {
	const group = new Group();

	const ambient = new HemisphereLight(0xffffff, 0xb4b6c2, 1);
	const key = new DirectionalLight(0xffffff, 1);
	key.position.copy(SUN).multiplyScalar(60);
	key.target.position.set(0, 0, 0);
	key.castShadow = true;
	key.shadow.mapSize.set(2048, 2048);
	key.shadow.camera.left = -27;
	key.shadow.camera.right = 27;
	key.shadow.camera.top = 25;
	key.shadow.camera.bottom = -25;
	key.shadow.camera.near = 20;
	key.shadow.camera.far = 110;
	key.shadow.bias = -0.0005;
	key.shadow.normalBias = 0.035;
	key.shadow.radius = 3.2;
	const fill = new DirectionalLight(0xffffff, 0.3);
	fill.position.set(40, 14, -18);
	group.add(ambient, key, key.target, fill, fill.target);

	// Ground, at the foot of the base board: only shadow is drawn, the page shows through.
	const y = -PLOT.plinthH;
	const plane = new PlaneGeometry(220, 220);
	plane.rotateX(-Math.PI / 2);

	const contactMaterial = new ShaderMaterial({
		transparent: true,
		depthWrite: false,
		uniforms: {
			uHalf: { value: new Vector2(PLOT.plinthHalfX, PLOT.plinthHalfZ) },
			uContact: { value: 0.3 },
			uPool: { value: 0 },
			uPoolColor: { value: new Color(1, 1, 1) },
		},
		vertexShader: /* glsl */ `
			varying vec2 vP;
			void main() {
				vec4 world = modelMatrix * vec4( position, 1.0 );
				vP = world.xz;
				gl_Position = projectionMatrix * viewMatrix * world;
			}`,
		fragmentShader: /* glsl */ `
			varying vec2 vP;
			uniform vec2 uHalf;
			uniform float uContact;
			uniform float uPool;
			uniform vec3 uPoolColor;
			void main() {
				vec2 q = abs( vP ) - uHalf;
				float d = length( max( q, 0.0 ) );
				// Tight, dark contact where the base meets the surface, plus a wide soft one.
				float contact = uContact * ( 0.62 * exp( -d * 1.5 ) + 0.38 * exp( -d * 0.36 ) );
				float pool = uPool * exp( -d * d / 150.0 );
				float alpha = contact + pool * ( 1.0 - contact );
				vec3 color = uPoolColor * pool * ( 1.0 - contact ) / max( alpha, 0.0001 );
				gl_FragColor = vec4( color, alpha );
			}`,
	});
	const contact = new Mesh(plane, contactMaterial);
	contact.position.y = y;
	contact.renderOrder = -2;

	const catcherMaterial = new ShadowMaterial({ opacity: 0.2, depthWrite: false });
	const catcher = new Mesh(plane, catcherMaterial);
	catcher.position.y = y + 0.002;
	catcher.receiveShadow = true;
	catcher.renderOrder = -1;
	group.add(contact, catcher);

	return {
		group,
		setTheme(theme) {
			const look = LOOKS[theme];
			ambient.color.set(look.sky);
			ambient.groundColor.set(look.bounce);
			ambient.intensity = look.ambient * Math.PI;
			key.color.set(look.keyColor);
			key.intensity = look.key * Math.PI;
			fill.color.set(look.fillColor);
			fill.intensity = look.fill * Math.PI;
			catcherMaterial.opacity = look.shadow;
			catcherMaterial.color.set(look.shadowColor);
			contactMaterial.uniforms.uContact.value = look.contact;
			contactMaterial.uniforms.uPool.value = look.pool;
			return { ao: look.ao, edge: look.edge, edgeOpacity: look.edgeOpacity };
		},
		dispose() {
			plane.dispose();
			contactMaterial.dispose();
			catcherMaterial.dispose();
			key.shadow.dispose();
			key.dispose();
			fill.dispose();
			ambient.dispose();
		},
	};
}
