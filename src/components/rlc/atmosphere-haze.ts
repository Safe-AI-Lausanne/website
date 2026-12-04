/*
 * The haze: aerial perspective for every material that has fog.
 *
 * three.js fog is a plain distance blend to one colour. Here the fog chunks are replaced (once,
 * for the whole app) by exponential height fog whose colour depends on the view direction: warm
 * and bright towards the sun, a faint city glow on the horizon at night. The sky dome uses the
 * same function at the horizon, so far ground, mountains and sky meet without a seam at any
 * camera distance, from street level to 1.5 km away.
 *
 * The extra parameters are shared by reference (plain objects, which three.js does not clone
 * into each material), so one write here updates every material in the next frame.
 * Materials without them (a ShaderMaterial built before this ran) fall back to linear fog.
 *
 * Custom shaders can keep patching "#include <fog_fragment>": after it, `fogColor` names the
 * direction-dependent haze colour of that pixel.
 */
import * as THREE from "three";

type V4 = { x: number; y: number; z: number; w: number };

/** Shared haze parameters (linear colours) */
export const HAZE: { a: V4; b: V4; c: V4 } = {
  /** Direction of the glow (towards the sun by day, the moon by night); density at the ground, per metre */
  a: { x: 0, y: 1, z: 0, w: 0 },
  /** Glow colour; height falloff, per metre */
  b: { x: 0, y: 0, z: 0, w: 1 / 500 },
  /** City glow colour on the horizon; the most haze can hide (0..1) */
  c: { x: 0, y: 0, z: 0, w: 1 },
};

/** The colour of the haze in direction dir (GLSL), shared with the sky dome */
export const HAZE_GLSL = /* glsl */ `
float rlcGlow( vec3 dir, vec3 toward ) {
  // A broad forward-scattering haze and a tighter aureole round the disc
  float mu = max( dot( dir, toward ), 0. );
  float mu2 = mu * mu;
  float mu6 = mu2 * mu2 * mu2;
  float mu24 = mu6 * mu6 * mu6 * mu6;
  return .35 * mu6 + .65 * mu24 * mu24;
}
// Light pollution: strongest towards Lausanne (east-north-east, -x +z), low on the horizon
float rlcCity( vec3 dir ) {
  vec2 h = normalize( dir.xz + vec2( 1e-5 ) );
  return ( .3 + .7 * smoothstep( -.5, 1., dot( h, vec2( -.8, .6 ) ) ) ) * exp( -7. * max( dir.y, 0. ) );
}
vec3 rlcHazeColor( vec3 dir, vec3 base, vec4 A, vec4 B, vec4 C ) {
  return base + B.rgb * rlcGlow( dir, A.xyz ) + C.rgb * rlcCity( dir );
}
`;

const PARS_VERTEX = /* glsl */ `
#ifdef USE_FOG
	varying float vFogDepth;
	varying vec3 vFogRay;
#endif
`;

const VERTEX = /* glsl */ `
#ifdef USE_FOG
	vFogDepth = - mvPosition.z;
	vFogRay = ( vec4( mvPosition.xyz, 0. ) * viewMatrix ).xyz; // camera → vertex, in world space
#endif
`;

const PARS_FRAGMENT = /* glsl */ `
#ifdef USE_FOG
	uniform vec3 fogColor;
	varying float vFogDepth;
	varying vec3 vFogRay;
	#ifdef FOG_EXP2
		uniform float fogDensity;
	#else
		uniform float fogNear;
		uniform float fogFar;
	#endif
	uniform vec4 rlcHazeA;
	uniform vec4 rlcHazeB;
	uniform vec4 rlcHazeC;
	${HAZE_GLSL}
#endif
`;

// fogNear is the clear distance round the camera's subject; past it the haze thickens with the
// optical depth of an exponential atmosphere, integrated along the ray.
const FRAGMENT = /* glsl */ `
#ifdef USE_FOG
	vec3 rlcHazeCol = fogColor;
	#ifdef FOG_EXP2
		float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
	#else
		float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
		if ( rlcHazeA.w > 0. ) {
			float rlcDist = length( vFogRay );
			vec3 rlcDir = vFogRay / max( rlcDist, 1e-3 );
			float rlcLen = max( rlcDist - fogNear, 0. );
			float rlcY = cameraPosition.y + rlcDir.y * min( fogNear, rlcDist );
			float rlcK = rlcHazeB.w * rlcDir.y * rlcLen;
			float rlcTau = rlcHazeA.w * rlcLen * exp( - rlcHazeB.w * max( rlcY, -20. ) )
				* ( abs( rlcK ) > 1e-3 ? ( 1. - exp( - rlcK ) ) / rlcK : 1. - .5 * rlcK );
			fogFactor = ( 1. - exp( - rlcTau ) ) * rlcHazeC.w;
			rlcHazeCol = rlcHazeColor( rlcDir, fogColor, rlcHazeA, rlcHazeB, rlcHazeC );
		}
	#endif
	gl_FragColor.rgb = mix( gl_FragColor.rgb, rlcHazeCol, fogFactor );
	#define fogColor rlcHazeCol
#endif
`;

let installed = false;

/** Replaces the fog chunks and adds the shared haze uniforms. Must run before any material compiles. */
export function installHaze() {
  if (installed) return;
  installed = true;
  const chunk = THREE.ShaderChunk as unknown as Record<string, string>;
  chunk.fog_pars_vertex = PARS_VERTEX;
  chunk.fog_vertex = VERTEX;
  chunk.fog_pars_fragment = PARS_FRAGMENT;
  chunk.fog_fragment = FRAGMENT;
  const extra = { rlcHazeA: { value: HAZE.a }, rlcHazeB: { value: HAZE.b }, rlcHazeC: { value: HAZE.c } };
  // Built-in materials clone their ShaderLib uniforms; ShaderMaterials usually merge UniformsLib.fog
  Object.assign(THREE.UniformsLib.fog, extra);
  for (const shader of Object.values(THREE.ShaderLib)) {
    if (shader.uniforms && "fogColor" in shader.uniforms) Object.assign(shader.uniforms, extra);
  }
}

// Atmosphere is imported before the other parts, so this runs before their materials are made
installHaze();
