/*
 * The EPFL campus around the Rolex Learning Center: faculty buildings, roads and the metro,
 * built from the data in campus-data.ts (traced from the EPFL campus map).
 *
 * Coordinates are scene metres with the Rolex Learning Center centred at the origin:
 * x grows to the WEST, z grows to the NORTH (see plan.ts).
 *
 *   Facades   every footprint extruded, one merged mesh per look (metal, glass, concrete, white,
 *             wood, brick, and the SwissTech Convention Center's coloured solar glass), with
 *             canvas textures in metres along the perimeter and in storeys (campus-facades.ts).
 *             At night the windows light up in a random pattern, each building to its own degree.
 *   Roofs     one vertex-coloured mesh: flat roofs with parapets (gravel, membrane, green),
 *             sawtooth rooflights, ArtLab's long wave roof, the Polydôme, and the metro track,
 *             platforms and canopies. Rooftop plant and solar panels are instanced.
 *   Life      the M1 metro and cars on the roads (campus-traffic.ts).
 *
 * The buildings rise in the Landscape phase, nearest the Rolex Learning Center first.
 */
import * as THREE from "three";
import { AREAS, CAMPUS_BLOCKS, HOUSES, M1_STATIONS, ROADS } from "./campus-data";
import type { Block } from "./campus-data";
import { animate, Builder, depthFor, mixColor, random, T, type Ctx, type Frame, type Part } from "./core";
import { facadeTextures, STYLES, type Look } from "./campus-facades";
import {
  axes,
  centroid,
  cleanOutline,
  edgeDistance,
  inside,
  offsetOutline,
  outward,
  Route,
  signedArea,
  Solid,
} from "./campus-kit";
import { createHouses } from "./campus-houses";
import { buildRail, createTraffic, stationsOn } from "./campus-traffic";

export { AREAS, CAMPUS_BLOCKS, ROADS };
export type { Area, Block, Road } from "./campus-data";

type V2 = THREE.Vector2;

/** Height where a flattened building waits, just under the ground */
const BASE = -0.6;
const STOREY = 3.8;

const ROOFS: [string, number][] = [
  ["#bdbab2", 5],
  ["#aaa8a1", 2],
  ["#cfccc4", 2],
  ["#9a9893", 1],
];
const GREEN = ["#8fa36b", "#879c63", "#97a874"];
const PLANT = ["#d9d9d6", "#c4c6c8", "#e6e4df", "#b5b9bc", "#cfd2cf"];

/** How much of a building is lit at night, by kind */
const LIT: Record<NonNullable<Block["kind"]>, number> = {
  faculty: 0.42,
  lab: 0.5,
  housing: 0.62,
  sport: 0.55,
  service: 0.25,
  landmark: 0.62,
};

function lookOf(b: Block): Look {
  if (b.look) return b.look;
  if (b.kind === "lab") return "glass";
  if (b.kind === "housing") return "wood";
  if (b.kind === "sport") return "white";
  if (b.kind === "service") return "concrete";
  if (b.kind === "landmark") return "glass";
  return "metal";
}

const isConvention = (b: Block) => /swisstech|stcc|convention/i.test(b.name);

const weighted = (list: [string, number][], r: number) => {
  const sum = list.reduce((a, [, w]) => a + w, 0);
  let x = r * sum;
  for (const [v, w] of list) if ((x -= w) <= 0) return v;
  return list[0][0];
};

/** Splits triangles until no edge is longer than max */
function subdivide(tris: V2[][], max: number) {
  const out: V2[][] = [];
  const stack = [...tris];
  while (stack.length) {
    const t = stack.pop()!;
    let i = 0;
    let len = 0;
    for (let e = 0; e < 3; e++) {
      const l = t[e].distanceTo(t[(e + 1) % 3]);
      if (l > len) [len, i] = [l, e];
    }
    if (len <= max || out.length > 6000) {
      out.push(t);
      continue;
    }
    const a = t[i];
    const b = t[(i + 1) % 3];
    const c = t[(i + 2) % 3];
    const m = a.clone().add(b).multiplyScalar(0.5);
    stack.push([a, m, c], [m, b, c]);
  }
  return out;
}

const triangles = (pts: V2[]) => THREE.ShapeUtils.triangulateShape(pts, []).map((f) => f.map((i) => pts[i]));

