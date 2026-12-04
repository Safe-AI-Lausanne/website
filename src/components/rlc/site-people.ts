/*
 * People on the paths round the building, in colourful clothes, walking (legs and arms swing in
 * the shader), a few standing by the EPFL letters, and cyclists on the roads and paths.
 * Two instanced meshes, moved along the ways of the layout every frame. One walker on the red
 * path wears SAIL red.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { animate, depthFor, random, T, type Ctx, type Frame } from "./core";
import { EPFL_LETTERS } from "./landmarks";
import { Polyline, type Layout, type Way } from "./site-layout";

/* Parts of a figure, coloured per instance in the shader */
const SHIRT = 0;
const PANTS = 1;
const SKIN = 2;
const HAIR = 3;
const DARK = 4;
const FRAME = 5;

function piece(geo: THREE.BufferGeometry, part: number, limb = 0) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  g.deleteAttribute("uv");
  const n = g.getAttribute("position").count;
  g.setAttribute("aPart", new THREE.BufferAttribute(new Float32Array(n).fill(part), 1));
  g.setAttribute("aLimb", new THREE.BufferAttribute(new Float32Array(n).fill(limb), 1));
  return g;
}
const box = (w: number, h: number, d: number, x: number, y: number, z: number, rx = 0) =>
  new THREE.BoxGeometry(w, h, d).rotateX(rx).translate(x, y, z);

function walkerGeometry() {
  const parts: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    parts.push(piece(box(0.11, 0.07, 0.25, s * 0.09, 0.035, 0.03), DARK, s));
    parts.push(piece(box(0.13, 0.84, 0.15, s * 0.09, 0.49, 0), PANTS, s));
    parts.push(piece(box(0.085, 0.56, 0.1, s * 0.235, 1.23, 0), SHIRT, s * 2));
    parts.push(piece(box(0.07, 0.09, 0.08, s * 0.235, 0.91, 0), SKIN, s * 2));
  }
  parts.push(piece(box(0.32, 0.14, 0.18, 0, 0.93, 0), PANTS));
  parts.push(piece(new THREE.CylinderGeometry(0.19, 0.155, 0.56, 8).scale(1, 1, 0.62).translate(0, 1.27, 0), SHIRT));
  parts.push(piece(new THREE.CylinderGeometry(0.05, 0.05, 0.1, 6).translate(0, 1.58, 0), SKIN));
  parts.push(piece(new THREE.SphereGeometry(0.105, 10, 8).translate(0, 1.69, 0), SKIN));
  parts.push(
    piece(new THREE.SphereGeometry(0.113, 10, 5, 0, Math.PI * 2, 0, Math.PI * 0.55).translate(0, 1.7, -0.012), HAIR),
  );
  return mergeGeometries(parts)!;
}

function cyclistGeometry() {
  const parts: THREE.BufferGeometry[] = [];
  for (const z of [-0.52, 0.52])
    parts.push(piece(new THREE.TorusGeometry(0.34, 0.03, 5, 18).rotateY(Math.PI / 2).translate(0, 0.36, z), DARK));
  parts.push(piece(box(0.04, 0.04, 0.66, 0, 0.62, 0.14, -0.62), FRAME));
  parts.push(piece(box(0.04, 0.56, 0.04, 0, 0.64, -0.17, -0.25), FRAME));
  parts.push(piece(box(0.04, 0.04, 0.56, 0, 0.88, 0.1), FRAME));
  parts.push(piece(box(0.03, 0.03, 0.52, 0, 0.38, -0.27), FRAME));
  parts.push(piece(box(0.03, 0.55, 0.03, 0, 0.66, 0.47, 0.25), FRAME));
  parts.push(piece(box(0.5, 0.03, 0.03, 0, 1.0, 0.4), DARK));
  parts.push(piece(box(0.12, 0.05, 0.24, 0, 0.95, -0.24), DARK));
  // the rider, leaning forward
  parts.push(piece(box(0.34, 0.56, 0.2, 0, 1.28, -0.05, 0.55), SHIRT));
  parts.push(piece(new THREE.SphereGeometry(0.105, 10, 8).translate(0, 1.64, 0.2), SKIN));
  parts.push(
    piece(new THREE.SphereGeometry(0.125, 10, 5, 0, Math.PI * 2, 0, Math.PI * 0.55).translate(0, 1.66, 0.19), HAIR),
  );
  for (const s of [-1, 1]) {
    parts.push(piece(box(0.08, 0.5, 0.08, s * 0.21, 1.24, 0.3, -0.75), SHIRT));
    parts.push(piece(box(0.13, 0.46, 0.14, s * 0.1, 0.9, 0.0, 1.05), PANTS));
    parts.push(piece(box(0.11, 0.46, 0.12, s * 0.1, 0.6, 0.17, -0.2), PANTS));
  }
  return mergeGeometries(parts)!;
}

