/*
 * Shared pieces of the Rolex Learning Center scene: the construction timeline, the shader
 * patches that animate it on the GPU, small helpers, and the interface every part implements.
 *
 * Parts (building, interior, site, atmosphere) each build their own objects and react to
 * the same clock, so they can be developed independently. See scene.ts for how they fit.
 */
import * as THREE from "three";

export type Theme = "light" | "dark";
export type Phase = "Setting out" | "Floor slab" | "Glazing" | "Roof" | "Landscape" | "Complete";

/* ---------- The construction timeline, in build seconds ---------- */

/** How much faster than real time the build clock runs: the building stands in under 2 s */
export const BUILD_SPEED = 3.2;

export const T = {
  floor: 0.55,
  floorSpread: 0.95,
  floorDur: 0.75,
  glass: 2.05,
  glassSpread: 0.95,
  glassDur: 0.6,
  roof: 2.8,
  roofSpread: 1.4,
  roofDur: 0.95,
  trees: 4.2,
  treesSpread: 1.1,
  people: 5.0,
  done: 5.7,
  camera: 6.4,
};

export const PHASES: [number, Phase][] = [
  [0, "Setting out"],
  [T.floor, "Floor slab"],
  [T.glass, "Glazing"],
  [T.roof, "Roof"],
  [T.trees, "Landscape"],
  [T.done, "Complete"],
];

/** What every part receives each frame */
export interface Frame {
  /** Seconds since the construction started (large once it is complete) */
  build: number;
  /** Seconds since the scene started, for ambient motion (people, water, sun) */
  clock: number;
  dt: number;
  /** 0 = day (light theme), 1 = night (dark theme); eases between the two */
  night: number;
  camera: THREE.PerspectiveCamera;
}

/** What a part gets when it is built */
export interface Ctx {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  /** Register something to dispose with the scene (textures, render targets...) */
  keep<X extends { dispose(): void }>(x: X): X;
  /** Touch device or small screen: use less detail */
  coarse: boolean;
  reducedMotion: boolean;
}

/** A piece of the scene. Its object is added to the scene; geometry and materials are disposed with it. */
export interface Part {
  object: THREE.Object3D;
  /** Day/night colours; called whenever the theme eases (night from 0 to 1) */
  applyLook(night: number): void;
  update?(frame: Frame): void;
  dispose?(): void;
}

/* ---------- Shader patches: the construction motion ---------- */

export type Kind = "tile" | "grow" | "pop" | "draw";

const HEAD: Record<Kind, string> = {
  // A tile flies (or rises) into place: it spins about its pivot and grows as it arrives
  tile: /* glsl */ `
    uniform float uTime;
    attribute vec3 aPivot;
    attribute vec4 aBuild; // start, duration, spin, height it comes from
    mat3 bRotY(float a) { float c = cos(a), s = sin(a); return mat3(c, 0., -s, 0., 1., 0., s, 0., c); }
    float bEase() { float p = clamp((uTime - aBuild.x) / aBuild.y, 0., 1.); return 1. - pow(1. - p, 3.); }
    float bGrow() { return smoothstep(0., .3, (uTime - aBuild.x) / aBuild.y); }
  `,
  // Grows up from a base height (glass, mullions, campus blocks)
  grow: /* glsl */ `
    uniform float uTime;
    attribute vec3 aGrow; // start, duration, base height
  `,
  // Pops up from its local origin with a small overshoot (trees, people, small objects)
  pop: /* glsl */ `
    uniform float uTime;
    attribute vec2 aPop; // start, duration
  `,
  // Draws itself along a parameter aT in 0..1, with a brighter pulse running along it
  draw: /* glsl */ `
    attribute float aT;
    varying float vT;
  `,
};

const BEGIN: Record<Kind, string> = {
  tile: /* glsl */ `{
    float e = bEase();
    mat3 R = bRotY(aBuild.z * (1. - e));
    transformed = aPivot + R * ((transformed - aPivot) * bGrow()) + vec3(0., aBuild.w * (1. - e), 0.);
  }`,
  grow: /* glsl */ `{
    float p = clamp((uTime - aGrow.x) / aGrow.y, 0., 1.);
    transformed.y = mix(aGrow.z, transformed.y, 1. - pow(1. - p, 3.));
  }`,
  pop: /* glsl */ `{
    float p = clamp((uTime - aPop.x) / aPop.y, 0., 1.);
    float q = p - 1.;
    transformed *= p <= 0. ? 0. : 1. + 2.2 * q * q * q + 1.2 * q * q;
  }`,
  draw: /* glsl */ `vT = aT;`,
};

/** Seconds since construction started: drives every animated material */
export const uTime = { value: 0 };
/** How much of a "draw" material is drawn, 0..1 */
export const uDraw = { value: 0 };
/** Where the pulse is along a "draw" material */
export const uPulse = { value: -1 };

/**
 * Adds the construction motion to a material. The geometry needs the matching attribute:
 * tile → aPivot (vec3) + aBuild (vec4); grow → aGrow (vec3); pop → aPop (vec2); draw → aT (float).
 * On an InstancedMesh, aGrow / aPop can be InstancedBufferAttributes (one value per instance).
 * Chains any onBeforeCompile already set on the material.
 */
