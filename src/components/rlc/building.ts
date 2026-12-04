/*
 * The Rolex Learning Center itself: the undulating shell (floor slab and roof), the silver
 * standing-seam roof with its groups of rooflights, the white edges, the glass facade with its
 * mullions, frames and curtains, and the patios, built in front of you.
 *
 * The slab is cut into tiles (like the 2.5 m CNC-cut forms it was poured on, grouped):
 * the floor tiles rise out of the ground, the glass grows up, then the roof tiles drop
 * into place. All of it is driven by uTime in the shaders (see core.ts).
 *
 * Most of the detail is drawn in the shaders rather than modelled, so it stays sharp close up
 * and cheap from afar: the roof seams and panel tones, the downlights in the ceiling, the light
 * pools on the floor at night, the curtains and frames of the glass. "Look inside"
 * (setRoofOpen) lifts the roof a little and dissolves it panel by panel, from the middle
 * outwards, into a fine x-ray grid in SAIL red; the ceiling goes with it, the glass stays.
 * About 13 draw calls in all, shadows included.
 */
import * as THREE from "three";
import { animate, Builder, canvas, clamp01, depthFor, mixColor, random, T, texture, type Ctx, type Part } from "./core";
import {
  ceilY,
  D,
  floorY,
  GLASS_IN,
  L,
  normalOf,
  PANEL,
  PATIOS,
  patioPoint,
  planUV,
  ROOFLIGHTS,
  roofLift,
  roofY,
  toPlan,
  underY,
  type Patio,
} from "./plan";

export interface Building extends Part {
  /**
   * Opens the roof to show the inside: 0 = closed, 1 = fully open. The roof lifts a little and
   * dissolves, panel by panel, into a red x-ray grid; the ceiling goes too; the glass stays.
   */
  setRoofOpen(t: number): void;
}

const RED = "#d7141b";
const RED_NIGHT = "#ff5459";
const LIP = 0.06; // the bright metal lip round every roof edge stands this far above the roof
const DROP = 0.15; // the white fascia hangs this far below the ceiling
const CAP = 0.32; // and caps the roof edge this far in

/* ---------- Textures painted in plan coordinates (north at the top of the canvas) ---------- */

const planCanvas = (w: number) => canvas(w, Math.round((w * D) / L));
const toCanvas = (c: CanvasRenderingContext2D, x: number, z: number): [number, number] => {
  const { u, v } = toPlan(x, z);
  return [u * c.canvas.width, v * c.canvas.height];
};

function patioPath(c: CanvasRenderingContext2D, p: Patio, grow = 0) {
  c.beginPath();
  for (let k = 0; k <= 120; k++) {
    const q = patioPoint(p, (k / 120) * Math.PI * 2, grow);
    const [x, y] = toCanvas(c, q.x, q.y);
    if (k === 0) c.moveTo(x, y);
    else c.lineTo(x, y);
  }
  c.closePath();
}

/** White where the roof is, black where the patios cut through it */
function patioAlpha(w: number) {
  const [c, x] = planCanvas(w);
  x.fillStyle = "#fff";
  x.fillRect(0, 0, c.width, c.height);
  x.fillStyle = "#000";
  for (const p of PATIOS) {
    patioPath(x, p);
    x.fill();
  }
  return texture(c, false);
}

/** Large, soft weathering of the metal roof (the seams and panel tones are drawn in the shader) */
function roofMottle(w: number) {
  const [c, x] = planCanvas(w);
  x.fillStyle = "#fff";
  x.fillRect(0, 0, c.width, c.height);
  const rnd = random(9);
  for (let i = 0; i < 320; i++) {
    const px = rnd() * c.width;
    const py = rnd() * c.height;
    const r = (0.015 + rnd() * rnd() * 0.12) * c.width;
    const rgb = rnd() < 0.62 ? "88,96,104" : "255,255,255";
    const g = x.createRadialGradient(px, py, 0, px, py, r);
    g.addColorStop(0, `rgba(${rgb},${0.025 + rnd() * 0.045})`);
    g.addColorStop(1, `rgba(${rgb},0)`);
    x.fillStyle = g;
    x.fillRect(px - r, py - r, 2 * r, 2 * r);
  }
  // A faint darkening where water runs off round the patio rims
  x.lineWidth = c.width * 0.004;
  x.strokeStyle = "rgba(90,98,104,0.07)";
  for (const p of PATIOS) {
    patioPath(x, p, 0.9);
    x.stroke();
  }
  return texture(c);
}

