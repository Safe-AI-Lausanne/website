/*
 * Life on the campus: the M1 metro (a two-car red-and-white train on a double track, with station
 * platforms) and cars on the roads, with headlights and tail lights at night.
 *
 * The track, platforms and canopies are static solids, added to the campus roof mesh (see
 * campus.ts) through `buildRail`. The trains and cars are instanced and moved every frame.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { canvas, random, smooth, T, texture, tint, type Ctx, type Frame } from "./core";
import { Route, Solid } from "./campus-kit";

/** Track centres either side of the metro line */
const TRACK = 1.75;
/** Length of one metro car, and the distance between the two car centres */
const CAR = 15;
const CAR_GAP = 15.4;

/* ---------- The track, the platforms ---------- */

const UP = new THREE.Vector3(0, 1, 0);

/**
 * A solid strip along a route between two sideways offsets (o0 < o1) and two heights. It is cut
 * only where the route turns (the offsets bend within 4 m of each corner), `step` metres apart there.
 */
function ribbon(
  k: Solid,
  r: Route,
  s0: number,
  s1: number,
  o0: number,
  o1: number,
  y0: number,
  y1: number,
  step: number,
  color: string,
  under?: [string, number],
) {
  const cuts = new Set([s0, s1]);
  for (const c of r.cum) for (let d = -4; d <= 4; d += Math.min(4, step)) if (c + d > s0 && c + d < s1) cuts.add(c + d);
  for (let c = s0 + 80; c < s1; c += 80) cuts.add(c);
  const ss = [...cuts].sort((a, b) => a - b).filter((c, i, a) => i === 0 || c - a[i - 1] > 0.2);
  const n = ss.length - 1;
  const at = (s: number, o: number) => r.at(s, o);
  const right = (s: number) => {
    const t = r.tangent(s);
    return new THREE.Vector2(-t.y, t.x);
  };
  const v = (p: THREE.Vector2, y: number) => new THREE.Vector3(p.x, y, p.y);
  for (let i = 0; i < n; i++) {
    k.paint(color);
    const sa = ss[i];
    const sb = ss[i + 1];
    const A0 = at(sa, o0);
    const A1 = at(sa, o1);
    const B0 = at(sb, o0);
    const B1 = at(sb, o1);
    const rm = right((sa + sb) / 2);
    k.quad(v(A0, y1), v(B0, y1), v(A1, y1), v(B1, y1), UP);
    k.wall(A0, B0, y0, y1, y0, y1, rm.clone().negate());
    k.wall(A1, B1, y0, y1, y0, y1, rm);
    if (i === 0) k.wall(A0, A1, y0, y1, y0, y1, r.tangent(sa).negate());
    if (i === n - 1) k.wall(B0, B1, y0, y1, y0, y1, r.tangent(sb));
    if (under) {
      k.paint(under[0], under[1]);
      k.quad(v(A0, y0), v(B0, y0), v(A1, y0), v(B1, y0), UP.clone().negate());
    }
  }
}

/** Where the stations are: squares named as stations, else the point nearest the RLC */
export function stationsOn(route: Route, hints: [number, number][]) {
  const at = hints.length ? hints.map(([x, z]) => route.nearest(x, z)) : [route.nearest(0, 0)];
  return at.filter((s) => s > 40 && s < route.length - 40).sort((a, b) => a - b);
}

/**
 * Adds the metro line to a solid: ballast and rails for two tracks, catenary masts, and side
 * platforms with canopies at the stations. `start(s)` gives the construction start at s.
 */
