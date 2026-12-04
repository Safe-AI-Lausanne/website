/*
 * The mountains, as a cheap ring round the scene (2.3–4.8 km, one mesh): across the lake the
 * Chablais, with the Dents du Midi to the south-east and the Vaud Alps at the east end, rising
 * behind a low strip of French shore; the Salève and the Voirons to the south-west, the lake
 * opening towards Geneva in the west, and the long Jura ridge to the north-west.
 *
 * Two bands of ridges (forested pre-Alps in front, snowy high Alps behind) with ridged noise,
 * coloured by height and slope, and an aerial haze matched to the sky (the fog colour, a little
 * bluer), so the far ridges fade in layers.
 */
import * as THREE from "three";
import { mixColor, random, smooth, type Ctx, type Frame } from "./core";

export const R0 = 2300;
export const R1 = 4800;

/* ---------- Noise ---------- */

const rp = random(2024);
const PERM = Array.from({ length: 512 }, () => rp());
const h2 = (i: number, j: number) => PERM[(((i * 73856093) ^ (j * 19349663)) >>> 0) % 512];
function vnoise(x: number, y: number) {
  const i = Math.floor(x);
  const j = Math.floor(y);
  const fx = x - i;
  const fy = y - j;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const a = h2(i, j);
  const b = h2(i + 1, j);
  const c = h2(i, j + 1);
  const d = h2(i + 1, j + 1);
  return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1;
}
/** Ridged noise in 0..~1: sharp crests, soft valleys */
function ridged(x: number, y: number, oct = 5) {
  let s = 0;
  let amp = 0.55;
  let f = 1;
  let w = 1;
  for (let o = 0; o < oct; o++) {
    let n = 1 - Math.abs(vnoise(x * f + o * 17.3, y * f - o * 9.1));
    n *= n;
    s += n * amp * w;
    w = Math.min(1, n * 1.6);
    amp *= 0.5;
    f *= 2.07;
  }
  return s;
}

/* ---------- Where the mountains are ---------- */

// Azimuth a = atan2(z, x): 0 = west, π/2 = north, ±π = east, -π/2 = south (across the lake)
const angDiff = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const bump = (a: number, c: number, w: number) => Math.exp(-((angDiff(a, c) / w) ** 2));

/** Height of the front band: the pre-Alps, the Salève and Voirons, the Jura */
const frontH = (a: number) =>
  Math.max(
    18,
    40 +
      115 * bump(a, -1.9, 0.45) +
      60 * bump(a, -2.55, 0.25) +
      55 * bump(a, -1.15, 0.16) +
      62 * bump(a, -0.62, 0.12) +
      70 * bump(a, 0.95, 0.7) +
      18 * bump(a, 2.4, 0.4) -
      40 * bump(a, -0.08, 0.32),
  );
/** Height of the back band: the high Alps */
const backH = (a: number) =>
  305 * bump(a, -2.55, 0.085) +
  235 * bump(a, -2.2, 0.13) +
  245 * bump(a, -1.97, 0.09) +
  175 * bump(a, -1.72, 0.17) +
  205 * bump(a, -2.86, 0.13) +
  190 * bump(a, 3.06, 0.12) +
  110 * bump(a, -1.38, 0.14) +
  40 * bump(a, 0.95, 0.55);
/** How jagged: the Alps are, the Jura is a smooth ridge */
const jag = (a: number) => 1 - 0.75 * bump(a, 0.95, 0.75);
/** Width of the low shore strip before the slopes start (the French shore, villages and towns) */
const strip = (a: number) => 40 + 110 * bump(a, -1.75, 0.45) + 40 * bump(a, -2.3, 0.25);

/** What depends on the azimuth alone, worked out once per column of vertices */
interface Column {
  s0: number;
  nx: number;
  j: number;
  front: number;
  back: number;
}
const column = (a: number): Column => ({
  s0: R0 + strip(a),
  nx: (a * 3000) / 190,
  j: jag(a),
  front: frontH(a),
  back: backH(a),
});

