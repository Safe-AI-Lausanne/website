/*
 * The layout of the site round the Rolex Learning Center, shared by the pieces of site.ts:
 * the lake shore, every way people walk or drive (the red path, the forecourt and the paths
 * of the aerial photo, plus the roads and paths of campus-data.ts), a placement mask (where
 * trees and lamps may stand), the lawn mounds and the height of the ground.
 *
 * Scene metres: x grows to the WEST, z grows to the NORTH, y up (see plan.ts).
 * campus-data.ts may be empty or full: everything here works from whatever it holds.
 */
import * as THREE from "three";
import { AREAS, CAMPUS_BLOCKS, HOUSES, insideBlock, ROADS } from "./campus-data";
import { canvas, smooth } from "./core";
import { fromLetters, lettersEllipse, STREET_VIEW } from "./landmarks";
import { D, L } from "./plan";

/** Size of the painted ground (far texture), centred on the building */
export const GROUND = 1600;
/** Size of the detailed ground texture round the building */
export const NEAR = 640;
/** Lake Geneva: where the shore runs (about), and the water level (the land is at 0) */
export const SHORE = -640;
export const WATER_Y = -0.7;

const SHORE_WAVES: [number, number, number][] = [
  [34, 310, 0.4],
  [17, 123, 1],
  [7, 51, 2],
];
/** z of the shoreline at x */
export const shoreZ = (x: number) => SHORE_WAVES.reduce((z, [a, w, p]) => z + a * Math.sin(x / w + p), SHORE);
export const SHORE_GLSL = /* glsl */ `float shoreZ(float x) { return ${SHORE.toFixed(1)}${SHORE_WAVES.map(
  ([a, w, p]) => ` + ${a.toFixed(1)} * sin(x / ${w.toFixed(1)} + ${p.toFixed(2)})`,
).join("")}; }`;
/** Height of the shore bank, from s = metres north of the shoreline (water line at s ≈ 3) */
export const bankY = (s: number) => -3.2 * smooth(9, -10, s);

/* ---------- Polylines with arc length ---------- */

export class Polyline {
  readonly pts: THREE.Vector2[];
  readonly cum: number[] = [0];
  readonly length: number;
  constructor(
    points: [number, number][],
    readonly closed = false,
  ) {
    this.pts = points.map(([x, z]) => new THREE.Vector2(x, z));
    if (closed && this.pts.length > 2) this.pts.push(this.pts[0].clone());
    if (this.pts.length === 1) this.pts.push(this.pts[0].clone());
    for (let i = 1; i < this.pts.length; i++) this.cum.push(this.cum[i - 1] + this.pts[i].distanceTo(this.pts[i - 1]));
    this.length = this.cum[this.cum.length - 1];
  }
  private seg(d: number) {
    const n = this.length;
    d = this.closed && n > 0 ? ((d % n) + n) % n : Math.min(Math.max(d, 0), n);
    let lo = 0;
    let hi = this.cum.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (this.cum[mid] <= d) lo = mid;
      else hi = mid;
    }
    return { i: lo, t: (d - this.cum[lo]) / (this.cum[hi] - this.cum[lo] || 1) };
  }
  /** The point at distance d along the line */
  at(d: number, out = new THREE.Vector2()) {
    const { i, t } = this.seg(d);
    return out.lerpVectors(this.pts[i], this.pts[i + 1], t);
  }
  /** The unit direction at distance d */
  dir(d: number, out = new THREE.Vector2()) {
    const { i } = this.seg(d);
    out.subVectors(this.pts[i + 1], this.pts[i]);
    return out.lengthSq() > 0 ? out.normalize() : out.set(0, 1);
  }
}

/* ---------- Painting in scene metres ---------- */

