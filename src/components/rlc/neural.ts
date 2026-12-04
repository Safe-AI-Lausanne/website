/*
 * The AI safety layer, "Projection": the building read as a neural network, as light projected
 * onto its own surfaces (projection mapping), and the SAIL logo the network writes in the sky.
 *
 * - The roof is a feature map of 2.5 m cells (the size of the forms the shell was poured on); the
 *   patios are its neurons: now and then one fires and a ring of activation spreads out. This much
 *   stays on, faintly, once the building is complete (the ambient level).
 * - With the projection on, the network lies on the building (layout in neural-net.ts): the glass
 *   facade round the edge is the input, columns of light that rise to the roof's edge; the roof
 *   carries the hidden layers, rings of nodes shrinking towards an output node, joined by fine
 *   edges that follow the roof's curves.
 * - Every few seconds a forward pass climbs the facade and runs inwards ring by ring: pulses run
 *   along the edges, and the nodes they reach light up in a perceptual palette.
 * - One small circuit, "found" by interpretability, stands out in SAIL red: from the three entrances,
 *   ring by ring, to the output node, whose beams write the output layer in the sky: the SAIL logo,
 *   traced from the real logo as a circuit (neural-logo.ts). The circuit is SAIL. A faint echo of
 *   the logo runs round the facade.
 *
 * setLens(t) sets the target level: 0 nothing, 0.25 the ambient level, 1 the full projection. The
 * level eases towards it: the facade lights from the entrances round, the rings draw themselves
 * inwards, the circuit turns red from the entrances to the output, then the logo is written in the
 * sky stroke by stroke (S, A, I, L) and holds; every forward pass ends with it flashing, and pulses
 * run along its strokes. Turning it off runs the same backwards. All motion runs on the GPU from a
 * few uniforms. Five draw calls: cells (roof and facade), edges, nodes, pulses, logo.
 */
import * as THREE from "three";
import { clamp01, mixColor, smooth, T, type Ctx, type Frame, type Part } from "./core";
import { createLogoRig, logoField, logoNodes, logoSpec } from "./neural-logo";
import { facadePanels, glassSpan, layoutNet, RINGS, toEntrance, type NetLink, type NetNode } from "./neural-net";
import {
  NODE_FRAG,
  NODE_VERT,
  EDGE_FRAG,
  EDGE_VERT,
  LOGO_FRAG,
  LOGO_VERT,
  PULSE_FRAG,
  PULSE_VERT,
  ROOF_FRAG,
  ROOF_VERT,
} from "./neural-shaders";
import { D, L, PATIOS, patioRadius, roofLift, roofY } from "./plan";

export interface Neural extends Part {
  /** Target level of the projection: 0 off, 0.25 ambient, 1 full; it eases towards it */
  setLens(t: number): void;
  /** Follows the roof when it lifts off ("look inside"): call with the same value as building.setRoofOpen */
  setRoofOpen(t: number): void;
}

/**
 * A camera that frames the building with the logo in the sky above it, for when the projection
 * turns on (scene.ts may fly there; not wired in here): the usual azimuth, the target raised to
 * targetY, the polar angle from straight up, and the distance as a fraction of the opening view's.
 */
export const LENS_VIEW = { polar: 1.27, distK: 0.8, targetY: 42 };

/** The level the scene keeps when the projection is off */
const AMBIENT = 0.25;

/* The logo: width of the letters (m), and from the output node up to the letters' bottom (m) */
const LOGO_W = 116;
const LOGO_GAP = 40;
/* The projection's timeline, as fractions of the way from ambient to full (b): the facade and the rings
   draw themselves, the circuit turns red up to the logo's nodes, the logo is written */
const DRAW_END = 0.55;
const FIND = [0.4, 0.66];
const WRITE = [0.66, 1];
/** Seconds from ambient to full, and from full back to ambient */
const UP = 1.3;
const DOWN = 1.8;

