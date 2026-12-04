/*
 * Street lamps ("farolas"): slim dark-grey poles with flat LED heads, along the red path, the
 * forecourt and the paths round the building (every 17–22 m), and along the roads of the
 * campus (8 m poles with an arm over the road, every 27 m, alternating sides).
 *
 * Two instanced meshes. At night the heads glow (emissive, HDR, for the bloom), a halo point
 * marks each one from afar, and the warm pools of light on the ground are painted into the
 * ground's night texture (see site-ground.ts): no point lights.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { animate, clamp01, depthFor, random, T, tint, type Ctx } from "./core";
import { GlowKind, type Glows } from "./site-glow";
import type { Pool } from "./site-ground";
import type { Layout, Way } from "./site-layout";

export interface Lamp {
  /** Foot of the pole */
  x: number;
  y: number;
  z: number;
  road: boolean;
  /** Rotation about y; a road lamp's arm points along local +x */
  rot: number;
  /** Where the light comes from */
  hx: number;
  hy: number;
  hz: number;
  /** When it is built (construction seconds) */
  start: number;
}

const PATH_H = 4.12;
const ROAD_ARM = 1.95;
const ROAD_H = 7.86;

export function placeLamps(lay: Layout, coarse: boolean): Lamp[] {
  const lamps: Lamp[] = [];
  const cells = new Map<string, Lamp[]>();
  const key = (x: number, z: number) => `${Math.floor(x / 10)},${Math.floor(z / 10)}`;
  const crowded = (x: number, z: number, r: number) => {
    const cx = Math.floor(x / 10);
    const cz = Math.floor(z / 10);
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++)
        for (const l of cells.get(`${cx + i},${cz + j}`) ?? []) if (Math.hypot(l.x - x, l.z - z) < r) return true;
    return false;
  };
  const rnd = random(41);
  const p = new THREE.Vector2();
  const d = new THREE.Vector2();

  const add = (x: number, z: number, road: boolean, nx: number, nz: number) => {
    const y = lay.heightAt(x, z);
    const rot = road ? Math.atan2(nz, -nx) : rnd() * Math.PI * 2;
    const hx = road ? x + ROAD_ARM * Math.cos(rot) : x;
    const hz = road ? z - ROAD_ARM * Math.sin(rot) : z;
    const dist = Math.hypot(x, z);
    const lamp: Lamp = {
      x,
      y,
      z,
      road,
      rot,
      hx,
      hz,
      hy: y + (road ? ROAD_H : PATH_H),
      start: T.trees + 0.1 + clamp01(dist / 650) * 1.15 + rnd() * 0.12,
    };
    lamps.push(lamp);
    const k = key(x, z);
    cells.set(k, [...(cells.get(k) ?? []), lamp]);
  };

  const along = (w: Way, spacing: number, off: number, road: boolean, sides: "alternate" | "out") => {
    const n = Math.max(1, Math.round(w.line.length / spacing));
    const step = w.line.length / n;
    for (let i = 0; i < n + (w.line.closed ? 0 : 1); i++) {
      const s = i * step + (w.line.closed ? step / 2 : 0);
      w.line.at(s, p);
      w.line.dir(s, d);
      const side = sides === "out" ? 1 : i % 2 ? 1 : -1;
      const nx = d.y * side;
      const nz = -d.x * side;
      const x = p.x + nx * off;
      const z = p.y + nz * off;
      if (lay.mask.hard(x, z) || lay.mask.paved(x + nx * 0.6, z + nz * 0.6)) continue;
      if (crowded(x, z, road ? 11 : 7)) continue;
      add(x, z, road, nx, nz);
    }
  };

  const k = coarse ? 1.5 : 1;
  // Roads first (the tall lamps), then the paths fill in between
  for (const w of lay.ways) if (w.kind === "road") along(w, 27 * k, w.width / 2 + 1.5, true, "alternate");
  for (const w of lay.ways) {
    if (w.kind === "forecourt") along(w, 22 * k, w.width / 2 + 0.9, false, "out");
    else if (w.kind === "red") along(w, 18 * k, w.width / 2 + 0.8, false, "alternate");
    else if (w.kind === "local" || w.kind === "path") along(w, 17 * k, w.width / 2 + 0.8, false, "alternate");
  }
  // The esplanade by the letters: a lamp at each corner
  for (const [x, z] of lay.esplanade) {
    const cx = lay.esplanade.reduce((s, q) => s + q[0], 0) / 4;
    const cz = lay.esplanade.reduce((s, q) => s + q[1], 0) / 4;
    const px = x + (cx - x) * 0.08;
    const pz = z + (cz - z) * 0.08;
    if (!crowded(px, pz, 6) && !lay.mask.hard(px, pz)) add(px, pz, false, 0, 1);
  }
  return lamps;
}