/** A canvas mapped onto the ground: canvas x follows scene x, canvas y follows scene z */
export class Painter {
  readonly c: HTMLCanvasElement;
  readonly g: CanvasRenderingContext2D;
  /** Pixels per metre */
  readonly k: number;
  constructor(
    readonly size: number,
    readonly extent: number,
  ) {
    [this.c, this.g] = canvas(size, size);
    this.k = size / extent;
  }
  px = (x: number) => (x / this.extent + 0.5) * this.size;
  pz = (z: number) => (z / this.extent + 0.5) * this.size;
  trace(pts: [number, number][], closed = false) {
    const g = this.g;
    g.beginPath();
    pts.forEach(([x, z], i) => (i ? g.lineTo(this.px(x), this.pz(z)) : g.moveTo(this.px(x), this.pz(z))));
    if (closed) g.closePath();
  }
  fill(pts: [number, number][], style: string | CanvasGradient | CanvasPattern) {
    this.trace(pts, true);
    this.g.fillStyle = style;
    this.g.fill();
  }
  stroke(
    pts: [number, number][],
    width: number,
    style: string | CanvasGradient | CanvasPattern,
    { closed = false, dash = [] as number[], cap = "round" as CanvasLineCap } = {},
  ) {
    const g = this.g;
    this.trace(pts, closed);
    g.strokeStyle = style;
    g.lineWidth = Math.max(width * this.k, 0.6);
    g.lineCap = cap;
    g.lineJoin = "round";
    g.setLineDash(dash.map((d) => d * this.k));
    g.stroke();
    g.setLineDash([]);
  }
  circle(x: number, z: number, r: number, style: string | CanvasGradient) {
    const g = this.g;
    g.beginPath();
    g.arc(this.px(x), this.pz(z), Math.max(r * this.k, 0.5), 0, Math.PI * 2);
    g.fillStyle = style;
    g.fill();
  }
  ellipse(x: number, z: number, rx: number, rz: number, rot: number, style: string | CanvasGradient) {
    const g = this.g;
    g.beginPath();
    g.ellipse(this.px(x), this.pz(z), Math.max(rx * this.k, 0.5), Math.max(rz * this.k, 0.5), rot, 0, Math.PI * 2);
    g.fillStyle = style;
    g.fill();
  }
  /** Is a circle of radius r (m) at (x, z) on the canvas at all? */
  visible(x: number, z: number, r: number) {
    const h = this.extent / 2 + r;
    return Math.abs(x) < h && Math.abs(z) < h;
  }
}

/* ---------- Ways ---------- */

export type WayKind = "road" | "path" | "square" | "rail" | "red" | "local" | "forecourt";
export interface Way {
  name: string;
  kind: WayKind;
  width: number;
  line: Polyline;
}

/**
 * The red path: from the Esplanade, between the ArtLab and the ME building, along the Noyerettes
 * footpath, past the EPFL letters and under the north arch to the main entrance
 */
const RED_CURVE = new THREE.CatmullRomCurve3(
  [
    [190, 0, 200],
    [180, 0, 165],
    [168, 0, 140],
    [158, 0, 116],
    [140, 0, 104],
    [110, 0, 99.5],
    [76, 0, 97],
    [64, 0, 89],
    [60, 0, 76],
    [50, 0, 67],
    [34, 0, 58],
    [24, 0, 44],
    [25, 0, 24],
  ].map(([x, y, z]) => new THREE.Vector3(x, y, z)),
);
export const RED_PATH = RED_CURVE.getSpacedPoints(240);

/** A rounded rectangle round the building, `out` metres from the facade */
export function aroundBuilding(out: number, r = 14, n = 6): [number, number][] {
  const hx = L / 2 + out - r;
  const hz = D / 2 + out - r;
  const pts: [number, number][] = [];
  for (const [cx, cz, a0] of [
    [hx, hz, 0],
    [-hx, hz, Math.PI / 2],
    [-hx, -hz, Math.PI],
    [hx, -hz, (3 * Math.PI) / 2],
  ])
    for (let i = 0; i <= n; i++) {
      const a = a0 + (i / n) * (Math.PI / 2);
      pts.push([cx + r * Math.cos(a), cz + r * Math.sin(a)]);
    }
  return pts;
}

const smoothLine = (pts: [number, number][], n = 60): [number, number][] =>
  new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z))).getSpacedPoints(n).map((p) => [p.x, p.z]);

