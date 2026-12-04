/*
 * The plan and the shape of the Rolex Learning Center (EPFL, SANAA 2007–2010).
 *
 * Sources: the EPFL library floor plan (patios, entrances, rooms) and INGPHI's project page
 * (covered surface about 165 x 130 m, a 60 cm concrete shell, a steel and timber roof that
 * follows the shell, poured on 1,400 CNC-cut 2.5 x 2.5 m forms). Heights of the hills are
 * estimated from photographs.
 *
 * Scene axes: x runs east → west (west is +x), z runs south → north (north is +z), y is up, in metres.
 * The camera starts north of the building looking south, towards the lake and the Alps.
 * Plan coordinates (u, v): u from the west edge (0) to the east edge (1), v from the north edge (0)
 * to the south edge (1), as on the EPFL plan with north at the top.
 */
import * as THREE from "three";

export const L = 166; // west–east
export const D = 125; // north–south
export const STOREY = 4.3; // floor top to roof top
export const ROOF_T = 0.5; // roof build-up
export const FLOOR_T = 0.6; // the 60 cm shell
export const PLINTH = 0.3; // floor top where the shell sits on the ground
export const GLASS_IN = 0.5; // glass set back from the slab edge

/** Plan (u, v) → scene (x, z) */
export const toScene = (u: number, v: number) => ({ x: (0.5 - u) * L, z: (0.5 - v) * D });
/** Scene (x, z) → plan (u, v) */
export const toPlan = (x: number, z: number) => ({ u: 0.5 - x / L, v: 0.5 - z / D });
/** UV for plan-sized textures: canvas x = u, canvas y = v (north at the top of the canvas) */
export const planUV = (x: number, z: number): [number, number] => {
  const { u, v } = toPlan(x, z);
  return [u, 1 - v];
};

// Where the shell lifts off the ground: (u, v, spread u, spread v, height in m).
// The three entrances are reached by walking under these arches.
const BUMPS: [number, number, number, number, number][] = [
  [0.4, 0.04, 0.19, 0.24, 6.2], // north arch, towards Entrée Nord
  [0.06, 0.58, 0.11, 0.16, 4.6], // west arch, towards Entrée Ouest
  [0.92, 0.38, 0.09, 0.15, 4.0], // east arch, towards Entrée Est
  [0.52, 0.8, 0.15, 0.15, 3.4], // a hill inside, in the south (the terraced slopes)
];

/** Height of the shell's underside lift above the ground at (x, z) */
export function lift(x: number, z: number) {
  const { u, v } = toPlan(x, z);
  let h = 0;
  for (const [cu, cv, su, sv, a] of BUMPS) h += a * Math.exp(-(((u - cu) / su) ** 2 + ((v - cv) / sv) ** 2));
  return h;
}
export const floorY = (x: number, z: number) => PLINTH + lift(x, z);
export const underY = (x: number, z: number) => floorY(x, z) - FLOOR_T;
export const roofY = (x: number, z: number) => floorY(x, z) + STOREY;
export const ceilY = (x: number, z: number) => roofY(x, z) - ROOF_T;

/** Normal of the surface y = f(x, z), from its slope */
export function normalOf(
  f: (x: number, z: number) => number,
  x: number,
  z: number,
  down = false,
  out = new THREE.Vector3(),
) {
  const e = 0.05;
  const fx = (f(x + e, z) - f(x - e, z)) / (2 * e);
  const fz = (f(x, z + e) - f(x, z - e)) / (2 * e);
  out.set(-fx, 1, -fz).normalize();
  if (down) out.negate();
  return out;
}

/* ---------- Patios ---------- */

export interface Patio {
  name: string;
  x: number;
  z: number;
  /** Semi-axes in metres, and the rotation of the first axis (radians, from +x towards +z) */
  a: number;
  b: number;
  rot: number;
  /** Pinches the middle (a peanut shape) */
  pinch: number;
  /** Phases of the small wobble that keeps the outline hand-drawn */
  p1: number;
  p2: number;
}

// Measured on the EPFL library plan: [u, v, semi-axis a, semi-axis b (m), rotation (deg), pinch]
const PATIO_PLAN: [string, number, number, number, number, number, number][] = [
  ["North-west", 0.221, 0.215, 11.2, 14.3, -20, 0],
  ["North-west, small", 0.171, 0.324, 3.9, 3.9, 0, 0],
  ["Entrée Nord", 0.407, 0.408, 21.0, 13.8, -8, 0],
  ["North", 0.637, 0.196, 9.5, 8.4, 10, 0],
  ["Entrée Est", 0.702, 0.434, 14.0, 11.0, -18, 0],
  ["Entrée Ouest", 0.238, 0.612, 12.6, 8.9, 12, 0],
  ["Centre", 0.562, 0.626, 5.2, 5.0, 0, 0],
  ["South-east", 0.836, 0.78, 19.5, 20.5, 0, 0],
  ["South-west", 0.302, 0.866, 7.6, 10.6, 8, 0],
  ["South", 0.536, 0.872, 14.4, 7.0, 0, 0.3],
  ["North-east, small", 0.844, 0.17, 4.2, 4.2, 0, 0],
  ["East, small", 0.861, 0.382, 3.5, 3.5, 0, 0],
  ["North, small", 0.481, 0.098, 4.3, 4.3, 0, 0],
];

