/*
 * The sky: a dome with a late-afternoon sun, its glow and soft drifting clouds by day; a deep
 * blue night with a low moon, stars and the glow of Lausanne on the horizon. At the horizon it
 * is exactly the haze colour (see atmosphere-haze.ts), so the two never show a seam.
 *
 * The same shader, with the ground below the horizon, renders the environment the glass and
 * the lake reflect: a day map and a night map are prefiltered once (PMREM) and cross-faded.
 */
import * as THREE from "three";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";
import { HAZE_GLSL } from "./atmosphere-haze";

/** Everything that changes between day and night in the sky and the haze (colours are linear) */
export interface Look {
  zenith: THREE.Color;
  horizon: THREE.Color;
  /** Glow round the sun (day) or the moon (night), in the sky and the haze */
  glow: THREE.Color;
  /** Light pollution on the horizon */
  city: THREE.Color;
  sun: THREE.Color;
  moon: THREE.Color;
  cloudLit: THREE.Color;
  cloudShade: THREE.Color;
  /** Coverage threshold, softness, opacity */
  cloud: [number, number, number];
  stars: number;
  /** Below the horizon, for the reflections */
  ground: THREE.Color;
  /** Haze density at the ground (per metre) and its height falloff (per metre) */
  density: number;
  falloff: number;
}

const hdr = (hex: string, k = 1) => new THREE.Color(hex).multiplyScalar(k);

export const DAY: Look = {
  zenith: hdr("#3d78cf", 1.05),
  horizon: hdr("#d3dfea", 1.04),
  glow: hdr("#fff0d6", 0.7),
  city: hdr("#000000"),
  sun: hdr("#fff4e2", 90),
  moon: hdr("#000000"),
  cloudLit: hdr("#ffffff", 1.2),
  cloudShade: hdr("#a3afc2", 0.92),
  cloud: [0.58, 0.15, 0.9],
  stars: 0,
  ground: hdr("#a29e8a", 0.5),
  density: 1 / 11000,
  falloff: 1 / 600,
};

export const NIGHT: Look = {
  zenith: hdr("#02050e"),
  horizon: hdr("#111a2b"),
  glow: hdr("#8ea6d0", 0.04),
  city: hdr("#ffb36b", 0.022),
  sun: hdr("#000000"),
  moon: hdr("#fff2dc", 3),
  cloudLit: hdr("#2a3344"),
  cloudShade: hdr("#0c111c"),
  cloud: [0.6, 0.2, 0.6],
  stars: 1,
  ground: hdr("#07080b"),
  density: 1 / 8000,
  falloff: 1 / 520,
};

/** Day → night look, into out */
export function mixLook(k: number, out: Look): Look {
  for (const key of Object.keys(DAY) as (keyof Look)[]) {
    const a = DAY[key];
    const b = NIGHT[key];
    if (a instanceof THREE.Color) (out[key] as THREE.Color).copy(a).lerp(b as THREE.Color, k);
    else if (Array.isArray(a))
      (out[key] as number[]).forEach((_, i, arr) => (arr[i] = a[i] + ((b as number[])[i] - a[i]) * k));
    else (out[key] as number) = a + ((b as number) - a) * k;
  }
  return out;
}

export function newLook(): Look {
  return mixLook(0, {
    ...DAY,
    zenith: new THREE.Color(),
    horizon: new THREE.Color(),
    glow: new THREE.Color(),
    city: new THREE.Color(),
    sun: new THREE.Color(),
    moon: new THREE.Color(),
    cloudLit: new THREE.Color(),
    cloudShade: new THREE.Color(),
    cloud: [0, 0, 0],
    ground: new THREE.Color(),
  });
}

