/*
 * The ground round the Rolex Learning Center: one mesh from the building out to the horizon,
 * stepping down into Lake Geneva at the shore and rising into a few lawn mounds, painted with
 * two canvas textures (a far one over 1.6 km and a sharper one round the building).
 *
 * The textures hold the colour in RGB and the night light in alpha: the warm pools under the
 * street lamps, the light spilling from the glass of the building and the campus, and the
 * spots at the EPFL letters. The shader lights the ground with it at night (no point lights).
 */
import * as THREE from "three";
import { AREAS, CAMPUS_BLOCKS, type Area } from "./campus-data";
import { clamp01, mixColor, random, smooth, T, type Ctx, type Frame } from "./core";
import { EPFL_LETTERS, fromLetters, lettersEllipse } from "./landmarks";
import { D, L } from "./plan";
import { aroundBuilding, GROUND, NEAR, Painter, SHORE, SHORE_GLSL, shoreZ, type Layout, type Way } from "./site-layout";

/** Where a light falls on the ground: centre, radius (m), strength 0..1 */
export interface Pool {
  x: number;
  z: number;
  r: number;
  k: number;
}

type P2 = [number, number];

const C = {
  lawn: "#8bb062",
  lawnMown: "#93b868",
  meadow: "#9fb465",
  park: "#8fb566",
  paving: "#e2ded6",
  forecourt: "#dcd8cf",
  tan: "#d9c8a3",
  tanEdge: "#c7b48d",
  pathGrey: "#dcd7cb",
  asphalt: "#868a8f",
  kerb: "#dedbd3",
  sidewalk: "#d6d2c8",
  gravel: "#cfc5ae",
  plaza: "#e4e0d7",
  sport: "#5e9f5b",
  parking: "#8f9295",
  water: "#6fa6bb",
  mulch: "#7a5e47",
};
const FIELDS = ["#c4b98a", "#a3b86a", "#8fab58", "#bfae7c", "#adbd74", "#98b25f", "#b7b77a"];
const FLOWERS = ["#f4f1e6", "#f2cf3d", "#e8574a", "#a77bd0", "#f08fb0", "#ffffff", "#f6a13a"];

const pts = (w: Way): P2[] => w.line.pts.map((p) => [p.x, p.y]);

/** A polyline moved sideways by d metres (left of its direction for d > 0) */
function offsetLine(line: P2[], d: number): P2[] {
  return line.map(([x, z], i) => {
    const [ax, az] = line[Math.max(0, i - 1)];
    const [bx, bz] = line[Math.min(line.length - 1, i + 1)];
    const dx = bx - ax;
    const dz = bz - az;
    const n = Math.hypot(dx, dz) || 1;
    return [x - (dz / n) * d, z + (dx / n) * d];
  });
}

/** Lines across a polygon, every `step` metres, along its longest edge (rows of a field, bays of a car park) */
function hatch(p: Painter, outline: P2[], step: number, style: string, width: number, across = false) {
  let best = 0;
  let ang = 0;
  outline.forEach(([x, z], i) => {
    const [x2, z2] = outline[(i + 1) % outline.length];
    const len = Math.hypot(x2 - x, z2 - z);
    if (len > best) {
      best = len;
      ang = Math.atan2(z2 - z, x2 - x);
    }
  });
  if (across) ang += Math.PI / 2;
  const xs = outline.map((q) => q[0]);
  const zs = outline.map((q) => q[1]);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
  const cz = (Math.min(...zs) + Math.max(...zs)) / 2;
  const R = Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs)) / 2 + 2;
  const g = p.g;
  g.save();
  p.trace(outline, true);
  g.clip();
  const ux = Math.cos(ang);
  const uz = Math.sin(ang);
  for (let s = -R; s <= R; s += step) {
    const ox = cx - uz * s;
    const oz = cz + ux * s;
    p.stroke(
      [
        [ox - ux * R, oz - uz * R],
        [ox + ux * R, oz + uz * R],
      ],
      width,
      style,
      { cap: "butt" },
    );
  }
  g.restore();
}