/** The paths of the aerial photo round the building (tan, curving), the promenade and the lakeside path */
const LOCAL_PATHS: { name: string; width: number; pts: [number, number][] }[] = [
  // A curving path round the south and east sides
  {
    name: "South path",
    width: 3.2,
    pts: smoothLine([
      [L / 2 + 34, 38],
      [L / 2 + 30, -20],
      [L / 2 + 8, -D / 2 - 26],
      [20, -D / 2 - 36],
      [-50, -D / 2 - 30],
      [-L / 2 - 22, -D / 2 - 14],
      [-L / 2 - 34, -10],
      [-L / 2 - 21, 30],
      [-L / 2 - 5, 55],
      [-L / 2 - 1, 94],
    ]),
  },
  // A path from the east entrance out to the north-east
  {
    name: "East path",
    width: 3,
    pts: smoothLine([
      [-L / 2 - 2, 14],
      [-L / 2 - 26, 30],
      [-L / 2 - 70, 58],
      [-L / 2 - 110, 70],
    ]),
  },
  // From the west arch out to the west
  {
    name: "West path",
    width: 3,
    pts: smoothLine([
      [L / 2 + 2, -10],
      [L / 2 + 30, -20],
      [L / 2 + 60, -14],
      [L / 2 + 90, -4],
    ]),
  },
];

/* ---------- The placement mask ---------- */

const MASK = 1024;
/** Channels: R = hard (buildings, water, the building), G = paved (roads, paths, squares), B = keep trees off */
export interface Mask {
  hard(x: number, z: number): boolean;
  paved(x: number, z: number): boolean;
  treeFree(x: number, z: number): boolean;
}

/* ---------- The layout ---------- */

export interface Mound {
  x: number;
  z: number;
  r: number;
  h: number;
}

export interface Layout {
  ways: Way[];
  mask: Mask;
  mounds: Mound[];
  /** Ground height at (x, z): the lawn mounds and the lake shore bank */
  heightAt(x: number, z: number): number;
  /** The lawn round the EPFL letters, in the letters' own frame (centre and radii along u and w, see landmarks.ts) */
  lettersLawn: { u: number; w: number; ru: number; rw: number };
  /** The esplanade in front of the letters: a closed polygon */
  esplanade: [number, number][];
}

const MOUND_SPOTS: [number, number, number, number][] = [
  [-128, 100, 26, 1.8],
  [-156, 20, 30, 2.3],
  [-140, -66, 24, 1.6],
  [132, -100, 28, 2.0],
  [64, -112, 22, 1.4],
  [-44, -118, 26, 1.7],
  [150, 112, 22, 1.5],
  [-60, 150, 20, 1.2],
  [118, 46, 20, 1.3],
];

