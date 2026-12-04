/*
 * The layout of the projected network (neural.ts): where its nodes and edges lie on the Rolex
 * Learning Center, like projection mapping on the building's own surfaces.
 *
 * - Inputs: nodes along the roof's edge, above the glass facade (the facade's columns of light
 *   carry each input up to them).
 * - Hidden layers: rings of nodes on the roof, shrinking towards an output node near the middle.
 * - Edges join each node to the nearest nodes of the ring outside it. They follow the roof's
 *   curves (neural.ts cuts them into short pieces) and never cross a patio.
 * - The circuit: from the three entrances, ring by ring, to the output node.
 * - The facade: the glass round the outside, cut into 2.5 m panels like its mullions.
 */
import { random } from "./core";
import { ceilY, D, floorY, GLASS_IN, L, PANEL, roofY, underRoof } from "./plan";

export interface NetNode {
  x: number;
  /** Height of the node: on the roof (for the logo's nodes, 0: they are placed in the logo's plane) */
  y: number;
  z: number;
  layer: number;
  seed: number;
  circuit: boolean;
}

export interface NetLink {
  lo: NetNode;
  hi: NetNode;
  /** 0 edge, 1 circuit, 2 a ring's outline, 3 input (from the roof's edge) */
  kind: number;
}

/** The projection's nodes and lines lie this far above the roof */
export const LIFT = 0.45;
export const PERIMETER = 2 * (L + D);

/**
 * A point on the building's outline at arc length s, pulled in by `inset`, and the outward normal.
 * s runs as building.ts builds the facade: from the north-east corner westwards along the north side,
 * then south, east and north again.
 */
export function perimeterAt(s: number, inset = 0) {
  const P = PERIMETER;
  s = ((s % P) + P) % P;
  if (s < L) return { x: -L / 2 + s, z: D / 2 - inset, nx: 0, nz: 1 };
  if (s < L + D) return { x: L / 2 - inset, z: D / 2 - (s - L), nx: 1, nz: 0 };
  if (s < 2 * L + D) return { x: L / 2 - (s - L - D), z: -D / 2 + inset, nx: 0, nz: -1 };
  return { x: -L / 2 + inset, z: -D / 2 + (s - 2 * L - D), nx: -1, nz: 0 };
}

/** The three entrances (under the north, west and east arches), as arc lengths round the facade */
export const ENTRANCES = [99.6, 238.5, 534.5];

/** Metres round the facade from s to the nearest entrance, and which */
export function toEntrance(s: number): [number, number] {
  let best = Infinity;
  let which = 0;
  ENTRANCES.forEach((e, i) => {
    const d = Math.abs(s - e) % PERIMETER;
    const m = Math.min(d, PERIMETER - d);
    if (m < best) [best, which] = [m, i];
  });
  return [best, which];
}

/* The hidden layers: rings on the roof (fractions of its half-size), shrinking towards the output */
export const RINGS = [0.88, 0.71, 0.54, 0.37, 0.2];
const CX = 0;
const CZ = -3;
const HX = L / 2 - 7;
const HZ = D / 2 - 7;

/** The circuit, ring by ring: each node sits towards a blend (w) of the three entrances and listens to some
 *  nodes of the circuit in the ring outside it (from; in ring 1, the entrances' inputs) */
const CIRCUIT: { w: [number, number, number]; from: number[] }[][] = [
  [
    { w: [1, 0, 0], from: [0] },
    { w: [0, 1, 0], from: [1] },
    { w: [0, 0, 1], from: [2] },
  ],
  [
    { w: [0.6, 0.4, 0], from: [0, 1] },
    { w: [0, 0.4, 0.6], from: [1, 2] },
  ],
  [
    { w: [0.5, 0.4, 0.1], from: [0, 1] },
    { w: [0.1, 0.4, 0.5], from: [1] },
  ],
  [{ w: [0.35, 0.3, 0.35], from: [0, 1] }],
  [{ w: [0.35, 0.3, 0.35], from: [0] }],
];

const ringPoint = (k: number, t: number) => {
  const c = Math.cos(t);
  const s = Math.sin(t);
  return {
    x: CX + HX * RINGS[k] * Math.sign(c) * Math.abs(c) ** 0.5,
    z: CZ + HZ * RINGS[k] * Math.sign(s) * Math.abs(s) ** 0.5,
  };
};

/** Points round ring k, `step` metres apart */
function ringPath(k: number, step: number) {
  const N = 720;
  const pts = Array.from({ length: N + 1 }, (_, i) => ringPoint(k, (i / N) * Math.PI * 2));
  const out: { x: number; z: number }[] = [];
  let next = step / 2; // arc length of the next point
  let run = 0;
  for (let i = 1; i <= N; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    for (; next <= run + len; next += step) {
      const f = (next - run) / len;
      out.push({ x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f });
    }
    run += len;
  }
  return out;
}

/** Can a line of light run from a to b over the roof (not across a patio or off the edge)? */
export function clear(ax: number, az: number, bx: number, bz: number, pad = 0.6) {
  const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az)));
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    if (!underRoof(ax + (bx - ax) * t, az + (bz - az) * t, pad)) return false;
  }
  return true;
}

