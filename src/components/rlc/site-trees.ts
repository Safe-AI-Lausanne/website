/*
 * Trees: round-crowned broadleaves (limes, maples, planes, with copper beeches, a golden robinia
 * and a few early-autumn maples as accents), spruces, Lombardy poplars and birches; low shrubs
 * are round crowns sunk into the ground. Groves and single trees across the site, alleys along
 * the roads, a line along the lake shore, kept off buildings, roads, paths and the water.
 *
 * Four instanced meshes (one per shape); the instance colour tints the crown only, and the
 * crowns sway a little in the wind. They pop up in the Landscape phase.
 */
import * as THREE from "three";
import { mergeGeometries, mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { animate, clamp01, depthFor, random, T, type Ctx, type Frame } from "./core";
import { AREAS, insidePolygon } from "./campus-data";
import { floorY, PATIOS } from "./plan";
import type { Lamp } from "./site-lamps";
import { shoreZ, type Layout } from "./site-layout";

type Shape = 0 | 1 | 2 | 3; // round, conifer, poplar, birch

interface Tree {
  x: number;
  y: number;
  z: number;
  s: number;
  shape: Shape;
  color: string;
}

/** A part of a tree: crown parts take the instance colour, the trunk keeps its own */
function part(g: THREE.BufferGeometry, color: THREE.Color, crown: boolean, ao?: [number, number]) {
  g.deleteAttribute("uv");
  g.deleteAttribute("normal");
  const m = mergeVertices(g);
  m.computeVertexNormals();
  const pos = m.getAttribute("position");
  const n = pos.count;
  const col = new Float32Array(n * 3);
  const c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    c.copy(color);
    if (ao) {
      // darker underneath and inside the crown
      const t = clamp01((pos.getY(i) - ao[0]) / (ao[1] - ao[0]));
      c.multiplyScalar(0.55 + 0.45 * t * t * (3 - 2 * t));
    }
    col.set([c.r, c.g, c.b], i * 3);
  }
  m.setAttribute("color", new THREE.BufferAttribute(col, 3));
  m.setAttribute("aCrown", new THREE.BufferAttribute(new Float32Array(n).fill(crown ? 1 : 0), 1));
  return m;
}

/** A lumpy ball of leaves */
function blob(r: number, detail: number, x: number, y: number, z: number, sy = 1, seed = 0) {
  const g = new THREE.IcosahedronGeometry(r, detail);
  const p = g.getAttribute("position");
  for (let i = 0; i < p.count; i++) {
    const vx = p.getX(i);
    const vy = p.getY(i);
    const vz = p.getZ(i);
    const k =
      1 +
      0.17 * Math.sin((vx * 3.1) / r + seed) * Math.sin((vy * 2.7) / r + seed * 1.3) +
      0.1 * Math.sin((vz * 5.3) / r + seed * 2.1 + vx);
    p.setXYZ(i, vx * k, vy * k * sy, vz * k);
  }
  return g.translate(x, y, z);
}

const trunk = (h: number, r0: number, r1: number, y0 = 0) =>
  new THREE.CylinderGeometry(r1, r0, h, 6, 1).translate(0, y0 + h / 2, 0);