export function createLayout(): Layout {
  const ways: Way[] = [];
  ways.push({
    name: "Red path",
    kind: "red",
    width: 4,
    line: new Polyline(RED_PATH.map((p) => [p.x, p.z])),
  });
  ways.push({ name: "Forecourt", kind: "forecourt", width: 6, line: new Polyline(aroundBuilding(7), true) });
  for (const p of LOCAL_PATHS) ways.push({ name: p.name, kind: "local", width: p.width, line: new Polyline(p.pts) });
  // The lakeside path, through the park along the shore
  const lakeside: [number, number][] = [];
  for (let x = -GROUND / 2 + 20; x <= GROUND / 2 - 20; x += 12)
    lakeside.push([x, shoreZ(x) + 26 + 5 * Math.sin(x / 70) + 3 * Math.sin(x / 23)]);
  ways.push({ name: "Lakeside path", kind: "local", width: 3, line: new Polyline(lakeside) });
  for (const r of ROADS) {
    if (r.points.length < 2) continue;
    ways.push({ name: r.name, kind: r.kind, width: r.width || 4, line: new Polyline(r.points, r.kind === "square") });
  }

  // The letters' lawn, between the paths from the west arch, and the paved esplanade in front of it (to the west)
  const lettersLawn = { u: 1, w: -0.5, ru: 10, rw: 4.5 };
  const esplanade: [number, number][] = [
    fromLetters(-16, 6.5),
    fromLetters(18, 6.5),
    fromLetters(18, 40),
    fromLetters(-16, 40),
  ];

  /* The mask */
  const m = new Painter(MASK, GROUND);
  const g = m.g;
  g.fillStyle = "#000";
  g.fillRect(0, 0, MASK, MASK);
  g.globalCompositeOperation = "lighter";
  const R = "#ff0000";
  const G = "#00ff00";
  const B = "#0000ff";
  // The lake
  const lake: [number, number][] = [];
  for (let x = -GROUND / 2 - 10; x <= GROUND / 2 + 10; x += 10) lake.push([x, shoreZ(x) + 2]);
  lake.push([GROUND / 2 + 10, -GROUND], [-GROUND / 2 - 10, -GROUND]);
  m.fill(lake, R);
  m.fill(
    lake.map(([x, z], i) => [x, i < lake.length - 2 ? z + 14 : z]),
    B,
  );
  // The building and its forecourt
  m.fill(aroundBuilding(2, 4), R);
  m.fill(aroundBuilding(13, 16), B);
  // The letters, their lawn and the esplanade
  m.fill(lettersEllipse(0, 0, 7, 2.5), R);
  m.fill(lettersEllipse(lettersLawn.u, lettersLawn.w, lettersLawn.ru + 2, lettersLawn.rw + 3), B);
  m.fill(esplanade, G);
  m.fill(esplanade, B);
  // No trees between the street view and the west facade, so the letters stand against the building
  m.fill(
    [
      [STREET_VIEW.eye[0], STREET_VIEW.eye[2]],
      [L / 2, 12],
      [L / 2, -D / 2],
    ],
    B,
  );
  // Houses round the campus
  for (const h of HOUSES) {
    const c = Math.cos(h.angle);
    const sn = Math.sin(h.angle);
    const box = (m: number): [number, number][] =>
      [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ].map(([u, v]) => {
        const a = u * (h.w / 2 + m);
        const b = v * (h.d / 2 + m);
        return [h.x + a * c - b * sn, h.z + a * sn + b * c];
      });
    m.fill(box(1.5), R);
    m.fill(box(5), B);
  }
  // Campus buildings
  for (const b of CAMPUS_BLOCKS) {
    m.fill(b.outline, R);
    m.stroke(b.outline, 4, R, { closed: true });
    m.stroke(b.outline, 16, B, { closed: true });
    m.fill(b.outline, B);
  }
  // Areas that are not lawn
  for (const a of AREAS) {
    if (a.kind === "lawn" || a.kind === "field") continue;
    m.fill(a.outline, a.kind === "water" ? R : G);
    m.fill(a.outline, B);
    m.stroke(a.outline, 6, B, { closed: true });
  }
  // Ways
  for (const w of ways) {
    const pts = w.line.pts.map((p) => [p.x, p.y] as [number, number]);
    if (w.kind === "square") {
      m.fill(pts, G);
      m.fill(pts, B);
      continue;
    }
    if (w.kind === "rail") {
      m.stroke(pts, w.width + 2, R);
      m.stroke(pts, w.width + 8, B);
      continue;
    }
    m.stroke(pts, w.width, G, { closed: w.line.closed });
    m.stroke(pts, w.width + (w.kind === "road" ? 9 : 4.5), B, { closed: w.line.closed });
  }
  const data = g.getImageData(0, 0, MASK, MASK).data;
  const read = (x: number, z: number, ch: number) => {
    const px = Math.floor(m.px(x));
    const pz = Math.floor(m.pz(z));
    if (px < 0 || pz < 0 || px >= MASK || pz >= MASK) return z < shoreZ(x) + 2 && ch === 0 ? 255 : 0;
    return data[(pz * MASK + px) * 4 + ch];
  };
  const mask: Mask = {
    hard: (x, z) => read(x, z, 0) > 100 || insideBlock(x, z, 1),
    paved: (x, z) => read(x, z, 1) > 140,
    treeFree: (x, z) => read(x, z, 2) < 40 && read(x, z, 0) < 40 && !insideBlock(x, z, 5),
  };

  /* Lawn mounds, where they fit */
  const mounds: Mound[] = [];
  for (const [x, z, r, h] of MOUND_SPOTS) {
    let ok = true;
    for (let i = 0; i <= 24 && ok; i++) {
      const a = (i / 24) * Math.PI * 2;
      const rr = i === 24 ? 0 : r * 0.9;
      const px = x + rr * Math.cos(a);
      const pz = z + rr * Math.sin(a);
      if (mask.hard(px, pz) || mask.paved(px, pz)) ok = false;
    }
    if (ok) mounds.push({ x, z, r, h });
  }

  const heightAt = (x: number, z: number) => {
    let y = bankY(z - shoreZ(x));
    for (const md of mounds) {
      const q = ((x - md.x) ** 2 + (z - md.z) ** 2) / (md.r * md.r);
      if (q < 1) y += md.h * (1 - q) * (1 - q);
    }
    return y;
  };

  return { ways, mask, mounds, heightAt, lettersLawn, esplanade };
}