const SHIRTS = [
  "#2f6db5",
  "#f2c230",
  "#2a9d8f",
  "#e76f51",
  "#f4f1ea",
  "#264653",
  "#8e5bb5",
  "#f4a6b8",
  "#3c8d4f",
  "#ee8c2c",
  "#1d3557",
  "#e2d9c6",
  "#c0392b",
  "#5bc0eb",
];
const PANTS_C = ["#2b2f3a", "#3d4a63", "#5a4a3c", "#1f1f22", "#c9b99a", "#6b7b8c", "#30475e", "#7d6b55"];
const SKINS = ["#f1c6a5", "#e0ac84", "#c68e62", "#9c6b45", "#6b4630", "#f6d5bd"];
const HAIRS = ["#2a1d15", "#4a3222", "#7a5a36", "#c9a063", "#1b1b1b", "#8a8a8a", "#a0522d"];
const BIKES = ["#d7141b", "#1d1d1f", "#f2f2f2", "#2f6db5", "#3c8d4f", "#f2c230", "#8a9199"];

interface Mover {
  line: Polyline;
  d0: number;
  speed: number;
  /** metres to the right of the direction of travel */
  off: number;
  /** standing still at a fixed point and heading */
  still?: { x: number; z: number; rot: number };
}

export function createPeople(ctx: Ctx, lay: Layout) {
  const rnd = random(19);
  const pick = <X>(a: X[]) => a[Math.floor(rnd() * a.length)];
  const walkers: Mover[] = [];
  const cyclists: Mover[] = [];
  const shirts: string[] = [];

  // Where people walk: paths, the red path, the forecourt, squares, sidewalks along the roads
  const walkWays: { way: Way; off: number; w: number }[] = [];
  for (const w of lay.ways) {
    if (w.kind === "rail") continue;
    if (w.kind === "road") walkWays.push({ way: w, off: w.width / 2 + 1.6, w: 0.8 });
    else walkWays.push({ way: w, off: 0, w: w.width });
  }
  const underArch = new Polyline([
    [10, 40],
    [30, 52],
    [15, 62],
    [18, 80],
  ]);
  const total = walkWays.reduce((s, x) => s + x.way.line.length, 0);
  const pickWay = () => {
    let r = rnd() * total;
    for (const x of walkWays) if ((r -= x.way.line.length) <= 0) return x;
    return walkWays[0];
  };
  const nWalk = ctx.coarse ? 45 : 120;
  // The red path first, with one figure in SAIL red
  const red = walkWays.find((x) => x.way.kind === "red")!;
  for (let i = 0; i < 4; i++) {
    walkers.push({
      line: red.way.line,
      d0: (i / 4) * red.way.line.length * 2,
      speed: 1.2 + rnd() * 0.3,
      off: (rnd() - 0.5) * 2.4,
    });
    shirts.push(i === 0 ? "#d7141b" : pick(SHIRTS));
  }
  walkers.push({ line: underArch, d0: 0, speed: 0.55, off: 0 });
  shirts.push(pick(SHIRTS));
  while (walkers.length < nWalk) {
    const x = pickWay();
    const across = x.off ? x.off * (rnd() < 0.5 ? -1 : 1) : (rnd() - 0.5) * Math.max(0, x.w - 1);
    walkers.push({ line: x.way.line, d0: rnd() * x.way.line.length * 2, speed: 1 + rnd() * 0.55, off: across });
    shirts.push(pick(SHIRTS));
  }
  // A few people by the letters, at their ends and off to the sides (the view of them from the plaza stays clear)
  const lc = Math.cos(EPFL_LETTERS.rot);
  const ls = Math.sin(EPFL_LETTERS.rot);
  for (const [u, w] of [
    [-7.6, 2.6],
    [7.4, 2.2],
    [9.5, 10.5],
    [-10.5, 13],
  ]) {
    const x = EPFL_LETTERS.x + u * lc + w * ls;
    const z = EPFL_LETTERS.z - u * ls + w * lc;
    walkers.push({
      line: underArch,
      d0: 0,
      speed: 0,
      off: 0,
      still: { x, z, rot: EPFL_LETTERS.rot + Math.PI + (rnd() - 0.5) * 0.6 },
    });
    shirts.push(pick(SHIRTS));
  }
  // Cyclists: on the roads (keeping right), or on the paths if there are no roads yet
  const roads = lay.ways.filter((w) => w.kind === "road");
  const rides = roads.length ? roads : lay.ways.filter((w) => w.kind === "local" || w.kind === "red");
  const nRide = ctx.coarse ? 4 : 12;
  for (let i = 0; i < nRide && rides.length; i++) {
    const w = rides[Math.floor(rnd() * rides.length)];
    cyclists.push({
      line: w.line,
      d0: rnd() * w.line.length * 2,
      speed: 3.6 + rnd() * 2.4,
      off: w.kind === "road" ? w.width / 4 : 0.6,
    });
  }

  const uClock = { value: 0 };
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.82, vertexColors: false });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uClock = uClock;
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        /* glsl */ `#include <common>
        attribute float aPart;
        attribute float aLimb;
        attribute vec3 aPants;
        attribute vec3 aSkin;
        attribute vec3 aHair;
        attribute vec3 aExtra;
        attribute vec2 aGait; // phase, cadence (rad/s; 0 = standing)
        uniform float uClock;
        varying vec3 vFig;`,
      )
      .replace(
        "#include <color_vertex>",
        /* glsl */ `#if defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR )
          vColor = vec4(1.);
        #endif
        #ifdef USE_INSTANCING_COLOR
          vFig = aPart < .5 ? instanceColor.rgb : aPart < 1.5 ? aPants : aPart < 2.5 ? aSkin : aPart < 3.5 ? aHair : aPart < 4.5 ? vec3(.09) : aExtra;
        #else
          vFig = vec3(.5);
        #endif`,
      )
      .replace(
        "#include <begin_vertex>",
        /* glsl */ `#include <begin_vertex>
        if (abs(aLimb) > .5 && aGait.y > 0.) {
          float arm = step(1.5, abs(aLimb));
          float ang = mix(.5, -.42, arm) * sign(aLimb) * sin(uClock * aGait.y + aGait.x);
          float py = mix(.92, 1.5, arm);
          float c = cos(ang);
          float s = sin(ang);
          float y = transformed.y - py;
          float z = transformed.z;
          transformed.y = py + y * c - z * s;
          transformed.z = y * s + z * c;
        }`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vFig;")
      .replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.rgb *= vFig;");
  };
  mat.customProgramCacheKey = () => "site-people";
  animate(mat, "pop");
  const depth = depthFor("pop");

  const group = new THREE.Group();
  group.name = "people";
  const make = (geo: THREE.BufferGeometry, movers: Mover[], colors: string[], bike: boolean) => {
    const n = movers.length;
    const mesh = new THREE.InstancedMesh(geo, mat, Math.max(n, 1));
    mesh.count = n;
    const attr = (size: number, f: (i: number) => number[]) => {
      const a = new Float32Array(Math.max(n, 1) * size);
      for (let i = 0; i < n; i++) a.set(f(i), i * size);
      return new THREE.InstancedBufferAttribute(a, size);
    };
    const c = new THREE.Color();
    const rgb = (hex: string) => (c.set(hex), [c.r, c.g, c.b]);
    geo.setAttribute(
      "aPants",
      attr(3, () => rgb(pick(PANTS_C))),
    );
    geo.setAttribute(
      "aSkin",
      attr(3, () => rgb(pick(SKINS))),
    );
    geo.setAttribute(
      "aHair",
      attr(3, () => rgb(bike && rnd() < 0.6 ? pick(["#f4f1ea", "#1d1d1f", "#d7141b", "#2f6db5"]) : pick(HAIRS))),
    );
    geo.setAttribute(
      "aExtra",
      attr(3, () => rgb(pick(BIKES))),
    );
    geo.setAttribute(
      "aGait",
      attr(2, (i) => [rnd() * 6.28, bike || movers[i].still ? 0 : movers[i].speed * 5.2]),
    );
    geo.setAttribute(
      "aPop",
      attr(2, (i) => [T.people + (i % 40) * 0.02 + rnd() * 0.15, 0.6]),
    );
    for (let i = 0; i < n; i++) mesh.setColorAt(i, c.set(colors[i]));
    mesh.castShadow = true;
    mesh.customDepthMaterial = depth;
    mesh.frustumCulled = false;
    group.add(mesh);
    return mesh;
  };
  const crowd = make(walkerGeometry(), walkers, shirts, false);
  const bikes = make(
    cyclistGeometry(),
    cyclists,
    cyclists.map(() => pick(SHIRTS)),
    true,
  );
  bikes.name = "cyclists";
  crowd.name = "walkers";

  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const sc = new THREE.Vector3();
  const v = new THREE.Vector3();
  const p = new THREE.Vector2();
  const d = new THREE.Vector2();
  const scales = walkers.map(() => 0.9 + rnd() * 0.14);
  function place(mesh: THREE.InstancedMesh, movers: Mover[], time: number, scale: (i: number) => number) {
    movers.forEach((w, i) => {
      if (w.still) {
        q.setFromAxisAngle(up, w.still.rot);
        m.compose(v.set(w.still.x, lay.heightAt(w.still.x, w.still.z), w.still.z), q, sc.setScalar(scale(i)));
        mesh.setMatrixAt(i, m);
        return;
      }
      const L = w.line.length;
      let s = w.d0 + time * w.speed;
      let back = false;
      if (w.line.closed) s = ((s % L) + L) % L;
      else {
        s = ((s % (2 * L)) + 2 * L) % (2 * L);
        if (s > L) {
          s = 2 * L - s;
          back = true;
        }
      }
      w.line.at(s, p);
      w.line.dir(s, d);
      if (back) d.negate();
      // keep to the right of the direction of travel
      const x = p.x + d.y * -w.off;
      const z = p.y - d.x * -w.off;
      q.setFromAxisAngle(up, Math.atan2(d.x, d.y));
      m.compose(v.set(x, lay.heightAt(x, z), z), q, sc.setScalar(scale(i)));
      mesh.setMatrixAt(i, m);
    });
    mesh.instanceMatrix.needsUpdate = true;
  }
  const placeAll = (t: number) => {
    place(crowd, walkers, t, (i) => scales[i]);
    place(bikes, cyclists, t, () => 1);
  };
  placeAll(40);

  return {
    object: group,
    update(f: Frame) {
      if (ctx.reducedMotion) return;
      uClock.value = f.clock;
      placeAll(f.clock + 40);
    },
  };
}