function shapes(coarse: boolean) {
  const bark = new THREE.Color("#6b5d4e");
  const white = new THREE.Color("#ffffff");
  const d = coarse ? 1 : 1;
  const round = mergeGeometries([
    part(trunk(3.4, 0.28, 0.18), bark, false),
    part(blob(2.9, d, 0, 6.1, 0, 1, 0.3), white, true, [3.2, 9]),
    part(blob(2.1, d, 1.5, 5.1, 0.7, 1, 1.7), white, true, [3.2, 9]),
    part(blob(2.0, d, -1.3, 5.4, -1.0, 1, 2.9), white, true, [3.2, 9]),
    ...(coarse ? [] : [part(blob(1.8, d, 0.3, 7.8, -0.3, 1, 4.1), white, true, [3.2, 9])]),
  ])!;
  const tiers: THREE.BufferGeometry[] = [];
  [
    [2.6, 4.6, 3.6],
    [2.0, 4.0, 5.9],
    [1.4, 3.4, 8.0],
    [0.8, 2.6, 10.0],
  ].forEach(([r, h, y], i) =>
    tiers.push(
      part(new THREE.ConeGeometry(r, h, 9, 1).rotateY(i * 0.6).translate(0, y, 0), white, true, [y - h / 2, y + h / 2]),
    ),
  );
  const conifer = mergeGeometries([part(trunk(2, 0.25, 0.15), bark, false), ...tiers])!;
  const poplar = mergeGeometries([
    part(trunk(2.4, 0.26, 0.16), bark, false),
    part(blob(1.55, d, 0, 6.2, 0, 2.5, 0.8), white, true, [2.2, 13]),
    part(blob(1.15, d, 0.2, 10.6, 0.1, 1.9, 2.2), white, true, [2.2, 13]),
  ])!;
  const birchBark = new THREE.Color("#ece9e2");
  const birch = mergeGeometries([
    part(trunk(6.2, 0.15, 0.08), birchBark, false),
    part(blob(1.6, d, 0.3, 5.6, 0.2, 1.25, 1.1), white, true, [4, 8.5]),
    part(blob(1.3, d, -0.7, 6.9, -0.3, 1.2, 3.3), white, true, [4, 8.5]),
    part(blob(1.1, d, 0.5, 7.8, -0.4, 1.2, 5.2), white, true, [4, 8.5]),
  ])!;
  return [round, conifer, poplar, birch];
}

const GREENS = ["#5a8a3a", "#4e7d34", "#679444", "#56823a", "#709c4a", "#4a7232"];
const ACCENTS = ["#6c3a33", "#7a4239", "#aab845", "#c4772f", "#b9582d"]; // copper beech ×2, golden robinia, autumn maples
const CONIFERS = ["#2f5634", "#37603a", "#2a4d30"];
const POPLARS = ["#6c9442", "#5e893c", "#7aa04d"];
const BIRCHES = ["#8db654", "#9cbf5f", "#86ad52"];
const SHRUBS = ["#4f7a37", "#5c8540", "#3f6a33", "#6a8e45"];

