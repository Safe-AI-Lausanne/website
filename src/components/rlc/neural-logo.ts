/*
 * The SAIL logo as the output layer of the AI lens: interpretability finds a circuit in the
 * network, and the circuit is SAIL.
 *
 * Traced from public/logo.png (1250 × 1250 px, x right, y down): the exact outlines of the
 * letters (checked against the image pixel by pixel), the centre lines of their strokes in the
 * order the logo is written (S; A: the arch from the left foot, then the crossbar; I; L), and the
 * nodes of the circuit along them (corners, ends, a few along the long strokes, and four small
 * square vias round each gap where the crossbar crosses a leg, the logo's checker).
 *
 * The shader draws the whole logo on one quad from a distance field computed here once (half-float
 * RGBA): the distance to the letters' edge, where along the writing path each point is, the
 * distance to the stroke's centre line and the distance to the nearest node. The quad sits in a
 * plane at the top of the network, tilted up towards the camera and turning (eased) to face it.
 */
import * as THREE from "three";

/* ---------- The logo, in logo pixels ---------- */

/** The letters' bounding box */
const BOX = { x0: 240, x1: 1010, y0: 466, y1: 759 };
const CX = (BOX.x0 + BOX.x1) / 2;
const CY = (BOX.y0 + BOX.y1) / 2;

type P = [number, number];
const rect = (x0: number, y0: number, x1: number, y1: number): P[] => [
  [x0, y0],
  [x1, y0],
  [x1, y1],
  [x0, y1],
];

/** The outlines of the letters. The crossbar of the A and its legs leave a square gap where they cross. */
const GLYPHS: P[][] = [
  // S
  [
    [297, 466],
    [386, 466],
    [431, 517],
    [403, 540],
    [368, 499],
    [315, 499],
    [290, 527],
    [440, 697],
    [387, 759],
    [285, 759],
    [240, 707],
    [267, 685],
    [303, 726],
    [369, 726],
    [394, 697],
    [242, 527],
  ],
  // A: the arch down to the crossbar, the feet below it, the crossbar in three pieces
  [
    [496, 660],
    [496, 591],
    [574, 466],
    [599, 466],
    [683, 591],
    [683, 660],
    [645, 660],
    [645, 597],
    [586, 513],
    [534, 597],
    [534, 660],
  ],
  rect(496, 693, 534, 759),
  rect(645, 693, 683, 759),
  rect(468, 660, 496, 693),
  rect(534, 660, 645, 693),
  rect(683, 660, 712, 693),
  // I
  rect(745, 466, 783, 759),
  // L
  [
    [840, 466],
    [878, 466],
    [878, 726],
    [1010, 726],
    [1010, 759],
    [840, 759],
  ],
];

/** The strokes' centre lines, in writing order; the pen lifts for `gap` px of path before each */
const STROKES: { gap: number; pts: P[] }[] = [
  {
    gap: 0,
    pts: [
      [417, 528.5],
      [377, 482.5],
      [306, 482.5],
      [266, 527],
      [417, 697],
      [378, 742.5],
      [294, 742.5],
      [253.5, 696],
    ],
  },
  {
    gap: 85,
    pts: [
      [515, 759],
      [515, 594],
      [586, 481],
      [664, 594],
      [664, 759],
    ],
  },
  {
    gap: 45,
    pts: [
      [468, 676.5],
      [712, 676.5],
    ],
  },
  {
    gap: 85,
    pts: [
      [764, 466],
      [764, 759],
    ],
  },
  {
    gap: 85,
    pts: [
      [859, 466],
      [859, 742.5],
      [1010, 742.5],
    ],
  },
];

/** Node kinds: a round pad at a corner or an end, a small one along a stroke, a square via by a crossing */
const MAJOR = 0;
const MINOR = 1;
const VIA = 2;
const SIZE = [10.5, 6, 7.5];

/** The circuit's nodes: x, y, kind, fed by a beam from the network (where each letter's pen starts) */
const NODES: [number, number, number, boolean][] = [
  // S
  [407, 517, MAJOR, true],
  [377, 482.5, MAJOR, false],
  [341.5, 482.5, MINOR, false],
  [306, 482.5, MAJOR, false],
  [266, 527, MAJOR, false],
  [316.3, 583.7, MINOR, false],
  [366.7, 640.3, MINOR, false],
  [417, 697, MAJOR, false],
  [378, 742.5, MAJOR, false],
  [336, 742.5, MINOR, false],
  [294, 742.5, MAJOR, false],
  [263.5, 707.5, MAJOR, false],
  // A
  [515, 744, MAJOR, true],
  [515, 594, MAJOR, false],
  [550.5, 537.5, MINOR, false],
  [586, 484, MAJOR, false],
  [625, 537.5, MINOR, false],
  [664, 594, MAJOR, false],
  [664, 744, MAJOR, false],
  [589.5, 676.5, MINOR, false],
  // the vias round the two crossings
  [515, 641, VIA, false],
  [515, 712, VIA, false],
  [482, 676.5, VIA, false],
  [552.5, 676.5, VIA, false],
  [664, 641, VIA, false],
  [664, 712, VIA, false],
  [626.5, 676.5, VIA, false],
  [697.5, 676.5, VIA, false],
  // I
  [764, 482, MAJOR, true],
  [764, 612.5, MINOR, false],
  [764, 743, MAJOR, false],
  // L
  [859, 482, MAJOR, true],
  [859, 612, MINOR, false],
  [859, 742.5, MAJOR, false],
  [934.5, 742.5, MINOR, false],
  [994, 742.5, MAJOR, false],
];