/** The floor: pale inside, tan in the courtyards (darker at their edges, under the glass) */
function floorMap(w: number) {
  const [c, x] = planCanvas(w);
  x.fillStyle = "#e6e2da";
  x.fillRect(0, 0, c.width, c.height);
  const rnd = random(5);
  const k = c.width / L;
  for (const p of PATIOS) {
    x.save();
    patioPath(x, p);
    x.clip();
    x.fillStyle = "#b39276";
    x.fill();
    // Soft weathering, then a fine grain
    for (let i = 0; i < 40; i++) {
      const [a, b] = toCanvas(x, p.x + (rnd() - 0.5) * 2 * p.a, p.z + (rnd() - 0.5) * 2 * p.b);
      const r = (2 + rnd() * 6) * k;
      const rgb = rnd() < 0.5 ? "90,60,36" : "236,214,190";
      const g = x.createRadialGradient(a, b, 0, a, b, r);
      g.addColorStop(0, `rgba(${rgb},${0.05 + rnd() * 0.07})`);
      g.addColorStop(1, `rgba(${rgb},0)`);
      x.fillStyle = g;
      x.fillRect(a - r, b - r, 2 * r, 2 * r);
    }
    for (let i = 0, n = Math.round(p.a * p.b * 6); i < n; i++) {
      x.fillStyle = rnd() < 0.5 ? `rgba(70,42,20,${0.06 + rnd() * 0.08})` : `rgba(255,240,220,${0.05 + rnd() * 0.07})`;
      const [a, b] = toCanvas(x, p.x + (rnd() - 0.5) * 2 * p.a, p.z + (rnd() - 0.5) * 2 * p.b);
      x.fillRect(a, b, 1, 1);
    }
    x.lineWidth = 2.4 * k;
    x.strokeStyle = "rgba(60,38,22,0.16)";
    patioPath(x, p);
    x.stroke();
    x.restore();
  }
  return texture(c);
}

/** A small hooded rooflight on a 1 x 1 m footprint: 0.5 m high at the south, 0.2 m at the north, glazed slope */
function hoodGeometry() {
  const b = new Builder({ aGlaze: 1 });
  const P = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const [hb, hf] = [0.5, 0.2];
  const v = [P(-0.5, 0, -0.5), P(0.5, 0, -0.5), P(0.5, 0, 0.5), P(-0.5, 0, 0.5)];
  const t = [P(-0.5, hb, -0.5), P(0.5, hb, -0.5), P(0.5, hf, 0.5), P(-0.5, hf, 0.5)];
  const solid = { aGlaze: [0] };
  b.quad(v[0], v[1], t[0], t[1], P(0, 0, -1), solid);
  b.quad(v[3], v[2], t[3], t[2], P(0, 0, 1), solid);
  b.quad(v[0], v[3], t[0], t[3], P(-1, 0, 0), solid);
  b.quad(v[1], v[2], t[1], t[2], P(1, 0, 0), solid);
  b.quad(t[0], t[1], t[3], t[2], P(0, 1, hb - hf).normalize(), { aGlaze: [1] });
  return b.geometry();
}

/* ---------- Shader pieces shared by the building's materials ---------- */

const f = (n: number) => n.toFixed(3);
const GLSL = /* glsl */ `
  uniform float uOpen;
  uniform float uNight;
  uniform vec3 uRed;
  float rlcHash(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * .1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }
  // Panel coordinates: 2.5 m panels counted from the south-east corner
  vec2 rlcPanel(vec2 xz) { return (xz + vec2(${f(L / 2)}, ${f(D / 2)})) / ${f(PANEL)}; }
  // When a roof panel dissolves as the roof opens: from the middle outwards, panel by panel
  float rlcOrder(vec2 xz) {
    float r = length(xz / vec2(${f(L / 2)}, ${f(D / 2)})) * .7071;
    return .4 * rlcHash(floor(rlcPanel(xz)) + 7.) + .6 * clamp(r, 0., 1.);
  }
  float rlcFront(float speed) { return uOpen * speed - .08; }
`;
const after = (src: string, chunk: string, code: string) =>
  src.replace(`#include <${chunk}>`, `#include <${chunk}>\n${code}`);
const before = (src: string, chunk: string, code: string) =>
  src.replace(`#include <${chunk}>`, `${code}\n#include <${chunk}>`);
/** Passes the rest position (before the construction motion) to the fragment shader */
const PLAN_VERT = (s: { vertexShader: string; fragmentShader: string }) => {
  s.vertexShader = after(
    after(s.vertexShader, "common", "varying vec2 vPlan;"),
    "begin_vertex",
    "vPlan = position.xz;",
  );
  s.fragmentShader = after(s.fragmentShader, "common", "varying vec2 vPlan;");
};

/* ---------- The building ---------- */

