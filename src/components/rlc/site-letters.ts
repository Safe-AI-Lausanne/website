/*
 * The red EPFL letters: big extruded letters on a low concrete plinth, on the lawn north of the
 * Rolex Learning Center (see landmarks.ts), lit at night by small spots set in the lawn.
 * Letterforms traced from the photograph of the sculpture: a heavy geometric sans, the P with a
 * squared, rounded bowl. One merged mesh; each letter drops into place in the Landscape phase.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { animate, depthFor, T, tint, type Ctx } from "./core";
import { EPFL_LETTERS } from "./landmarks";
import { GlowKind, type Glows } from "./site-glow";
import type { Pool } from "./site-ground";

/* Letterforms in units of the letter height, measured on the photo */
const TH = 0.235; // stem
const GAP = 0.145;
const W = { E: 0.76, P: 0.8, F: 0.73, L: 0.73 };
const DEPTH = 0.42; // metres
const PLINTH_H = 0.6;

function rect(s: THREE.Shape | THREE.Path, x0: number, y0: number, x1: number, y1: number) {
  s.moveTo(x0, y0);
  s.lineTo(x1, y0);
  s.lineTo(x1, y1);
  s.lineTo(x0, y1);
  s.lineTo(x0, y0);
}

function letterShapes(): { shapes: THREE.Shape[]; x0: number; w: number }[] {
  const out: { shapes: THREE.Shape[]; x0: number; w: number }[] = [];
  let x = 0;
  const bar = (x0: number, y0: number, x1: number, y1: number) => {
    const s = new THREE.Shape();
    rect(s, x0, y0, x1, y1);
    return s;
  };
  // E: a stem and three arms
  {
    const w = W.E;
    const s = new THREE.Shape();
    s.moveTo(x, 0);
    s.lineTo(x + w, 0);
    s.lineTo(x + w, TH);
    s.lineTo(x + TH, TH);
    s.lineTo(x + TH, 0.5 - 0.105);
    s.lineTo(x + w - 0.03, 0.5 - 0.105);
    s.lineTo(x + w - 0.03, 0.5 + 0.105);
    s.lineTo(x + TH, 0.5 + 0.105);
    s.lineTo(x + TH, 1 - TH);
    s.lineTo(x + w, 1 - TH);
    s.lineTo(x + w, 1);
    s.lineTo(x, 1);
    s.lineTo(x, 0);
    out.push({ shapes: [s], x0: x, w });
    x += w + GAP;
  }
  // P: a stem and a squared bowl with rounded corners on the right
  {
    const w = W.P;
    const b0 = 0.36; // bottom of the bowl
    const r = 0.2;
    const s = new THREE.Shape();
    s.moveTo(x, 0);
    s.lineTo(x + TH, 0);
    s.lineTo(x + TH, b0);
    s.lineTo(x + w - r, b0);
    s.quadraticCurveTo(x + w, b0, x + w, b0 + r);
    s.lineTo(x + w, 1 - r);
    s.quadraticCurveTo(x + w, 1, x + w - r, 1);
    s.lineTo(x, 1);
    s.lineTo(x, 0);
    const t = 0.235;
    const ri = 0.07;
    const hole = new THREE.Path();
    hole.moveTo(x + TH, b0 + t);
    hole.lineTo(x + w - t - ri, b0 + t);
    hole.quadraticCurveTo(x + w - t, b0 + t, x + w - t, b0 + t + ri);
    hole.lineTo(x + w - t, 1 - t - ri);
    hole.quadraticCurveTo(x + w - t, 1 - t, x + w - t - ri, 1 - t);
    hole.lineTo(x + TH, 1 - t);
    hole.lineTo(x + TH, b0 + t);
    s.holes.push(hole);
    out.push({ shapes: [s], x0: x, w });
    x += w + GAP;
  }
  // F: a stem, the top arm and a shorter middle arm
  {
    const w = W.F;
    out.push({
      shapes: [
        bar(x, 0, x + TH, 1 - TH),
        bar(x, 1 - TH, x + w, 1),
        bar(x + TH, 0.5 - 0.105, x + w - 0.05, 0.5 + 0.105),
      ],
      x0: x,
      w,
    });
    x += w + GAP;
  }
  // L: a stem and the foot
  {
    const w = W.L;
    out.push({ shapes: [bar(x, TH, x + TH, 1), bar(x, 0, x + w, TH)], x0: x, w });
    x += w;
  }
  return out;
}

/** Local x of the ground spots in front of the letters (metres from the centre) */
const SPOTS = [-3.6, -1.25, 1.25, 3.6];
const SPOT_OUT = 2.1;

/** Where the spots are, in scene coordinates */
export function letterSpots(y = 0) {
  const { x, z, rot } = EPFL_LETTERS;
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  // local (u, w) → scene: u along +x rotated, w towards the front (+z rotated)
  return SPOTS.map((u) => new THREE.Vector3(x + u * c + SPOT_OUT * s, y, z - u * s + SPOT_OUT * c));
}

export const letterPools = (): Pool[] => [
  ...letterSpots().map((p) => ({ x: p.x, z: p.z, r: 2.4, k: 0.9 })),
  { x: EPFL_LETTERS.x, z: EPFL_LETTERS.z, r: 9, k: 0.35 },
];