export function buildRail(k: Solid, route: Route, stations: number[], coarse: boolean, start: (s: number) => number) {
  const L = route.length;
  const step = coarse ? 14 : 6;
  const pieces = Math.max(1, Math.ceil(L / 60));
  for (let p = 0; p < pieces; p++) {
    const s0 = (L * p) / pieces;
    const s1 = (L * (p + 1)) / pieces;
    k.grow(start((s0 + s1) / 2), 0.7, -0.6);
    if (coarse) {
      ribbon(k, route, s0, s1, -TRACK - 1.5, TRACK + 1.5, 0, 0.2, step, "#a39d93");
      continue;
    }
    for (const c of [-TRACK, TRACK]) {
      ribbon(k, route, s0, s1, c - 1.5, c + 1.5, 0, 0.18, step, "#a39d93");
      for (const r of [-0.72, 0.72]) ribbon(k, route, s0, s1, c + r - 0.05, c + r + 0.05, 0.18, 0.32, step, "#8b8e92");
      ribbon(k, route, s0, s1, c - 0.03, c + 0.03, 5.45, 5.5, step, "#3d4043");
    }
    // Catenary masts with arms over both tracks
    k.paint("#8a8f94");
    for (let s = s0 + 25; s < s1; s += 50) {
      for (const side of [-1, 1]) {
        const base = route.at(s, side * (TRACK + 2.3));
        const t = route.tangent(s);
        const yaw = Math.atan2(t.y, t.x);
        k.box(base.x, base.y, 0, 0.24, 6.3, 0.24, yaw);
        const arm = route.at(s, side * (TRACK + 0.8));
        k.box(arm.x, arm.y, 5.6, 0.12, 0.16, 3.2, yaw);
      }
    }
  }
  for (const s of stations) {
    k.grow(start(s), 0.8, -0.6);
    for (const side of [-1, 1]) {
      const o = (a: number, b: number) => (side > 0 ? [a, b] : [-b, -a]) as [number, number];
      // Platform, with its yellow safety line
      ribbon(k, route, s - 26, s + 26, ...o(TRACK + 1.45, TRACK + 4.8), 0, 0.95, coarse ? 13 : 6.5, "#d9d7d1");
      if (!coarse) ribbon(k, route, s - 25.5, s + 25.5, ...o(TRACK + 1.7, TRACK + 1.95), 0.95, 0.97, 6.5, "#e9c648");
      // Canopy on posts; its underside glows at night
      ribbon(k, route, s - 18, s + 18, ...o(TRACK + 1.3, TRACK + 5.1), 4.1, 4.35, coarse ? 12 : 6, "#cfd2d4", [
        "#f4f1ea",
        1,
      ]);
      ribbon(k, route, s - 18.1, s + 18.1, ...o(TRACK + 1.15, TRACK + 1.3), 4.02, 4.42, coarse ? 12 : 6, "#d7141b");
      k.paint("#7d8287");
      for (let q = -15; q <= 15; q += 10) {
        const p = route.at(s + q, side * (TRACK + 4.3));
        const t = route.tangent(s + q);
        k.box(p.x, p.y, 0.95, 0.22, 3.1, 0.22, Math.atan2(t.y, t.x));
      }
    }
  }
}

/* ---------- The M1 train ---------- */

