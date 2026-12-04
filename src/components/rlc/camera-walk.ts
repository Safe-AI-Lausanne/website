/*
 * Walking round the site at eye level: where someone can stand (on the ground, or on the
 * Rolex Learning Center's sloping floor), what a click or a tap points at, the places to go to,
 * and the plan (a small north-up map) that shows where you are.
 *
 * Scene metres: x grows to the WEST, z grows to the NORTH, y up. On the plan, east is to the
 * right and north is up, so a point (x, z) is drawn at (-x, -z).
 */
import * as THREE from "three";
import { AREAS, CAMPUS_BLOCKS, HOUSES, insidePolygon, M1_STATIONS, ROADS } from "./campus-data";
import { onLetters, STREET_VIEW } from "./landmarks";
import { D, floorY, L, PATIOS, patioAt, patioPoint, PLACES, roofY } from "./plan";
import { shoreZ } from "./site-layout";

/** Eye height above the ground or the floor */
export const EYE = 1.65;
/** How far you can walk from the building, east–west and north */
export const WALK_X = 650;
export const WALK_N = 650;
/** Highest step up or down in one stride (the shell's edge, a kerb) */
const STEP = 0.8;

const BOXES = CAMPUS_BLOCKS.map((b) => {
  const xs = b.outline.map((p) => p[0]);
  const zs = b.outline.map((p) => p[1]);
  return [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
});

/** The campus building at (x, z), if any */
function blockAt(x: number, z: number) {
  for (let i = 0; i < CAMPUS_BLOCKS.length; i++) {
    const [x0, x1, z0, z1] = BOXES[i];
    if (x < x0 || x > x1 || z < z0 || z > z1) continue;
    if (insidePolygon(CAMPUS_BLOCKS[i].outline, x, z)) return CAMPUS_BLOCKS[i];
  }
  return null;
}

/** The house at (x, z), if any */
function houseAt(x: number, z: number) {
  for (const h of HOUSES) {
    const dx = x - h.x;
    const dz = z - h.z;
    if (Math.abs(dx) > h.w + h.d || Math.abs(dz) > h.w + h.d) continue;
    const c = Math.cos(h.angle);
    const s = Math.sin(h.angle);
    if (Math.abs(dx * c + dz * s) < h.w / 2 && Math.abs(-dx * s + dz * c) < h.d / 2) return h;
  }
  return null;
}

const inBuilding = (x: number, z: number) => Math.abs(x) < L / 2 && Math.abs(z) < D / 2;

/**
 * Height of the ground or floor someone would stand on at (x, z), or null where nobody can stand:
 * inside a campus building or a house, in the patios (glass-walled courtyards), in the lake, by
 * the letters, or beyond the edge of the site. Inside the Rolex Learning Center you walk on its floor.
 */
export function standY(x: number, z: number): number | null {
  if (Math.abs(x) > WALK_X || z > WALK_N || z < shoreZ(x) + 6) return null;
  if (inBuilding(x, z)) return patioAt(x, z, 0.6) ? null : floorY(x, z);
  if (onLetters(x, z)) return null;
  if (blockAt(x, z) || houseAt(x, z)) return null;
  return 0;
}

/** Can someone step from height y0 to (x, z)? Returns the new height, or null. */
export function stepTo(y0: number, x: number, z: number) {
  const y = standY(x, z);
  return y !== null && Math.abs(y - y0) <= STEP ? y : null;
}

/** The nearest point to (x, z) where someone can stand (searching outwards in rings), or null */
export function nearestStand(x: number, z: number, max = 60): [number, number] | null {
  if (standY(x, z) !== null) return [x, z];
  for (let r = 2; r <= max; r += 2) {
    const n = Math.max(8, Math.round(r * 1.5));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const px = x + r * Math.cos(a);
      const pz = z + r * Math.sin(a);
      if (standY(px, pz) !== null) return [px, pz];
    }
  }
  return null;
}