export function createLetters(ctx: Ctx, glows: Glows, groundY: number) {
  const H = EPFL_LETTERS.h;
  const letters = letterShapes();
  const total = letters[letters.length - 1].x0 + letters[letters.length - 1].w;
  const parts: THREE.BufferGeometry[] = [];
  const setAttrs = (
    g: THREE.BufferGeometry,
    color: string,
    { glow = 0, lit = 0, pivot = [0, 0, 0], build = [T.trees, 0.5, 0, 0] } = {},
  ) => {
    const n = g.getAttribute("position").count;
    tint(g, color);
    const fill = (size: number, v: number[]) => {
      const a = new Float32Array(n * size);
      for (let i = 0; i < n; i++) a.set(v, i * size);
      return new THREE.BufferAttribute(a, size);
    };
    g.setAttribute("aGlow", fill(1, [glow]));
    g.setAttribute("aLit", fill(1, [lit]));
    g.setAttribute("aPivot", fill(3, pivot));
    g.setAttribute("aBuild", fill(4, build));
    parts.push(g);
  };

  // The letters, centred, standing on the plinth, the front face towards +z
  letters.forEach((l, i) => {
    const g = new THREE.ExtrudeGeometry(l.shapes, {
      depth: DEPTH / H,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.008,
      bevelSegments: 1,
      curveSegments: 10,
    });
    g.translate(-total / 2, 0, -DEPTH / H / 2);
    g.scale(H, H, H);
    g.translate(0, PLINTH_H, 0);
    const cx = (l.x0 + l.w / 2 - total / 2) * H;
    setAttrs(g.index ? g.toNonIndexed() : g, "#e3231b", {
      lit: 1,
      pivot: [cx, PLINTH_H, 0],
      build: [T.trees + 0.35 + i * 0.16, 0.75, (i % 2 ? -1 : 1) * 0.9, 3.5],
    });
  });
  // The plinth: low concrete, a little wider than the word
  const PW = total * H + 1.2;
  setAttrs(new THREE.BoxGeometry(PW, PLINTH_H, 1.25).translate(0, PLINTH_H / 2, 0).toNonIndexed(), "#a9a8a3", {
    lit: 0.35,
    build: [T.trees + 0.1, 0.5, 0, 0],
  });
  // The spots in the lawn
  for (const u of SPOTS) {
    const at = (g: THREE.BufferGeometry) => g.translate(u, 0, SPOT_OUT).toNonIndexed();
    const pivot = [u, 0, SPOT_OUT];
    const build = [T.trees + 1.1, 0.4, 0, 0];
    setAttrs(at(new THREE.CylinderGeometry(0.13, 0.15, 0.12, 12).translate(0, 0.06, 0)), "#3b3e42", { pivot, build });
    setAttrs(at(new THREE.CylinderGeometry(0.09, 0.09, 0.02, 12).translate(0, 0.125, 0)), "#e8e6df", {
      glow: 1,
      pivot,
      build,
    });
  }
  const geo = mergeGeometries(parts)!;

  const uSpot = { value: new THREE.Color() };
  const uLetterLight = { value: new THREE.Color() };
  // painted red reads brighter than a lambertian red in the shade: a touch of lift by day
  const uLift = { value: 0 };
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.05 });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uSpot = uSpot;
    shader.uniforms.uLetterLight = uLetterLight;
    shader.uniforms.uLift = uLift;
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nattribute float aGlow;\nattribute float aLit;\nvarying float vGlow;\nvarying float vLit;\nvarying vec3 vLocal;\nvarying vec3 vLocalN;",
      )
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvGlow = aGlow;\nvLit = aLit;\nvLocal = transformed;\nvLocalN = objectNormal;",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        /* glsl */ `#include <common>
        uniform vec3 uSpot;
        uniform vec3 uLetterLight;
        uniform float uLift;
        varying float vGlow;
        varying float vLit;
        varying vec3 vLocal;
        varying vec3 vLocalN;`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        /* glsl */ `#include <emissivemap_fragment>
        {
          // Light from the spots in the lawn: brightest low on the front faces, fanning upwards
          float fan = 0.;
          ${SPOTS.map((u) => `{ float q = (vLocal.x - ${u.toFixed(2)}) / (.7 + .35 * vLocal.y); fan += exp(-q * q); }`).join("\n")}
          float face = .25 + .75 * max(vLocalN.z, 0.) + .25 * max(vLocalN.y, 0.);
          float fall = 1.25 - .32 * clamp(vLocal.y - ${PLINTH_H.toFixed(2)}, 0., 3.);
          totalEmissiveRadiance += diffuseColor.rgb * uLetterLight * vLit * (.3 + .7 * min(fan, 1.2)) * face * fall;
          totalEmissiveRadiance += vGlow * uSpot;
          totalEmissiveRadiance += diffuseColor.rgb * uLift * vLit;
        }`,
      );
  };
  mat.customProgramCacheKey = () => "site-letters";
  animate(mat, "tile");
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(EPFL_LETTERS.x, groundY, EPFL_LETTERS.z);
  mesh.rotation.y = EPFL_LETTERS.rot;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.customDepthMaterial = depthFor("tile");
  mesh.name = "EPFL letters";

  const spotGlow = new THREE.Color("#fff1d6").multiplyScalar(2.2);
  for (const p of letterSpots(groundY + 0.2)) glows.add(p.x, p.y, p.z, spotGlow, 0.9, T.trees + 1.4, GlowKind.Spot, 2);

  const warm = new THREE.Color("#fff0dc");
  return {
    object: mesh,
    applyLook(night: number) {
      uSpot.value.copy(warm).multiplyScalar(7 * night);
      uLetterLight.value.copy(warm).multiplyScalar(1.6 * night);
      uLift.value = 0.2 * (1 - night);
    },
  };
}