/** Livery: white body, red skirt and cab, dark window band; the glow map lights the windows */
function trainTextures(scale: number) {
  const W = Math.round(512 * scale);
  const H = Math.round(128 * scale);
  const [c, x] = canvas(W, H);
  const [gc, g] = canvas(W, H);
  g.fillStyle = "#000";
  g.fillRect(0, 0, W, H);
  const SX = W * 0.75;
  const mx = SX / CAR; // pixels per metre along the car
  const yOf = (m: number) => H - ((m - 0.5) / 3.1) * H; // height on the body (metres) → canvas y
  const band = (m0: number, m1: number) => [yOf(m1), yOf(m0) - yOf(m1)] as const;
  const RED = "#d5121b";
  x.fillStyle = "#f4f4f2";
  x.fillRect(0, 0, SX, H);
  const stripe = (m0: number, m1: number, color: string) => {
    x.fillStyle = color;
    x.fillRect(0, band(m0, m1)[0], SX, band(m0, m1)[1]);
  };
  stripe(0.5, 1.3, RED);
  stripe(3.12, 3.22, RED);
  stripe(3.45, 3.6, "#c5c8cb");
  const glass = (z0: number, z1: number, m0: number, m1: number, lit = "#f6f0e2") => {
    const [y, h] = band(m0, m1);
    x.fillStyle = "#283038";
    x.fillRect(z0 * mx, y, (z1 - z0) * mx, h);
    x.fillStyle = "rgba(160,190,210,0.25)";
    x.fillRect(z0 * mx, y, (z1 - z0) * mx, h * 0.3);
    g.fillStyle = lit;
    g.fillRect(z0 * mx, y, (z1 - z0) * mx, h);
  };
  // Windows, with doors at 3.2 m and 10.2 m from the articulation (z = 0 here)
  const doors = [3.2, 10.2];
  for (let z = 0.4; z < 13.6; z += 1.75) {
    if (doors.some((d) => z + 1.5 > d - 0.1 && z < d + 1.4)) continue;
    glass(z, z + 1.5, 1.85, 3.0);
  }
  for (const d of doors) {
    x.fillStyle = "#e3e4e2";
    x.fillRect(d * mx, band(0.55, 3.05)[0], 1.3 * mx, band(0.55, 3.05)[1]);
    x.fillStyle = "#9da1a5";
    x.fillRect((d + 0.64) * mx, band(0.55, 3.05)[0], Math.max(1, 0.04 * mx), band(0.55, 3.05)[1]);
    glass(d + 0.1, d + 0.6, 1.4, 2.95);
    glass(d + 0.7, d + 1.2, 1.4, 2.95);
  }
  glass(13.9, 15, 1.7, 3.3, "#3a342c"); // the cab's wrap-round windscreen
  x.fillStyle = RED;
  x.fillRect(13.9 * mx, band(0.5, 1.7)[0], 1.1 * mx, band(0.5, 1.7)[1]);
  // The front (u 0.75 – 0.875)
  const F0 = SX;
  const FW = W * 0.125;
  x.fillStyle = "#f4f4f2";
  x.fillRect(F0, 0, FW, H);
  x.fillStyle = RED;
  x.fillRect(F0, band(0.5, 1.75)[0], FW, band(0.5, 1.75)[1]);
  x.fillStyle = "#1e2329";
  x.fillRect(F0 + FW * 0.06, band(1.85, 3.35)[0], FW * 0.88, band(1.85, 3.35)[1]);
  g.fillStyle = "#3a342c";
  g.fillRect(F0 + FW * 0.06, band(1.85, 3.35)[0], FW * 0.88, band(1.85, 3.35)[1]);
  for (const [fx, col, glow] of [
    [0.08, "#fdfcf5", "#ffffff"],
    [0.78, "#fdfcf5", "#ffffff"],
    [0.24, "#b51018", "#ff2a1a"],
    [0.66, "#b51018", "#ff2a1a"],
  ] as const) {
    x.fillStyle = col;
    x.fillRect(F0 + FW * fx, band(1.05, 1.3)[0], FW * 0.14, band(1.05, 1.3)[1]);
    g.fillStyle = glow;
    g.fillRect(F0 + FW * fx, band(1.05, 1.3)[0], FW * 0.14, band(1.05, 1.3)[1]);
  }
  // Roof and the articulation end (u 0.875 – 1), with a dark patch for the bogies
  x.fillStyle = "#b9bdc1";
  x.fillRect(F0 + FW, 0, W - F0 - FW, H);
  x.fillStyle = "#24272a";
  x.fillRect(F0 + FW, H * 0.85, W - F0 - FW, H * 0.15);
  return { map: texture(c), glow: texture(gc) };
}