export function layoutNet(coarse: boolean, seed = 1337) {
  const rnd = random(seed);
  const node = (x: number, z: number, layer: number): NetNode => ({
    x,
    y: roofY(x, z) + LIFT,
    z,
    layer,
    seed: rnd() * 100,
    circuit: false,
  });

  /* Inputs along the roof's edge, then the rings */
  const layers: NetNode[][] = [];
  {
    const step = coarse ? 11 : 8;
    const n = Math.round(PERIMETER / step);
    const rim: NetNode[] = [];
    for (let i = 0; i < n; i++) {
      const p = perimeterAt(((i + 0.5) / n) * PERIMETER, 1.1);
      if (underRoof(p.x, p.z, 0.4)) rim.push(node(p.x, p.z, 0));
    }
    layers.push(rim);
  }
  RINGS.forEach((_, k) => {
    const pts = ringPath(k, (coarse ? 10 : 7) * (0.75 + 0.25 * RINGS[k]));
    layers.push(pts.filter((p) => underRoof(p.x, p.z, 1.6)).map((p) => node(p.x, p.z, k + 1)));
  });

  /** The k nodes of a layer nearest to (x, z) */
  const nearest = (layer: number, x: number, z: number, k: number) =>
    layers[layer]
      .map((n) => ({ n, d: (n.x - x) ** 2 + (n.z - z) ** 2 }))
      .sort((a, b) => a.d - b.d)
      .slice(0, k)
      .map((b) => b.n);

  /* Edges: each node listens to the nearest nodes of the ring outside it, where the light can run */
  const links: NetLink[] = [];
  const linked = new Map<string, NetLink>();
  const ids = new Map<NetNode, number>();
  layers.flat().forEach((n, i) => ids.set(n, i));
  const link = (lo: NetNode, hi: NetNode, kind: number) => {
    if (!ids.has(lo)) ids.set(lo, ids.size);
    if (!ids.has(hi)) ids.set(hi, ids.size);
    const key = `${ids.get(lo)}-${ids.get(hi)}`;
    const had = linked.get(key);
    if (had) {
      if (kind === 1) had.kind = 1;
      return;
    }
    const l = { lo, hi, kind };
    linked.set(key, l);
    links.push(l);
  };
  const reach = (a: NetNode, b: NetNode) => clear(a.x, a.z, b.x, b.z);
  for (let li = 1; li < layers.length; li++) {
    const want = coarse ? 2 : 3;
    for (const n of layers[li]) {
      let got = 0;
      for (const m of nearest(li - 1, n.x, n.z, want + 3)) {
        if (got >= want) break;
        if (!reach(m, n)) continue;
        link(m, n, li === 1 ? 3 : 0);
        got++;
      }
    }
  }

  /* The circuit: from the three entrances to the output */
  let output: NetNode = layers[layers.length - 1][0];
  {
    const ent = ENTRANCES.map((s) => perimeterAt(s));
    const inputs = ent.map((e) => nearest(0, e.x, e.z, 1)[0]);
    inputs.forEach((n) => (n.circuit = true));
    let below = inputs;
    CIRCUIT.forEach((spec, i) => {
      const layer = i + 1;
      const here: NetNode[] = [];
      for (const { w, from } of spec) {
        const x = CX + ent.reduce((s, p, k) => s + (p.x - CX) * w[k], 0) * RINGS[i];
        const z = CZ + ent.reduce((s, p, k) => s + (p.z - CZ) * w[k], 0) * RINGS[i];
        const options = nearest(layer, x, z, 8).filter((m) => !here.includes(m));
        const n = options.find((m) => from.every((f) => reach(below[f], m))) ?? options[0];
        n.circuit = true;
        here.push(n);
        for (const f of from) link(below[f], n, 1);
      }
      below = here;
    });
    output = below[0];
  }

  /* The outline of each ring: a thin rule on the roof, broken by the patios */
  const outlines: NetLink[] = [];
  RINGS.forEach((_, k) => {
    const pts = ringPath(k, coarse ? 4.5 : 3).map((p) => node(p.x, p.z, k + 1));
    pts.forEach((p, i) => {
      const q = pts[(i + 1) % pts.length];
      if (clear(p.x, p.z, q.x, q.z, 0.8)) outlines.push({ lo: p, hi: q, kind: 2 });
    });
  });

  return { layers, links, outlines, output, link, rnd };
}

/** The facade's panels (2.5 m, as its mullions), on the glass: ends a and b, arc lengths, bottom and top */
export function facadePanels() {
  const out: { ax: number; az: number; bx: number; bz: number; s0: number; s1: number }[] = [];
  const inset = GLASS_IN - 0.07;
  const corners = [0, L, L + D, 2 * L + D, PERIMETER];
  for (let side = 0; side < 4; side++) {
    for (let s = corners[side]; s < corners[side + 1] - 1e-6;) {
      const e = Math.min(corners[side + 1], (Math.floor(s / PANEL + 1e-6) + 1) * PANEL);
      const a = perimeterAt(s, inset);
      // the end of a side belongs to that side (perimeterAt would turn the corner)
      const b = e >= corners[side + 1] - 1e-6 ? perimeterAt(e - 1e-4, inset) : perimeterAt(e, inset);
      out.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, s0: s, s1: e });
      s = e;
    }
  }
  return out;
}

/** The glass between floor and ceiling at (x, z): bottom and top heights */
export const glassSpan = (x: number, z: number): [number, number] => [floorY(x, z) + 0.06, ceilY(x, z) - 0.2];