function paintArea(p: Painter, a: Area, near: boolean, rnd: () => number) {
  const o = a.outline as P2[];
  switch (a.kind) {
    case "lawn":
      p.fill(o, C.lawnMown);
      if (near) hatch(p, o, 6, "rgba(255,255,255,0.05)", 3);
      break;
    case "plaza":
      p.fill(o, C.plaza);
      if (near) {
        hatch(p, o, 2.5, "rgba(80,70,60,0.07)", 0.08);
        hatch(p, o, 2.5, "rgba(80,70,60,0.07)", 0.08, true);
      }
      break;
    case "sport":
      p.fill(o, C.sport);
      if (near) {
        hatch(p, o, 5, "rgba(255,255,255,0.05)", 2.5, true);
        p.stroke(o, 0.25, "rgba(255,255,255,0.85)", { closed: true });
      }
      break;
    case "parking":
      p.fill(o, C.parking);
      if (near) hatch(p, o, 2.6, "rgba(255,255,255,0.6)", 0.12, true);
      break;
    case "water":
      p.fill(o, C.water);
      p.stroke(o, 1.2, "rgba(220,235,240,0.6)", { closed: true });
      break;
    case "field":
      p.fill(o, FIELDS[Math.floor(rnd() * FIELDS.length)]);
      hatch(p, o, near ? 1.6 : 3, "rgba(70,60,30,0.08)", near ? 0.5 : 1);
      break;
  }
}

/** Large features of the ground, the same in both textures so they meet without a seam */
interface World {
  blobs: [number, number, number, string][];
  meadows: [number, number, number, number, number][];
  fields: [P2[], string][];
}

function worldFeatures(): World {
  const rnd = random(12);
  const H = GROUND / 2;
  const blobs: World["blobs"] = [];
  for (let i = 0; i < 520; i++) {
    const c = rnd();
    blobs.push([
      (rnd() - 0.5) * GROUND,
      (rnd() - 0.5) * GROUND,
      8 + rnd() ** 2 * 70,
      c < 0.45 ? "rgba(60,105,40,0.075)" : c < 0.85 ? "rgba(190,215,120,0.07)" : "rgba(160,160,90,0.06)",
    ]);
  }
  const meadows: World["meadows"] = [];
  for (let i = 0; i < 70; i++) {
    const x = (rnd() - 0.5) * GROUND * 0.95;
    const z = (rnd() - 0.5) * GROUND * 0.95;
    if (Math.abs(x) < L / 2 + 25 && Math.abs(z) < D / 2 + 25) continue;
    const rx = 12 + rnd() * 40;
    meadows.push([x, z, rx, rx * (0.4 + rnd() * 0.5), rnd() * Math.PI]);
  }
  const fields: World["fields"] = [];
  for (let i = 0; i < 70; i++) {
    const a = rnd() * Math.PI * 2;
    const r = 450 + rnd() * 380;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const w = 60 + rnd() * 110;
    const h = 40 + rnd() * 80;
    const rot = rnd() * 0.5 - 0.25 + (rnd() < 0.5 ? 0 : Math.PI / 2);
    const color = FIELDS[Math.floor(rnd() * FIELDS.length)];
    if (z < shoreZ(x) + 140 || Math.max(Math.abs(x), Math.abs(z)) > H + 60) continue;
    const corners: P2[] = [
      [-w, -h],
      [w, -h],
      [w, h],
      [-w, h],
    ].map(([u, v]) => [x + u * Math.cos(rot) - v * Math.sin(rot), z + u * Math.sin(rot) + v * Math.cos(rot)]);
    fields.push([corners, color]);
  }
  return { blobs, meadows, fields };
}