/* The palette, low → high activation (sRGB); deeper by day so it reads on the pale roof */
const PAL_DAY = ["#2f2486", "#6a32d8", "#cf2c9c", "#f7931e", "#f5b914"];
const PAL_NIGHT = ["#3434b8", "#8445ff", "#ff40b0", "#ffa040", "#ffdd66"];

export function createNeural(ctx: Ctx): Neural {
  const group = new THREE.Group();
  group.name = "neural";
  const coarse = ctx.coarse;

  /* ---------- The network on the building, and the logo's nodes in the sky ---------- */

  const net0 = layoutNet(coarse);
  const { layers, links, outlines, output, link, rnd } = net0;
  const dims = logoSpec(LOGO_W);
  // (a logo node's x, z are its place in the logo's plane, u to the right and v up, in metres)
  for (const { u, v, feed } of logoNodes(dims)) {
    const n: NetNode = { x: u, z: v, y: 0, layer: 6, seed: rnd() * 100, circuit: true };
    if (feed) link(output, n, 1);
  }
  const rig = createLogoRig(dims, { x: output.x, z: output.z }, output.y, LOGO_GAP);

  /* ---------- Shared uniforms ---------- */

  const U = {
    uClock: { value: 0 },
    uBuild: { value: 0 },
    uNight: { value: 0 },
    uStatic: { value: ctx.reducedMotion ? 1 : 0 },
    uOver: { value: 1 },
    uS: { value: [1, ...RINGS, 0.6] },
    uPal: { value: PAL_DAY.map(() => new THREE.Color()) },
    uRed: { value: new THREE.Color() },
    uReveal: { value: 0 },
    uScale: { value: 1 },
    uPx: { value: 1 },
    uRes: { value: new THREE.Vector2(1, 1) },
    uLogoC: { value: rig.C },
    uLogoU: { value: rig.U },
    uLogoV: { value: rig.V },
    uLogoRise: { value: 0 },
    uWrite: { value: 0 },
  };
  const material = (vertexShader: string, fragmentShader: string, extra: Record<string, THREE.IUniform> = {}) =>
    new THREE.ShaderMaterial({
      uniforms: { ...U, ...extra },
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide, // ribbons face either way
      // premultiplied: paint-like by day, additive light by night (see neural-shaders.ts)
      blending: THREE.CustomBlending,
      blendEquation: THREE.AddEquation,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      blendSrcAlpha: THREE.OneFactor,
      blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
    });

  /* ---------- Cells: a 2.5 m cell per form on the roof, and the facade's glass panels ---------- */

  const roofFade = { value: 1 };
  const uAmb = { value: 0 };
  const uFull = { value: 0 };
  const uField = { value: null as THREE.Texture | null };
  const uFieldPx = { value: new THREE.Vector2(1, 1) };
  const cells = (() => {
    const CELL = 2.5;
    const cols = Math.floor(L / CELL);
    const rows = Math.floor(D / CELL);
    const x0 = (-cols * CELL) / 2;
    const z0 = (-rows * CELL) / 2;
    const pos: number[] = [];
    const uv: number[] = [];
    const near: number[] = [];
    const far: number[] = [];
    const centre: number[] = [];
    const index: number[] = [];
    let v = 0;
    const quad = () => {
      index.push(v, v + 2, v + 1, v + 1, v + 2, v + 3);
      v += 4;
    };
    const corners = [
      [0, 0],
      [1, 0],
      [0, 1],
      [1, 1],
    ];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const cx = x0 + (c + 0.5) * CELL;
        const cz = z0 + (r + 0.5) * CELL;
        const d = PATIOS.map((p, i) => [
          Math.hypot(cx - p.x, cz - p.z) - patioRadius(p, Math.atan2(cz - p.z, cx - p.x)),
          i,
        ])
          .sort((a, b) => a[0] - b[0])
          .slice(0, 3);
        if (d[0][0] < 1.9) continue; // the cell would overhang a patio
        const seed = rnd();
        for (const [u, w] of corners) {
          const x = x0 + (c + u) * CELL;
          const z = z0 + (r + w) * CELL;
          pos.push(x, roofY(x, z) + 0.3, z);
          uv.push(u, w);
          near.push(d[0][0], d[0][1], d[1][0], d[1][1]);
          far.push(d[2][0], d[2][1], seed, 0);
          centre.push(cx, cz);
        }
        quad();
      }
    }
    // The facade: aNear = (metres to the nearest entrance, which, arc length, -), aFar = (bottom, top, seed, 1)
    for (const p of facadePanels()) {
      const seed = rnd();
      const mx = (p.ax + p.bx) / 2;
      const mz = (p.az + p.bz) / 2;
      const [dist, which] = toEntrance((p.s0 + p.s1) / 2);
      for (const [u, w] of corners) {
        const x = u ? p.bx : p.ax;
        const z = u ? p.bz : p.az;
        const [bottom, top] = glassSpan(x, z);
        pos.push(x, w ? top : bottom, z);
        uv.push(u, w);
        near.push(dist, which, u ? p.s1 : p.s0, 0);
        far.push(bottom, top, seed, 1);
        centre.push(mx, mz);
      }
      quad();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("aUv", new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute("aNear", new THREE.Float32BufferAttribute(near, 4));
    g.setAttribute("aFar", new THREE.Float32BufferAttribute(far, 4));
    g.setAttribute("aCentre", new THREE.Float32BufferAttribute(centre, 2));
    g.setIndex(index);
    const mesh = new THREE.Mesh(g, material(ROOF_VERT, ROOF_FRAG, { uAmb, uFull, uFade: roofFade, uField, uFieldPx }));
    mesh.renderOrder = 3;
    mesh.frustumCulled = false;
    mesh.name = "neural-cells";
    return mesh;
  })();

  /* ---------- Edges, circuit and outlines: one mesh of screen-space ribbons ---------- */

  const edges = (() => {
    // Each link is cut into pieces of at most 3 m that follow the roof; a beam into the sky stays whole
    type Piece = { l: NetLink; seed: number; a: number[]; b: number[]; ta: number; tb: number };
    const pieces: Piece[] = [];
    for (const l of [...outlines, ...links]) {
      const seed = rnd() * 100;
      const sky = l.hi.layer > 5.5;
      const n = sky ? 1 : Math.max(1, Math.ceil(Math.hypot(l.hi.x - l.lo.x, l.hi.z - l.lo.z) / 3));
      const at = (t: number) => {
        if (t === 0) return [l.lo.x, l.lo.y, l.lo.z];
        if (t === 1) return [l.hi.x, l.hi.y, l.hi.z];
        const x = l.lo.x + (l.hi.x - l.lo.x) * t;
        const z = l.lo.z + (l.hi.z - l.lo.z) * t;
        return [x, roofY(x, z) + (l.lo.y - roofY(l.lo.x, l.lo.z)), z];
      };
      for (let i = 0; i < n; i++)
        pieces.push({ l, seed, a: at(i / n), b: at((i + 1) / n), ta: i / n, tb: (i + 1) / n });
    }
    const n = pieces.length;
    const pos = new Float32Array(n * 12);
    const other = new Float32Array(n * 12);
    const to = new Float32Array(n * 4);
    const lk = new Float32Array(n * 16);
    const ed = new Float32Array(n * 16);
    const ends = new Float32Array(n * 16);
    const index = new Uint32Array(n * 6);
    pieces.forEach(({ l, seed, a, b, ta, tb }, i) => {
      for (let v = 0; v < 4; v++) {
        const far = v >> 1;
        const k = i * 4 + v;
        pos.set(far ? b : a, k * 3);
        other.set(far ? a : b, k * 3);
        to[k] = far ? ta : tb;
        lk.set([l.lo.layer, l.hi.layer, l.lo.seed, l.hi.seed], k * 4);
        ed.set([far ? tb : ta, v & 1 ? 1 : -1, l.kind, seed], k * 4);
        ends.set([l.lo.x, l.lo.z, l.hi.x, l.hi.z], k * 4);
      }
      index.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3], i * 6);
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("aOther", new THREE.BufferAttribute(other, 3));
    g.setAttribute("aTo", new THREE.BufferAttribute(to, 1));
    g.setAttribute("aLink", new THREE.BufferAttribute(lk, 4));
    g.setAttribute("aEdge", new THREE.BufferAttribute(ed, 4));
    g.setAttribute("aEnds", new THREE.BufferAttribute(ends, 4));
    g.setIndex(new THREE.BufferAttribute(index, 1));
    const mesh = new THREE.Mesh(g, material(EDGE_VERT, EDGE_FRAG));
    mesh.renderOrder = 4;
    mesh.frustumCulled = false;
    mesh.name = "neural-edges";
    return mesh;
  })();

  /* ---------- Nodes: discs of light lying on the roof ---------- */

  const nodes = (() => {
    const all = layers.flat();
    const pos = new Float32Array(all.length * 3);
    const info = new Float32Array(all.length * 4);
    all.forEach((n, i) => {
      pos.set([n.x, n.y, n.z], i * 3);
      info.set([n.layer, n.circuit ? 1 : 0, n.seed, n === output ? 1 : 0], i * 4);
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("aNode", new THREE.BufferAttribute(info, 4));
    const pts = new THREE.Points(g, material(NODE_VERT, NODE_FRAG));
    pts.renderOrder = 6;
    pts.frustumCulled = false;
    pts.name = "neural-nodes";
    return pts;
  })();

  /* ---------- Pulses: one per edge, shown while a pass carries it ---------- */

  const pulses = (() => {
    const pos = new Float32Array(links.length * 3);
    const other = new Float32Array(links.length * 3);
    const lk = new Float32Array(links.length * 4);
    const kind = new Float32Array(links.length * 2);
    links.forEach((l, i) => {
      pos.set([l.lo.x, l.lo.y, l.lo.z], i * 3);
      other.set([l.hi.x, l.hi.y, l.hi.z], i * 3);
      lk.set([l.lo.layer, l.hi.layer, l.lo.seed, l.hi.seed], i * 4);
      kind.set([l.kind, rnd() * 100], i * 2);
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("aOther", new THREE.BufferAttribute(other, 3));
    g.setAttribute("aLink", new THREE.BufferAttribute(lk, 4));
    g.setAttribute("aKind", new THREE.BufferAttribute(kind, 2));
    const pts = new THREE.Points(g, material(PULSE_VERT, PULSE_FRAG));
    pts.renderOrder = 7;
    pts.frustumCulled = false;
    pts.name = "neural-pulses";
    return pts;
  })();

  const net = new THREE.Group();
  net.add(edges, nodes, pulses);
  group.add(cells, net);
  group.visible = false;

  /* ---------- The logo in the sky: one quad, drawn from its distance field (made when first needed) ---------- */

  let logoMesh: THREE.Mesh | null = null;
  const makeLogo = () => {
    const field = logoField(coarse ? 2.6 : 1.7);
    ctx.keep(field.texture);
    // the facade's echo of the logo reads the same field
    uField.value = field.texture;
    uFieldPx.value.copy(field.sizePx);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], 3));
    g.setAttribute("aUv", new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 1, 1], 2));
    g.setIndex([0, 1, 2, 2, 1, 3]);
    const m = material(LOGO_VERT, LOGO_FRAG, {
      uField,
      uFieldPx,
      uSize: { value: field.sizePx.clone().multiplyScalar(dims.pxm) },
      uLen: { value: field.pathPx * dims.pxm },
    });
    // seen from the front only: never mirrored
    m.side = THREE.FrontSide;
    const mesh = new THREE.Mesh(g, m);
    mesh.renderOrder = 8;
    mesh.frustumCulled = false;
    mesh.name = "neural-logo";
    net.add(mesh);
    return mesh;
  };

  /* ---------- State ---------- */

  let target = 0;
  let level = 0; // eased towards target
  let roofOpen = 0;
  const size = new THREE.Vector2();
  const c = new THREE.Color();
  const eye = new THREE.Vector3();
  const fwd = new THREE.Vector3();
  const up = new THREE.Vector3();

  return {
    object: group,
    applyLook(night) {
      U.uNight.value = night;
      U.uOver.value = 1 - 0.88 * night;
      PAL_DAY.forEach((day, i) => mixColor(day, PAL_NIGHT[i], night, U.uPal.value[i]));
      U.uRed.value.copy(mixColor("#d7141b", "#ff5459", night, c));
    },
    setLens(t) {
      target = clamp01(t);
      if (ctx.reducedMotion) level = target;
    },
    setRoofOpen(t) {
      roofOpen = clamp01(t);
    },
    update(f: Frame) {
      if (!ctx.reducedMotion) {
        // up from ambient in UP seconds (the facade and rings, the circuit, the logo), down in DOWN
        const d = target - level;
        const rate = d > 0 ? (level < AMBIENT ? 1 : (1 - AMBIENT) / UP) : (1 - AMBIENT) / DOWN;
        level += Math.sign(d) * Math.min(Math.abs(d), f.dt * rate);
      }
      // Nothing shows until the building is complete
      const done = ctx.reducedMotion ? 1 : smooth(T.done - 0.3, T.done + 0.9, f.build);
      const build = clamp01((level - AMBIENT) / (1 - AMBIENT)) * done;
      const amb = smooth(0, AMBIENT, level) * done;
      const full = smooth(AMBIENT, 1, level) * done;
      group.visible = amb > 0.001;
      net.visible = build > 0.001;
      if (!group.visible) return;
      // (drawn from the first frame of the projection, so its shader compiles with the rest)
      if (net.visible && !logoMesh) logoMesh = makeLogo();

      // the facade and the rings draw themselves; the circuit is found, from the entrances to the
      // logo's nodes; then the logo is written
      U.uBuild.value = clamp01(build / DRAW_END);
      U.uReveal.value = clamp01((build - FIND[0]) / (FIND[1] - FIND[0]));
      U.uWrite.value = clamp01((build - WRITE[0]) / (WRITE[1] - WRITE[0])) * 1.01;
      U.uClock.value = ctx.reducedMotion ? 11.2 : f.clock;
      uAmb.value = amb;
      uFull.value = full;

      // The projection lifts with the roof ("look inside"); the roof's cells fade as the roof dissolves
      group.position.y = roofLift(roofOpen);
      roofFade.value = 1 - smooth(0.1, 0.55, roofOpen);
      cells.visible = roofFade.value > 0.001;

      // The logo's plane rises as the circuit is found, and turns to face the camera
      const risen = smooth(0.3, FIND[0] + 0.1, build);
      U.uLogoRise.value = risen;
      eye.copy(f.camera.position);
      eye.y -= group.position.y;
      // (it faces the way the camera looks; looking down, the screen's up counts too, for views from above)
      fwd.set(0, 0, -1).applyQuaternion(f.camera.quaternion);
      up.set(0, 1, 0)
        .applyQuaternion(f.camera.quaternion)
        .multiplyScalar(fwd.y < 0 ? 1 : 0);
      rig.update(eye, fwd.x + up.x, fwd.z + up.z, f.dt, risen, ctx.reducedMotion || risen <= 0);

      ctx.renderer.getDrawingBufferSize(size);
      U.uRes.value.copy(size);
      U.uPx.value = ctx.renderer.getPixelRatio();
      U.uScale.value = size.y / (2 * Math.tan(THREE.MathUtils.degToRad(f.camera.fov) / 2));
    },
  };
}
