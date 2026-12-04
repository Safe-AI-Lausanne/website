/*
 * Geometry helpers for the campus: footprints in the ground plane, routes measured along their
 * length (roads, the metro), and a builder for vertex-coloured solids that rise with the
 * construction clock (roofs, parapets, platforms, rails).
 *
 * Ground points are THREE.Vector2(x, z): .x is scene x (west), .y is scene z (north).
 */
import * as THREE from "three";
import { Builder } from "./core";

type V2 = THREE.Vector2;
const UP = new THREE.Vector3(0, 1, 0);
const DOWN = new THREE.Vector3(0, -1, 0);

/* ---------- Footprints ---------- */

/** Shoelace area in (x, z); negative once a footprint is cleaned (inside on the left of travel) */
export function signedArea(p: V2[]) {
  let a = 0;
  for (let i = 0; i < p.length; i++) {
    const q = p[(i + 1) % p.length];
    a += p[i].x * q.y - q.x * p[i].y;
  }
  return a / 2;
}

/**
 * Cleans a footprint: drops repeated points, the closing point and points on a straight line, and
 * orders it so the inside is on the left of travel (with y up), so each edge's outward normal is
 * on its right: see `outward`.
 */
export function cleanOutline(outline: [number, number][]): V2[] {
  let pts: V2[] = [];
  for (const [x, z] of outline) {
    const p = new THREE.Vector2(x, z);
    if (!pts.length || pts[pts.length - 1].distanceTo(p) > 0.05) pts.push(p);
  }
  while (pts.length > 2 && pts[0].distanceTo(pts[pts.length - 1]) < 0.05) pts.pop();
  // Points in a straight line add nothing
  pts = pts.filter((p, i) => {
    const a = pts[(i + pts.length - 1) % pts.length];
    const b = pts[(i + 1) % pts.length];
    const cross = (p.x - a.x) * (b.y - p.y) - (p.y - a.y) * (b.x - p.x);
    return Math.abs(cross) > 1e-3 * a.distanceTo(p) * p.distanceTo(b) + 1e-6;
  });
  if (signedArea(pts) > 0) pts.reverse();
  return pts;
}

/** Outward unit normal (x, z) of edge a → b of a cleaned footprint: the right of travel */
export const outward = (a: V2, b: V2, out = new THREE.Vector2()) => out.set(-(b.y - a.y), b.x - a.x).normalize();

/** The footprint grown outwards by d metres (shrunk if d < 0), with mitred corners */
export function offsetOutline(p: V2[], d: number): V2[] {
  const n1 = new THREE.Vector2();
  const n2 = new THREE.Vector2();
  return p.map((q, i) => {
    outward(p[(i + p.length - 1) % p.length], q, n1);
    outward(q, p[(i + 1) % p.length], n2);
    const k = Math.max(0.3, 1 + n1.dot(n2)); // limits the mitre at sharp corners
    return q.clone().addScaledVector(n1.add(n2), d / k);
  });
}

/** Is (x, z) inside the footprint? */
export function inside(p: V2[], x: number, z: number) {
  let c = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const a = p[i];
    const b = p[j];
    if (a.y > z !== b.y > z && x < ((b.x - a.x) * (z - a.y)) / (b.y - a.y) + a.x) c = !c;
  }
  return c;
}

/** Distance from (x, z) to the nearest edge of the footprint */
export function edgeDistance(p: V2[], x: number, z: number) {
  let best = Infinity;
  for (let i = 0; i < p.length; i++) {
    const a = p[i];
    const b = p[(i + 1) % p.length];
    const dx = b.x - a.x;
    const dz = b.y - a.y;
    const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.y) * dz) / (dx * dx + dz * dz || 1)));
    best = Math.min(best, Math.hypot(a.x + t * dx - x, a.y + t * dz - z));
  }
  return best;
}

/** Area centroid of the footprint */
export function centroid(p: V2[]) {
  let a = 0;
  let cx = 0;
  let cz = 0;
  for (let i = 0; i < p.length; i++) {
    const q = p[i];
    const r = p[(i + 1) % p.length];
    const k = q.x * r.y - r.x * q.y;
    a += k;
    cx += (q.x + r.x) * k;
    cz += (q.y + r.y) * k;
  }
  if (Math.abs(a) < 1e-6) return p.reduce((s, q) => s.add(q), new THREE.Vector2()).divideScalar(p.length);
  return new THREE.Vector2(cx / (3 * a), cz / (3 * a));
}

/**
 * The footprint's main axes: d along its length, n across, from the dominant direction of its
 * edges (so an L-shaped or rectangular block gets its grid), and its extents along each.
 */
export function axes(p: V2[]) {
  let cx = 0;
  let sx = 0;
  for (let i = 0; i < p.length; i++) {
    const a = p[i];
    const b = p[(i + 1) % p.length];
    const t = Math.atan2(b.y - a.y, b.x - a.x);
    const l = a.distanceTo(b);
    cx += l * Math.cos(4 * t);
    sx += l * Math.sin(4 * t);
  }
  const phi = Math.atan2(sx, cx) / 4;
  let d = new THREE.Vector2(Math.cos(phi), Math.sin(phi));
  let n = new THREE.Vector2(-d.y, d.x);
  const range = (v: V2) => {
    const s = p.map((q) => q.dot(v));
    return [Math.min(...s), Math.max(...s)];
  };
  let [s0, s1] = range(d);
  let [t0, t1] = range(n);
  if (t1 - t0 > s1 - s0) {
    [d, n] = [n, d.negate()];
    [s0, s1] = range(d);
    [t0, t1] = range(n);
  }
  return { d, n, s0, s1, t0, t1 };
}

/* ---------- Routes: polylines measured along their length ---------- */