function paint(p: Painter, lay: Layout, world: World, near: boolean) {
  const { g } = p;
  const S = p.size;
  const rnd = random(near ? 11 : 13);
  const E = p.extent / 2;
  const inView = (x: number, z: number, r: number) => p.visible(x, z, r);

  /* Grass, with soft variation */
  g.fillStyle = C.lawn;
  g.fillRect(0, 0, S, S);
  for (const [x, z, r, c] of world.blobs) if (inView(x, z, r)) p.circle(x, z, r, c);
  if (near)
    for (let i = 0; i < 900; i++) {
      const c = rnd();
      p.circle(
        (rnd() - 0.5) * p.extent,
        (rnd() - 0.5) * p.extent,
        1.5 + rnd() * 6,
        c < 0.5 ? "rgba(60,100,40,0.06)" : "rgba(200,220,130,0.06)",
      );
    }

  /* Fields beyond the campus, and meadow patches (uncut grass, with flowers near the building) */
  for (const [corners, color] of world.fields) {
    if (!corners.some(([x, z]) => inView(x, z, 0))) continue;
    p.fill(corners, color);
    hatch(p, corners, near ? 1.5 : 3, "rgba(70,60,30,0.06)", near ? 0.5 : 1);
  }
  for (const [x, z, rx, rz, rot] of world.meadows) {
    if (!inView(x, z, rx)) continue;
    p.ellipse(x, z, rx, rz, rot, C.meadow);
    p.ellipse(x, z, rx * 0.7, rz * 0.6, rot + 0.3, "rgba(196,200,120,0.25)");
    if (near)
      for (let j = 0; j < rx * rz * 0.7; j++) {
        const a = rnd() * Math.PI * 2;
        const t = Math.sqrt(rnd());
        const u = Math.cos(a) * rx * t;
        const v = Math.sin(a) * rz * t;
        p.circle(
          x + u * Math.cos(rot) - v * Math.sin(rot),
          z + u * Math.sin(rot) + v * Math.cos(rot),
          0.12 + rnd() * 0.16,
          FLOWERS[Math.floor(rnd() * FLOWERS.length)],
        );
      }
  }

  /* The lakeside park: lawn, a gravel beach, the wet line at the water */
  if (!near) {
    const shoreLine = (off: number): P2[] => {
      const out: P2[] = [];
      for (let x = -E - 10; x <= E + 10; x += 6) out.push([x, shoreZ(x) + off]);
      return out;
    };
    const band = (a: number, b: number, style: string) => p.fill([...shoreLine(a), ...shoreLine(b).reverse()], style);
    band(-30, 110, C.park);
    for (let i = 0; i < 50; i++) {
      const x = (rnd() - 0.5) * p.extent;
      p.ellipse(x, shoreZ(x) + 30 + rnd() * 70, 10 + rnd() * 25, 6 + rnd() * 10, rnd(), "rgba(170,200,110,0.3)");
    }
    band(-30, 9, C.gravel);
    band(-30, 3.5, "#b4ab95");
  }

  /* Areas from the campus data */
  for (const a of AREAS) if (a.outline.some(([x, z]) => inView(x, z, 50))) paintArea(p, a, near, rnd);

  /* The forecourt round the building */
  p.fill(aroundBuilding(9, 14), C.forecourt);
  if (near) {
    hatch(p, aroundBuilding(9, 14), 2.5, "rgba(60,55,50,0.05)", 0.06);
    hatch(p, aroundBuilding(9, 14), 2.5, "rgba(60,55,50,0.05)", 0.06, true);
  }

  /* Aprons and soft shade round the campus buildings */
  for (const b of CAMPUS_BLOCKS) {
    if (!b.outline.some(([x, z]) => inView(x, z, 60))) continue;
    p.stroke(b.outline, 7, C.paving, { closed: true });
    p.fill(b.outline, C.paving);
  }

  /* Ways: edges first, then surfaces, then markings, so crossings join cleanly */
  const ways = lay.ways.filter((w) => w.line.pts.some((q) => inView(q.x, q.y, 30)));
  for (const w of ways) {
    const l = pts(w);
    const closed = w.line.closed;
    if (w.kind === "road") p.stroke(l, w.width + 4.6, C.sidewalk, { closed });
    if (w.kind === "local") p.stroke(l, w.width + 0.6, C.tanEdge, { closed });
    if (w.kind === "path") p.stroke(l, w.width + 0.5, "#c9c3b5", { closed });
    if (w.kind === "rail") p.stroke(l, w.width + 2, "#a99f92", { closed });
  }
  for (const w of ways) if (w.kind === "road") p.stroke(pts(w), w.width + 0.6, C.kerb, { closed: w.line.closed });
  for (const w of ways) {
    const l = pts(w);
    const closed = w.line.closed;
    switch (w.kind) {
      case "road":
        p.stroke(l, w.width, C.asphalt, { closed });
        break;
      case "local":
        p.stroke(l, w.width, C.tan, { closed });
        break;
      case "path":
        p.stroke(l, w.width, C.pathGrey, { closed });
        break;
      case "red":
      case "forecourt":
        p.stroke(l, w.width, C.paving, { closed });
        break;
      case "square":
        p.fill(l, C.plaza);
        if (near) {
          hatch(p, l, 3, "rgba(80,70,60,0.08)", 0.08);
          hatch(p, l, 3, "rgba(80,70,60,0.08)", 0.08, true);
        }
        break;
      case "rail":
        p.stroke(l, w.width, "#9a9084", { closed });
        if (near) {
          for (const s of [-1.6, 1.6]) {
            const t = offsetLine(l, s);
            p.stroke(t, 2.6, "#7d7366", { dash: [0.25, 0.4], cap: "butt" });
            for (const r of [-0.72, 0.72]) p.stroke(offsetLine(t, r), 0.1, "#55524e", { cap: "butt" });
          }
        }
        break;
    }
  }
  for (const w of ways) {
    if (w.kind !== "road") continue;
    const l = pts(w);
    // tyre wear, then the markings
    for (const s of [-w.width / 4, w.width / 4]) p.stroke(offsetLine(l, s), 1.2, "rgba(60,62,66,0.12)");
    if (w.width >= 5.5) p.stroke(l, near ? 0.15 : 0.35, "rgba(250,250,245,0.85)", { dash: [3, 6], cap: "butt" });
    if (w.width >= 7 && near)
      for (const s of [-1, 1]) p.stroke(offsetLine(l, s * (w.width / 2 - 0.35)), 0.12, "rgba(250,250,245,0.7)");
  }

  /* The esplanade in front of the EPFL letters, its dark discs in staggered rows, and their lawn */
  p.fill(lay.esplanade, C.paving);
  if (near) {
    const g2 = p.g;
    g2.save();
    p.trace(lay.esplanade, true);
    g2.clip();
    for (let row = 0; row < 16; row++)
      for (let col = 0; col < 16; col++) {
        const [x, z] = fromLetters(-17 + col * 2.4 + (row % 2) * 1.2, 7.4 + row * 2.1);
        p.ellipse(x, z, 0.62 + (col % 3) * 0.1, 0.34, -EPFL_LETTERS.rot, "rgba(112,114,118,0.38)");
      }
    g2.restore();
  }
  const ll = lay.lettersLawn;
  p.fill(lettersEllipse(ll.u, ll.w, ll.ru + 0.5, ll.rw + 0.5), C.kerb);
  p.fill(lettersEllipse(ll.u, ll.w, ll.ru, ll.rw), C.lawnMown);
  const bedL = fromLetters(ll.u - 8.4, ll.w - 0.6);
  const bedR = fromLetters(ll.u + 8.4, ll.w - 0.6);

  /* Flower beds by the entrances, the promenade and the letters */
  if (near) {
    const beds: [number, number, number, number, number][] = [
      [bedL[0], bedL[1], 1.9, 1.1, -EPFL_LETTERS.rot],
      [bedR[0], bedR[1], 1.9, 1.1, -EPFL_LETTERS.rot],
      [-45, 78, 12, 2, 0],
      [124, 64, 10, 2.2, 0.3],
      [-L / 2 - 18, 40, 2.5, 9, 0.1],
      [L / 2 + 16, 30, 2.5, 8, -0.1],
      [-20, -D / 2 - 22, 12, 2.2, 0.05],
    ];
    for (const [x, z, rx, rz, rot] of beds) {
      if (lay.mask.paved(x, z)) continue;
      p.ellipse(x, z, rx, rz, rot, C.mulch);
      for (let j = 0; j < rx * rz * 22; j++) {
        const a = rnd() * Math.PI * 2;
        const t = Math.sqrt(rnd()) * 0.95;
        const u = Math.cos(a) * rx * t;
        const v = Math.sin(a) * rz * t;
        const band = Math.floor(((u / rx + 1) / 2) * 4);
        const col = FLOWERS[(band * 2 + (rnd() < 0.25 ? 1 : 0)) % FLOWERS.length];
        p.circle(x + u * Math.cos(rot) - v * Math.sin(rot), z + u * Math.sin(rot) + v * Math.cos(rot), 0.16, col);
      }
    }
  }
}