const VERTEX = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = position;
    vec4 p = projectionMatrix * modelViewMatrix * vec4( position, 1. );
    gl_Position = p.xyww; // on the far plane, behind everything
  }`;

const FRAGMENT = /* glsl */ `
  uniform vec3 uZenith;
  uniform vec3 uHorizon;
  uniform vec4 uHazeA;
  uniform vec4 uHazeB;
  uniform vec4 uHazeC;
  uniform vec3 uSunDir;
  uniform vec3 uSun;
  uniform vec3 uMoonDir;
  uniform vec3 uMoon;
  uniform vec4 uCloud;
  uniform vec3 uCloudLit;
  uniform vec3 uCloudShade;
  uniform float uStars;
  uniform float uPixel;
  uniform float uTime;
  uniform float uEnv;
  uniform vec3 uGround;
  varying vec3 vDir;

  ${HAZE_GLSL}

  float sHash( vec2 p ) {
    vec3 p3 = fract( vec3( p.xyx ) * .1031 );
    p3 += dot( p3, p3.yzx + 33.33 );
    return fract( ( p3.x + p3.y ) * p3.z );
  }
  float sNoise( vec2 p ) {
    vec2 i = floor( p );
    vec2 f = fract( p );
    vec2 u = f * f * ( 3. - 2. * f );
    return mix( mix( sHash( i ), sHash( i + vec2( 1., 0. ) ), u.x ), mix( sHash( i + vec2( 0., 1. ) ), sHash( i + vec2( 1., 1. ) ), u.x ), u.y );
  }
  // Fractal noise; octaves finer than a pixel fade to their mean, so the horizon does not sparkle
  float sFbm( vec2 p, float fw ) {
    float s = 0.;
    float a = .5;
    float f = 1.;
    for ( int i = 0; i < CLOUD_OCTAVES; i ++ ) {
      s += a * mix( .5, sNoise( p ), clamp( 1.5 - fw * f * 2.2, 0., 1. ) );
      p = mat2( 1.6, 1.2, -1.2, 1.6 ) * p + 7.31;
      a *= .5;
      f *= 2.;
    }
    return s;
  }

  void main() {
    vec3 d = normalize( vDir );
    float y = d.y;
    float up = max( y, 0. );
    vec3 base = uHorizon + uHazeC.rgb * rlcCity( d );
    float glow = rlcGlow( d, uHazeA.xyz );
    vec3 col = mix( base, uZenith, 1. - exp( -up * 4.2 ) ) + uHazeB.rgb * glow;
    float px = max( uPixel, 1e-4 );

    // The sun, with a small corona
    float sa = length( d - uSunDir );
    vec3 sky = uSun * ( 1. - smoothstep( .0065 - px, .0065 + px, sa ) + .0035 * exp( -sa * 45. ) );
    if ( uEnv > .5 ) sky = min( sky, vec3( 6. ) );

    // The moon: a lit disc with darker maria and a soft halo
    float ma = length( d - uMoonDir );
    const float MOON_R = .0115;
    if ( ma < MOON_R * 2. ) {
      vec3 mt = normalize( cross( uMoonDir, vec3( 0., 1., 0. ) ) );
      vec3 mb = cross( mt, uMoonDir );
      vec2 mp = vec2( dot( d - uMoonDir, mt ), dot( d - uMoonDir, mb ) ) / MOON_R;
      float maria = sNoise( mp * 2.3 + 4.1 ) * .65 + sNoise( mp * 5.1 + 1.3 ) * .35;
      float limb = sqrt( max( 1. - dot( mp, mp ), 0. ) );
      float disc = 1. - smoothstep( MOON_R - px, MOON_R + px, ma );
      sky += uMoon * disc * ( .72 + .28 * limb ) * ( 1. - .32 * smoothstep( .48, .62, maria ) );
    }
    sky += uMoon * .012 * exp( -ma * 22. );

    // Stars: one random star in some cells of a cube-face grid, about a pixel wide
    if ( uStars > 0. && y > 0. ) {
      vec3 a = abs( d );
      vec2 uv;
      float face;
      if ( a.x > a.y && a.x > a.z ) { uv = d.yz / a.x; face = sign( d.x ); }
      else if ( a.y > a.z ) { uv = d.xz / a.y; face = 2. + sign( d.y ); }
      else { uv = d.xy / a.z; face = 4. + sign( d.z ); }
      vec2 g = uv * 46.;
      vec2 cell = floor( g );
      vec2 seed = cell + face * 131.7;
      float h = sHash( seed );
      if ( h > .89 ) {
        vec2 sp = .2 + .6 * vec2( sHash( seed + 17.3 ), sHash( seed + 41.9 ) );
        float r = length( g - cell - sp ) / 46.;
        float w = px * 1.15;
        float mag = .12 + 3.2 * pow( sHash( seed + 73.1 ), 7. );
        float twinkle = .8 + .2 * sin( uTime * ( 1.7 + 4. * h ) + h * 91. );
        float star = mag * twinkle * exp( -r * r / ( w * w ) ) * smoothstep( .02, .3, y );
        sky += vec3( .9 + .2 * sHash( seed + 5.1 ), .95, 1.05 ) * star * uStars;
      }
    }
    col += sky;

    // Clouds: a drifting layer, lit from the side of the sun (or moon)
    if ( uCloud.z > 0. && y > 0. ) {
      vec2 cp = d.xz / ( y + .045 ) * 1.25 + uTime * vec2( .011, .004 );
      float fw = length( fwidth( cp ) );
      cp += ( sNoise( cp * .31 + 11.7 ) - .5 ) * 1.1;
      float n = sFbm( cp, fw );
      float cover = smoothstep( uCloud.x, uCloud.x + uCloud.y, n );
      vec2 toward = normalize( uHazeA.xz + vec2( 1e-4 ) ) * .2;
      float lit = clamp( .55 + ( n - sFbm( cp + toward, fw ) ) * 3.2, 0., 1. );
      float thick = smoothstep( uCloud.x, uCloud.x + .32, n );
      vec3 cc = mix( uCloudShade, uCloudLit, lit );
      cc = mix( cc, uCloudShade, thick * .3 );
      cc += uHazeB.rgb * glow * ( 1.6 - thick ) + uHazeC.rgb * rlcCity( d ) * 1.5;
      cc = mix( cc, base + uHazeB.rgb * glow, exp( -y * 7. ) * .65 ); // far clouds sink into the haze
      col = mix( col, cc, cover * smoothstep( 0., .045, y ) * uCloud.z );
    }

    // For the reflections: the ground below the horizon
    if ( uEnv > .5 ) col = mix( col, uGround, smoothstep( 0., -.07, y ) );

    gl_FragColor = vec4( col, 1. );
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

export type SkyUniforms = Record<string, THREE.IUniform>;

export function skyMaterial(env: boolean, octaves: number) {
  return new THREE.ShaderMaterial({
    name: env ? "sky-env" : "sky",
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    defines: { CLOUD_OCTAVES: octaves },
    uniforms: {
      uZenith: { value: new THREE.Color() },
      uHorizon: { value: new THREE.Color() },
      uHazeA: { value: new THREE.Vector4() },
      uHazeB: { value: new THREE.Vector4() },
      uHazeC: { value: new THREE.Vector4() },
      uSunDir: { value: new THREE.Vector3(0, 1, 0) },
      uSun: { value: new THREE.Color() },
      uMoonDir: { value: new THREE.Vector3(0, 1, 0) },
      uMoon: { value: new THREE.Color() },
      uCloud: { value: new THREE.Vector4() },
      uCloudLit: { value: new THREE.Color() },
      uCloudShade: { value: new THREE.Color() },
      uStars: { value: 0 },
      uPixel: { value: 0.001 },
      uTime: { value: 0 },
      uEnv: { value: env ? 1 : 0 },
      uGround: { value: new THREE.Color() },
    },
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
  });
}

/**
 * Writes a look into sky uniforms. k is the night amount: the glow belongs to the sun up to
 * mid-ease and to the moon after, fading through nothing, so it never slides across the sky.
 */
export function setSky(u: SkyUniforms, look: Look, k: number, sunDir: THREE.Vector3, moonDir: THREE.Vector3) {
  u.uZenith.value.copy(look.zenith);
  u.uHorizon.value.copy(look.horizon);
  const toward = k < 0.5 ? sunDir : moonDir;
  const g = k < 0.5 ? 1 - 2 * k : 2 * k - 1;
  const glow = k < 0.5 ? DAY.glow : NIGHT.glow;
  u.uHazeA.value.set(toward.x, toward.y, toward.z, look.density);
  u.uHazeB.value.set(glow.r * g, glow.g * g, glow.b * g, look.falloff);
  u.uHazeC.value.set(look.city.r, look.city.g, look.city.b, 1);
  u.uSunDir.value.copy(sunDir);
  u.uSun.value.copy(look.sun);
  u.uMoonDir.value.copy(moonDir);
  u.uMoon.value.copy(look.moon);
  u.uCloud.value.set(look.cloud[0], look.cloud[1], look.cloud[2], 0);
  u.uCloudLit.value.copy(look.cloudLit);
  u.uCloudShade.value.copy(look.cloudShade);
  u.uStars.value = look.stars;
  u.uGround.value.copy(look.ground);
}

/**
 * Environment maps for reflections: the day and night skies prefiltered once, and a third
 * target that holds the cross-fade while the theme eases (one cheap full-screen pass per change).
 */
export function createEnvironment(renderer: THREE.WebGLRenderer, octaves: number) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  const mat = skyMaterial(true, octaves);
  envScene.add(new THREE.Mesh(new THREE.SphereGeometry(10, 48, 24), mat));
  const look = newLook();
  const maps: [THREE.WebGLRenderTarget | null, THREE.WebGLRenderTarget | null] = [null, null];
  let sunDir = new THREE.Vector3(0, 1, 0);
  let moonDir = new THREE.Vector3(0, 1, 0);

  const build = (night: 0 | 1) => {
    if (maps[night]) return maps[night]!;
    setSky(mat.uniforms, mixLook(night, look), night, sunDir, moonDir);
    const rt = pmrem.fromScene(envScene, 0, 0.1, 100);
    maps[night] = rt;
    return rt;
  };

  const blendMat = new THREE.ShaderMaterial({
    uniforms: { tA: { value: null }, tB: { value: null }, uK: { value: 0 } },
    vertexShader: /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 0., 1. ); }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D tA;
      uniform sampler2D tB;
      uniform float uK;
      varying vec2 vUv;
      void main() { gl_FragColor = mix( texture2D( tA, vUv ), texture2D( tB, vUv ), uK ); }`,
    depthTest: false,
    depthWrite: false,
    blending: THREE.NoBlending,
  });
  const quad = new FullScreenQuad(blendMat);
  let blend: THREE.WebGLRenderTarget | null = null;

  return {
    /** Directions baked into the maps (call before the first texture()) */
    setDirections(sun: THREE.Vector3, moon: THREE.Vector3) {
      sunDir = sun.clone();
      moonDir = moon.clone();
    },
    /** Builds a map now, if it is not built yet (each takes a few milliseconds); true if it did */
    prepare(night: 0 | 1) {
      if (maps[night]) return false;
      build(night);
      return true;
    },
    /** The environment texture for night amount k */
    texture(k: number): THREE.Texture {
      if (k <= 0) return build(0).texture;
      if (k >= 1) return build(1).texture;
      const a = build(0);
      const b = build(1);
      if (!blend) {
        blend = new THREE.WebGLRenderTarget(a.width, a.height, {
          type: THREE.HalfFloatType,
          format: THREE.RGBAFormat,
          minFilter: THREE.LinearFilter,
          magFilter: THREE.LinearFilter,
          generateMipmaps: false,
          depthBuffer: false,
          colorSpace: THREE.LinearSRGBColorSpace,
        });
        blend.texture.mapping = a.texture.mapping; // cube-UV, as PMREM made it
        blend.texture.name = "PMREM.cubeUv";
      }
      blendMat.uniforms.tA.value = a.texture;
      blendMat.uniforms.tB.value = b.texture;
      blendMat.uniforms.uK.value = k;
      const prev = renderer.getRenderTarget();
      renderer.setRenderTarget(blend);
      quad.render(renderer);
      renderer.setRenderTarget(prev);
      return blend.texture;
    },
    dispose() {
      maps.forEach((m) => m?.dispose());
      blend?.dispose();
      blendMat.dispose();
      quad.dispose();
      mat.dispose();
      envScene.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
      pmrem.dispose();
    },
  };
}