export const PATIOS: Patio[] = PATIO_PLAN.map(([name, u, v, a, b, rot, pinch], i) => ({
  name,
  ...toScene(u, v),
  a,
  b,
  rot: (rot * Math.PI) / 180,
  pinch,
  p1: i * 1.7 + 0.4,
  p2: i * 2.3 + 1.1,
}));

/** Distance from the patio centre to its edge, at angle t (from +x towards +z) */
export function patioRadius(p: Patio, t: number) {
  const s = t - p.rot;
  const r = 1 / Math.sqrt((Math.cos(s) / p.a) ** 2 + (Math.sin(s) / p.b) ** 2);
  return r * (1 - p.pinch * Math.sin(s) ** 2) * (1 + 0.035 * Math.sin(3 * t + p.p1) + 0.02 * Math.sin(5 * t + p.p2));
}

/** A point on the patio's edge at angle t, pushed out by `grow` metres */
export function patioPoint(p: Patio, t: number, grow = 0) {
  const r = patioRadius(p, t) + grow;
  return new THREE.Vector2(p.x + r * Math.cos(t), p.z + r * Math.sin(t));
}

/** Is (x, z) inside a patio (grown by pad metres)? Returns the patio, or null. */
export function patioAt(x: number, z: number, pad = 0): Patio | null {
  for (const p of PATIOS) {
    const t = Math.atan2(z - p.z, x - p.x);
    if (Math.hypot(x - p.x, z - p.z) < patioRadius(p, t) + pad) return p;
  }
  return null;
}

/** Is (x, z) under the roof (inside the outline and not in a patio)? */
export const underRoof = (x: number, z: number, pad = 0) =>
  Math.abs(x) < L / 2 - pad && Math.abs(z) < D / 2 - pad && !patioAt(x, z, pad);

/* ---------- The roof ---------- */

/** The 2.5 m grid: the CNC-cut forms the shell was poured on, and the panels of the metal roof */
export const PANEL = 2.5;

/** How high the roof rises (m) when it opens to "look inside", for the opening t (0..1) */
export const roofLift = (t: number) => 8 * (1 - (1 - Math.min(1, Math.max(0, t))) ** 3);

export interface Rooflight {
  x: number;
  z: number;
  /** Footprint in metres: w along x, d along z. The glazed slope faces north. */
  w: number;
  d: number;
}

// The groups of small hooded rooflights, read from the aerial photograph (taken from the north):
// [u, v of the first spot, spots along u, rows, step along u (m), step along v (m), shift along u per row (m),
//  boxes per spot (1, or 2 side by side)]
const ROOFLIGHT_PLAN: [number, number, number, number, number, number, number, number][] = [
  [0.81, 0.33, 2, 1, 7, 0, 0, 2], // east: pairs in two rows
  [0.8, 0.262, 3, 1, 8, 0, 0, 2],
  [0.3, 0.145, 8, 1, 2.9, 0, 0, 1], // north: a row of eight above the north arch
  [0.129, 0.33, 2, 4, -5.2, -6.5, -2.4, 1], // west: two staggered columns of four
  [0.39, 0.93, 3, 2, 2.6, 2.4, 0, 1], // south: a small cluster
  [0.78, 0.955, 5, 1, 2.6, 0, 0, 1], // south-east: a row along the edge
  [0.16, 0.72, 4, 1, 2.6, 0, 0, 1], // south-west: a row of four
];

export const ROOFLIGHTS: Rooflight[] = ROOFLIGHT_PLAN.flatMap(([u, v, nu, nv, su, sv, shift, per]) => {
  const out: Rooflight[] = [];
  for (let r = 0; r < nv; r++) {
    for (let i = 0; i < nu; i++) {
      const { x, z } = toScene(u + (i * su + r * shift) / L, v + (r * sv) / D);
      const boxes =
        per === 2 ? [-0.85, 0.85].map((o) => ({ x: x + o, z, w: 1.4, d: 1.1 })) : [{ x, z, w: 1.6, d: 1.2 }];
      for (const b of boxes) if (underRoof(b.x, b.z, 2.5)) out.push(b);
    }
  }
  return out;
});

/* ---------- Named places, from the EPFL plan ---------- */

export interface Place {
  id: string;
  label: string;
  /** One line about it, for hotspots */
  note: string;
  x: number;
  z: number;
}

const PLACE_PLAN: [string, string, string, number, number][] = [
  ["nord", "Entrée Nord", "The north entrance, under the north arch.", 0.333, 0.467],
  ["ouest", "Entrée Ouest", "The west entrance, under the west arch.", 0.28, 0.59],
  ["est", "Entrée Est", "The east entrance, under the east arch.", 0.736, 0.371],
  ["accueil", "Accueil EPFL", "EPFL's welcome desk for visitors.", 0.43, 0.592],
  ["library", "Library", "The EPFL library: open stacks and silent reading spaces on the slopes.", 0.464, 0.179],
  ["collections", "Science collections", "Mathematics, sciences and techniques collections.", 0.899, 0.067],
  ["forum", "Forum Rolex", "An auditorium for lectures and events.", 0.097, 0.86],
  ["klee", "Le Klee", "A restaurant, in a pavilion of its own.", 0.371, 0.737],
  ["bubbles", "Work bubbles", "Glass pods for group work.", 0.886, 0.564],
];

export const PLACES: Place[] = PLACE_PLAN.map(([id, label, note, u, v]) => ({ id, label, note, ...toScene(u, v) }));