/** The night light on the ground, as a grey image */
function paintGlow(p: Painter, pools: Pool[]) {
  const { g } = p;
  g.fillStyle = "#000";
  g.fillRect(0, 0, p.size, p.size);
  g.globalCompositeOperation = "lighter";
  // Light from the glass of the building, falling off away from the facade
  const ring = aroundBuilding(0, 2);
  for (let i = 0; i < 7; i++) p.stroke(ring, 2 + i * 3.4, `rgba(255,255,255,${0.1 - i * 0.008})`, { closed: true });
  // Light from the windows of the campus buildings
  for (const b of CAMPUS_BLOCKS)
    for (let i = 0; i < 4; i++) p.stroke(b.outline, 2 + i * 3, "rgba(255,255,255,0.05)", { closed: true });
  // Lamps and spots
  for (const q of pools) {
    if (!p.visible(q.x, q.z, q.r)) continue;
    const cx = p.px(q.x);
    const cz = p.pz(q.z);
    const r = Math.max(q.r * p.k, 1.5);
    const grad = g.createRadialGradient(cx, cz, 0, cx, cz, r);
    const k = q.k;
    grad.addColorStop(0, `rgba(255,255,255,${0.9 * k})`);
    grad.addColorStop(0.18, `rgba(255,255,255,${0.7 * k})`);
    grad.addColorStop(0.45, `rgba(255,255,255,${0.3 * k})`);
    grad.addColorStop(0.75, `rgba(255,255,255,${0.08 * k})`);
    grad.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grad;
    g.fillRect(cx - r, cz - r, 2 * r, 2 * r);
  }
  g.globalCompositeOperation = "source-over";
}