export function animate<M extends THREE.Material>(material: M, kind: Kind): M {
  const before = material.onBeforeCompile.bind(material);
  const key = material.customProgramCacheKey.bind(material);
  material.onBeforeCompile = (shader, renderer) => {
    before(shader, renderer);
    shader.uniforms.uTime = uTime;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\n${HEAD[kind]}`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>\n${BEGIN[kind]}`);
    if (kind === "tile") {
      shader.vertexShader = shader.vertexShader.replace(
        "#include <beginnormal_vertex>",
        "#include <beginnormal_vertex>\nobjectNormal = bRotY(aBuild.z * (1. - bEase())) * objectNormal;",
      );
    }
    if (kind === "draw") {
      shader.uniforms.uDraw = uDraw;
      shader.uniforms.uPulse = uPulse;
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          "#include <common>\nuniform float uDraw;\nuniform float uPulse;\nvarying float vT;",
        )
        .replace(
          "#include <color_fragment>",
          `#include <color_fragment>
          if (vT > uDraw) discard;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1., .86, .84), smoothstep(.035, 0., abs(vT - uPulse)) * .9);`,
        );
    }
  };
  material.customProgramCacheKey = () => `sail-${kind}-${key()}`;
  return material;
}

/** A depth material that moves like the visible one, so shadows follow the construction. */
export function depthFor(kind: Kind, alphaMap?: THREE.Texture) {
  return animate(new THREE.MeshDepthMaterial(alphaMap ? { alphaMap, alphaTest: 0.5 } : {}), kind);
}

/* ---------- Small helpers ---------- */

/** A seeded random generator (mulberry32), so the scene is the same on every visit */
export function random(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
export const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, t: number) => {
  const x = clamp01((t - a) / (b - a));
  return x * x * (3 - 2 * x);
};
/** Day colour → night colour */
export const mixColor = (day: string, night: string, k: number, out = new THREE.Color()) =>
  out.set(day).lerp(new THREE.Color(night), k);

/** Collects triangles (with extra per-vertex attributes), then makes a BufferGeometry. */
export class Builder {
  pos: number[] = [];
  nor: number[] = [];
  uv: number[] = [];
  extra: Record<string, { size: number; data: number[] }> = {};
  constructor(attrs: Record<string, number> = {}) {
    for (const [k, size] of Object.entries(attrs)) this.extra[k] = { size, data: [] };
  }
  vertex(p: THREE.Vector3, n: THREE.Vector3, attrs: Record<string, number[]> = {}, uv: [number, number] = [0, 0]) {
    this.pos.push(p.x, p.y, p.z);
    this.nor.push(n.x, n.y, n.z);
    this.uv.push(uv[0], uv[1]);
    for (const [k, v] of Object.entries(attrs)) this.extra[k].data.push(...v);
  }
  /** A quad A0 B0 / A1 B1 (A1 above A0), wound to face n, with optional UVs in the same order */
  quad(
    A0: THREE.Vector3,
    B0: THREE.Vector3,
    A1: THREE.Vector3,
    B1: THREE.Vector3,
    n: THREE.Vector3,
    attrsA: Record<string, number[]> = {},
    attrsB: Record<string, number[]> = attrsA,
    uvs?: [number, number][],
  ) {
    const cross = new THREE.Vector3().subVectors(B0, A0).cross(new THREE.Vector3().subVectors(A1, A0));
    const order = cross.dot(n) < 0 ? [0, 2, 1] : [0, 1, 2];
    const tri = (idx: number[]) => {
      for (const o of order) {
        const i = idx[o];
        this.vertex([A0, B0, A1, B1][i], n, [attrsA, attrsB, attrsA, attrsB][i], uvs?.[i]);
      }
    };
    tri([0, 1, 2]);
    tri([2, 1, 3]);
  }
  /** A vertical quad from a to b (x, z), with bottom and top heights at each end, facing n */
  wall(
    a: THREE.Vector2,
    b: THREE.Vector2,
    aBot: number,
    aTop: number,
    bBot: number,
    bTop: number,
    n: THREE.Vector3,
    attrsA: Record<string, number[]> = {},
    attrsB: Record<string, number[]> = attrsA,
    uvs?: [number, number][],
  ) {
    this.quad(
      new THREE.Vector3(a.x, aBot, a.y),
      new THREE.Vector3(b.x, bBot, b.y),
      new THREE.Vector3(a.x, aTop, a.y),
      new THREE.Vector3(b.x, bTop, b.y),
      n,
      attrsA,
      attrsB,
      uvs,
    );
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(this.uv, 2));
    for (const [k, { size, data }] of Object.entries(this.extra))
      g.setAttribute(k, new THREE.Float32BufferAttribute(data, size));
    return g;
  }
}

export function canvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d")!] as const;
}

export function texture(c: HTMLCanvasElement, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** Gives a geometry a single vertex colour (for merged, vertex-coloured models) */
export function tint(g: THREE.BufferGeometry, hex: string) {
  const c = new THREE.Color(hex);
  const n = g.getAttribute("position").count;
  const data = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) data.set([c.r, c.g, c.b], i * 3);
  g.setAttribute("color", new THREE.BufferAttribute(data, 3));
  return g;
}

/** Disposes every geometry and material (and custom depth material) under an object */
export function disposeTree(root: THREE.Object3D) {
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    m.geometry?.dispose();
    const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
    mats.forEach((x) => x.dispose());
    (m.customDepthMaterial as THREE.Material | undefined)?.dispose();
  });
}