function heightAt({ s0, nx, j, front, back }: Column, r: number) {
  const ny = r / 190;
  // a little domain warp, so the crests wander instead of standing as cones
  const wx = nx + 0.9 * vnoise(nx * 0.31 + 7, ny * 0.31);
  const wy = ny * 1.25 + 0.9 * vnoise(nx * 0.31, ny * 0.31 - 5);
  const n = ridged(wx, wy);
  // Front band: rises from the shore strip, falls away behind
  const pf = smooth(s0, s0 + 320, r) * (1 - smooth(s0 + 650, s0 + 1250, r));
  const hf = front * pf * (1 - 0.5 * j + 0.95 * j * n);
  // Back band: the high Alps
  const pb = smooth(R0 + 700, R0 + 1500, r) * (1 - smooth(R1 - 600, R1, r));
  const hb = back * pb * (1 - 0.72 * j + 1.3 * j * ridged(wx * 0.8 + 50, wy * 0.8, 6));
  // The shore strip: from under the water up to a low plain
  const low =
    -6 +
    (12 + 6 * smooth(R0 + 20, s0, r) * (0.5 + 0.5 * vnoise(nx * 4, ny * 4))) *
      smooth(R0, R0 + 22, r) *
      (1 - smooth(R1 - 300, R1, r));
  // a smooth maximum, so the slopes meet the plain without a crease
  const m = Math.max(hf, hb);
  const k = Math.max(8 - Math.abs(m - low), 0) / 8;
  return Math.max(m, low) + k * k * 2;
}

/** Height of the mountains at azimuth a, radius r (metres) */
export function mountainHeight(a: number, r: number) {
  return heightAt(column(a), r);
}

/** Radii of the rings: fine at the shore, coarser up the slopes */
function rings(coarse: boolean) {
  const r: number[] = [R0];
  for (const d of [4, 10, 18, 28, 40, 55, 72, 92, 115, 140, 170]) if (!coarse || d % 2 === 0 || d > 60) r.push(R0 + d);
  let x = R0 + 170;
  while (x < R1) {
    x += x < R0 + 1300 ? (coarse ? 70 : 42) : coarse ? 110 : 70;
    r.push(Math.min(x, R1));
  }
  return r;
}