/**
 * Colour, and the night light in a second texture at half the size (the pools are soft). Both
 * stay canvases: uploading one is a copy on the GPU, where reading it back to merge the two
 * would wait for the GPU and copy 16 MB through the page.
 */
function groundTextures(size: number, extent: number, lay: Layout, world: World, pools: Pool[], near: boolean) {
  const col = new Painter(size, extent);
  paint(col, lay, world, near);
  const glow = new Painter(size / 2, extent);
  paintGlow(glow, pools);
  const make = (p: Painter, srgb: boolean) => {
    const t = new THREE.CanvasTexture(p.c);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.flipY = false; // canvas row 0 at v = 0, as the shader reads it
    t.generateMipmaps = true;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.magFilter = THREE.LinearFilter;
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    t.anisotropy = 8;
    return t;
  };
  return [make(col, true), make(glow, false)] as const;
}

/** Fine grain for the ground up close (tiles; averages out with distance) */
function detailTexture() {
  const N = 256;
  const data = new Uint8Array(N * N * 4);
  const rnd = random(5);
  const v = new Float32Array(N * N).map(() => rnd());
  // a little smoothing, wrapping round the edges so it tiles
  const s = new Float32Array(N * N);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      let sum = 0;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) sum += v[((y + dy + N) % N) * N + ((x + dx + N) % N)];
      s[y * N + x] = 0.55 * (sum / 9) + 0.45 * v[y * N + x];
    }
  for (let i = 0; i < N * N; i++) {
    const c = Math.round(clamp01((s[i] - 0.5) * 1.6 + 0.5) * 255);
    data.set([c, c, c, 255], i * 4);
  }
  const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