export function createBuilding(ctx: Ctx): Building {
  const group = new THREE.Group();
  group.name = "building";
  const coarse = ctx.coarse;

  const uniforms = {
    uOpen: { value: 0 },
    uNight: { value: 0 },
    uRed: { value: new THREE.Color(RED) },
  };
  /** Adds the shared uniforms and GLSL, then the material's own edits; give each a unique key */
  function patch<M extends THREE.Material>(
    m: M,
    key: string,
    edit: (s: THREE.WebGLProgramParametersWithUniforms) => void,
  ) {
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, uniforms);
      s.vertexShader = after(s.vertexShader, "common", GLSL);
      s.fragmentShader = after(s.fragmentShader, "common", GLSL);
      edit(s);
    };
    m.customProgramCacheKey = () => `rlc-${key}`;
    return m;
  }

  const alpha = ctx.keep(patioAlpha(coarse ? 1024 : 2048));
  const mottle = ctx.keep(roofMottle(coarse ? 512 : 1024));
  const floorTex = ctx.keep(floorMap(coarse ? 1024 : 2048));

  /* The roof: silver standing-seam metal on a 2.5 m grid, each panel a slightly different tone */
  const roofMat = new THREE.MeshStandardMaterial({
    color: "#caced1",
    map: mottle,
    alphaMap: alpha,
    alphaTest: 0.5,
    alphaToCoverage: true, // soft patio edges, and the fine lines of the x-ray grid
    roughness: 0.42,
    metalness: 0.28,
    shadowSide: THREE.DoubleSide,
  });
  patch(roofMat, "roof", (s) => {
    PLAN_VERT(s);
    let fs = after(
      s.fragmentShader,
      "alphatest_fragment",
      /* glsl */ `
      vec2 rP = rlcPanel(vPlan);
      vec2 rF = fract(rP);
      vec2 rW = fwidth(vPlan); // metres per pixel
      vec2 rD = min(rF, 1. - rF) * ${f(PANEL)}; // metres to the nearest seam
      vec2 rVis = 1. - smoothstep(vec2(.05), vec2(.32), rW / ${f(PANEL)}); // seams fade as panels shrink on screen
      // Long sheets run north-south between the seams; each sheet and each panel a slightly different tone
      float rTone = .8 * rlcHash(vec2(floor(rP.x), 5.)) + .2 * rlcHash(floor(rP));
      float rTone2 = rlcHash(floor(rP) + 31.7);
      // Standing seams run north-south; the cross joints are finer
      float rSeam = (1. - smoothstep(.025 - rW.x * .5, .025 + rW.x * .5, rD.x)) * rVis.x;
      float rHalo = (1. - smoothstep(.03, .14 + rW.x, rD.x)) * rVis.x;
      float rJoint = (1. - smoothstep(.008 - rW.y * .5, .008 + rW.y * .5, rD.y)) * rVis.y;
      float rCan = 1. + .025 * (sin(rF.x * 3.1416) - .64) * rVis.x; // the sheets bow a little between seams
      diffuseColor.rgb *= (1. + (rTone - .5) * .05) * rCan * (1. - .3 * rSeam - .06 * rJoint + .07 * (rHalo - rSeam));
      // Opening: panels dissolve from the middle outwards; what is gone leaves a fine red grid
      float rOrd = rlcOrder(vPlan);
      float rFront = rlcFront(1.2);
      float rGone = step(rOrd, rFront);
      float rBurn = (1. - smoothstep(0., .08, rOrd - rFront)) * (1. - rGone);
      vec2 rD10 = abs(fract((vPlan + vec2(${f(L / 2)}, ${f(D / 2)})) / 10. + .5) - .5) * 10.;
      vec2 rD30 = abs(fract((vPlan + vec2(${f(L / 2)}, ${f(D / 2)})) / 30. + .5) - .5) * 30.;
      // Each grid shows only while its lines are far enough apart on screen
      vec2 rL10 = (1. - smoothstep(rW * .2, rW * .9, rD10)) * (1. - smoothstep(.05, .14, rW / 10.));
      vec2 rL30 = (1. - smoothstep(rW * .2, rW * .9, rD30)) * (1. - smoothstep(.05, .14, rW / 30.));
      vec2 rL25 = (1. - smoothstep(rW * .2, rW * .9, rD)) * (1. - smoothstep(.04, .12, rW / ${f(PANEL)}));
      // A light touch: the 30 m grid reads, the finer ones only whisper, so the interior stays the subject
      float rX = max(max(max(rL30.x, rL30.y), .5 * max(rL10.x, rL10.y)), .25 * max(rL25.x, rL25.y));
      if (rGone > .5) {
        diffuseColor.a *= rX * .55;
        if (diffuseColor.a < .02) discard;
      }`,
    );
    fs = after(
      fs,
      "roughnessmap_fragment",
      "roughnessFactor = clamp(roughnessFactor + (rTone2 - .5) * .07 + .18 * rSeam, .06, 1.);",
    );
    fs = after(
      fs,
      "emissivemap_fragment",
      /* glsl */ `{
        vec2 e = abs(rF - .5);
        totalEmissiveRadiance += uRed * rBurn * (.25 + 1.6 * smoothstep(.38, .5, max(e.x, e.y)));
      }`,
    );
    s.fragmentShader = before(fs, "opaque_fragment", "if (rGone > .5) outgoingLight = uRed * 1.4;");
  });
  animate(roofMat, "tile");
  const roofDepth = new THREE.MeshDepthMaterial({ alphaMap: alpha, alphaTest: 0.5 });
  patch(roofDepth, "roof-depth", (s) => {
    PLAN_VERT(s);
    s.fragmentShader = after(s.fragmentShader, "alphatest_fragment", "if (rlcOrder(vPlan) < rlcFront(1.2)) discard;");
  });
  animate(roofDepth, "tile");

  /* The ceiling: white, with a grid of round downlights that glow at night */
  const ceilingMat = new THREE.MeshStandardMaterial({
    color: "#f3f2ee",
    alphaMap: alpha,
    alphaTest: 0.5,
    roughness: 0.9,
    emissive: "#ffe0b8",
  });
  patch(ceilingMat, "ceiling", (s) => {
    PLAN_VERT(s);
    let fs = after(
      s.fragmentShader,
      "alphatest_fragment",
      /* glsl */ `
      vec2 cW2 = fwidth(vPlan);
      if (rlcOrder(vPlan) < rlcFront(1.9)) discard;`,
    );
    fs = after(
      fs,
      "emissivemap_fragment",
      /* glsl */ `{
        float d = length(fract(rlcPanel(vPlan)) - .5) * ${f(PANEL)}; // metres to the nearest downlight
        float w = length(cW2);
        float lamp = 1. - smoothstep(.16 - w * .5, .16 + w * .5, d);
        lamp = mix(lamp, .013, smoothstep(.12, .4, w)); // smaller than a pixel: spread over the panel
        totalEmissiveRadiance = emissive * (lamp * mix(.25, 9., uNight) + uNight * .2);
        // By day the white ceiling is lit by daylight through the glass, as the sun cannot reach it
        totalEmissiveRadiance += diffuseColor.rgb * (1. - uNight) * .3;
      }`,
    );
    s.fragmentShader = fs;
  });
  animate(ceilingMat, "tile");

  /* The floor: pale inside, tan courtyards; at night, pools of light under the downlights */
  const floorMat = new THREE.MeshStandardMaterial({
    map: floorTex,
    roughness: 0.75,
    emissive: "#ffcf98",
    emissiveMap: alpha, // only inside, not in the courtyards
  });
  patch(floorMat, "floor", (s) => {
    PLAN_VERT(s);
    s.fragmentShader = after(
      s.fragmentShader,
      "emissivemap_fragment",
      /* glsl */ `{
        float d = length(fract(rlcPanel(vPlan)) - .5) * ${f(PANEL)};
        float pool = 1. - smoothstep(0., 1.3, d);
        totalEmissiveRadiance *= uNight * (.28 + .75 * pool * pool);
      }`,
    );
  });
  animate(floorMat, "tile");

  /* The underside (smooth light concrete) and the white slab edges, in one mesh with vertex colours */
  const shellMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, shadowSide: THREE.DoubleSide });
  patch(shellMat, "shell", (s) => {
    s.vertexShader = after(
      after(s.vertexShader, "common", "varying float vDown;"),
      "begin_vertex",
      "vDown = max(0., -normal.y);",
    );
    // Light bounced up from the paving keeps the underside of the arches pale, as in photographs
    s.fragmentShader = after(
      after(s.fragmentShader, "common", "varying float vDown;"),
      "emissivemap_fragment",
      "totalEmissiveRadiance += diffuseColor.rgb * vDown * mix(vec3(.4, .42, .45), vec3(.05, .04, .03), uNight);",
    );
  });
  animate(shellMat, "tile");

  /* The white fascia and the bright lip round the roof and every patio */
  const rimMat = new THREE.MeshStandardMaterial({
    color: "#f6f6f3",
    roughness: 0.45,
    metalness: 0.15,
    side: THREE.DoubleSide,
    alphaToCoverage: true, // for the fine red lines when the roof opens
  });
  // vEdge: 0 at the bottom of the fascia, 1 at its top, -1 on the cap
  const rimEdit = (s: THREE.WebGLProgramParametersWithUniforms) => {
    PLAN_VERT(s);
    s.vertexShader = after(after(s.vertexShader, "common", "varying float vEdge;"), "begin_vertex", "vEdge = uv.y;");
    s.fragmentShader = after(s.fragmentShader, "common", "varying float vEdge;");
  };
  patch(rimMat, "rim", (s) => {
    rimEdit(s);
    let fs = after(
      s.fragmentShader,
      "alphatest_fragment",
      /* glsl */ `
      float eOrd = rlcOrder(vPlan);
      float eFront = rlcFront(1.2);
      float eGone = step(eOrd, eFront);
      float eW = fwidth(vEdge);
      if (eGone > .5) {
        // The caps go; the fascia stays as two fine red lines, along its top and its bottom
        if (vEdge < -.5) discard;
        diffuseColor.a *= max(
          1. - smoothstep(eW * .3, eW * 1.2, 1. - vEdge),
          .6 * (1. - smoothstep(eW * .3, eW * 1.2, vEdge))
        );
        if (diffuseColor.a < .02) discard;
      }
      float eBurn = (1. - smoothstep(0., .08, eOrd - eFront)) * (1. - eGone);`,
    );
    // At night the white fascia still reads faintly, lit by the glow from inside
    fs = after(
      fs,
      "emissivemap_fragment",
      "totalEmissiveRadiance += uRed * eBurn * 1.2 + diffuseColor.rgb * uNight * .05 * (1. - eGone);",
    );
    s.fragmentShader = before(fs, "opaque_fragment", "if (eGone > .5) outgoingLight = uRed * 1.5;");
  });
  animate(rimMat, "tile");
  const rimDepth = new THREE.MeshDepthMaterial();
  patch(rimDepth, "rim-depth", (s) => {
    rimEdit(s);
    s.fragmentShader = after(s.fragmentShader, "alphatest_fragment", "if (rlcOrder(vPlan) < rlcFront(1.2)) discard;");
  });
  animate(rimDepth, "tile");

  /* Glass: slightly blue-green, reflecting the sky; curtains drawn in some bays; thin frames top and bottom */
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: "#34565e",
    roughness: 0.05,
    metalness: 0,
    ior: 1.5,
    transparent: true,
    opacity: 0.5,
    envMapIntensity: 1.8,
    side: THREE.DoubleSide,
    depthWrite: false,
    emissive: "#ffcf98",
  });
  patch(glassMat, "glass", (s) => {
    s.vertexShader = after(after(s.vertexShader, "common", "varying vec2 vGlass;"), "begin_vertex", "vGlass = uv;");
    let fs = after(s.fragmentShader, "common", "varying vec2 vGlass;");
    fs = after(
      fs,
      "alphatest_fragment",
      /* glsl */ `
      // vGlass: x counts the bays between mullions, y runs from the floor (0) to the ceiling (1)
      float gBay = floor(vGlass.x);
      float gH = rlcHash(vec2(gBay, 3.7));
      float gH2 = rlcHash(vec2(gBay, 9.1));
      float gX = fract(vGlass.x);
      float gWx = fwidth(vGlass.x);
      float gWy = fwidth(vGlass.y);
      // Curtains: drawn, half drawn or open
      float gCur = gH < .2 ? 1. : gH < .34 ? step(gX, .3 + .45 * gH2) : 0.;
      float gFold = 1. + .08 * sin(vGlass.x * 43.98) * (1. - smoothstep(.03, .08, gWx));
      // seen through the tinted glass
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.52, .55, .5) * gFold, gCur * .85);
      diffuseColor.a = mix(diffuseColor.a, .86, gCur);
      // Head and sill frames, about 6 cm
      float gFrame = 1. - smoothstep(.016, .016 + gWy, min(vGlass.y, 1. - vGlass.y));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.03, .035, .04), gFrame);
      diffuseColor.a = max(diffuseColor.a, gFrame);`,
    );
    fs = after(
      fs,
      "emissivemap_fragment",
      // At night the rooms glow through: brightest where the curtains are drawn, like lanterns
      "totalEmissiveRadiance = emissive * uNight * (.55 + .9 * gH2) * mix(.2, 1.3, gCur) * (1. - gFrame);",
    );
    s.fragmentShader = before(
      fs,
      "opaque_fragment",
      /* glsl */ `{
        // More reflective at grazing angles, and reflections at full strength whatever the opacity
        float fr = pow(1. - clamp(abs(dot(normalize(vViewPosition), normal)), 0., 1.), 5.);
        diffuseColor.a = mix(diffuseColor.a, 1., fr * .8);
        outgoingLight += totalSpecular * (1. / max(diffuseColor.a, .25) - 1.);
      }`,
    );
  });
  animate(glassMat, "grow");

  const mullionMat = animate(new THREE.MeshStandardMaterial({ metalness: 0.5, roughness: 0.4 }), "grow");

  const lightMat = new THREE.MeshStandardMaterial({
    color: "#f4f5f5",
    roughness: 0.4,
    metalness: 0.1,
    emissive: "#ffd7a0",
  });
  patch(lightMat, "rooflight", (s) => {
    s.vertexShader = after(
      after(s.vertexShader, "common", "attribute float aGlaze;\nvarying float vGlaze;"),
      "begin_vertex",
      /* glsl */ `
      vGlaze = aGlaze;
      vec3 sC = (instanceMatrix * vec4(0., 0., 0., 1.)).xyz;
      transformed *= smoothstep(rlcFront(1.2), rlcFront(1.2) + .05, rlcOrder(sC.xz));`,
    );
    let fs = after(s.fragmentShader, "common", "varying float vGlaze;");
    fs = after(fs, "color_fragment", "diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.62, .68, .72), vGlaze);");
    fs = after(fs, "roughnessmap_fragment", "roughnessFactor = mix(roughnessFactor, .25, vGlaze);");
    s.fragmentShader = after(fs, "emissivemap_fragment", "totalEmissiveRadiance *= uNight * vGlaze * .22;");
  });
  animate(lightMat, "pop");

  /* The slab: four surfaces (roof, ceiling, floor, underside), cut into tiles that assemble */
  const TX = 10;
  const TZ = 8;
  const TW = L / TX;
  const TD = D / TZ;
  const SX = coarse ? 8 : 12;
  const SZ = coarse ? 7 : 11;
  const rnd = random(21);
  const tiles = Array.from({ length: TX * TZ }, (_, i) => {
    const tx = i % TX;
    const tz = Math.floor(i / TX);
    const u = (tx + 0.5) / TX; // 0 at the east edge
    const v = 1 - (tz + 0.5) / TZ; // 0 at the north edge
    const jitter = rnd() * 0.12;
    return {
      x: -L / 2 + (tx + 0.5) * TW,
      z: -D / 2 + (tz + 0.5) * TD,
      floor: [T.floor + (u * 0.8 + (1 - v) * 0.2 + jitter) * T.floorSpread * 0.9, T.floorDur, (rnd() - 0.5) * 0.25, -9],
      roof: [T.roof + ((1 - v) * 0.5 + u * 0.5 + jitter) * T.roofSpread * 0.9, T.roofDur, (rnd() - 0.5) * 1.1, 34],
    };
  });
  type Tile = (typeof tiles)[number];
  const tileAt = (x: number, z: number) => {
    const tx = Math.min(TX - 1, Math.max(0, Math.floor((x + L / 2) / TW)));
    const tz = Math.min(TZ - 1, Math.max(0, Math.floor((z + D / 2) / TD)));
    return tiles[tz * TX + tx];
  };
  // The ceiling pivots with the roof and the underside with the floor, so each pair moves as one piece
  const roofAttrs = (t: Tile) => ({ aPivot: [t.x, roofY(t.x, t.z), t.z], aBuild: t.roof });
  const floorAttrs = (t: Tile) => ({ aPivot: [t.x, floorY(t.x, t.z), t.z], aBuild: t.floor });

  function surface(
    b: Builder,
    fy: (x: number, z: number) => number,
    down: boolean,
    which: "floor" | "roof",
    extra: Record<string, number[]> = {},
  ) {
    const n = new THREE.Vector3();
    for (const t of tiles) {
      const x0 = t.x - TW / 2;
      const z0 = t.z - TD / 2;
      const attrs = { ...(which === "roof" ? roofAttrs(t) : floorAttrs(t)), ...extra };
      const grid: THREE.Vector3[] = [];
      const norms: THREE.Vector3[] = [];
      for (let a = 0; a <= SX; a++) {
        for (let c = 0; c <= SZ; c++) {
          const x = x0 + (a / SX) * TW;
          const z = z0 + (c / SZ) * TD;
          grid.push(new THREE.Vector3(x, fy(x, z), z));
          norms.push(normalOf(fy, x, z, down, n).clone());
        }
      }
      const at = (a: number, c: number) => a * (SZ + 1) + c;
      for (let a = 0; a < SX; a++) {
        for (let c = 0; c < SZ; c++) {
          const quad = [at(a, c), at(a, c + 1), at(a + 1, c), at(a, c + 1), at(a + 1, c + 1), at(a + 1, c)];
          if (down) quad.reverse();
          for (const i of quad) b.vertex(grid[i], norms[i], attrs, planUV(grid[i].x, grid[i].z));
        }
      }
    }
    return b;
  }

  const roofGroup = new THREE.Group(); // everything that lifts away when the roof opens
  group.add(roofGroup);
  const addMesh = (
    parent: THREE.Object3D,
    g: THREE.BufferGeometry,
    m: THREE.Material,
    cast: boolean,
    receive: boolean,
    depth?: THREE.Material,
  ) => {
    const mesh = new THREE.Mesh(g, m);
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
    if (depth) mesh.customDepthMaterial = depth;
    mesh.frustumCulled = false; // tiles start far from their final place
    parent.add(mesh);
    return mesh;
  };
  const tileBuilder = () => new Builder({ aPivot: 3, aBuild: 4 });
  const roof = addMesh(
    roofGroup,
    surface(tileBuilder(), roofY, false, "roof").geometry(),
    roofMat,
    true,
    true,
    roofDepth,
  );
  const ceiling = addMesh(roofGroup, surface(tileBuilder(), ceilY, true, "roof").geometry(), ceilingMat, false, false);
  addMesh(group, surface(tileBuilder(), floorY, false, "floor").geometry(), floorMat, false, true);

  const soffit = new THREE.Color("#e3e5e7");
  const slabWhite = new THREE.Color("#f4f4f1");
  const shell = new Builder({ aPivot: 3, aBuild: 4, color: 3 });
  surface(shell, underY, true, "floor", { color: [soffit.r, soffit.g, soffit.b] });

  /* Edges: fascias and slab edges (moving with their tiles) and glass (growing up), round the outside and the patios */
  const rims = new Builder({ aPivot: 3, aBuild: 4 });
  const glass = new Builder({ aGrow: 3 });
  const mullions: { x: number; z: number; yaw: number; h: number; base: number; start: number; patio: boolean }[] = [];
  const v2 = (x: number, z: number) => new THREE.Vector2(x, z);
  const v3 = (p: THREE.Vector2, y: number) => new THREE.Vector3(p.x, y, p.y);

  /** The fascia (from below the ceiling to the lip) and the cap along the roof edge from a to b; n faces out */
  function rim(a: THREE.Vector2, b: THREE.Vector2, n: THREE.Vector3, t: Tile) {
    const attrs = roofAttrs(t);
    rims.wall(
      a,
      b,
      ceilY(a.x, a.y) - DROP,
      roofY(a.x, a.y) + LIP,
      ceilY(b.x, b.y) - DROP,
      roofY(b.x, b.y) + LIP,
      n,
      attrs,
      attrs,
      [
        [0, 0],
        [0, 0],
        [0, 1],
        [0, 1],
      ],
    );
    const ai = a.clone().addScaledVector(v2(n.x, n.z), -CAP);
    const bi = b.clone().addScaledVector(v2(n.x, n.z), -CAP);
    const mid = a.clone().add(b).multiplyScalar(0.5);
    rims.quad(
      v3(a, roofY(a.x, a.y) + LIP),
      v3(b, roofY(b.x, b.y) + LIP),
      v3(ai, roofY(ai.x, ai.y) + LIP),
      v3(bi, roofY(bi.x, bi.y) + LIP),
      normalOf(roofY, mid.x, mid.y),
      attrs,
      attrs,
      [
        [0, -1],
        [0, -1],
        [0, -1],
        [0, -1],
      ],
    );
  }

  function pane(ga: THREE.Vector2, gb: THREE.Vector2, n: THREE.Vector3, start: number, ua: number, ub: number) {
    glass.wall(
      ga,
      gb,
      floorY(ga.x, ga.y),
      ceilY(ga.x, ga.y),
      floorY(gb.x, gb.y),
      ceilY(gb.x, gb.y),
      n,
      { aGrow: [start, T.glassDur, floorY(ga.x, ga.y)] },
      { aGrow: [start, T.glassDur, floorY(gb.x, gb.y)] },
      [
        [ua, 0],
        [ub, 0],
        [ua, 1],
        [ub, 1],
      ],
    );
  }

  const outline: { a: THREE.Vector2; b: THREE.Vector2; n: THREE.Vector3 }[] = [];
  const corners = [
    [-L / 2, D / 2, 0, 1],
    [L / 2, D / 2, 1, 0],
    [L / 2, -D / 2, 0, -1],
    [-L / 2, -D / 2, -1, 0],
  ] as const;
  const STEP = coarse ? 2 : 1.4;
  corners.forEach(([x, z, nx, nz], i) => {
    const [x2, z2] = corners[(i + 1) % 4];
    const steps = Math.ceil(Math.hypot(x2 - x, z2 - z) / STEP);
    for (let k = 0; k < steps; k++) {
      outline.push({
        a: v2(x + ((x2 - x) * k) / steps, z + ((z2 - z) * k) / steps),
        b: v2(x + ((x2 - x) * (k + 1)) / steps, z + ((z2 - z) * (k + 1)) / steps),
        n: new THREE.Vector3(nx, 0, nz),
      });
    }
  });
  const perimeter = 2 * (L + D);
  const white = { color: [slabWhite.r, slabWhite.g, slabWhite.b] };
  let run = 0;
  for (const { a, b, n } of outline) {
    const mid = a.clone().add(b).multiplyScalar(0.5);
    const t = tileAt(mid.x, mid.y);
    rim(a, b, n, t);
    shell.wall(a, b, underY(a.x, a.y), floorY(a.x, a.y), underY(b.x, b.y), floorY(b.x, b.y), n, {
      ...floorAttrs(t),
      ...white,
    });
    // Glass, set back from the edge, grows round the building like a wave
    const inset = v2(n.x, n.z).multiplyScalar(-GLASS_IN);
    const ga = a.clone().add(inset);
    const gb = b.clone().add(inset);
    const len = a.distanceTo(b);
    pane(ga, gb, n, T.glass + (run / perimeter) * T.glassSpread + 0.12, run / PANEL, (run + len) / PANEL);
    for (let s = (PANEL - (run % PANEL)) % PANEL; s < len; s += PANEL) {
      const p = ga.clone().lerp(gb, s / len);
      mullions.push({
        x: p.x,
        z: p.y,
        yaw: Math.atan2(n.x, n.z),
        h: ceilY(p.x, p.y) - floorY(p.x, p.y),
        base: floorY(p.x, p.y),
        start: T.glass + ((run + s) / perimeter) * T.glassSpread,
        patio: false,
      });
    }
    run += len;
  }

  const N = coarse ? 64 : 96;
  PATIOS.forEach((p, pi) => {
    const start = T.glass + 0.35 + (pi / PATIOS.length) * 0.6;
    const ring = Array.from({ length: N + 1 }, (_, k) => patioPoint(p, (k / N) * Math.PI * 2, GLASS_IN));
    let total = 0;
    for (let k = 0; k < N; k++) total += ring[k].distanceTo(ring[k + 1]);
    const bays = Math.max(4, Math.round(total / 2.4));
    const pitch = total / bays;
    const u0 = 1000 * (pi + 1); // each patio's bays hash differently
    let arc = 0;
    for (let k = 0; k < N; k++) {
      const t0 = (k / N) * Math.PI * 2;
      const t1 = ((k + 1) / N) * Math.PI * 2;
      const a = patioPoint(p, t0);
      const b = patioPoint(p, t1);
      const mid = a.clone().add(b).multiplyScalar(0.5);
      const n = new THREE.Vector3(p.x - mid.x, 0, p.z - mid.y).normalize(); // faces into the patio
      rim(a, b, n, tileAt(mid.x, mid.y));
      const ga = ring[k];
      const gb = ring[k + 1];
      const len = ga.distanceTo(gb);
      pane(ga, gb, n, start + 0.1, u0 + arc / pitch, u0 + (arc + len) / pitch);
      for (let m = Math.ceil(arc / pitch - 1e-6); m * pitch < arc + len - 1e-6 && m < bays; m++) {
        const q = ga.clone().lerp(gb, (m * pitch - arc) / len);
        mullions.push({
          x: q.x,
          z: q.y,
          yaw: Math.atan2(n.x, n.z),
          h: ceilY(q.x, q.y) - floorY(q.x, q.y),
          base: floorY(q.x, q.y),
          start,
          patio: true,
        });
      }
      arc += len;
    }
  });
  const rimMesh = addMesh(roofGroup, rims.geometry(), rimMat, true, true, rimDepth);
  addMesh(group, shell.geometry(), shellMat, true, true, depthFor("tile"));
  const glassMesh = addMesh(group, glass.geometry(), glassMat, false, false);
  glassMesh.renderOrder = 2;

  // Mullions: thin posts that grow up with the glass; dark round the outside, white in the patios
  {
    const geo = new THREE.BoxGeometry(0.08, 1, 0.2).translate(0, 0.5, 0);
    const mesh = new THREE.InstancedMesh(geo, mullionMat, mullions.length);
    const grow = new Float32Array(mullions.length * 3);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    const dark = new THREE.Color("#3e444a");
    const light = new THREE.Color("#d4d8da");
    mullions.forEach((p, i) => {
      q.setFromAxisAngle(up, p.yaw);
      m.compose(new THREE.Vector3(p.x, p.base, p.z), q, new THREE.Vector3(1, p.h, 1));
      mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, p.patio ? light : dark);
      grow.set([p.start, T.glassDur * 0.8, 0], i * 3);
    });
    geo.setAttribute("aGrow", new THREE.InstancedBufferAttribute(grow, 3));
    mesh.castShadow = true;
    mesh.customDepthMaterial = depthFor("grow");
    mesh.frustumCulled = false;
    group.add(mesh);
  }

  // Rooflights: small hooded boxes in groups, standing on the roof; they pop up once their tile has landed
  const lights = new THREE.InstancedMesh(hoodGeometry(), lightMat, ROOFLIGHTS.length);
  {
    const pop = new Float32Array(ROOFLIGHTS.length * 2);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    const nrm = new THREE.Vector3();
    const rl = random(33);
    ROOFLIGHTS.forEach((r, i) => {
      q.setFromUnitVectors(up, normalOf(roofY, r.x, r.z, false, nrm));
      m.compose(new THREE.Vector3(r.x, roofY(r.x, r.z) - 0.04, r.z), q, new THREE.Vector3(r.w, 1, r.d));
      lights.setMatrixAt(i, m);
      const t = tileAt(r.x, r.z);
      pop.set([t.roof[0] + t.roof[1] * 0.9 + rl() * 0.25, 0.4], i * 2);
    });
    lights.geometry.setAttribute("aPop", new THREE.InstancedBufferAttribute(pop, 2));
    lights.castShadow = true;
    lights.receiveShadow = true;
    lights.customDepthMaterial = depthFor("pop");
    lights.frustumCulled = false;
    roofGroup.add(lights);
  }

  const c = new THREE.Color();
  return {
    object: group,
    applyLook(night) {
      uniforms.uNight.value = night;
      mixColor(RED, RED_NIGHT, night, uniforms.uRed.value);
      roofMat.color.copy(mixColor("#caced1", "#b4bcc6", night, c));
      glassMat.color.copy(mixColor("#34565e", "#1d2427", night, c));
      glassMat.opacity = 0.5 + 0.08 * night;
      rimMat.color.copy(mixColor("#f6f6f3", "#dfe3e8", night, c));
    },
    setRoofOpen(t) {
      const k = clamp01(t);
      uniforms.uOpen.value = k;
      roofGroup.position.y = roofLift(k);
      ceiling.visible = k < 0.6; // gone by then
      lights.visible = k < 0.92;
      lights.castShadow = k === 0;
      roof.castShadow = k < 0.95;
      rimMesh.castShadow = k < 0.95;
    },
  };
}