/** Where a line across the footprint (points p with p·n = t) cuts it, as distances along d */
function cuts(pts: V2[], d: V2, n: V2, t: number) {
  const s: number[] = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    const da = a.dot(n) - t;
    const db = b.dot(n) - t;
    if (da > 0 !== db > 0)
      s.push(
        a
          .clone()
          .lerp(b, da / (da - db))
          .dot(d),
      );
  }
  return s.sort((x, y) => x - y);
}

interface Detail {
  x: number;
  z: number;
  y: number;
  w: number;
  h: number;
  d: number;
  yaw: number;
  tilt: number;
  start: number;
  color: string;
}

export function createCampus(ctx: Ctx): Part {
  const group = new THREE.Group();
  group.name = "campus";
  const coarse = ctx.coarse;
  const rnd = random(1977);

  /* ---------- Materials ---------- */

  const uShift = { value: 0 };
  const facadeMats = new Map<Look, THREE.MeshStandardMaterial>();
  function facadeMat(look: Look) {
    let m = facadeMats.get(look);
    if (m) return m;
    const tex = facadeTextures(look, coarse ? 0.5 : 1);
    ctx.keep(tex.map);
    ctx.keep(tex.glow);
    if (tex.rough) ctx.keep(tex.rough);
    m = new THREE.MeshStandardMaterial({
      map: tex.map,
      roughnessMap: tex.rough,
      emissiveMap: tex.glow,
      emissive: "#ffffff",
      emissiveIntensity: 0,
      roughness: tex.style.roughness,
      metalness: tex.style.metalness,
      vertexColors: true,
    });
    // A window glows when its random number (glow alpha) is below the building's occupancy (aLit);
    // the foot of each wall is a little darker, where it meets the ground
    m.onBeforeCompile = (shader) => {
      shader.uniforms.uShift = uShift;
      shader.vertexShader = shader.vertexShader
        .replace(
          "#include <common>",
          "#include <common>\nattribute float aLit;\nvarying float vLit;\nvarying float vY;",
        )
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvLit = aLit;\nvY = transformed.y;");
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          "#include <common>\nuniform float uShift;\nvarying float vLit;\nvarying float vY;",
        )
        .replace(
          "#include <color_fragment>",
          "#include <color_fragment>\ndiffuseColor.rgb *= .68 + .32 * smoothstep(-.3, 4.5, vY);",
        )
        .replace(
          "#include <emissivemap_fragment>",
          /* glsl */ `#ifdef USE_EMISSIVEMAP
            vec4 glowTexel = texture2D(emissiveMap, vEmissiveMapUv);
            float on = 1. - smoothstep(vLit - .03, vLit + .03, fract(glowTexel.a + uShift));
            totalEmissiveRadiance *= glowTexel.rgb * on;
          #endif`,
        );
    };
    m.customProgramCacheKey = () => "campus-facade";
    animate(m, "grow");
    facadeMats.set(look, m);
    return m;
  }

  // Roofs, parapets, track: vertex colours, and a warm glow at night where aGlow > 0
  const uGlow = { value: new THREE.Color(0, 0, 0) };
  const roofMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0.04 });
  roofMat.onBeforeCompile = (shader) => {
    shader.uniforms.uGlow = uGlow;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float aGlow;\nvarying float vGlow;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvGlow = aGlow;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform vec3 uGlow;\nvarying float vGlow;")
      .replace(
        "#include <emissivemap_fragment>",
        "#include <emissivemap_fragment>\ntotalEmissiveRadiance += uGlow * vGlow;",
      );
  };
  roofMat.customProgramCacheKey = () => "campus-roof";
  animate(roofMat, "grow");
  const growDepth = depthFor("grow");

  /* ---------- Buildings ---------- */

  const facades = new Map<Look, Builder>();
  const facade = (look: Look) => {
    let b = facades.get(look);
    if (!b) facades.set(look, (b = new Builder({ aGrow: 3, aLit: 1, color: 3 })));
    return b;
  };
  const roof = new Solid();
  const plant: Detail[] = [];
  const panels: Detail[] = [];
  const tint = new THREE.Color();
  const nrm = new THREE.Vector2();

  const placed = CAMPUS_BLOCKS.map((block) => ({ block, pts: cleanOutline(block.outline) })).filter(
    (b) => b.pts.length >= 3,
  );
  const far = Math.max(300, ...placed.map((b) => centroid(b.pts).length()));

  for (const { block, pts } of placed) {
    const c = centroid(pts);
    const start = T.trees - 0.4 + 1.8 * (c.length() / far) ** 0.8 + rnd() * 0.12;
    const dur = 0.9;
    const grow = [start, dur, BASE];
    const look = lookOf(block);
    const style = STYLES[look];
    const h = Math.max(2.5, block.h);
    const parapet = block.roof === "wave" || block.roof === "dome" ? 0 : Math.min(0.8, h * 0.12);
    const hF = h - parapet;
    const storeys = Math.max(1, block.storeys ?? Math.round(hF / STOREY));
    const storeyH = hF / storeys;
    const lit = Math.min(0.9, Math.max(0.08, LIT[block.kind ?? "faculty"] + (rnd() - 0.5) * 0.3));
    tint.set(style.tints[Math.floor(rnd() * style.tints.length)]);
    const attrs = { aGrow: grow, aLit: [lit], color: [tint.r, tint.g, tint.b] };
    const uOff = Math.floor(rnd() * 64) / 16;
    const vOff = Math.floor(rnd() * 6) / 6;
    let u = uOff;

    /** A piece of facade from a to b, between heights (per end), facing n; u runs on along the perimeter */
    const wall = (a: V2, b: V2, y0a: number, y1a: number, y0b: number, y1b: number, n: V2, snap = true) => {
      const lk: Look = isConvention(block) && n.x > 0.35 ? "solar" : look;
      const st = STYLES[lk];
      const len = a.distanceTo(b);
      const bays = snap && len > st.bay * 0.6 ? Math.max(1, Math.round(len / st.bay)) : len / st.bay;
      const u1 = u + bays / st.bays;
      const vs = 1 / (storeyH * st.storeys);
      facade(lk).wall(a, b, y0a, y1a, y0b, y1b, new THREE.Vector3(n.x, 0, n.y), attrs, attrs, [
        [u, y0a * vs + vOff],
        [u1, y0b * vs + vOff],
        [u, y1a * vs + vOff],
        [u1, y1b * vs + vOff],
      ]);
      u = u1;
    };

    roof.grow(start, dur, BASE);

    if (block.roof === "dome") {
      /* The Polydôme: a low faceted timber dome on a short glazed drum */
      const R = pts.reduce((s, p) => s + p.distanceTo(c), 0) / pts.length;
      const hw = Math.min(2.6, Math.max(1.2, h * 0.22));
      const segs = coarse ? 14 : 24;
      const rings = coarse ? 4 : 7;
      const ring = (r: number, i: number) =>
        new THREE.Vector2(c.x + r * Math.cos((-i / segs) * Math.PI * 2), c.y + r * Math.sin((-i / segs) * Math.PI * 2));
      const drum = Array.from({ length: segs }, (_, i) => ring(R, i));
      const drumPts = signedArea(drum) > 0 ? drum.reverse() : drum;
      for (let i = 0; i < segs; i++) {
        const a = drumPts[i];
        const b = drumPts[(i + 1) % segs];
        wall(a, b, 0, hw, 0, hw, outward(a, b, nrm).clone(), false);
      }
      const Hc = Math.min(h - hw, R * 0.55); // a low dome
      const rho = (R * R + Hc * Hc) / (2 * Hc);
      const yc = hw + Hc - rho;
      const tmax = Math.asin(Math.min(1, R / rho));
      const at = (r: number, i: number) => {
        const t = (tmax * r) / rings;
        const p = ring(rho * Math.sin(t), i + (r % 2) * 0.5);
        return new THREE.Vector3(p.x, yc + rho * Math.cos(t), p.y);
      };
      const centre = new THREE.Vector3(c.x, yc, c.y);
      const facet = (p: THREE.Vector3[]) => {
        const n = new THREE.Vector3().subVectors(p[1], p[0]).cross(new THREE.Vector3().subVectors(p[2], p[0]));
        const out = p[0].clone().add(p[1]).add(p[2]).divideScalar(3).sub(centre);
        if (n.dot(out) < 0) n.negate();
        roof.paint(rnd() < 0.5 ? "#cdb892" : "#c2ab83", 0.35);
        roof.tri(p, n.normalize());
      };
      for (let r = 0; r < rings; r++) {
        for (let i = 0; i < segs; i++) {
          if (r === 0) facet([at(0, 0), at(1, i), at(1, i + 1)]);
          else {
            facet([at(r, i), at(r + 1, i), at(r + 1, i + 1)]);
            facet([at(r, i), at(r + 1, i + 1), at(r, i + 1)]);
          }
        }
      }
      continue;
    }

    if (block.roof === "wave") {
      /* ArtLab: a long low pavilion under one undulating roof, metal above, timber below */
      const ax = axes(pts);
      const O = 2.4;
      const tm = (ax.t0 + ax.t1) / 2;
      const half = (ax.t1 - ax.t0) / 2 + O;
      const top = (x: number, z: number) => {
        const s = x * ax.d.x + z * ax.d.y;
        const t = x * ax.n.x + z * ax.n.y;
        return h - 1.7 + 0.8 * Math.sin(((s - ax.s0) / 34) * Math.PI * 2) + 0.9 * (1 - Math.abs(t - tm) / half);
      };
      const normal = (x: number, z: number) =>
        new THREE.Vector3(
          -(top(x + 0.1, z) - top(x - 0.1, z)) / 0.2,
          1,
          -(top(x, z + 0.1) - top(x, z - 0.1)) / 0.2,
        ).normalize();
      const T_ = 0.4;
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i];
        const b = pts[(i + 1) % pts.length];
        const n = outward(a, b, nrm).clone();
        const k = Math.max(1, Math.ceil(a.distanceTo(b) / 3));
        for (let j = 0; j < k; j++) {
          const p = a.clone().lerp(b, j / k);
          const q = a.clone().lerp(b, (j + 1) / k);
          wall(p, q, 0, top(p.x, p.y) - T_, 0, top(q.x, q.y) - T_, n, false);
        }
      }
      const outer = offsetOutline(pts, O);
      const tris = subdivide(triangles(outer), coarse ? 9 : 3.5);
      const v = (p: V2, y: number) => new THREE.Vector3(p.x, y, p.y);
      roof.paint("#8d8a84");
      for (const t of tris)
        roof.tri(
          t.map((p) => v(p, top(p.x, p.y))),
          t.map((p) => normal(p.x, p.y)),
        );
      roof.paint("#c29a69", 0.55);
      const down = new THREE.Vector3(0, -1, 0);
      for (const t of tris)
        roof.tri(
          t.map((p) => v(p, top(p.x, p.y) - T_)),
          down,
        );
      roof.paint("#9c7550", 0.2);
      for (let i = 0; i < outer.length; i++) {
        const a = outer[i];
        const b = outer[(i + 1) % outer.length];
        const n = outward(a, b, nrm).clone();
        const k = Math.max(1, Math.ceil(a.distanceTo(b) / 3));
        for (let j = 0; j < k; j++) {
          const p = a.clone().lerp(b, j / k);
          const q = a.clone().lerp(b, (j + 1) / k);
          roof.wall(p, q, top(p.x, p.y) - T_, top(p.x, p.y), top(q.x, q.y) - T_, top(q.x, q.y), n);
        }
      }
      continue;
    }

    /* Walls, then a flat roof behind a parapet */
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      wall(a, b, 0, hF, 0, hF, outward(a, b, nrm).clone());
    }
    const coping = new THREE.Color(STYLES[look].coping).multiply(tint);
    const green = block.kind !== "lab" && block.kind !== "sport" && rnd() < 0.2;
    const roofColour = green ? GREEN[Math.floor(rnd() * GREEN.length)] : weighted(ROOFS, rnd());
    roof.paint(coping);
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      roof.wall(a, b, hF, h, hF, h, outward(a, b, nrm));
    }
    if (coarse || parapet < 0.3) {
      roof.paint(roofColour);
      roof.cap(pts, h);
      continue;
    }
    const inner = offsetOutline(pts, -0.35);
    const hR = h - 0.55;
    roof.paint(coping.clone().lerp(new THREE.Color("#ffffff"), 0.25));
    for (let i = 0; i < pts.length; i++) {
      const j = (i + 1) % pts.length;
      const y = h;
      roof.quad(
        new THREE.Vector3(pts[i].x, y, pts[i].y),
        new THREE.Vector3(pts[j].x, y, pts[j].y),
        new THREE.Vector3(inner[i].x, y, inner[i].y),
        new THREE.Vector3(inner[j].x, y, inner[j].y),
        new THREE.Vector3(0, 1, 0),
      );
    }
    roof.paint(coping.clone().multiplyScalar(0.85));
    for (let i = 0; i < inner.length; i++) {
      const a = inner[i];
      const b = inner[(i + 1) % inner.length];
      roof.wall(a, b, hR, h, hR, h, outward(a, b, nrm).negate());
    }
    roof.paint(roofColour);
    roof.cap(inner, hR);

    const ax = axes(inner);
    const yaw = Math.atan2(-ax.d.y, ax.d.x);
    const end = start + dur;

    if (block.roof === "sawtooth") {
      /* North lights: teeth across the roof, their glazing facing north (lit at night) */
      const n = ax.n.y < 0 ? ax.n.clone().negate() : ax.n.clone();
      const d = ax.d;
      const ts = inner.map((p) => p.dot(n));
      const t0 = Math.min(...ts);
      const t1 = Math.max(...ts);
      const w = 6.5;
      const H = 1.9;
      const P = (s: number, t: number, y: number) => new THREE.Vector3(d.x * s + n.x * t, y, d.y * s + n.y * t);
      for (let t = t0 + 1; t + w <= t1 - 0.5; t += w) {
        const s = cuts(inner, d, n, t + w / 2);
        for (let k = 0; k + 1 < s.length; k += 2) {
          const s0 = s[k] + 0.8;
          const s1 = s[k + 1] - 0.8;
          if (s1 - s0 < 3) continue;
          roof.paint("#b9bcbf");
          const slope = new THREE.Vector3(0, w, -H).normalize();
          const sn = new THREE.Vector3(n.x * slope.z, slope.y, n.y * slope.z);
          roof.tri([P(s0, t, hR), P(s1, t, hR), P(s1, t + w, hR + H)], sn);
          roof.tri([P(s0, t, hR), P(s1, t + w, hR + H), P(s0, t + w, hR + H)], sn);
          roof.tri([P(s0, t, hR), P(s0, t + w, hR), P(s0, t + w, hR + H)], new THREE.Vector3(-d.x, 0, -d.y));
          roof.tri([P(s1, t, hR), P(s1, t + w, hR), P(s1, t + w, hR + H)], new THREE.Vector3(d.x, 0, d.y));
          roof.paint("#6f8494", 0.9);
          const g0 = P(s0, t + w, 0);
          const g1 = P(s1, t + w, 0);
          roof.wall(new THREE.Vector2(g0.x, g0.z), new THREE.Vector2(g1.x, g1.z), hR, hR + H, hR, hR + H, n);
        }
      }
      continue;
    }

    /* Rooftop plant and solar panels */
    if (h < 5) continue;
    const area = Math.abs(signedArea(inner));
    const many = block.kind === "lab" ? 1.8 : block.kind === "housing" ? 0.4 : 1;
    const want = Math.min(10, Math.max(1, Math.round((area / 450) * many)));
    const mine: Detail[] = [];
    for (let k = 0, tries = 0; k < want && tries < want * 25; tries++) {
      const w = 2 + rnd() * 4;
      const d = 1.5 + rnd() * 2;
      const s = ax.s0 + rnd() * (ax.s1 - ax.s0);
      const t = ax.t0 + rnd() * (ax.t1 - ax.t0);
      const x = ax.d.x * s + ax.n.x * t;
      const z = ax.d.y * s + ax.n.y * t;
      if (!inside(inner, x, z) || edgeDistance(inner, x, z) < Math.hypot(w, d) / 2 + 1.2) continue;
      if (mine.some((o) => Math.hypot(o.x - x, o.z - z) < (Math.max(o.w, o.d) + Math.max(w, d)) / 2 + 1)) continue;
      const det = {
        x,
        z,
        y: hR,
        w,
        h: 1 + rnd() * 1.6,
        d,
        yaw,
        tilt: 0,
        start: end + 0.05 + rnd() * 0.25,
        color: PLANT[Math.floor(rnd() * PLANT.length)],
      };
      mine.push(det);
      k++;
    }
    plant.push(...mine);
    if (!green && area > 250 && rnd() < 0.42) {
      // Rows of panels over part of the roof, tilted to the south
      const tilt = 0.3 * (ax.d.x > 0 ? -1 : 1);
      const from = ax.s0 + 4 + rnd() * (ax.s1 - ax.s0) * 0.3;
      const to = Math.min(ax.s1 - 3.5, from + (ax.s1 - ax.s0) * (0.35 + rnd() * 0.35));
      for (let t = ax.t0 + 2.2; t < ax.t1 - 1.8; t += 2.5) {
        for (let s = from; s < to; s += 6.4) {
          const x = ax.d.x * s + ax.n.x * t;
          const z = ax.d.y * s + ax.n.y * t;
          if (!inside(inner, x, z) || edgeDistance(inner, x, z) < 3.4) continue;
          if (mine.some((o) => Math.hypot(o.x - x, o.z - z) < Math.max(o.w, o.d) / 2 + 3.6)) continue;
          panels.push({
            x,
            z,
            y: hR + 0.35,
            w: 6,
            h: 0.08,
            d: 1.15,
            yaw,
            tilt,
            start: end + 0.15 + rnd() * 0.3,
            color: "#33476a",
          });
        }
      }
    }
  }

  /* ---------- The metro line ---------- */

  const hints = M1_STATIONS.map((st) => [st.x, st.z] as [number, number]);
  const rails = ROADS.filter((r) => r.kind === "rail" && r.points.length > 1)
    .map((r) => new Route(r.points))
    .filter((r) => r.length > 60);
  const stations = rails.map((r) =>
    stationsOn(
      r,
      hints.filter(([x, z]) => r.point(r.nearest(x, z)).distanceTo(new THREE.Vector2(x, z)) < 60),
    ),
  );
  rails.forEach((r, i) =>
    buildRail(roof, r, stations[i], coarse, (s) => {
      const p = r.point(s);
      return T.trees - 0.4 + 1.4 * Math.min(1, p.length() / far) + 0.1;
    }),
  );
  const roads = ROADS.filter((r) => r.kind === "road" && r.points.length > 1)
    .map((r) => new Route(r.points))
    .filter((r) => r.length > 30);

  /* ---------- Meshes ---------- */

  for (const [look, b] of facades) {
    const mesh = new THREE.Mesh(b.geometry(), facadeMat(look));
    mesh.name = `campus-${look}`;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.customDepthMaterial = growDepth;
    group.add(mesh);
  }
  const roofMesh = new THREE.Mesh(roof.geometry(), roofMat);
  roofMesh.name = "campus-roofs";
  roofMesh.castShadow = true;
  roofMesh.receiveShadow = true;
  roofMesh.customDepthMaterial = growDepth;
  group.add(roofMesh);

  // Rooftop plant and solar panels: one instanced box, each standing on its base
  const detailMat = animate(new THREE.MeshStandardMaterial({ roughness: 0.45, metalness: 0.3 }), "pop");
  const details = [...plant, ...panels];
  if (!coarse && details.length) {
    const geo = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
    const mesh = new THREE.InstancedMesh(geo, detailMat, details.length);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const qt = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    const xAxis = new THREE.Vector3(1, 0, 0);
    const pop = new Float32Array(details.length * 2);
    const c = new THREE.Color();
    details.forEach((d, i) => {
      q.setFromAxisAngle(up, d.yaw).multiply(qt.setFromAxisAngle(xAxis, d.tilt));
      mesh.setMatrixAt(i, m.compose(new THREE.Vector3(d.x, d.y, d.z), q, new THREE.Vector3(d.w, d.h, d.d)));
      mesh.setColorAt(i, c.set(d.color));
      pop.set([d.start, 0.45], i * 2);
    });
    geo.setAttribute("aPop", new THREE.InstancedBufferAttribute(pop, 2));
    mesh.name = "campus-rooftops";
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.customDepthMaterial = depthFor("pop");
    mesh.frustumCulled = false;
    group.add(mesh);
  }

  const traffic = createTraffic(ctx, rails, stations, roads);
  group.add(traffic.object);
  const houses = createHouses(ctx, HOUSES, far);
  group.add(houses.mesh);

  const c = new THREE.Color();
  return {
    object: group,
    applyLook(k) {
      for (const m of facadeMats.values()) {
        m.color.copy(mixColor("#ffffff", "#8a92a3", k, c));
        m.emissiveIntensity = 2.3 * k;
      }
      roofMat.color.copy(mixColor("#ffffff", "#7c8494", k, c));
      uGlow.value.set("#ffcf9a").multiplyScalar(2.2 * k);
      detailMat.color.copy(mixColor("#ffffff", "#7c8494", k, c));
      traffic.applyLook(k);
      houses.applyLook(k);
    },
    update(f: Frame) {
      uShift.value = ctx.reducedMotion ? 0 : f.clock * 0.004;
      traffic.update(f);
    },
  };
}