/** Length of the writing path, pen lifts included (logo px) */
const PATH = STROKES.reduce(
  (s, k) => s + k.gap + k.pts.slice(1).reduce((t, p, i) => t + Math.hypot(p[0] - k.pts[i][0], p[1] - k.pts[i][1]), 0),
  0,
);

/** How far the field reaches round the letters (logo px) */
const MARGIN = 48;
const MAXD = 44;

/* ---------- In metres ---------- */

export interface LogoSpec {
  /** Width of the letters (m) */
  width: number;
  /** Metres per logo pixel */
  pxm: number;
  /** Height of the letters (m) */
  height: number;
}

export const logoSpec = (width: number): LogoSpec => {
  const pxm = width / (BOX.x1 - BOX.x0);
  return { width, pxm, height: (BOX.y1 - BOX.y0) * pxm };
};

/** The circuit's nodes in the plane of the logo: u to the right, v up (m) */
export const logoNodes = (spec: LogoSpec) =>
  NODES.map(([x, y, , feed]) => ({ u: (x - CX) * spec.pxm, v: (CY - y) * spec.pxm, feed }));

/**
 * The distance field of the logo, `texel` logo px per texel. RGBA (half float): signed distance to
 * the letters' edge (px, negative inside), where along the writing path (0..1), distance to the
 * stroke's centre line (px), signed distance to the nearest node (px). Also returns the size of
 * the quad it covers, in logo px, and the length of the writing path.
 */
export function logoField(texel: number) {
  const w = Math.ceil((BOX.x1 - BOX.x0 + 2 * MARGIN) / texel);
  const h = Math.ceil((BOX.y1 - BOX.y0 + 2 * MARGIN) / texel);
  // texel (i, j) is at x = ox + (i + .5) texel, y = oy - (j + .5) texel (row 0 at the bottom)
  const ox = CX - (w * texel) / 2;
  const oy = CY + (h * texel) / 2;
  const n = w * h;
  const edge = new Float32Array(n).fill(MAXD);
  const line = new Float32Array(n).fill(MAXD);
  const along = new Float32Array(n).fill(1);
  const node = new Float32Array(n).fill(MAXD);

  /** Visits the texels within MAXD of a box */
  const near = (x0: number, y0: number, x1: number, y1: number, f: (x: number, y: number, k: number) => void) => {
    const i0 = Math.max(0, Math.floor((x0 - MAXD - ox) / texel));
    const i1 = Math.min(w - 1, Math.ceil((x1 + MAXD - ox) / texel));
    const j0 = Math.max(0, Math.floor((oy - y1 - MAXD) / texel));
    const j1 = Math.min(h - 1, Math.ceil((oy - y0 + MAXD) / texel));
    for (let j = j0; j <= j1; j++) {
      const y = oy - (j + 0.5) * texel;
      for (let i = i0; i <= i1; i++) f(ox + (i + 0.5) * texel, y, j * w + i);
    }
  };
  /** Distance from (x, y) to the segment a-b, and where along it (0..1) */
  let t = 0;
  const seg = (x: number, y: number, a: P, b: P) => {
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy)));
    return Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy);
  };

  // Distance to the letters' edge, then inside or out by scanlines (even-odd over all outlines)
  for (const g of GLYPHS) {
    g.forEach((a, k) => {
      const b = g[(k + 1) % g.length];
      near(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1]), (x, y, q) => {
        const d = seg(x, y, a, b);
        if (d < edge[q]) edge[q] = d;
      });
    });
  }
  const xs: number[] = [];
  for (let j = 0; j < h; j++) {
    const y = oy - (j + 0.5) * texel;
    xs.length = 0;
    for (const g of GLYPHS) {
      g.forEach((a, k) => {
        const b = g[(k + 1) % g.length];
        if (a[1] > y !== b[1] > y) xs.push(a[0] + ((y - a[1]) * (b[0] - a[0])) / (b[1] - a[1]));
      });
    }
    xs.sort((p, q) => p - q);
    for (let s = 0; s + 1 < xs.length; s += 2) {
      const i0 = Math.max(0, Math.ceil((xs[s] - ox) / texel - 0.5));
      const i1 = Math.min(w - 1, Math.floor((xs[s + 1] - ox) / texel - 0.5));
      for (let i = i0; i <= i1; i++) edge[j * w + i] = -edge[j * w + i];
    }
  }

  // The centre lines, and how far along the writing path
  let s0 = 0;
  for (const k of STROKES) {
    s0 += k.gap;
    k.pts.slice(1).forEach((b, i) => {
      const a = k.pts[i];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const start = s0;
      near(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1]), (x, y, q) => {
        const d = seg(x, y, a, b);
        if (d < line[q]) {
          line[q] = d;
          along[q] = (start + t * len) / PATH;
        }
      });
      s0 += len;
    });
  }

  // The nodes: discs, and squares for the vias
  for (const [cx, cy, kind] of NODES) {
    const r = SIZE[kind];
    near(cx - r, cy - r, cx + r, cy + r, (x, y, q) => {
      let d: number;
      if (kind === VIA) {
        const dx = Math.abs(x - cx) - r;
        const dy = Math.abs(y - cy) - r;
        d = Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0);
      } else d = Math.hypot(x - cx, y - cy) - r;
      if (d < node[q]) node[q] = d;
    });
  }

  const data = new Uint16Array(n * 4);
  const half = THREE.DataUtils.toHalfFloat;
  for (let q = 0; q < n; q++) {
    data[q * 4] = half(edge[q]);
    data[q * 4 + 1] = half(along[q]);
    data[q * 4 + 2] = half(line[q]);
    data[q * 4 + 3] = half(node[q]);
  }
  const tex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat, THREE.HalfFloatType);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return { texture: tex, sizePx: new THREE.Vector2(w * texel, h * texel), pathPx: PATH };
}