/** One metro car, cab at +z, articulation at -z, standing on y = 0 (the rail head) */
function carGeometry() {
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  const W2 = 1.325;
  const Y0 = 0.5;
  const Y1 = 3.6;
  const Z0 = -CAR / 2;
  const Z1 = CAR / 2;
  const ZT = Z1 - 0.45; // the cab leans back
  const sideU = (z: number) => ((z - Z0) / CAR) * 0.75;
  const quad = (p: number[][], n: number[], t: number[][]) => {
    for (const i of [0, 1, 2, 0, 2, 3]) {
      pos.push(...p[i]);
      nor.push(...n);
      uv.push(...t[i]);
    }
  };
  const fn = new THREE.Vector3(0, 0.45, Y1 - Y0).normalize().toArray();
  // Sides (counter-clockwise seen from outside)
  quad(
    [
      [W2, Y0, Z0],
      [W2, Y0, Z1],
      [W2, Y1, ZT],
      [W2, Y1, Z0],
    ],
    [1, 0, 0],
    [
      [0, 0],
      [0.75, 0],
      [sideU(ZT), 1],
      [0, 1],
    ],
  );
  quad(
    [
      [-W2, Y0, Z1],
      [-W2, Y0, Z0],
      [-W2, Y1, Z0],
      [-W2, Y1, ZT],
    ],
    [-1, 0, 0],
    [
      [0.75, 0],
      [0, 0],
      [0, 1],
      [sideU(ZT), 1],
    ],
  );
  // Front, leaning back
  quad(
    [
      [-W2, Y0, Z1],
      [W2, Y0, Z1],
      [W2, Y1, ZT],
      [-W2, Y1, ZT],
    ],
    [fn[0], fn[1], fn[2]],
    [
      [0.875, 0],
      [0.75, 0],
      [0.75, 1],
      [0.875, 1],
    ],
  );
  // Roof and the articulation end
  const roof: [number, number] = [0.94, 0.5];
  quad(
    [
      [-W2, Y1, Z0],
      [W2, Y1, Z0],
      [W2, Y1, ZT],
      [-W2, Y1, ZT],
    ],
    [0, 1, 0],
    [roof, roof, roof, roof],
  );
  quad(
    [
      [W2, Y0, Z0],
      [-W2, Y0, Z0],
      [-W2, Y1, Z0],
      [W2, Y1, Z0],
    ],
    [0, 0, -1],
    [roof, roof, roof, roof],
  );
  // Underframe and bogies, dark
  const dark: [number, number] = [0.94, 0.05];
  for (const s of [1, -1]) {
    const x = s * 1.1;
    const p =
      s > 0
        ? [
            [x, 0.05, Z0 + 0.6],
            [x, 0.05, Z1 - 0.6],
            [x, Y0, Z1 - 0.6],
            [x, Y0, Z0 + 0.6],
          ]
        : [
            [x, 0.05, Z1 - 0.6],
            [x, 0.05, Z0 + 0.6],
            [x, Y0, Z0 + 0.6],
            [x, Y0, Z1 - 0.6],
          ];
    quad(p, [s, 0, 0], [dark, dark, dark, dark]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  return g;
}

/** Position along a leg between stops, with gentle acceleration and braking (p, result in 0..1) */
function travel(p: number) {
  const a = 0.22;
  if (p < a) return (p * p) / (2 * a * (1 - a));
  if (p > 1 - a) return 1 - ((1 - p) * (1 - p)) / (2 * a * (1 - a));
  return (p - a / 2) / (1 - a);
}

/** A timetable from one end of the line to the other, stopping at the stations */
function timetable(length: number, stations: number[]) {
  const V = 13; // m/s
  const DWELL = 8;
  const stops = [0, ...stations, length];
  const legs: { s0: number; s1: number; t0: number; dur: number }[] = [];
  let t = 0;
  for (let i = 0; i < stops.length - 1; i++) {
    const dur = (stops[i + 1] - stops[i]) / V + 3.5;
    legs.push({ s0: stops[i], s1: stops[i + 1], t0: t, dur });
    t += dur + DWELL;
  }
  const total = t + 6;
  /** Distance travelled from the start of the line at time t (loops) */
  return {
    total,
    at(time: number) {
      const u = ((time % total) + total) % total;
      for (const l of legs) {
        if (u < l.t0) return l.s0;
        if (u <= l.t0 + l.dur) return l.s0 + (l.s1 - l.s0) * travel((u - l.t0) / l.dur);
      }
      return length + 100; // gone, until it comes round again
    },
  };
}

/* ---------- Cars ---------- */

const PAINT: [string, number][] = [
  ["#f2f2ef", 18],
  ["#b9bcc0", 13],
  ["#26282b", 12],
  ["#6c7176", 8],
  ["#c8202a", 12],
  ["#2a5fae", 10],
  ["#f0c330", 6],
  ["#3f8f4f", 5],
  ["#e57a2a", 6],
  ["#2a9aa0", 5],
  ["#1f3561", 5],
];

function carShapes() {
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, color: string) =>
    tint(new THREE.BoxGeometry(w, h, d).translate(x, y, z).toNonIndexed(), color);
  const body = mergeGeometries([
    box(1.86, 0.5, 4.0, 0, 0.25, 0, "#1c1e21"), // wheels and sills
    box(1.8, 0.62, 4.3, 0, 0.78, 0, "#ffffff"),
    box(1.62, 0.52, 2.3, 0, 1.35, -0.25, "#2a3038"), // glass house
    box(1.64, 0.07, 2.0, 0, 1.64, -0.3, "#ffffff"), // roof
  ]);
  const lights = mergeGeometries([
    box(0.32, 0.14, 0.06, 0.6, 0.86, 2.16, "#fff3dc"),
    box(0.32, 0.14, 0.06, -0.6, 0.86, 2.16, "#fff3dc"),
    box(0.3, 0.12, 0.06, 0.65, 0.92, -2.16, "#ff2414"),
    box(0.3, 0.12, 0.06, -0.65, 0.92, -2.16, "#ff2414"),
  ]);
  const beam = new THREE.PlaneGeometry(3.8, 12).rotateX(-Math.PI / 2).translate(0, 0.07, 2.2 + 6);
  return { body, lights, beam };
}

/** Light thrown on the road ahead: bright near the car, fading forwards and sideways */
function beamTexture() {
  const [c, x] = canvas(64, 128);
  x.save();
  x.scale(1, 2);
  const gr = x.createRadialGradient(32, 0, 2, 32, 0, 60);
  gr.addColorStop(0, "rgba(255,255,255,1)");
  gr.addColorStop(0.35, "rgba(255,255,255,0.45)");
  gr.addColorStop(1, "rgba(255,255,255,0)");
  x.fillStyle = gr;
  x.fillRect(0, 0, 64, 64);
  x.restore();
  return texture(c);
}

/* ---------- Putting it together ---------- */

export interface Traffic {
  object: THREE.Group;
  applyLook(night: number): void;
  update(frame: Frame): void;
}

export function createTraffic(ctx: Ctx, rails: Route[], stations: number[][], roads: Route[]): Traffic {
  const group = new THREE.Group();
  group.name = "traffic";
  const rnd = random(404);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const pos = new THREE.Vector3();
  const scl = new THREE.Vector3();
  const p2 = new THREE.Vector2();
  const t2 = new THREE.Vector2();
  const up = new THREE.Vector3(0, 1, 0);

  /* Trains: two cars each, one or two per direction on each line */
  const runs: { line: number; dir: 1 | -1; phase: number; table: ReturnType<typeof timetable> }[] = [];
  rails.forEach((r, line) => {
    const fwd = timetable(r.length, stations[line]);
    const back = timetable(
      r.length,
      stations[line].map((s) => r.length - s).sort((a, b) => a - b),
    );
    const per = ctx.coarse ? 1 : 2;
    for (let i = 0; i < per; i++) {
      runs.push({ line, dir: 1, phase: (fwd.total * i) / per + 3, table: fwd });
      runs.push({ line, dir: -1, phase: (back.total * (i + 0.5)) / per + 20, table: back });
    }
  });
  const trainTex = trainTextures(ctx.coarse ? 0.5 : 1);
  ctx.keep(trainTex.map);
  ctx.keep(trainTex.glow);
  const trainMat = new THREE.MeshStandardMaterial({
    map: trainTex.map,
    emissiveMap: trainTex.glow,
    emissive: "#ffffff",
    emissiveIntensity: 0,
    roughness: 0.35,
    metalness: 0.15,
  });
  const trains = new THREE.InstancedMesh(carGeometry(), trainMat, Math.max(1, runs.length * 2));
  trains.count = runs.length * 2;
  trains.castShadow = true;
  trains.receiveShadow = true;
  trains.frustumCulled = false;
  if (runs.length) group.add(trains);

  /* Cars: spread over the roads, more on the roads near the Rolex Learning Center */
  const lanes: { road: number; dir: 1 | -1; speed: number; cars: number[] }[] = [];
  const total = ctx.coarse ? 14 : 46;
  const weight = roads.map((r) => {
    const mid = r.point(r.length / 2);
    return r.length / (1 + (mid.length() / 450) ** 2);
  });
  const sum = weight.reduce((a, b) => a + b, 0) || 1;
  roads.forEach((r, i) => {
    const n = Math.max(1, Math.round((total * weight[i]) / sum));
    for (const dir of [1, -1] as const) {
      const k = dir > 0 ? Math.ceil(n / 2) : Math.floor(n / 2);
      if (!k) continue;
      const cars = Array.from({ length: k }, (_, j) => ((j + 0.3 + rnd() * 0.4) / k) * r.length);
      lanes.push({ road: i, dir, speed: 8.5 + rnd() * 4, cars });
    }
  });
  const count = lanes.reduce((a, l) => a + l.cars.length, 0);
  const shapes = carShapes();
  const carMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.35 });
  const cars = new THREE.InstancedMesh(shapes.body, carMat, Math.max(1, count));
  cars.count = count;
  const picks = PAINT.flatMap(([c, w]) => Array<string>(w).fill(c));
  const col = new THREE.Color();
  for (let i = 0; i < count; i++) cars.setColorAt(i, col.set(picks[Math.floor(rnd() * picks.length)]));
  cars.receiveShadow = true;
  cars.frustumCulled = false;
  const lightMat = new THREE.MeshBasicMaterial({ vertexColors: true });
  const lights = new THREE.InstancedMesh(shapes.lights, lightMat, Math.max(1, count));
  lights.count = count;
  lights.instanceMatrix = cars.instanceMatrix; // moves with the cars
  lights.frustumCulled = false;
  const beamMat = new THREE.MeshBasicMaterial({
    map: ctx.keep(beamTexture()),
    color: "#ffe2b0",
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    opacity: 0,
  });
  const beams = new THREE.InstancedMesh(shapes.beam, beamMat, Math.max(1, count));
  beams.count = count;
  beams.instanceMatrix = cars.instanceMatrix;
  beams.frustumCulled = false;
  beams.renderOrder = 2;
  if (count) group.add(cars, lights, beams);

  /** Places an instance along a route: s along it, sideways offset, facing the travel direction */
  function place(
    mesh: THREE.InstancedMesh,
    i: number,
    r: Route,
    s: number,
    off: number,
    dir: 1 | -1,
    y: number,
    k: number,
    flip = false,
  ) {
    r.at(s, off * dir, p2);
    r.tangent(s, t2).multiplyScalar(dir);
    q.setFromAxisAngle(up, Math.atan2(t2.x, t2.y) + (flip ? Math.PI : 0));
    pos.set(p2.x, y, p2.y);
    scl.setScalar(k > 0.001 ? 1 : 0);
    mesh.setMatrixAt(i, m.compose(pos, q, scl));
  }

  function move(time: number, build: number) {
    // Trains rise out of the ground once the building is complete, and sink into it at the line's ends
    const rise = smooth(T.done - 0.3, T.done + 0.9, build);
    runs.forEach((run, i) => {
      const r = rails[run.line];
      const u = run.table.at(time + run.phase);
      for (let c = 0; c < 2; c++) {
        const uc = u - c * CAR_GAP; // distance of this car's centre along the direction of travel
        const ends = smooth(0, 30, uc) * smooth(0, 30, r.length - uc);
        const k = Math.min(rise, ends);
        const s = run.dir > 0 ? uc : r.length - uc;
        place(trains, i * 2 + c, r, s, TRACK, run.dir, 0.32 - 4.5 * (1 - k), k, c === 1);
      }
    });
    trains.instanceMatrix.needsUpdate = true;
    let i = 0;
    for (const l of lanes) {
      const r = roads[l.road];
      for (const s0 of l.cars) {
        const u = (((s0 + time * l.speed) % r.length) + r.length) % r.length;
        const s = l.dir > 0 ? u : r.length - u;
        const pop = smooth(T.done - 0.2 + (i % 9) * 0.06, T.done + 0.5 + (i % 9) * 0.06, build);
        const k = Math.min(pop, smooth(0, 12, u) * smooth(0, 12, r.length - u));
        place(cars, i, r, s, 1.7, l.dir, -1.8 * (1 - k), k);
        i++;
      }
    }
    cars.instanceMatrix.needsUpdate = true;
  }
  move(0, ctx.reducedMotion ? 100 : 0);

  const c = new THREE.Color();
  return {
    object: group,
    applyLook(k) {
      trainMat.emissiveIntensity = 2.4 * k;
      trainMat.color.copy(c.set("#ffffff").lerp(new THREE.Color("#8c94a3"), k));
      carMat.color.copy(c.set("#ffffff").lerp(new THREE.Color("#7f8796"), k));
      lights.visible = k > 0.02;
      lightMat.color.setScalar(0.4 + 3.2 * k);
      beams.visible = k > 0.02;
      beamMat.opacity = 0.55 * k;
    },
    update(f) {
      move(ctx.reducedMotion ? 0 : f.clock, f.build);
    },
  };
}
