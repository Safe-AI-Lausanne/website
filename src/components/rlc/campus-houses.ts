/*
 * The town round the campus (Ecublens, Saint-Sulpice, Chavannes): HOUSES from campus-data.ts as one
 * instanced mesh of plastered houses with tiled pitched roofs. Windows repeat in metres whatever the
 * size of each house (the shader scales the UVs by the instance's size), and some are lit at night.
 */
import * as THREE from "three";
import type { House } from "./campus-data";
import { animate, canvas, depthFor, mixColor, random, T, texture, type Ctx } from "./core";

/** One texture tile: 4 x 2 window cells of 3 x 3 metres */
const CELL = 3;
const COLS = 4;
const ROWS = 2;
const WALLS = ["#f3efe6", "#efe6d2", "#f1e3cf", "#e8e8e4", "#f5ecd9", "#e9dccb", "#f2f0ea", "#e4e7e9"];

function houseTextures() {
  const P = 48; // pixels per cell
  const W = COLS * P;
  const H = ROWS * P;
  const [c, x] = canvas(W, H);
  const [gc, g] = canvas(W, H);
  const rnd = random(88);
  x.fillStyle = "#ffffff";
  x.fillRect(0, 0, W, H);
  g.fillStyle = "#000";
  g.fillRect(0, 0, W, H);
  for (let i = 0; i < COLS; i++) {
    for (let j = 0; j < ROWS; j++) {
      const x0 = i * P + P * 0.32;
      const y0 = j * P + P * 0.22;
      const w = P * 0.36;
      const h = P * 0.48;
      x.fillStyle = "#d9d4ca";
      x.fillRect(x0 - 2, y0 - 2, w + 4, h + 4);
      x.fillStyle = "#3a434b";
      x.fillRect(x0, y0, w, h);
      x.fillStyle = "rgba(170,195,210,0.3)";
      x.fillRect(x0, y0, w, h * 0.35);
      if (rnd() < 0.35) {
        // Shutters, open beside the window
        x.fillStyle = rnd() < 0.5 ? "#7f8f86" : "#9a8a76";
        x.fillRect(x0 - w * 0.5 - 2, y0, w * 0.45, h);
        x.fillRect(x0 + w + 2, y0, w * 0.45, h);
      }
      if (rnd() < 0.4) {
        g.fillStyle = rnd() < 0.8 ? "#ffc982" : "#ffe3b8";
        g.fillRect(x0, y0, w, h);
      }
    }
  }
  const map = texture(c);
  const glow = texture(gc);
  for (const t of [map, glow]) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return { map, glow };
}

/** A unit house: footprint 1 x 1 centred on the origin, eaves at y = 1, a gable roof along x */
function houseGeometry() {
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  const col: number[] = [];
  const axis: number[] = [];
  const wall = new THREE.Color("#ffffff");
  const roof = new THREE.Color("#985a48");
  const R = 0.42; // roof height, in eave heights
  const O = 0.06; // overhang
  const face = (p: number[][], n: number[], t: number[][], c: THREE.Color, ax: number) => {
    for (const i of [0, 1, 2, 0, 2, 3].slice(0, p.length === 3 ? 3 : 6)) {
      pos.push(...p[i]);
      nor.push(...n);
      uv.push(...t[i]);
      col.push(c.r, c.g, c.b);
      axis.push(ax);
    }
  };
  const h = 0.5;
  // Long walls (u along x), then gable ends (u along z)
  face(
    [
      [-h, 0, h],
      [h, 0, h],
      [h, 1, h],
      [-h, 1, h],
    ],
    [0, 0, 1],
    [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ],
    wall,
    0,
  );
  face(
    [
      [h, 0, -h],
      [-h, 0, -h],
      [-h, 1, -h],
      [h, 1, -h],
    ],
    [0, 0, -1],
    [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ],
    wall,
    0,
  );
  for (const s of [1, -1]) {
    face(
      [
        [s * h, 0, s * h],
        [s * h, 0, -s * h],
        [s * h, 1, -s * h],
        [s * h, 1, s * h],
      ],
      [s, 0, 0],
      [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ],
      wall,
      1,
    );
    face(
      [
        [s * h, 1, s * h],
        [s * h, 1, -s * h],
        [s * h, 1 + R, 0],
      ],
      [s, 0, 0],
      [
        [0, 1],
        [1, 1],
        [0.5, 1 + R],
      ],
      wall,
      1,
    );
  }
  // Roof planes, with a small overhang; their UVs sit on plain wall texels
  const n = new THREE.Vector3(0, h + O, R).normalize();
  for (const s of [1, -1]) {
    face(
      [
        [-h - O, 1 - O * R * 2, s * (h + O)],
        [h + O, 1 - O * R * 2, s * (h + O)],
        [h + O, 1 + R, 0],
        [-h - O, 1 + R, 0],
      ].map((p) => (s > 0 ? p : [-p[0], p[1], p[2]])),
      [0, n.y, s * n.z],
      [
        [0, 0],
        [0, 0],
        [0, 0],
        [0, 0],
      ],
      roof,
      0,
    );
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute("aAxis", new THREE.Float32BufferAttribute(axis, 1));
  return g;
}

export function createHouses(ctx: Ctx, houses: House[], far: number) {
  const tex = houseTextures();
  ctx.keep(tex.map);
  ctx.keep(tex.glow);
  const mat = new THREE.MeshStandardMaterial({
    map: tex.map,
    emissiveMap: tex.glow,
    emissive: "#ffffff",
    emissiveIntensity: 0,
    vertexColors: true,
    roughness: 0.9,
  });
  // Windows in metres: scale the UVs by the size of each instance
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float aAxis;")
      .replace(
        "#include <uv_vertex>",
        /* glsl */ `#include <uv_vertex>
        {
          vec3 sc = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
          vec2 k = vec2(mix(sc.x, sc.z, aAxis) / ${(COLS * CELL).toFixed(1)}, sc.y / ${(ROWS * CELL).toFixed(1)});
          vMapUv *= k;
          vEmissiveMapUv *= k;
        }`,
      );
  };
  mat.customProgramCacheKey = () => "campus-houses";
  animate(mat, "pop");

  const geo = houseGeometry();
  const mesh = new THREE.InstancedMesh(geo, mat, Math.max(1, houses.length));
  mesh.count = houses.length;
  const rnd = random(311);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const c = new THREE.Color();
  const pop = new Float32Array(houses.length * 2);
  houses.forEach((hs, i) => {
    // The angle runs from +x towards +z; a rotation about y by -angle turns +x that way
    q.setFromAxisAngle(up, -hs.angle);
    m.compose(new THREE.Vector3(hs.x, 0, hs.z), q, new THREE.Vector3(hs.w, hs.h, hs.d));
    mesh.setMatrixAt(i, m);
    mesh.setColorAt(i, c.set(WALLS[Math.floor(rnd() * WALLS.length)]));
    const d = Math.hypot(hs.x, hs.z);
    pop.set([T.trees - 0.2 + 1.8 * Math.min(1, d / far) + rnd() * 0.2, 0.6], i * 2);
  });
  geo.setAttribute("aPop", new THREE.InstancedBufferAttribute(pop, 2));
  mesh.name = "campus-houses";
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.customDepthMaterial = depthFor("pop");
  mesh.frustumCulled = false;
  mesh.visible = houses.length > 0;

  return {
    mesh,
    applyLook(k: number) {
      mat.color.copy(mixColor("#ffffff", "#858c9b", k, c));
      mat.emissiveIntensity = 2 * k;
    },
  };
}