/** Height of whatever a ray would hit at (x, z): roof (when closed) or floor, a building, a house, or the ground */
function surfaceY(x: number, z: number, roofClosed: boolean) {
  if (inBuilding(x, z)) {
    if (patioAt(x, z)) return 0;
    return roofClosed ? roofY(x, z) : floorY(x, z);
  }
  const b = blockAt(x, z);
  if (b) return b.h;
  const h = houseAt(x, z);
  if (h) return h.h + 2;
  return 0;
}

const p = new THREE.Vector3();

/**
 * Where a ray first meets the site (a march along it, fine near the eye and coarser far away).
 * Returns the point to walk to: where the ray lands if someone can stand there, else the last
 * standable point before it. Null when it points at the sky or too far.
 */
export function pickWalk(ray: THREE.Ray, roofClosed: boolean, maxDist = 900): [number, number] | null {
  let last: [number, number] | null = null;
  for (let t = 0.5; t < maxDist; t += Math.max(0.25, t * 0.012)) {
    ray.at(t, p);
    if (p.y < -1) break;
    const y = surfaceY(p.x, p.z, roofClosed);
    if (p.y <= y + 0.05) {
      if (standY(p.x, p.z) !== null) return [p.x, p.z];
      return last ?? nearestStand(p.x, p.z, 40);
    }
    if (standY(p.x, p.z) !== null) last = [p.x, p.z];
  }
  return null;
}

/** Is the view blocked at (x, z) (a building, a house, the letters)? The lake and the edge of the site are open views */
function blocked(x: number, z: number) {
  if (Math.abs(x) > WALK_X || z > WALK_N || z < shoreZ(x) + 6) return false;
  return standY(x, z) === null;
}

/** How far the view is clear from (x, z) along yaw, in metres (up to max) */
function clearAhead(x: number, z: number, yaw: number, max = 40) {
  const sx = Math.sin(yaw);
  const sz = Math.cos(yaw);
  for (let d = 3; d <= max; d += 3) if (blocked(x + sx * d, z + sz * d)) return d;
  return max;
}

/**
 * A direction to face from (x, z): yaw itself if the view that way is open, else the most open
 * of the directions turning away from it, nearest first (so a drop by a wall does not face the wall).
 */
export function openYaw(x: number, z: number, yaw: number) {
  if (clearAhead(x, z, yaw) >= 30) return yaw;
  let best = yaw;
  let far = -1;
  for (let i = 1; i <= 8; i++)
    for (const s of [1, -1]) {
      const y = yaw + (s * i * Math.PI) / 8;
      const d = clearAhead(x, z, y);
      if (d >= 30) return y;
      if (d > far) {
        far = d;
        best = y;
      }
    }
  return best;
}

/* ---------- Places to go to ---------- */

export interface Destination {
  id: string;
  label: string;
  /** Where it is, to group the list: outside the building, inside it, or elsewhere on the campus */
  group: "Outside" | "Inside the building" | "Around the campus";
  /** Where to stand, and the point to look at */
  eye: [number, number];
  look: [number, number, number];
}

function spot(
  group: Destination["group"],
  id: string,
  label: string,
  x: number,
  z: number,
  look: [number, number, number],
): Destination {
  const at = nearestStand(x, z) ?? [STREET_VIEW.eye[0], STREET_VIEW.eye[2]];
  return { id, label, group, eye: at, look };
}

const place = (id: string) => PLACES.find((q) => q.id === id)!;
const stcc = CAMPUS_BLOCKS.find((b) => /swisstech convention/i.test(b.title ?? b.name)) ?? null;
const centroid = (o: [number, number][]) =>
  o.reduce((s, q) => [s[0] + q[0] / o.length, s[1] + q[1] / o.length], [0, 0]);