/* ---------- The plane of the logo: tilted up towards the camera, turning to face it ---------- */

const wrap = (a: number) => a - Math.PI * 2 * Math.floor((a + Math.PI) / (Math.PI * 2));
const DEG = Math.PI / 180;
/** Tilt from the horizontal: more upright when seen from low down, never less than TILT_MIN */
const TILT_MIN = 40 * DEG;
const TILT_MAX = 58 * DEG;
/** The logo never lags the camera's azimuth by more than this, so it is never seen from behind */
const MAX_LAG = 60 * DEG;

/**
 * Where the logo is: centre C, and the axes U (right) and V (up the plane) scaled to metres.
 * axis: the point under its centre (the network's output node); base: the height of that node;
 * gap: from there to the bottom of the letters.
 */
export function createLogoRig(spec: LogoSpec, axis: { x: number; z: number }, base: number, gap: number) {
  const C = new THREE.Vector3(axis.x, base, axis.z);
  const U = new THREE.Vector3(1, 0, 0);
  const V = new THREE.Vector3(0, 0, -1);
  let az = 0;
  let tilt = (TILT_MIN + TILT_MAX) / 2;
  let fresh = true;
  return {
    C,
    U,
    V,
    /**
     * eye: the camera in the lens's space; upX, upZ: the way up the screen points over the ground (the
     * camera's forward and up directions, flattened), so the logo reads upright even from straight
     * above; k: 0..1 how far the plane has risen (it unfolds from flat at the output node);
     * snap: no easing (reduced motion, or the logo is not showing)
     */
    update(eye: THREE.Vector3, upX: number, upZ: number, dt: number, k: number, snap: boolean) {
      const want = Math.atan2(-upX, -upZ);
      const rest = base + gap + (spec.height / 2) * Math.sin(tilt);
      const elev = Math.atan2(eye.y - rest, Math.hypot(eye.x - axis.x, eye.z - axis.z));
      const tiltWant = Math.min(TILT_MAX, Math.max(TILT_MIN, TILT_MAX + 8 * DEG - 0.8 * elev));
      if (snap || fresh) {
        az = want;
        tilt = tiltWant;
        fresh = false;
      } else {
        const s = 1 - Math.exp(-dt * 2.2);
        az = wrap(az + wrap(want - az) * s);
        const lag = wrap(want - az);
        if (Math.abs(lag) > MAX_LAG) az = wrap(want - Math.sign(lag) * MAX_LAG);
        tilt += (tiltWant - tilt) * s;
      }
      const e = 1 - (1 - Math.min(1, Math.max(0, k))) ** 3;
      const th = tilt * e;
      const sc = 0.35 + 0.65 * e;
      C.set(axis.x, base + (gap + (spec.height / 2) * Math.sin(tilt)) * e, axis.z);
      U.set(Math.cos(az), 0, -Math.sin(az)).multiplyScalar(sc);
      V.set(-Math.sin(az) * Math.cos(th), Math.sin(th), -Math.cos(az) * Math.cos(th)).multiplyScalar(sc);
    },
  };
}