/** The pools of light the lamps throw on the ground */
export const lampPools = (lamps: Lamp[]): Pool[] =>
  lamps.map((l) => ({ x: l.hx, z: l.hz, r: l.road ? 10.5 : 6.5, k: l.road ? 0.9 : 0.8 }));

function lampGeometry(road: boolean) {
  const dark = "#3a3e44";
  const lens = "#eeebe3";
  const parts: THREE.BufferGeometry[] = [];
  const add = (geo: THREE.BufferGeometry, color: string, glow = 0) => {
    const g = tint(geo.toNonIndexed(), color);
    g.setAttribute(
      "aGlow",
      new THREE.BufferAttribute(new Float32Array(g.getAttribute("position").count).fill(glow), 1),
    );
    parts.push(g);
  };
  if (road) {
    add(new THREE.CylinderGeometry(0.16, 0.2, 0.4, 8).translate(0, 0.2, 0), dark);
    add(new THREE.CylinderGeometry(0.07, 0.1, 7.7, 8).translate(0, 4.2, 0), dark);
    add(new THREE.BoxGeometry(1.6, 0.07, 0.07).translate(0.78, 7.96, 0), dark);
    add(new THREE.BoxGeometry(0.86, 0.1, 0.34).translate(ROAD_ARM, 7.96, 0), dark);
    add(new THREE.BoxGeometry(0.72, 0.04, 0.26).translate(ROAD_ARM, ROAD_H + 0.03, 0), lens, 1);
  } else {
    add(new THREE.CylinderGeometry(0.12, 0.14, 0.3, 8).translate(0, 0.15, 0), dark);
    add(new THREE.CylinderGeometry(0.048, 0.062, 3.9, 8).translate(0, 2.25, 0), dark);
    add(new THREE.CylinderGeometry(0.3, 0.3, 0.08, 16).translate(0, 4.2, 0), dark);
    add(new THREE.CylinderGeometry(0.1, 0.3, 0.06, 16).translate(0, 4.27, 0), dark);
    add(new THREE.CylinderGeometry(0.27, 0.27, 0.05, 16).translate(0, PATH_H + 0.03, 0), lens, 1);
  }
  return mergeGeometries(parts)!;
}

export function createLamps(ctx: Ctx, lamps: Lamp[], glows: Glows) {
  const group = new THREE.Group();
  group.name = "lamps";
  const uLampGlow = { value: new THREE.Color() };
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.35 });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uLampGlow = uLampGlow;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float aGlow;\nvarying float vGlow;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvGlow = aGlow;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform vec3 uLampGlow;\nvarying float vGlow;")
      .replace(
        "#include <emissivemap_fragment>",
        "#include <emissivemap_fragment>\ntotalEmissiveRadiance += vGlow * uLampGlow;",
      );
  };
  mat.customProgramCacheKey = () => "site-lamp";
  animate(mat, "pop");
  const depth = depthFor("pop");

  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const one = new THREE.Vector3(1, 1, 1);
  const v = new THREE.Vector3();
  const halo = new THREE.Color("#ffbd7a").multiplyScalar(2.4);
  for (const road of [false, true]) {
    const list = lamps.filter((l) => l.road === road);
    if (!list.length) continue;
    const geo = lampGeometry(road);
    const mesh = new THREE.InstancedMesh(geo, mat, list.length);
    const pop = new Float32Array(list.length * 2);
    list.forEach((l, i) => {
      q.setFromAxisAngle(up, l.rot);
      m.compose(v.set(l.x, l.y, l.z), q, one);
      mesh.setMatrixAt(i, m);
      pop.set([l.start, 0.55], i * 2);
      glows.add(l.hx, l.hy - 0.05, l.hz, halo, road ? 3.4 : 2.4, l.start + 0.35, GlowKind.Lamp, road ? 3 : 2.5);
    });
    geo.setAttribute("aPop", new THREE.InstancedBufferAttribute(pop, 2));
    mesh.castShadow = !ctx.coarse;
    mesh.customDepthMaterial = depth;
    mesh.frustumCulled = false;
    mesh.name = road ? "road lamps" : "path lamps";
    group.add(mesh);
  }

  const warm = new THREE.Color("#ffc489");
  return {
    object: group,
    applyLook(night: number) {
      uLampGlow.value.copy(warm).multiplyScalar(9 * night);
    },
  };
}