/** Built lazily: the searches above run once, the first time the walk needs them */
let destinations: Destination[] | null = null;
export function getDestinations(): Destination[] {
  if (destinations) return destinations;
  const lib = place("library");
  const forum = place("forum");
  const klee = place("klee");
  const station = M1_STATIONS[0];
  const list = [
    spot("Outside", "letters", "The EPFL letters", STREET_VIEW.eye[0], STREET_VIEW.eye[2], STREET_VIEW.look),
    spot("Outside", "esplanade", "The Esplanade", 193, 191, [0, 4, 0]),
    spot("Outside", "south", "South lawn", -10, -D / 2 - 40, [0, 3, 0]),
    spot("Outside", "lake", "Lake Geneva shore", 0, shoreZ(0) + 28, [0, 2, -3000]),
    spot("Inside the building", "library", "The library", lib.x + 10, lib.z - 8, [
      lib.x,
      floorY(lib.x, lib.z) + 1.4,
      lib.z,
    ]),
    spot("Inside the building", "forum", "Forum Rolex", forum.x - 14, forum.z + 10, [
      forum.x,
      floorY(forum.x, forum.z),
      forum.z,
    ]),
    spot("Inside the building", "klee", "Le Klee", klee.x + 12, klee.z + 6, [
      klee.x,
      floorY(klee.x, klee.z) + 2,
      klee.z,
    ]),
    spot("Around the campus", "metro", `M1 station ${station.name}`, station.x - 8, station.z - 14, [0, 4, 0]),
  ];
  if (stcc) {
    const [cx, cz] = centroid(stcc.outline);
    list.push(spot("Around the campus", "stcc", "SwissTech Convention Center", cx + 40, cz - 30, [cx, 12, cz]));
  }
  destinations = list;
  return list;
}

/* ---------- The plan: a small north-up map ---------- */

const f = (n: number) => (Math.round(n * 10) / 10).toString();
const poly = (o: [number, number][], close = true) =>
  o.map(([x, z], i) => `${i ? "L" : "M"}${f(-x)} ${f(-z)}`).join("") + (close ? "Z" : "");

export interface PlanMap {
  /** The whole walkable area, in plan units (metres): [u0, v0, width, height] */
  extent: [number, number, number, number];
  /** How much of it the plan shows at once (metres across) */
  window: number;
  lake: string;
  green: string;
  roads: string;
  paths: string;
  rail: string;
  squares: string;
  blocks: string;
  houses: string;
  building: string;
}

let planMap: PlanMap | null = null;
export function getPlanMap(): PlanMap {
  if (planMap) return planMap;
  const shore: [number, number][] = [];
  for (let x = WALK_X + 400; x >= -WALK_X - 400; x -= 20) shore.push([x, shoreZ(x)]);
  shore.push([-WALK_X - 400, -3000], [WALK_X + 400, -3000]);
  const ways = (kind: string) =>
    ROADS.filter((r) => r.kind === kind)
      .map((r) => poly(r.points, false))
      .join("");
  const houses = HOUSES.map((h) => {
    const c = Math.cos(h.angle);
    const s = Math.sin(h.angle);
    const corner = (a: number, b: number): [number, number] => [
      h.x + (a * h.w * c) / 2 - (b * h.d * s) / 2,
      h.z + (a * h.w * s) / 2 + (b * h.d * c) / 2,
    ];
    return poly([corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)]);
  }).join("");
  const rect: [number, number][] = [
    [L / 2, D / 2],
    [-L / 2, D / 2],
    [-L / 2, -D / 2],
    [L / 2, -D / 2],
  ];
  const patios = PATIOS.map((pt) => {
    const o: [number, number][] = [];
    for (let i = 0; i < 28; i++) {
      const q = patioPoint(pt, (i / 28) * Math.PI * 2);
      o.push([q.x, q.y]);
    }
    return poly(o);
  }).join("");
  planMap = {
    extent: [-WALK_X, -WALK_N, 2 * WALK_X, WALK_N - shoreZ(0) + 40],
    window: 560,
    lake: poly(shore),
    green: AREAS.filter((a) => a.kind === "lawn" || a.kind === "field" || a.kind === "sport" || a.wooded)
      .map((a) => poly(a.outline))
      .join(""),
    roads: ways("road"),
    paths: ways("path"),
    rail: ways("rail"),
    squares: ROADS.filter((r) => r.kind === "square")
      .map((r) => poly(r.points))
      .join(""),
    blocks: CAMPUS_BLOCKS.map((b) => poly(b.outline)).join(""),
    houses,
    building: poly(rect) + patios,
  };
  return planMap;
}