/** Grid lines along one axis: dense near the building, then sparser out to the horizon */
function axis(dense: number, denseStep: number, mid: number, midStep: number, far: number) {
  const v: number[] = [];
  for (let x = -dense; x <= dense + 1e-6; x += denseStep) v.push(x);
  for (let x = dense + midStep; x <= mid + 1e-6; x += midStep) v.push(x, -x);
  let step = midStep;
  let x = mid;
  while (x < far) {
    step *= 1.25;
    x = Math.min(far, x + step);
    v.push(x, -x);
  }
  return v.sort((a, b) => a - b);
}

function groundGeometry(lay: Layout, coarse: boolean) {
  const FAR = 7000;
  const xs = axis(330, coarse ? 8 : 5, 900, coarse ? 20 : 12, FAR);
  // Rows (nominal z): fine at the shore bank, dense round the building
  const zs: number[] = [];
  for (let z = SHORE - 14; z < SHORE + 14; z += coarse ? 2 : 1.4) zs.push(z);
  for (let z = SHORE + 14; z < SHORE + 70; z += 4) zs.push(z);
  for (let z = SHORE + 70; z < -330; z += coarse ? 20 : 12) zs.push(z);
  for (const z of axis(330, coarse ? 8 : 5, 900, coarse ? 20 : 12, FAR)) if (z >= -330) zs.push(z);
  // Near the shore the rows follow the shoreline, so the bank is smooth
  const warp = (zn: number) => 1 - smooth(60, 240, Math.abs(zn - SHORE));
  const nx = xs.length;
  const nz = zs.length;
  const pos = new Float32Array(nx * nz * 3);
  let i = 0;
  for (const zn of zs) {
    const w = warp(zn);
    for (const x of xs) {
      const z = zn + (shoreZ(x) - SHORE) * w;
      pos[i++] = x;
      pos[i++] = lay.heightAt(x, z);
      pos[i++] = z;
    }
  }
  const idx: number[] = [];
  for (let r = 0; r < nz - 1; r++)
    for (let c = 0; c < nx - 1; c++) {
      const a = r * nx + c;
      const b = a + 1;
      const d = a + nx;
      const e = d + 1;
      idx.push(a, d, b, b, d, e);
    }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

export interface Ground {
  mesh: THREE.Mesh;
  applyLook(night: number): void;
  update(f: Frame): void;
}

export function createGround(ctx: Ctx, lay: Layout, pools: Pool[]): Ground {
  const world = worldFeatures();
  const [far, farGlow] = groundTextures(ctx.coarse ? 1024 : 2048, GROUND, lay, world, pools, false);
  const [near, nearGlow] = groundTextures(ctx.coarse ? 1024 : 2048, NEAR, lay, world, pools, true);
  [far, farGlow, near, nearGlow].forEach((t) => ctx.keep(t));
  const detail = ctx.keep(detailTexture());
  const uniforms = {
    uFar: { value: far },
    uFarGlow: { value: farGlow },
    uNear: { value: near },
    uNearGlow: { value: nearGlow },
    uDetail: { value: detail },
    uGlowCol: { value: new THREE.Color() },
    uOuterA: { value: new THREE.Color("#9db46a") },
    uOuterB: { value: new THREE.Color("#b9b67e") },
    uGravel: { value: new THREE.Color(C.gravel) },
  };
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.93, metalness: 0 });
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vGW;")
      .replace(
        "#include <worldpos_vertex>",
        "#include <worldpos_vertex>\nvGW = (modelMatrix * vec4(transformed, 1.)).xyz;",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        /* glsl */ `#include <common>
        uniform sampler2D uFar;
        uniform sampler2D uFarGlow;
        uniform sampler2D uNear;
        uniform sampler2D uNearGlow;
        uniform sampler2D uDetail;
        uniform vec3 uGlowCol;
        uniform vec3 uOuterA;
        uniform vec3 uOuterB;
        uniform vec3 uGravel;
        varying vec3 vGW;
        ${SHORE_GLSL}
        float gHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        vec3 gAlbedo;
        float gGlow;`,
      )
      .replace(
        "#include <map_fragment>",
        /* glsl */ `{
        vec2 fuv = vGW.xz / ${GROUND.toFixed(1)} + .5;
        vec2 nuv = vGW.xz / ${NEAR.toFixed(1)} + .5;
        vec4 gt = vec4(texture2D(uFar, fuv).rgb, texture2D(uFarGlow, fuv).r);
        vec2 ne = min(nuv, 1. - nuv);
        vec4 gn = vec4(texture2D(uNear, nuv).rgb, texture2D(uNearGlow, nuv).r);
        gt = mix(gt, gn, smoothstep(0., .04, min(ne.x, ne.y)));
        vec2 fe = min(fuv, 1. - fuv);
        float wf = smoothstep(0., .06, min(fe.x, fe.y));
        // Beyond the painted ground: fields in soft patches
        vec2 cell = floor(vGW.xz / vec2(230., 170.) + vec2(0., floor(vGW.x / 230.) * .37));
        vec3 outer = mix(uOuterA, uOuterB, gHash(cell)) * (.92 + .16 * gHash(cell + 7.));
        gt.rgb = mix(outer, gt.rgb, wf);
        gt.a *= wf;
        // The shore: gravel, darker where it is wet
        float sh = vGW.z - shoreZ(vGW.x);
        gt.rgb = mix(uGravel * (.72 + .28 * smoothstep(1., 4.5, sh)), gt.rgb, smoothstep(6., 11., sh));
        // Fine grain up close
        float dd = texture2D(uDetail, vGW.xz / 2.9).r * .55 + texture2D(uDetail, vGW.xz / 12.3).r * .45;
        gt.rgb *= .87 + .26 * dd;
        gAlbedo = gt.rgb;
        gGlow = gt.a;
        diffuseColor.rgb *= gAlbedo;
      }`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        "#include <emissivemap_fragment>\ntotalEmissiveRadiance += gAlbedo * gGlow * uGlowCol;",
      )
      .replace(
        "#include <fog_fragment>",
        /* glsl */ `#include <fog_fragment>
        #ifdef USE_FOG
          gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, smoothstep(1600., 5600., length(vGW.xz)));
        #endif`,
      );
  };
  mat.customProgramCacheKey = () => "site-ground";
  const mesh = new THREE.Mesh(groundGeometry(lay, ctx.coarse), mat);
  mesh.receiveShadow = true;
  mesh.name = "ground";

  const c = new THREE.Color();
  const warm = new THREE.Color("#ffc58f");
  let night = 0;
  let lampsOn = 1;
  const setGlow = () => uniforms.uGlowCol.value.copy(warm).multiplyScalar(1.7 * night * lampsOn);
  return {
    mesh,
    applyLook(k) {
      night = k;
      mat.color.copy(mixColor("#ffffff", "#6a6e76", k, c));
      setGlow();
    },
    update(f) {
      const on = smooth(T.trees, T.done, f.build);
      if (on !== lampsOn) {
        lampsOn = on;
        setGlow();
      }
    },
  };
}