export function createMountains(ctx: Ctx) {
  const SEG = ctx.coarse ? 540 : 1080;
  const rs = rings(ctx.coarse);
  const NR = rs.length;
  const pos = new Float32Array(SEG * NR * 3);
  const hs = new Float32Array(SEG * NR);
  const cols = Array.from({ length: SEG }, (_, i) => column((i / SEG) * Math.PI * 2 - Math.PI));
  for (let r = 0; r < NR; r++)
    for (let i = 0; i < SEG; i++) {
      const a = (i / SEG) * Math.PI * 2 - Math.PI;
      const h = heightAt(cols[i], rs[r]);
      const k = r * SEG + i;
      hs[k] = h;
      pos[k * 3] = rs[r] * Math.cos(a);
      pos[k * 3 + 1] = h;
      pos[k * 3 + 2] = rs[r] * Math.sin(a);
    }
  const idx: number[] = [];
  for (let r = 0; r < NR - 1; r++)
    for (let i = 0; i < SEG; i++) {
      const a = r * SEG + i;
      const b = r * SEG + ((i + 1) % SEG);
      idx.push(a, b, a + SEG, b, b + SEG, a + SEG);
    }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();

  // Colour by height and slope: shore plain, forest, alpine meadow, rock, snow
  const nor = geo.getAttribute("normal");
  const col = new Float32Array(SEG * NR * 3);
  const C = {
    plain: new THREE.Color("#57744a"),
    town: new THREE.Color("#8a8780"),
    forest: new THREE.Color("#2b4530"),
    alp: new THREE.Color("#6a7b4b"),
    rock: new THREE.Color("#67655f"),
    cliff: new THREE.Color("#78736a"),
    snow: new THREE.Color("#eef2f7"),
  };
  const c = new THREE.Color();
  for (let r = 0; r < NR; r++)
    for (let i = 0; i < SEG; i++) {
      const k = r * SEG + i;
      const h = hs[k];
      const ny = nor.getY(k);
      const n = vnoise(i * 0.37, r * 0.53);
      const peak = Math.max(cols[i].front, cols[i].back);
      const snowLine = Math.max(190, 0.66 * peak) + n * 30;
      const treeLine = Math.min(125, 0.5 * peak) + n * 14;
      if (h < 12) c.copy(C.plain).lerp(C.town, smooth(0.3, 0.9, vnoise(i * 1.3, r * 0.9)) * 0.6);
      else if (h < treeLine) c.copy(C.forest).lerp(C.alp, smooth(0.85, 0.97, ny) * 0.35);
      else c.copy(C.alp).lerp(C.rock, smooth(treeLine, treeLine + 40, h));
      c.lerp(C.cliff, smooth(0.8, 0.5, ny) * (h > 30 ? 0.85 : 0));
      // snow holds on the gentler slopes only, so the rock shows through in gullies and on the cliffs
      c.lerp(C.snow, smooth(snowLine - 10, snowLine + 26, h) * smooth(0.56, 0.8, ny + 0.16 * n));
      col[k * 3] = c.r;
      col[k * 3 + 1] = c.g;
      col[k * 3 + 2] = c.b;
    }
  geo.setAttribute("color", new THREE.BufferAttribute(col, 3));

  const uHaze = { value: new THREE.Color() };
  const uHazeDist = { value: 9000 };
  const uSelf = { value: 0.05 };
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, fog: false });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uHaze = uHaze;
    shader.uniforms.uHazeDist = uHazeDist;
    shader.uniforms.uSelf = uSelf;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vMW;")
      .replace(
        "#include <worldpos_vertex>",
        "#include <worldpos_vertex>\nvMW = (modelMatrix * vec4(transformed, 1.)).xyz;",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nuniform vec3 uHaze;\nuniform float uHazeDist;\nuniform float uSelf;\nvarying vec3 vMW;",
      )
      .replace(
        "#include <emissivemap_fragment>",
        "#include <emissivemap_fragment>\ntotalEmissiveRadiance += vColor.rgb * uSelf * smoothstep(.7, .95, vColor.b);",
      )
      .replace(
        "#include <fog_fragment>",
        /* glsl */ `{
          float d = length(vMW - cameraPosition);
          float k = 1. - exp(-d / uHazeDist);
          k += (1. - smoothstep(-5., 130., vMW.y)) * .22;
          gl_FragColor.rgb = mix(gl_FragColor.rgb, uHaze, clamp(k, 0., .93));
        }`,
      );
  };
  mat.customProgramCacheKey = () => "site-mountains";
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = "mountains";

  const tint = new THREE.Color(0.64, 0.79, 1.06);
  const t = new THREE.Color();
  const blue = new THREE.Color();
  const fallback = new THREE.Color();
  let night = 0;
  return {
    object: mesh,
    applyLook(k: number) {
      night = k;
      mat.color.copy(mixColor("#ffffff", "#7d89a3", k, t));
      uSelf.value = 0.05 + (0.08 - 0.05) * k;
      uHazeDist.value = 9000 + (12000 - 9000) * k;
    },
    update(f: Frame) {
      void f;
      const fog = ctx.scene.fog as THREE.Fog | THREE.FogExp2 | null;
      const base = fog ? fog.color : fallback.set(night > 0.5 ? "#15171c" : "#eef1f4");
      uHaze.value.copy(base).lerp(blue.copy(base).multiply(tint), 0.78 - 0.45 * night);
    },
  };
}