export function createTrees(ctx: Ctx, lay: Layout, lamps: Lamp[]) {
  const rnd = random(7);
  const pick = <X>(a: X[]) => a[Math.floor(rnd() * a.length)];
  const trees: Tree[] = [];
  const cells = new Set<string>();
  const lampCells = new Set(lamps.map((l) => `${Math.round(l.x / 3)},${Math.round(l.z / 3)}`));
  const k = ctx.coarse ? 0.5 : 1;

  const tryAdd = (x: number, z: number, s: number, shape: Shape, color: string, gap = 3, y?: number) => {
    const key = `${Math.round(x / gap)},${Math.round(z / gap)}`;
    if (cells.has(key) || lampCells.has(`${Math.round(x / 3)},${Math.round(z / 3)}`)) return false;
    if (y === undefined) {
      if (!lay.mask.treeFree(x, z) || z < shoreZ(x) + 12) return false;
      y = lay.heightAt(x, z);
    }
    cells.add(key);
    trees.push({ x, y, z, s, shape, color });
    return true;
  };
  const broadleaf = (): [Shape, string] => {
    const r = rnd();
    if (r < 0.06) return [0, pick(ACCENTS)];
    if (r < 0.7) return [0, pick(GREENS)];
    if (r < 0.8) return [3, pick(BIRCHES)];
    if (r < 0.9) return [1, pick(CONIFERS)];
    return [2, pick(POPLARS)];
  };

  // Alleys along the roads (planes and limes, all alike)
  for (const w of lay.ways) {
    if (w.kind !== "road") continue;
    const color = pick(GREENS);
    const p = new THREE.Vector2();
    const d = new THREE.Vector2();
    for (let s = 6; s < w.line.length; s += ctx.coarse ? 22 : 14) {
      w.line.at(s, p);
      w.line.dir(s, d);
      for (const side of [-1, 1]) {
        const off = w.width / 2 + 4.8;
        tryAdd(p.x + d.y * side * off, p.y - d.x * side * off, 0.85 + rnd() * 0.15, 0, color, 4);
      }
    }
  }
  // A line of trees along the lake: poplars, willows and planes
  for (let x = -790; x < 790; x += (ctx.coarse ? 12 : 6) + rnd() * 16) {
    if (Math.sin(x / 61) + Math.sin(x / 23 + 2) * 0.6 < -0.5) continue; // open lawns down to the water
    const z = shoreZ(x) + 14 + rnd() ** 1.5 * 38;
    const r = rnd();
    const [shape, color]: [Shape, string] =
      r < 0.22 ? [2, pick(POPLARS)] : r < 0.5 ? [0, "#8aab55"] : r < 0.58 ? [1, pick(CONIFERS)] : [0, pick(GREENS)];
    tryAdd(x, z, 0.85 + rnd() * 0.5, shape, color, 4);
  }
  // Woods on the campus map: dense, mixed
  for (const a of AREAS) {
    if (!a.wooded) continue;
    const xs = a.outline.map((q) => q[0]);
    const zs = a.outline.map((q) => q[1]);
    const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
    const n = ((x1 - x0) * (z1 - z0)) / (ctx.coarse ? 110 : 55);
    for (let i = 0; i < n; i++) {
      const x = x0 + rnd() * (x1 - x0);
      const z = z0 + rnd() * (z1 - z0);
      if (!insidePolygon(a.outline, x, z)) continue;
      const r = rnd();
      const [shape, color]: [Shape, string] =
        r < 0.62
          ? [0, rnd() < 0.05 ? pick(ACCENTS) : pick(GREENS)]
          : r < 0.82
            ? [1, pick(CONIFERS)]
            : r < 0.92
              ? [3, pick(BIRCHES)]
              : [2, pick(POPLARS)];
      tryAdd(x, z, 0.85 + rnd() * 0.5, shape, color, 4.5);
    }
  }
  // Groves
  for (let gI = 0; gI < 46 * k; gI++) {
    const a = rnd() * Math.PI * 2;
    const r = 110 + rnd() ** 0.8 * 680;
    const cx = Math.cos(a) * r;
    const cz = Math.sin(a) * r;
    const sigma = 7 + rnd() * 16;
    const n = 6 + Math.floor(rnd() * 20);
    const character = rnd();
    for (let i = 0; i < n; i++) {
      const x = cx + (rnd() + rnd() + rnd() - 1.5) * sigma * 1.4;
      const z = cz + (rnd() + rnd() + rnd() - 1.5) * sigma * 1.4;
      let [shape, color] = broadleaf();
      if (character < 0.18 && rnd() < 0.75) [shape, color] = [1, pick(CONIFERS)];
      else if (character > 0.88 && rnd() < 0.7) [shape, color] = [3, pick(BIRCHES)];
      tryAdd(x, z, 0.75 + rnd() * 0.55, shape, color);
    }
  }
  // Single trees, a few closer to the building (young ones, smaller)
  for (let i = 0; i < 300 * k; i++) {
    const a = rnd() * Math.PI * 2;
    const r = 85 + rnd() ** 1.3 * 720;
    const [shape, color] = broadleaf();
    tryAdd(Math.cos(a) * r, Math.sin(a) * r, (r < 200 ? 0.6 : 0.8) + rnd() * 0.45, shape, color);
  }
  // Three trees in the patios, on the floor of the building
  for (const i of [0, 2, 7])
    tryAdd(PATIOS[i].x, PATIOS[i].z, 0.75, 3, pick(BIRCHES), 3, floorY(PATIOS[i].x, PATIOS[i].z));
  const treeCount = trees.length;
  // Shrubs: round crowns sunk into the ground, along the paths and round the building
  const shrubs: Tree[] = [];
  {
    const p = new THREE.Vector2();
    const d = new THREE.Vector2();
    for (const w of lay.ways) {
      if (w.kind !== "local" && w.kind !== "forecourt" && w.kind !== "path") continue;
      for (let s = 3; s < w.line.length; s += ctx.coarse ? 30 : 13 + rnd() * 10) {
        w.line.at(s, p);
        w.line.dir(s, d);
        const side = rnd() < 0.5 ? -1 : 1;
        const off = w.width / 2 + 2.6 + rnd() * 2;
        const x = p.x + d.y * side * off;
        const z = p.y - d.x * side * off;
        const before = trees.length;
        if (tryAdd(x, z, 0.32 + rnd() * 0.16, 0, pick(SHRUBS), 2)) shrubs.push(trees.splice(before, 1)[0]);
      }
    }
  }

  const group = new THREE.Group();
  group.name = "trees";
  const uClock = { value: 0 };
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uClock = uClock;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float aCrown;\nuniform float uClock;")
      .replace(
        "#include <color_vertex>",
        /* glsl */ `vColor = vec4(1.);
        vColor.rgb *= color;
        #ifdef USE_INSTANCING_COLOR
          vColor.rgb *= mix(vec3(1.), instanceColor.rgb, aCrown);
        #endif`,
      )
      .replace(
        "#include <begin_vertex>",
        /* glsl */ `#include <begin_vertex>
        #ifdef USE_INSTANCING
        {
          float ph = instanceMatrix[3].x * .13 + instanceMatrix[3].z * .17;
          float bend = max(transformed.y - 2.5, 0.) * aCrown;
          transformed.x += sin(uClock * 1.3 + ph) * .022 * bend;
          transformed.z += cos(uClock * 1.05 + ph * 1.3) * .016 * bend;
        }
        #endif`,
      );
  };
  mat.customProgramCacheKey = () => "site-trees";
  animate(mat, "pop");
  const depth = depthFor("pop");

  const geos = shapes(ctx.coarse);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const sc = new THREE.Vector3();
  const v = new THREE.Vector3();
  const c = new THREE.Color();
  const all = [...trees, ...shrubs.map((t) => ({ ...t, y: t.y - 1.15 }))];
  ([0, 1, 2, 3] as Shape[]).forEach((shape) => {
    const list = all.filter((t) => t.shape === shape);
    if (!list.length) return;
    const geo = geos[shape];
    const mesh = new THREE.InstancedMesh(geo, mat, list.length);
    const pop = new Float32Array(list.length * 2);
    list.forEach((t, i) => {
      q.setFromAxisAngle(up, rnd() * Math.PI * 2);
      m.compose(v.set(t.x, t.y, t.z), q, sc.set(t.s, t.s * (0.88 + rnd() * 0.25), t.s));
      mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, c.set(t.color).multiplyScalar(0.9 + rnd() * 0.2));
      const dist = Math.hypot(t.x, t.z);
      pop.set([T.trees + clamp01(dist / 700) * T.treesSpread + rnd() * 0.2, 0.7], i * 2);
    });
    geo.setAttribute("aPop", new THREE.InstancedBufferAttribute(pop, 2));
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.customDepthMaterial = depth;
    mesh.frustumCulled = false;
    mesh.name = ["round trees", "spruces", "poplars", "birches"][shape];
    group.add(mesh);
  });
  geos.forEach((g, i) => {
    if (!group.children.some((o) => (o as THREE.Mesh).geometry === g)) geos[i].dispose();
  });

  return {
    object: group,
    count: treeCount + shrubs.length,
    applyLook(night: number) {
      mat.color.copy(c.set("#ffffff").lerp(new THREE.Color("#8d978d"), night));
    },
    update(f: Frame) {
      uClock.value = ctx.reducedMotion ? 0 : f.clock;
    },
  };
}