const ta = new THREE.Vector2();
const tb = new THREE.Vector2();
const tt = new THREE.Vector2();

export class Route {
  readonly pts: V2[];
  readonly cum: number[] = [0];
  readonly length: number;
  constructor(points: [number, number][]) {
    this.pts = points.map(([x, z]) => new THREE.Vector2(x, z));
    for (let i = 1; i < this.pts.length; i++) this.cum.push(this.cum[i - 1] + this.pts[i].distanceTo(this.pts[i - 1]));
    this.length = this.cum[this.cum.length - 1];
  }
  /** The centre line at arc length s (clamped to the ends) */
  point(s: number, out = new THREE.Vector2()) {
    const c = this.cum;
    s = Math.min(this.length, Math.max(0, s));
    let lo = 0;
    let hi = c.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (c[mid] <= s) lo = mid;
      else hi = mid;
    }
    return out.lerpVectors(this.pts[lo], this.pts[hi], (s - c[lo]) / (c[hi] - c[lo] || 1));
  }
  /** Unit direction of travel at s, smoothed over a few metres so corners turn gently */
  tangent(s: number, out = new THREE.Vector2()) {
    const k = Math.min(4, this.length / 4);
    return out.subVectors(this.point(s + k, tb), this.point(s - k, ta)).normalize();
  }
  /** The point at s, moved sideways by off metres (to the right of travel when off > 0) */
  at(s: number, off = 0, out = new THREE.Vector2()) {
    const t = this.tangent(s, tt);
    this.point(s, out);
    return out.set(out.x - t.y * off, out.y + t.x * off);
  }
  /** Arc length of the point on the route nearest to (x, z) */
  nearest(x: number, z: number) {
    let best = Infinity;
    let at = 0;
    for (let i = 1; i < this.pts.length; i++) {
      const a = this.pts[i - 1];
      const b = this.pts[i];
      const dx = b.x - a.x;
      const dz = b.y - a.y;
      const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.y) * dz) / (dx * dx + dz * dz || 1)));
      const d = Math.hypot(a.x + t * dx - x, a.y + t * dz - z);
      if (d < best) {
        best = d;
        at = this.cum[i - 1] + t * (this.cum[i] - this.cum[i - 1]);
      }
    }
    return at;
  }
}

/* ---------- Vertex-coloured solids that grow with the construction ---------- */

const v3 = (p: V2, y: number) => new THREE.Vector3(p.x, y, p.y);

/**
 * Collects vertex-coloured triangles with the "grow" attribute (aGrow: start, duration, base) and a
 * night glow weight (aGlow, 0..1). Set the colour, glow and timing, then add shapes.
 */
export class Solid {
  readonly b = new Builder({ aGrow: 3, color: 3, aGlow: 1 });
  private a = { aGrow: [0, 1, -0.6], color: [1, 1, 1], aGlow: [0] };
  private c = new THREE.Color();

  grow(start: number, dur: number, base = -0.6) {
    this.a = { ...this.a, aGrow: [start, dur, base] };
    return this;
  }
  paint(color: THREE.ColorRepresentation, glow = 0) {
    this.c.set(color);
    this.a = { ...this.a, color: [this.c.r, this.c.g, this.c.b], aGlow: [glow] };
    return this;
  }
  /** A vertical quad from a to b with bottom and top heights at each end, facing n (x, z) */
  wall(a: V2, b: V2, aBot: number, aTop: number, bBot: number, bTop: number, n: V2) {
    this.b.wall(a, b, aBot, aTop, bBot, bTop, new THREE.Vector3(n.x, 0, n.y), this.a, this.a);
  }
  quad(A0: THREE.Vector3, B0: THREE.Vector3, A1: THREE.Vector3, B1: THREE.Vector3, n: THREE.Vector3) {
    this.b.quad(A0, B0, A1, B1, n, this.a, this.a);
  }
  /** A triangle facing n (its own normal if n is left out); per-vertex normals for smooth surfaces */
  tri(p: THREE.Vector3[], n?: THREE.Vector3 | THREE.Vector3[]) {
    const e1 = new THREE.Vector3().subVectors(p[1], p[0]);
    const e2 = new THREE.Vector3().subVectors(p[2], p[0]);
    const face = e1.cross(e2);
    const ns = Array.isArray(n) ? n : [0, 1, 2].map(() => n ?? face.clone().normalize());
    const mean = ns[0].clone().add(ns[1]).add(ns[2]);
    const order = face.dot(mean) < 0 ? [0, 2, 1] : [0, 1, 2];
    for (const i of order) this.b.vertex(p[i], ns[i], this.a);
  }
  /** A flat polygon at height y, facing up (or down) */
  cap(pts: V2[], y: number, down = false) {
    for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(pts, []))
      this.tri([v3(pts[i], y), v3(pts[j], y), v3(pts[k], y)], down ? DOWN : UP);
  }
  /** A box standing on (x, y0, z): w along the yaw direction, d across it, h high */
  box(x: number, z: number, y0: number, w: number, h: number, d: number, yaw = 0, bottom = false) {
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    const corner = (u: number, v: number) => new THREE.Vector2(x + c * u - s * v, z + s * u + c * v);
    const pts = [corner(-w / 2, -d / 2), corner(-w / 2, d / 2), corner(w / 2, d / 2), corner(w / 2, -d / 2)];
    if (signedArea(pts) > 0) pts.reverse();
    const n = new THREE.Vector2();
    for (let i = 0; i < 4; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % 4];
      this.wall(a, b, y0, y0 + h, y0, y0 + h, outward(a, b, n));
    }
    this.cap(pts, y0 + h);
    if (bottom) this.cap(pts, y0, true);
  }
  geometry() {
    return this.b.geometry();
  }
}
