/*
 * Inside the Rolex Learning Center: what you see through the glass, and what you find when the
 * roof is lifted off ("Look inside"). Laid out from the EPFL library plan (plan-crop2x pixels):
 *
 *   the library (zones 1 and 2): study tables and long white desks on the slopes, low shelving,
 *   the collections (arts, teaching, science and society; mathematics, sciences and techniques),
 *   the Forum Rolex auditorium (south-west), Le Klee in its pavilion, the Accueil and the library
 *   counter, the work bubbles (glass pods, east), lounges, poufs along the patios, plants, and
 *   people: studying, chatting and walking slowly about.
 *
 * Everything stands upright on the undulating slab (floorY) and keeps clear of the glass and the
 * patios. Repeated furniture is one InstancedMesh per type and pops in item by item; one-off pieces
 * (pavilion, auditorium, counters, rooms, rugs) are merged into one mesh that follows the slab and
 * grows from each piece's own pivot. At night, lamps glow (HDR, for the bloom), warm pools of light
 * lie on the floor and everything is lit warmly from inside. No point lights.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { animate, Builder, canvas, mixColor, random, T, texture, type Ctx, type Frame, type Part } from "./core";
import { D, floorY, GLASS_IN, L, PATIOS, patioAt, patioPoint, patioRadius, toScene } from "./plan";

/* ---------- The plan ---------- */

type V2 = THREE.Vector2;
/** Plan image pixels (the building spans x 10..1195, y 40..935) → scene (x, z) as a Vector2 */
const P = (X: number, Y: number) => {
  const p = toScene((X - 10) / 1185, (Y - 40) / 895);
  return new THREE.Vector2(p.x, p.z);
};
/** Scene (x, z) → plan image pixels */
const toPx = (x: number, z: number) => [10 + (0.5 - x / L) * 1185, 40 + (0.5 - z / D) * 895];
/** A direction on the plan image (degrees, y down) → angle in the scene (from +x towards +z) */
const sceneAngle = (deg: number) => (deg * Math.PI) / 180 + Math.PI;
/** Yaw that turns local +x along the scene angle t */
const alongYaw = (t: number) => -t;
/** Yaw that turns local +z (the front of a chair, a person) towards (dx, dz) */
const faceYaw = (dx: number, dz: number) => Math.atan2(dx, dz);
/** Local (lx, lz) of something at (x, z) turned by yaw → world (x, z) */
function at(x: number, z: number, yaw: number, lx: number, lz: number): [number, number] {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return [x + lx * c + lz * s, z - lx * s + lz * c];
}

const CLEAR = GLASS_IN + 0.3;
/** Is a disc of radius r at (x, z) clear of the facade glass and of the patios? */
const clear = (x: number, z: number, r = 0.3) =>
  Math.abs(x) < L / 2 - CLEAR - r && Math.abs(z) < D / 2 - CLEAR - r && !patioAt(x, z, CLEAR + r);
/** Is a rectangle (half sizes hx, hz, turned by yaw) clear? */
function fits(x: number, z: number, yaw: number, hx: number, hz: number) {
  for (let a = -1; a <= 1; a++)
    for (let b = -1; b <= 1; b++) {
      const [wx, wz] = at(x, z, yaw, a * hx, b * hz);
      if (!clear(wx, wz, 0.05)) return false;
    }
  return true;
}
function slope(x: number, z: number) {
  const e = 0.4;
  return Math.hypot(floorY(x + e, z) - floorY(x - e, z), floorY(x, z + e) - floorY(x, z - e)) / (2 * e);
}

// Silent workplaces (purple on the plan): small round study tables [x, y]
const STUDY_TABLES: [number, number][] = [
  [501, 66],
  [523, 67],
  [430, 67],
  [409, 67],
  [447, 75],
  [485, 76],
  [392, 77],
  [540, 78],
  [523, 87],
  [502, 87],
  [466, 87],
  [485, 97],
  [541, 97],
  [384, 98],
  [503, 107],
  [467, 107],
  [523, 107],
  [485, 117],
  [540, 117],
  [523, 127],
  [503, 127],
  [466, 127],
  [384, 141],
  [386, 163],
  [490, 183],
  [612, 183],
  [396, 185],
  [454, 185],
  [586, 186],
  [539, 188],
  [518, 188],
  [415, 194],
  [436, 194],
  [501, 199],
  [556, 198],
  [601, 200],
  [622, 201],
  [539, 208],
  [518, 209],
  [583, 211],
  [610, 218],
  [488, 221],
  [467, 224],
  [564, 232],
  [504, 232],
  [544, 233],
  [450, 234],
  [488, 245],
  [467, 245],
  [572, 251],
  [540, 253],
  [450, 255],
  [503, 258],
  [557, 265],
  [467, 267],
  [488, 268],
];
// Reading tables of the science collections, and of Sciences et Société (larger)
const SCI_TABLES: [number, number][] = [
  [899, 57],
  [919, 57],
  [899, 74],
  [919, 74],
  [899, 93],
  [919, 93],
  [804, 96],
];
const SOC_TABLES: [number, number][] = [
  [874, 218],
  [898, 215],
  [918, 218],
  [873, 241],
  [896, 240],
  [919, 240],
  [875, 291],
  [874, 312],
];
// Desks (purple and magenta bars): [x, y, length m, angle deg on the plan]
const STUDY_DESKS: [number, number, number, number][] = [
  [344, 72, 2.4, -166],
  [341, 91, 2.5, -163],
  [335, 109, 2.1, -165],
  [611, 91, 1.4, 127],
  [622, 105, 1.7, 149],
  [630, 121, 1.6, 151],
  [872, 144, 1.8, 178],
  [659, 189, 1.7, 173],
  [661, 207, 1.7, 176],
  [661, 225, 1.5, -177],
  [660, 244, 1.4, -165],
  [377, 242, 2.2, 135],
  [390, 255, 2.4, 137],
  [403, 267, 2.5, 135],
  [415, 280, 2.6, 135],
  [817, 72, 2.0, 178],
  [666, 93, 3.0, 158],
  [731, 98, 2.1, 164],
  [671, 112, 2.1, 159],
  [740, 121, 2.2, 145],
];
// Shelf runs [x0, y0, x1, y1, height m]
const SHELVES: [number, number, number, number, number][] = [
  // Arts et Architecture: two blocks either side of a cross aisle
  ...[92, 102.5, 113, 123.5, 134, 144.5, 155, 165.5].flatMap((y): [number, number, number, number, number][] => [
    [400, y, 420, y, 1.7],
    [430, y, 455, y, 1.7],
  ]),
  // Sciences et Techniques, and Mathématiques: the science collections, taller and dense
  ...[938, 950, 962, 985, 1009, 1018, 1041, 1052, 1063, 1074, 1084, 1107, 1117, 1141, 1152, 1163].flatMap(
    (x): [number, number, number, number, number][] => [
      [x, 54, x, 99, 2.1],
      [x, 107, x, 154, 2.1],
    ],
  ),
  // Sciences et Société
  ...[176, 187, 263, 274].map((y): [number, number, number, number, number] => [866, y, 930, y, 1.6]),
  // Enseignement
  ...[300, 311, 322, 333, 344, 355, 366, 377, 388].map((y): [number, number, number, number, number] => [
    686,
    y,
    729,
    y,
    1.5,
  ]),
  // The long low run along the north facade
  [568, 66, 676, 66, 1.15],
  [708, 66, 795, 66, 1.15],
];
// Offices and cores (rounded rooms): [x0, x1, y0, y1]
const ROOMS: [number, number, number, number][] = [
  [25, 95, 125, 225],
  [100, 170, 125, 180],
  [100, 170, 184, 225],
  [25, 95, 240, 320],
  [100, 170, 240, 320],
  [207, 298, 402, 476],
  [955, 1000, 235, 278],
  [1004, 1064, 235, 278],
  [1067, 1135, 235, 278],
  [955, 1000, 308, 348],
  [1004, 1062, 310, 343],
  [1072, 1133, 320, 370],
  [955, 1000, 370, 410],
  [1085, 1135, 375, 410],
  [955, 1000, 415, 455],
  [1004, 1062, 415, 455],
  [1067, 1135, 415, 455],
  [770, 810, 800, 880],
  [837, 858, 885, 918],
];
// The work bubbles: [x, y, length m, width m, angle deg]
const PODS: [number, number, number, number, number][] = [
  [967, 529, 5.4, 3.3, 0],
  [1011, 528, 5.6, 3.3, 0],
  [1059, 532, 6.0, 3.5, 6],
  [1108, 541, 6.0, 3.6, 16],
  [1157, 557, 6.0, 3.7, 26],
];
const KLEE: [number, number][] = [
  [452, 650],
  [480, 655],
  [497, 670],
  [502, 695],
  [497, 720],
  [488, 733],
  [500, 750],
  [507, 770],
  [500, 790],
  [480, 800],
  [455, 800],
  [440, 790],
  [437, 770],
  [441, 750],
  [430, 742],
  [412, 728],
  [403, 705],
  [405, 680],
  [418, 662],
  [435, 652],
];
// Le Klee's terrace (the stars on the plan) and its tables in the south
const TERRACE: [number, number][] = [
  [435, 600],
  [457, 597],
  [482, 605],
  [505, 615],
  [524, 632],
  [538, 652],
  [546, 676],
  [546, 700],
  [542, 722],
  [442, 622],
  [462, 622],
  [482, 628],
  [499, 641],
  [517, 668],
  [524, 690],
  [522, 712],
];
// West lounge: curved sofas [x, y, radius m, opening deg]
const C_SOFAS: [number, number, number, number][] = [
  [50, 350, 1.7, -70],
  [107, 347, 1.8, 90],
  [160, 360, 1.6, 200],
  [64, 396, 2.0, 20],
  [146, 402, 1.9, -110],
];
// Lounges (a sofa, two lounge chairs, a low table): [x, y, angle deg]
const LOUNGES: [number, number, number][] = [
  [612, 676, 10],
  [692, 712, -20],
  [358, 700, 30],
  [824, 626, 0],
  [600, 745, 180],
];
const PLANTS: [number, number][] = [
  [240, 318],
  [318, 470],
  [372, 526],
  [468, 540],
  [585, 534],
  [640, 472],
  [728, 462],
  [770, 535],
  [902, 556],
  [935, 522],
  [700, 760],
  [590, 600],
  [832, 780],
  [842, 700],
  [345, 640],
  [304, 700],
  [60, 470],
  [430, 290],
  [722, 282],
  [560, 152],
  [642, 160],
  [880, 345],
  [182, 440],
  [520, 640],
  [760, 640],
  [1180, 640],
  [952, 600],
  [395, 840],
  [540, 820],
  [1060, 600],
];
// Walks, for people strolling about
const WALKS: [number, number][][] = [
  [
    [252, 352],
    [285, 410],
    [330, 495],
    [400, 534],
    [520, 545],
    [600, 520],
    [655, 482],
    [690, 470],
  ],
  [
    [540, 562],
    [565, 640],
    [560, 700],
    [548, 745],
  ],
  [
    [700, 470],
    [730, 535],
    [800, 560],
    [880, 548],
    [930, 545],
  ],
  [
    [395, 690],
    [400, 610],
    [445, 562],
    [505, 556],
  ],
  [
    [595, 590],
    [620, 690],
    [700, 745],
    [760, 762],
  ],
  [
    [570, 885],
    [820, 886],
  ],
  [
    [425, 86],
    [425, 172],
  ],
  [
    [445, 284],
    [560, 284],
  ],
];
// Little groups standing and chatting: [x, y, people]
const GROUPS: [number, number, number][] = [
  [450, 532, 3],
  [575, 582, 2],
  [735, 515, 2],
  [866, 562, 3],
  [300, 462, 2],
  [640, 520, 2],
  [520, 640, 2],
  [760, 785, 2],
  [1000, 495, 3],
  [620, 300, 2],
];

/* ---------- Colours ---------- */

const WHITE = "#f4f3ef";
const CHAIRS = [WHITE, WHITE, WHITE, WHITE, "#e7e5df", "#d4d2cc", "#33363b"];
const RUGS = ["#c9b9a1", "#a9bcc0", "#c4aeb0", "#b8c2a6", "#d6c7a8"];
const LOUNGE = ["#e2a73a", "#2f8a8f", "#df6d4a", "#86a866", "#4d7fc0", "#c9506f", "#efe4d2", "#3f4a5a"];
const CLOTHES = [
  "#e63946",
  "#f4a261",
  "#e9c46a",
  "#2a9d8f",
  "#264653",
  "#457b9d",
  "#1d3557",
  "#8ecae6",
  "#fbfbf8",
  "#232323",
  "#6a4c93",
  "#ff7aa2",
  "#8ab17d",
  "#b5838d",
  "#f6bd60",
  "#3a86ff",
  "#ffffff",
  "#d7141b",
  "#ef8354",
  "#5fa8d3",
];
const LEGS = ["#2b2d42", "#3d5a80", "#1f1f1f", "#6b705c", "#8d7b68", "#4a4e69", "#c2b8a3", "#30475e", "#283d6b"];
const SKIN = ["#f1c27d", "#e0ac69", "#c68642", "#8d5524", "#ffdbac", "#f3d2b6", "#a1665e", "#5c3a21"];
const HAIR = ["#2b1d14", "#4a3222", "#151515", "#7b5a3a", "#c9a46b", "#8c8c8c", "#5a2e1a"];

/* ---------- Geometry ---------- */

type Geo = THREE.BufferGeometry;
const UP = new THREE.Vector3(0, 1, 0);
const flat = (g: Geo) => {
  if (!g.index) return g;
  const n = g.toNonIndexed();
  g.dispose();
  return n;
};
/** A box with its base at y */
const box = (w: number, h: number, d: number, x = 0, y = 0, z = 0) =>
  flat(new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z));
/** A cylinder with its base at y */
const cyl = (rt: number, rb: number, h: number, seg: number, x = 0, y = 0, z = 0) =>
  flat(new THREE.CylinderGeometry(rt, rb, h, seg).translate(x, y + h / 2, z));
/** Paints a geometry with one vertex colour (a colour, or raw mask values) */
function paint(g: Geo, c: THREE.ColorRepresentation | number[]) {
  const rgb = Array.isArray(c) ? c : new THREE.Color(c).toArray();
  const n = g.getAttribute("position").count;
  const data = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) data.set(rgb, i * 3);
  g.setAttribute("color", new THREE.BufferAttribute(data, 3));
  return g;
}
const merge = (...parts: Geo[]) => {
  const g = mergeGeometries(parts)!;
  parts.forEach((p) => p.dispose());
  return g;
};

// Masks for people: clothes, skin, trousers; hair is black (0, 0, 0)
const CL = [1, 0, 0];
const SK = [0, 1, 0];
const LG = [0, 0, 1];
const HR = [0, 0, 0];
function head(y: number) {
  return [
    paint(box(0.08, 0.08, 0.08, 0, y - 0.2), SK),
    paint(flat(new THREE.SphereGeometry(0.112, 8, 6).translate(0, y - 0.04, 0.005)), SK),
    paint(flat(new THREE.SphereGeometry(0.12, 8, 4, 0, Math.PI * 2, 0, 1.7).translate(0, y - 0.025, -0.018)), HR),
  ];
}
const standingGeo = () =>
  merge(
    paint(box(0.13, 0.86, 0.15, -0.085, -0.04), LG),
    paint(box(0.13, 0.86, 0.15, 0.085, -0.04), LG),
    paint(box(0.34, 0.6, 0.21, 0, 0.8), CL),
    paint(box(0.085, 0.56, 0.1, -0.225, 0.84), CL),
    paint(box(0.085, 0.56, 0.1, 0.225, 0.84), CL),
    ...head(1.6),
  );
const sittingGeo = () =>
  merge(
    paint(box(0.13, 0.14, 0.48, -0.085, 0.44, 0.17), LG),
    paint(box(0.13, 0.14, 0.48, 0.085, 0.44, 0.17), LG),
    paint(box(0.12, 0.5, 0.13, -0.085, -0.04, 0.36), LG),
    paint(box(0.12, 0.5, 0.13, 0.085, -0.04, 0.36), LG),
    paint(box(0.34, 0.6, 0.21, 0, 0.5, -0.06), CL),
    paint(box(0.085, 0.32, 0.1, -0.225, 0.78, -0.04), CL),
    paint(box(0.085, 0.32, 0.1, 0.225, 0.78, -0.04), CL),
    paint(box(0.08, 0.08, 0.34, -0.2, 0.76, 0.12), CL),
    paint(box(0.08, 0.08, 0.34, 0.2, 0.76, 0.12), CL),
    ...head(1.3),
  );
const deskGeo = () =>
  merge(
    box(2.4, 0.04, 0.8, 0, 0.72),
    box(0.04, 1.0, 0.72, -1.15, -0.28),
    box(0.04, 1.0, 0.72, 1.15, -0.28),
    box(2.3, 0.22, 0.025, 0, 0.76),
  );
const chairGeo = () =>
  merge(
    box(0.46, 0.05, 0.44, 0, 0.42, 0.02),
    box(0.44, 0.38, 0.04, 0, 0.5, -0.19),
    ...[
      [-0.19, 0.2],
      [0.19, 0.2],
      [-0.19, -0.17],
      [0.19, -0.17],
    ].map(([x, z]) => box(0.035, 0.6, 0.035, x, -0.18, z)),
  );
const tableGeo = () =>
  merge(cyl(0.5, 0.5, 0.035, 20, 0, 0.72), cyl(0.035, 0.035, 0.95, 6, 0, -0.2), cyl(0.22, 0.26, 0.03, 12));
const loungeGeo = () =>
  merge(
    box(0.78, 0.55, 0.78, 0, -0.15, 0.02),
    box(0.78, 0.5, 0.16, 0, 0.38, -0.31),
    box(0.12, 0.2, 0.7, -0.33, 0.4, 0.02),
    box(0.12, 0.2, 0.7, 0.33, 0.4, 0.02),
  );
const sofaGeo = () =>
  merge(
    box(2.0, 0.55, 0.86, 0, -0.15),
    box(2.0, 0.46, 0.2, 0, 0.4, -0.33),
    box(0.18, 0.22, 0.86, -0.91, 0.4),
    box(0.18, 0.22, 0.86, 0.91, 0.4),
  );
const poufGeo = () => cyl(0.27, 0.27, 0.56, 12, 0, -0.14);
const seatGeo = () =>
  merge(box(0.5, 0.1, 0.44, 0, 0.38, 0.02), box(0.5, 0.5, 0.08, 0, 0.42, -0.2), box(0.06, 0.62, 0.42, -0.27, -0.15));
const DARK = [0.03, 0.03, 0.03];
const lampGeo = () =>
  merge(
    paint(cyl(0.07, 0.08, 0.02, 10), DARK),
    paint(box(0.018, 0.4, 0.018), DARK),
    paint(cyl(0.05, 0.12, 0.12, 12, 0, 0.36), [1, 1, 1]),
  );
const plantGeo = () =>
  merge(
    paint(cyl(0.24, 0.18, 0.56, 10, 0, -0.14), "#efede8"),
    paint(box(0.05, 0.7, 0.05, 0, 0.4), "#6b4f35"),
    ...(
      [
        [0.42, 0, 1.0, 0, "#4c7a3a"],
        [0.34, 0.14, 1.32, -0.06, "#5f8f45"],
        [0.27, -0.1, 1.6, 0.05, "#6fa152"],
        [0.3, -0.13, 1.15, 0.13, "#3f6b33"],
      ] as const
    ).map(([r, x, y, z, c]) => paint(new THREE.IcosahedronGeometry(r, 0).translate(x, y, z), c)),
  );

/** Shelving, 2 m long, 0.5 m deep and 1 m tall (scaled), with books on both long faces */
function shelfGeo() {
  const white = (g: THREE.BoxGeometry, faces: number[]) => {
    const uv = g.getAttribute("uv");
    for (const f of faces) for (let k = 0; k < 4; k++) uv.setXY(f * 4 + k, 0.5, 0.995);
    return flat(g);
  };
  return merge(
    white(new THREE.BoxGeometry(2, 0.94, 0.5).translate(0, 0.53, 0), [0, 1, 2, 3]),
    white(new THREE.BoxGeometry(1.98, 0.46, 0.46).translate(0, -0.17, 0), [0, 1, 2, 3, 4, 5]),
  );
}

/** A rounded glass pod: a superellipse in plan, its walls curving over into a low dome */
function podGeo(a: number, b: number, h: number) {
  const N = 32;
  const rings: [number, number][] = [
    [-0.4, 1],
    [0, 1],
    [0.5 * h, 0.985],
    [0.72 * h, 0.93],
    [0.84 * h, 0.85],
    [0.92 * h, 0.72],
    [0.97 * h, 0.52],
    [h, 0],
  ];
  const pos: number[] = [];
  for (const [y, s] of rings)
    for (let i = 0; i < N; i++) {
      const t = (i / N) * Math.PI * 2;
      const c = Math.cos(t);
      const n = Math.sin(t);
      pos.push(s * a * Math.sign(c) * Math.abs(c) ** 0.8, y, s * b * Math.sign(n) * Math.abs(n) ** 0.8);
    }
  const idx: number[] = [];
  for (let k = 0; k < rings.length - 1; k++)
    for (let i = 0; i < N; i++) {
      const a0 = k * N + i;
      const a1 = k * N + ((i + 1) % N);
      idx.push(a0, a1, a0 + N, a1, a1 + N, a0 + N);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(new Array((pos.length / 3) * 2).fill(0), 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return flat(g);
}

/** A superellipse outline in the scene: centre, half sizes, roundness, turned by yaw */
function blob(c: V2, a: number, b: number, n = 4, N = 40, yaw = 0) {
  const pts: V2[] = [];
  for (let i = 0; i < N; i++) {
    const t = (i / N) * Math.PI * 2;
    const ct = Math.cos(t);
    const st = Math.sin(t);
    const [x, z] = at(
      c.x,
      c.y,
      yaw,
      a * Math.sign(ct) * Math.abs(ct) ** (2 / n),
      b * Math.sign(st) * Math.abs(st) ** (2 / n),
    );
    pts.push(new THREE.Vector2(x, z));
  }
  return pts;
}
/** Points on a circle arc in the scene (angles from +x towards +z) */
function arc(c: V2, r: number, t0: number, t1: number, step = 0.5) {
  const n = Math.max(2, Math.ceil((Math.abs(t1 - t0) * r) / step));
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = t0 + ((t1 - t0) * i) / n;
    return new THREE.Vector2(c.x + r * Math.cos(t), c.y + r * Math.sin(t));
  });
}

/**
 * One-off pieces, merged into one geometry: primitives placed in the scene, and pieces that follow
 * the slab (walls, counters, sofas, rugs, roofs). Each piece grows from its own pivot ("tile").
 */
class Pieces {
  private b = new Builder({ color: 3, aPivot: 3, aBuild: 4, aGlow: 1 });
  private prims: Geo[] = [];
  private attrs: Record<string, number[]> = {};
  constructor(private startAt: (x: number, z: number) => number) {}
  /** Colour, pivot and glow for what is added next */
  set(color: THREE.ColorRepresentation, pivot: V2, glow = 0, y = floorY(pivot.x, pivot.y)) {
    const c = new THREE.Color(color);
    this.attrs = {
      color: [c.r, c.g, c.b],
      aPivot: [pivot.x, y, pivot.y],
      aBuild: [this.startAt(pivot.x, pivot.y), 0.6, 0, 1.2],
      aGlow: [glow],
    };
    return this;
  }
  /** A primitive (local coordinates), turned by yaw and placed at (x, y, z) */
  prim(g: Geo, x: number, y: number, z: number, yaw = 0) {
    const n = flat(g);
    n.rotateY(yaw).translate(x, y, z);
    const count = n.getAttribute("position").count;
    for (const [k, v] of Object.entries(this.attrs)) {
      const data = new Float32Array(count * v.length);
      for (let i = 0; i < count; i++) data.set(v, i * v.length);
      n.setAttribute(k, new THREE.BufferAttribute(data, v.length));
    }
    this.prims.push(n);
    return this;
  }
  private quad(A0: THREE.Vector3, B0: THREE.Vector3, A1: THREE.Vector3, B1: THREE.Vector3, n: THREE.Vector3) {
    this.b.quad(A0, B0, A1, B1, n, this.attrs);
  }
  /** A wall of thickness t along a path, from h0 to h1 above the slab (it follows the slope). t = 0: one sheet */
  ribbon(pts: V2[], closed: boolean, t: number, h0: number, h1: number) {
    const n = pts.length;
    const nor = pts.map((_, i) => {
      const a = pts[closed ? (i - 1 + n) % n : Math.max(0, i - 1)];
      const b = pts[closed ? (i + 1) % n : Math.min(n - 1, i + 1)];
      const d = b.clone().sub(a).normalize();
      return new THREE.Vector2(d.y, -d.x);
    });
    const Q = (p: V2, o: V2, k: number, h: number) => {
      const x = p.x + o.x * k;
      const z = p.y + o.y * k;
      return new THREE.Vector3(x, floorY(x, z) + h, z);
    };
    for (let i = 0; i < (closed ? n : n - 1); i++) {
      const j = (i + 1) % n;
      const [a, b, na, nb] = [pts[i], pts[j], nor[i], nor[j]];
      const sn = new THREE.Vector3(na.x + nb.x, 0, na.y + nb.y).normalize();
      for (const side of t > 0 ? [1, -1] : [1]) {
        const k = (side * t) / 2;
        this.quad(Q(a, na, k, h0), Q(b, nb, k, h0), Q(a, na, k, h1), Q(b, nb, k, h1), sn.clone().multiplyScalar(side));
      }
      if (t > 0) this.quad(Q(a, na, t / 2, h1), Q(b, nb, t / 2, h1), Q(a, na, -t / 2, h1), Q(b, nb, -t / 2, h1), UP);
    }
    if (!closed && t > 0)
      for (const [i, s] of [
        [0, -1],
        [n - 1, 1],
      ]) {
        const p = pts[i];
        const o = nor[i];
        const dir = new THREE.Vector3(-o.y, 0, o.x).multiplyScalar(s);
        this.quad(Q(p, o, t / 2, h0), Q(p, o, -t / 2, h0), Q(p, o, t / 2, h1), Q(p, o, -t / 2, h1), dir);
      }
    return this;
  }
  /** A surface h above the slab over a star-shaped outline, seen from c */
  cap(outline: V2[], c: V2, h: number, rings = 4) {
    const Q = (o: V2, f: number) => {
      const x = c.x + (o.x - c.x) * f;
      const z = c.y + (o.y - c.y) * f;
      return new THREE.Vector3(x, floorY(x, z) + h, z);
    };
    for (let i = 0; i < outline.length; i++) {
      const o0 = outline[i];
      const o1 = outline[(i + 1) % outline.length];
      for (let k = 0; k < rings; k++)
        this.quad(Q(o0, k / rings), Q(o1, k / rings), Q(o0, (k + 1) / rings), Q(o1, (k + 1) / rings), UP);
    }
    return this;
  }
  /** A raw quad, for stepped seating */
  face(A0: THREE.Vector3, B0: THREE.Vector3, A1: THREE.Vector3, B1: THREE.Vector3, n: THREE.Vector3) {
    this.quad(A0, B0, A1, B1, n);
    return this;
  }
  geometry() {
    return mergeGeometries([this.b.geometry(), ...this.prims])!;
  }
}

/** Soft marks on the floor (contact shadows, pools of lamp light), following the slab */
class Decals {
  private b = new Builder({ aPivot: 3, aBuild: 4 });
  add(x: number, z: number, yaw: number, w: number, d: number, start: number, round = false, lift = 0.03) {
    const seg = Math.max(1, Math.min(6, Math.ceil(Math.max(w, d) / 1.6)));
    const attrs = { aPivot: [x, floorY(x, z), z], aBuild: [start, 0.6, 0, 0] };
    const u0 = round ? 0.5 : 0;
    const Q = (i: number, j: number) => {
      const [wx, wz] = at(x, z, yaw, (i / seg - 0.5) * w, (j / seg - 0.5) * d);
      return new THREE.Vector3(wx, floorY(wx, wz) + lift, wz);
    };
    const uv = (i: number, j: number): [number, number] => [u0 + (i / seg) * 0.5, j / seg];
    for (let i = 0; i < seg; i++)
      for (let j = 0; j < seg; j++)
        this.b.quad(Q(i, j), Q(i + 1, j), Q(i, j + 1), Q(i + 1, j + 1), UP, attrs, attrs, [
          uv(i, j),
          uv(i + 1, j),
          uv(i, j + 1),
          uv(i + 1, j + 1),
        ]);
  }
  geometry() {
    return this.b.geometry();
  }
}

/* ---------- Textures ---------- */

function booksTexture() {
  const [c, x] = canvas(512, 256);
  x.fillStyle = "#f6f5f1";
  x.fillRect(0, 0, 512, 256);
  const rnd = random(31);
  const spines = [
    "#2f3e5c",
    "#7a2e2e",
    "#c9a45c",
    "#3c6e47",
    "#8a8f98",
    "#d8cdb8",
    "#2c7a7b",
    "#b4532a",
    "#5b4a8a",
    "#e5dccb",
    "#9c2f45",
    "#40618f",
    "#d9a441",
    "#e9e2d0",
    "#c8d6df",
    "#f0d9a8",
    "#a9c1a0",
    "#efe9df",
  ];
  const rows = 4;
  const rowH = (256 - 16) / rows;
  for (let r = 0; r < rows; r++) {
    const y0 = 12 + r * rowH;
    const h = rowH - 8;
    let X = 4;
    while (X < 506) {
      const w = 4 + Math.floor(rnd() * 8);
      if (rnd() < 0.07) {
        X += w * 2;
        continue;
      }
      const hh = h * (0.68 + rnd() * 0.32);
      x.fillStyle = spines[Math.floor(rnd() * spines.length)];
      x.fillRect(X, y0 + h - hh, Math.min(w - 1, 506 - X), hh);
      X += w;
    }
  }
  return texture(c);
}

/** Soft shapes: a rounded rectangle (left half) and a disc (right half), white with alpha */
function softTexture() {
  const [c, x] = canvas(256, 128);
  const img = x.createImageData(256, 128);
  for (let j = 0; j < 128; j++)
    for (let i = 0; i < 256; i++) {
      const u = ((i % 128) + 0.5) / 64 - 1;
      const v = (j + 0.5) / 64 - 1;
      let d: number;
      if (i < 128) {
        const qx = Math.abs(u) - 0.55;
        const qy = Math.abs(v) - 0.55;
        d = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - 0.12;
      } else d = Math.hypot(u, v) - 0.55;
      const a = 1 - Math.min(1, Math.max(0, (d + 0.2) / 0.5));
      const k = (j * 256 + i) * 4;
      img.data[k] = img.data[k + 1] = img.data[k + 2] = 255;
      img.data[k + 3] = Math.round(255 * a * a * (3 - 2 * a));
    }
  x.putImageData(img, 0, 0);
  return texture(c, false);
}

/* ---------- The interior ---------- */

export function createInterior(ctx: Ctx): Part {
  const group = new THREE.Group();
  group.name = "interior";
  const coarse = ctx.coarse;
  const rnd = random(1977);
  const pick = <X>(a: readonly X[]) => a[Math.floor(rnd() * a.length)];
  const T0 = T.glass + 0.4;
  const span = T.trees - T0 - 0.6;
  /** When something pops in: a sweep from east to west, like the slab, with a little jitter */
  const startAt = (x: number, z: number) => T0 + (((x + L / 2) / L) * 0.8 + (0.5 - z / D) * 0.06 + rnd() * 0.14) * span;

  /* Shared looks: a warm fill at night (scaled by each surface's colour) and the lamp colour (HDR) */
  const uFill = { value: new THREE.Color() };
  const uLamp = { value: new THREE.Color() };
  const uClock = { value: 0 };
  type Shader = Parameters<THREE.Material["onBeforeCompile"]>[0];
  const chain = <M extends THREE.Material>(m: M, key: string, fn: (s: Shader) => void) => {
    const before = m.onBeforeCompile.bind(m);
    const k = m.customProgramCacheKey.bind(m);
    m.onBeforeCompile = (s, r) => {
      before(s, r);
      fn(s);
    };
    m.customProgramCacheKey = () => `${key}-${k()}`;
    return m;
  };
  const glow = <M extends THREE.Material>(m: M, perVertex = false) =>
    chain(m, perVertex ? "glow-v" : "glow", (s) => {
      s.uniforms.uFill = uFill;
      s.uniforms.uLamp = uLamp;
      if (perVertex)
        s.vertexShader = s.vertexShader
          .replace("#include <common>", "#include <common>\nattribute float aGlow;\nvarying float vGlow;")
          .replace("#include <begin_vertex>", "#include <begin_vertex>\nvGlow = aGlow;");
      s.fragmentShader = s.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>\nuniform vec3 uFill;\nuniform vec3 uLamp;${perVertex ? "\nvarying float vGlow;" : ""}`,
        )
        .replace(
          "#include <emissivemap_fragment>",
          `#include <emissivemap_fragment>
          totalEmissiveRadiance += diffuseColor.rgb * (uFill${perVertex ? " + uLamp * vGlow" : ""});`,
        );
    });
  // People: three colours per person (clothes, skin, trousers) and hair, and legs that swing when walking
  const walking = <M extends THREE.Material>(m: M) =>
    chain(m, "people", (s) => {
      s.uniforms.uClock = uClock;
      s.vertexShader = s.vertexShader
        .replace(
          "#include <common>",
          `#include <common>
          uniform float uClock;
          attribute vec3 aSkin;
          attribute vec3 aLegs;
          attribute vec3 aHair;
          attribute float aWalk;`,
        )
        .replace(
          "#include <color_vertex>",
          `#include <color_vertex>
          #ifdef USE_INSTANCING_COLOR
          vColor.rgb = instanceColor * color.r + aSkin * color.g + aLegs * color.b
            + aHair * max(0., 1. - color.r - color.g - color.b);
          #endif`,
        )
        .replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
          if (aWalk > 0.) {
            float swing = sin(uClock * 6.2 + aWalk);
            float side = position.x < 0. ? -1. : 1.;
            float a = 0.;
            float pivot = 0.;
            if (color.b > .5) { a = swing * side * .42; pivot = .82; }
            else if (color.r > .5 && abs(position.x) > .19) { a = -swing * side * .34; pivot = 1.38; }
            float d = pivot - position.y;
            transformed.y = pivot - d * cos(a);
            transformed.z = position.z + d * sin(a);
          }`,
        );
    });

  const furnMat = animate(glow(new THREE.MeshStandardMaterial({ roughness: 0.72 })), "pop");
  const books = ctx.keep(booksTexture());
  books.wrapS = THREE.RepeatWrapping;
  // Each shelf shows a different stretch of books
  const shelfMat = chain(
    animate(glow(new THREE.MeshStandardMaterial({ map: books, roughness: 0.85 })), "pop"),
    "books",
    (s) => {
      s.vertexShader = s.vertexShader.replace(
        "#include <uv_vertex>",
        "#include <uv_vertex>\n#if defined( USE_MAP ) && defined( USE_INSTANCING )\nvMapUv.x += fract(float(gl_InstanceID) * .618);\n#endif",
      );
    },
  );
  const plantMat = animate(
    glow(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, flatShading: true })),
    "pop",
  );
  const peopleMat = walking(
    animate(glow(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82 })), "pop"),
  );
  const lampMat = animate(new THREE.MeshBasicMaterial({ vertexColors: true }), "pop");
  const fixMat = animate(
    glow(
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.8,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
      true,
    ),
    "tile",
  );
  const glassMat = animate(
    glow(
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0.24,
        roughness: 0.05,
        metalness: 0.1,
        envMapIntensity: 2,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
      true,
    ),
    "tile",
  );
  const soft = ctx.keep(softTexture());
  const shadowMat = animate(
    new THREE.MeshBasicMaterial({
      color: "#4b3d2e",
      map: soft,
      transparent: true,
      opacity: 0.4,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
    "tile",
  );
  const poolMat = animate(
    new THREE.MeshBasicMaterial({
      color: "#ff9d4d",
      map: soft,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    }),
    "tile",
  );

  /* ---------- Placing things ---------- */

  interface Item {
    x: number;
    y: number;
    z: number;
    yaw: number;
    t: number;
    s?: [number, number, number];
    c?: string;
  }
  interface Body extends Item {
    walk?: number;
  }
  const desks: Item[] = [];
  const chairs: Item[] = [];
  const tables: Item[] = [];
  const lounges: Item[] = [];
  const sofas: Item[] = [];
  const poufs: Item[] = [];
  const seats: Item[] = [];
  const shelves: Item[] = [];
  const plants: Item[] = [];
  const lamps: Item[] = [];
  const sitters: Body[] = [];
  const standers: Body[] = [];
  const fx = new Pieces(startAt);
  const glass = new Pieces(startAt);
  const shade = new Decals();
  const pools = new Decals();
  const SIT = coarse ? 0.22 : 0.42;

  const sit = (x: number, y: number, z: number, yaw: number, t: number, p = SIT) => {
    if (rnd() < p) sitters.push({ x, y, z, yaw, t: t + 0.35 });
  };
  const stand = (x: number, z: number, yaw: number, t = startAt(x, z), y = floorY(x, z), c?: string) => {
    if (clear(x, z, 0.2)) standers.push({ x, y, z, yaw, t: t + 0.4, c });
  };
  /** A chair facing yaw, sometimes with someone in it */
  const chair = (x: number, z: number, yaw: number, c = pick(CHAIRS), p = SIT) => {
    if (!clear(x, z, 0.22)) return;
    const y = floorY(x, z);
    const t = startAt(x, z);
    chairs.push({ x, y, z, yaw, c, t });
    sit(x, y, z, yaw, t, p);
  };
  /** A lamp at (x, y, z) with a pool of light round it; s scales it (a floor lamp is a tall one) */
  const lamp = (x: number, y: number, z: number, t: number, s: [number, number, number] = [1, 1, 1], pool = 1.5) => {
    lamps.push({ x, y, z, yaw: rnd() * 6.28, s, t: t + 0.2 });
    pools.add(x, z, 0, pool * 2, pool * 2, t + 0.2, true, 0.05);
  };
  /** A row of desk modules (2.4 m) along yaw; chairs on one side (+z) or both */
  function deskRow(cx: number, cz: number, yaw: number, length: number, sides: 1 | 2, lampEvery = 1) {
    const n = Math.max(1, Math.round(length / 2.4));
    const ml = length / n;
    for (let i = 0; i < n; i++) {
      const [x, z] = at(cx, cz, yaw, (i - (n - 1) / 2) * ml, 0);
      if (!fits(x, z, yaw, ml / 2, 0.42) || slope(x, z) > 0.24) continue;
      const y = floorY(x, z);
      const t = startAt(x, z);
      desks.push({ x, y, z, yaw, s: [ml / 2.4, 1, 1], t });
      const [sx, sz] = at(x, z, yaw, 0, sides === 2 ? 0 : 0.3);
      shade.add(sx, sz, yaw, ml + 0.5, sides === 2 ? 2.5 : 1.8, t);
      if (i % lampEvery === 0) {
        const [lx, lz] = at(x, z, yaw, ml * 0.18, sides === 2 ? 0.08 : -0.25);
        lamp(lx, y + 0.755, lz, t);
      }
      for (const side of sides === 2 ? [1, -1] : [1])
        for (const k of ml < 1.9 ? [0] : [-0.25, 0.25]) {
          const [chx, chz] = at(x, z, yaw, k * ml, side * 0.72);
          chair(chx, chz, yaw + (side > 0 ? Math.PI : 0));
        }
    }
  }
  /** A round table with chairs round it */
  function roundTable(
    x: number,
    z: number,
    r: number,
    nChairs: number,
    o: { lamp?: boolean; c?: string; p?: number; a0?: number; low?: boolean } = {},
  ) {
    if (!clear(x, z, r + 0.15) || slope(x, z) > 0.24) return false;
    const y = floorY(x, z);
    const t = startAt(x, z);
    tables.push({ x, y, z, yaw: 0, s: [r / 0.5, o.low ? 0.55 : 1, r / 0.5], t });
    shade.add(x, z, 0, 2 * r + (nChairs ? 1.5 : 0.5), 2 * r + (nChairs ? 1.5 : 0.5), t, true);
    const a0 = o.a0 ?? rnd() * Math.PI * 2;
    for (let k = 0; k < nChairs; k++) {
      const a = a0 + (k / nChairs) * Math.PI * 2;
      const cx = x + Math.cos(a) * (r + 0.34);
      const cz = z + Math.sin(a) * (r + 0.34);
      chair(cx, cz, faceYaw(x - cx, z - cz), o.c ?? pick(CHAIRS), o.p);
    }
    if (o.lamp) lamp(x, y + 0.755, z, t);
    return true;
  }
  function shelfRun(a: V2, b: V2, h: number, browse = 0.1) {
    const len = a.distanceTo(b);
    const n = Math.max(1, Math.round(len / 2.1));
    const ml = len / n;
    const yaw = Math.atan2(-(b.y - a.y), b.x - a.x);
    for (let i = 0; i < n; i++) {
      const f = (i + 0.5) / n;
      const x = a.x + (b.x - a.x) * f;
      const z = a.y + (b.y - a.y) * f;
      if (!fits(x, z, yaw, ml / 2, 0.25)) continue;
      const y = floorY(x, z);
      const t = startAt(x, z);
      shelves.push({ x, y, z, yaw, s: [ml / 2, h, 1], t });
      shade.add(x, z, yaw, ml + 0.35, 1.0, t);
      if (rnd() < browse) {
        const side = rnd() < 0.5 ? 1 : -1;
        const [bx, bz] = at(x, z, yaw, (rnd() - 0.5) * ml * 0.6, side * 0.6);
        stand(bx, bz, yaw + (side > 0 ? Math.PI : 0), t);
      }
    }
  }
  const plant = (x: number, z: number, s = 1) => {
    if (!clear(x, z, 0.35 * s)) return;
    const t = startAt(x, z);
    plants.push({ x, y: floorY(x, z), z, yaw: rnd() * 6.28, s: [s, s * (0.85 + rnd() * 0.3), s], t });
    shade.add(x, z, 0, 1.2 * s, 1.2 * s, t, true);
  };
  const pouf = (x: number, z: number, c = rnd() < 0.7 ? WHITE : pick(LOUNGE), face = rnd() * 6.28) => {
    if (!clear(x, z, 0.3)) return;
    const y = floorY(x, z);
    const t = startAt(x, z);
    poufs.push({ x, y, z, yaw: 0, c, t });
    shade.add(x, z, 0, 0.9, 0.9, t, true);
    sit(x, y - 0.03, z, face, t, coarse ? 0.1 : 0.22);
  };

  /* The library: study tables, desks, shelving */
  for (const [X, Y] of STUDY_TABLES) {
    const p = P(X, Y);
    roundTable(p.x, p.y, 0.48, coarse ? 2 : 3, { lamp: rnd() < 0.4 });
  }
  for (const [X, Y] of SCI_TABLES) {
    const p = P(X, Y);
    roundTable(p.x, p.y, 0.45, 2, { a0: 0, lamp: true });
  }
  for (const [X, Y] of SOC_TABLES) {
    const p = P(X, Y);
    roundTable(p.x, p.y, 0.55, coarse ? 3 : 4, { lamp: rnd() < 0.5, c: rnd() < 0.5 ? "#d6336c" : WHITE });
  }
  for (const [X, Y, len, deg] of STUDY_DESKS) {
    const p = P(X, Y);
    const a = ((deg + 90 + 360) % 180) - 90; // the same way round within a group
    deskRow(p.x, p.y, alongYaw(sceneAngle(a)), len, 1);
  }
  // Zone 2: three long tables (the first against the north glass, chairs on one side)
  for (const [Y, sides] of [
    [53, 1],
    [77, 2],
    [109, 2],
  ] as const) {
    const a = P(28, Y);
    const b = P(216, Y);
    deskRow((a.x + b.x) / 2, (a.y + b.y) / 2, alongYaw(sceneAngle(0)), a.distanceTo(b), sides, 2);
  }
  // Reading desks between the mathematics stacks
  for (const X of [996, 1029, 1095, 1129])
    for (const [Y0, Y1] of [
      [54, 100],
      [107, 155],
    ]) {
      const a = P(X, Y0);
      const b = P(X, Y1);
      deskRow((a.x + b.x) / 2, (a.y + b.y) / 2, alongYaw(sceneAngle(90)), a.distanceTo(b), 2);
    }
  for (const [X0, Y0, X1, Y1, h] of SHELVES) shelfRun(P(X0, Y0), P(X1, Y1), h, h > 2 ? 0.08 : 0.12);
  {
    // Arts et Architecture annexe, turned
    const c = P(682, 151);
    const t = sceneAngle(-22);
    const d = new THREE.Vector2(Math.cos(t), Math.sin(t));
    const n = new THREE.Vector2(-d.y, d.x);
    for (const o of [-1.5, 0, 1.5]) {
      const m = c.clone().addScaledVector(n, o);
      shelfRun(m.clone().addScaledVector(d, -1.9), m.clone().addScaledVector(d, 1.9), 1.5);
    }
  }
  // Quiet desks facing the patios
  function patioDesks(name: string, deg0: number, deg1: number, step = 2.6) {
    const p = PATIOS.find((q) => q.name === name)!;
    for (let deg = deg0; deg <= deg1;) {
      const t = sceneAngle(deg);
      const e = patioPoint(p, t, GLASS_IN + 1.35);
      const e2 = patioPoint(p, t + 0.01, GLASS_IN + 1.35);
      let yaw = Math.atan2(-(e2.y - e.y), e2.x - e.x);
      // chairs (local +z) away from the patio, so people look out into it
      if (Math.sin(yaw) * (e.x - p.x) + Math.cos(yaw) * (e.y - p.z) < 0) yaw += Math.PI;
      deskRow(e.x, e.y, yaw, 1.4, 1);
      deg += ((step / patioRadius(p, t)) * 180) / Math.PI;
    }
  }
  patioDesks("North", -65, 65);
  patioDesks("Entrée Est", -105, -45);
  patioDesks("North-west", -60, 20, 3);
  // Exhibition cases near Enseignement
  for (const [[X, Y], obj] of [
    [[588, 276], 0],
    [[607, 271], 1],
    [[598, 291], 2],
  ] as const) {
    const p = P(X, Y);
    if (!clear(p.x, p.y, 0.7)) continue;
    const y = floorY(p.x, p.y);
    fx.set(WHITE, p).prim(box(0.8, 1.25, 0.8, 0, -0.3), p.x, y, p.y);
    fx.set(["#c9a24a", "#d7141b", "#3a6ea5"][obj], p, 0.15).prim(
      [
        new THREE.SphereGeometry(0.2, 16, 10).translate(0, 0.2, 0),
        new THREE.IcosahedronGeometry(0.22, 0).translate(0, 0.22, 0),
        new THREE.TorusKnotGeometry(0.13, 0.04, 48, 6).translate(0, 0.25, 0),
      ][obj],
      p.x,
      y + 0.95,
      p.y,
    );
    glass.set("#dfeef0", p).prim(box(0.8, 0.62, 0.8), p.x, y + 0.95, p.y);
    shade.add(p.x, p.y, 0, 1.4, 1.4, startAt(p.x, p.y));
    if (obj === 1) stand(p.x - 0.9, p.y + 0.6, faceYaw(0.9, -0.6));
  }

  /* The library counter (Guichet) and the Accueil */
  {
    const g = P(700, 425);
    const y = floorY(g.x, g.y);
    fx.set(WHITE, g).ribbon(arc(g, 1.9, -Math.PI / 2 + 0.6, (3 * Math.PI) / 2 - 0.6, 0.3), false, 0.55, -0.3, 1.05);
    fx.set("#d9c6a5", g).ribbon(arc(g, 1.9, -Math.PI / 2 + 0.6, (3 * Math.PI) / 2 - 0.6, 0.3), false, 0.6, 1.05, 1.09);
    stand(g.x, g.y, faceYaw(1, 1), startAt(g.x, g.y), y);
    stand(g.x + 2.4, g.y + 2.2, faceYaw(-1, -1));
    pools.add(g.x, g.y, 0, 7, 7, startAt(g.x, g.y), true, 0.05);
    lamp(g.x - 1.3, y + 1.09, g.y - 1.1, startAt(g.x, g.y));
  }
  {
    const a = P(520, 568);
    const face = Math.PI / 4; // towards the north and west entrances
    const y = floorY(a.x, a.y);
    const pts = arc(a, 2.0, face - 1.15, face + 1.15, 0.3);
    fx.set(WHITE, a).ribbon(pts, false, 0.62, -0.3, 1.05);
    fx.set("#d7141b", a, 0.6).ribbon(arc(a, 2.33, face - 1.1, face + 1.1, 0.3), false, 0.02, 0.72, 0.9);
    // The "i": a red disc on a pole
    const [sx, sz] = at(a.x, a.y, 0, -Math.cos(face) * 0.4, -Math.sin(face) * 0.4);
    const yaw = faceYaw(Math.cos(face), Math.sin(face));
    fx.set("#8d9096", a).prim(box(0.05, 2.3, 0.05), sx, y, sz);
    fx.set("#d7141b", a, 0.8).prim(
      cyl(0.34, 0.34, 0.06, 24)
        .rotateX(Math.PI / 2)
        .translate(0, 2.5, 0),
      sx,
      y,
      sz,
      yaw,
    );
    for (const s of [1, -1]) {
      fx.set("#ffffff", a, 1.2)
        .prim(box(0.07, 0.2, 0.02, 0, 2.33, 0.035 * s), sx, y, sz, yaw)
        .prim(box(0.07, 0.07, 0.02, 0, 2.58, 0.035 * s), sx, y, sz, yaw);
    }
    stand(a.x - Math.cos(face) * 0.7, a.y - Math.sin(face) * 0.7, yaw, startAt(a.x, a.y), y, "#d7141b");
    stand(a.x + Math.cos(face) * 3 + 0.5, a.y + Math.sin(face) * 3 - 0.5, yaw + Math.PI);
    stand(a.x + Math.cos(face) * 3.1 - 0.6, a.y + Math.sin(face) * 3.1 + 0.4, yaw + Math.PI + 0.3);
    pools.add(a.x, a.y, 0, 8, 8, startAt(a.x, a.y), true, 0.05);
    plant(a.x - 2.6, a.y + 1.4, 1.2);
  }

  /* Offices and cores: rounded white rooms, open to the sky when the roof is off */
  for (const [X0, X1, Y0, Y1] of ROOMS) {
    const a = P(X0, Y0);
    const b = P(X1, Y1);
    const c = a.clone().add(b).multiplyScalar(0.5);
    const hx = Math.abs(a.x - b.x) / 2 - 0.2;
    const hz = Math.abs(a.y - b.y) / 2 - 0.2;
    fx.set(WHITE, c).ribbon(blob(c, hx, hz, 4, 44), true, 0.16, -0.3, 2.75);
    fx.set("#e6dfd2", c).cap(blob(c, hx - 0.1, hz - 0.1, 4, 44), c, 0.02, 3);
    if (hx * hz > 6 && X1 - X0 < 85) {
      const yaw = hx > hz ? 0 : Math.PI / 2;
      deskRow(c.x, c.y, yaw, Math.min(2.4, Math.max(hx, hz) * 1.2), 2);
      if (rnd() < 0.5) plant(c.x + (hx - 0.6) * (rnd() < 0.5 ? 1 : -1), c.y + (hz - 0.6), 0.8);
    }
  }

  /* The work bubbles: glass pods with a table or two inside */
  const pod = (c: V2, a: number, b: number, yaw: number, h: number, nTables: number) => {
    if (!fits(c.x, c.y, yaw, a + 0.1, b + 0.1)) return;
    let base = Infinity;
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++) {
        const [x, z] = at(c.x, c.y, yaw, i * a, j * b);
        base = Math.min(base, floorY(x, z));
      }
    glass.set("#cfe8ec", c, 0.25, base).prim(podGeo(a, b, h), c.x, base, c.y, yaw);
    fx.set("#e9e7e1", c, 0, base).ribbon(blob(c, a, b, 2 / 0.8, 40, yaw), true, 0.1, -0.3, 0.08);
    if (nTables === 2) glass.set("#cfe8ec", c, 0.1, base).prim(box(0.03, h * 0.82, b * 1.6), c.x, base, c.y, yaw);
    for (let k = 0; k < nTables; k++) {
      const [x, z] = at(c.x, c.y, yaw, nTables === 2 ? (k - 0.5) * a : 0, 0);
      roundTable(x, z, 0.42, nTables === 2 ? 3 : 2, { c: "#d6336c", p: 0.6, lamp: true });
    }
    shade.add(c.x, c.y, yaw, 2 * a + 0.8, 2 * b + 0.8, startAt(c.x, c.y));
    pools.add(c.x, c.y, yaw, 2 * a + 2.5, 2 * b + 2.5, startAt(c.x, c.y), true, 0.06);
  };
  for (const [X, Y, len, wid, deg] of PODS) pod(P(X, Y), len / 2, wid / 2, alongYaw(sceneAngle(deg)), 2.75, 2);
  for (const [X, Y] of [
    [750, 680],
    [753, 718],
  ])
    pod(P(X, Y), 1.3, 1.3, 0, 2.5, 1);

  /* Le Klee: the restaurant pavilion, its terrace and tables */
  {
    const curve = new THREE.CatmullRomCurve3(
      KLEE.map(([X, Y]) => {
        const p = P(X, Y);
        return new THREE.Vector3(p.x, 0, p.y);
      }),
      true,
      "centripetal",
    );
    const outline = curve
      .getSpacedPoints(80)
      .slice(0, 80)
      .map((p) => new THREE.Vector2(p.x, p.z));
    const c = P(460, 725);
    fx.set(WHITE, c).ribbon(outline, true, 0.24, -0.3, 0.95);
    glass.set("#b8d2d6", c, 0.65).ribbon(outline, true, 0, 0.95, 2.6);
    fx.set("#c9c5bc", c).ribbon(outline, true, 0.3, 2.6, 3.05);
    fx.set("#dcd7cd", c).cap(outline, c, 3.05, 5);
    const sky = P(452, 697);
    fx.set("#c9dadd", sky, 1.4).cap(blob(sky, 2.3, 2.3, 2, 28), sky, 3.08, 2);
    const lobe = P(470, 772);
    fx.set("#c9dadd", lobe, 1.4).cap(blob(lobe, 1.4, 1.4, 2, 20), lobe, 3.08, 2);
    // Inside: the counter, a few tables
    const k = P(452, 676);
    fx.set("#d9c6a5", k).prim(box(5, 1.05, 0.7, 0, -0.3), k.x, floorY(k.x, k.y), k.y);
    for (const [X, Y] of [
      [432, 705],
      [468, 708],
      [452, 730],
    ]) {
      const p = P(X, Y);
      roundTable(p.x, p.y, 0.45, 2, { c: "#c49a6c", p: 0.5 });
    }
    // The bar outside, to the south
    const bar0 = P(442, 812);
    const bar1 = P(508, 812);
    fx.set("#d9c6a5", bar0.clone().add(bar1).multiplyScalar(0.5)).ribbon([bar0, bar1], false, 0.6, -0.3, 1.05);
    for (const [X, Y] of TERRACE) {
      const p = P(X, Y);
      roundTable(p.x, p.y, 0.4, coarse ? 2 : 3, { c: "#c49a6c", p: coarse ? 0.25 : 0.5, lamp: rnd() < 0.3 });
    }
    for (const X of [452, 476, 500, 524])
      for (const Y of [836, 860, 884, 908]) {
        const p = P(X, Y);
        roundTable(p.x, p.y, 0.5, coarse ? 2 : 4, { c: "#c49a6c", p: coarse ? 0.25 : 0.45, a0: Math.PI / 4 });
      }
    for (let i = 0; i < outline.length; i += 10) {
      const o = outline[i];
      const d = o.clone().sub(c).normalize();
      pools.add(o.x + d.x * 1.8, o.y + d.y * 1.8, 0, 7, 7, startAt(o.x, o.y), true, 0.05);
    }
    shade.add(c.x, c.y + 0.5, 0, 17, 24, startAt(c.x, c.y), true);
  }

  /* The Forum Rolex: a stage, stepped seating round it, a screen, a back wall */
  {
    const fc = P(126, 815); // the stage
    const sc = P(110, 800); // the centre of the rows of seats
    const stage = blob(fc, 9, 9, 2, 72);
    fx.set("#d2b48c", fc).cap(stage, fc, 0.42, 6).ribbon(stage, true, 0.1, -0.3, 0.42);
    fx.set("#e6eef6", fc, 1.0).ribbon(arc(fc, 8.2, sceneAngle(150), sceneAngle(210), 0.4), false, 0.08, 1.0, 3.25);
    fx.set("#2b2d33", fc).ribbon(arc(fc, 8.32, sceneAngle(150), sceneAngle(210), 0.4), false, 0.04, 0.9, 3.3);
    const east = new THREE.Vector2(-1, 0);
    const lect = fc.clone().addScaledVector(east, 2.6);
    fx.set("#d7d3cb", fc).prim(box(0.6, 1.15, 0.45), lect.x, floorY(lect.x, lect.y) + 0.42, lect.y, faceYaw(-1, 0));
    const spk = fc.clone().addScaledVector(east, 1.9).add(new THREE.Vector2(0, 0.7));
    standers.push({
      x: spk.x,
      y: floorY(spk.x, spk.y) + 0.42,
      z: spk.y,
      yaw: faceYaw(-1, 0),
      t: T.trees,
      c: "#d7141b",
    });
    pools.add(fc.x, fc.y, 0, 18, 18, startAt(fc.x, fc.y), true, 0.47);

    const ROWS = 11;
    const R0 = 13.3;
    const DR = 0.98;
    const RISE = 0.17;
    const inFan = (x: number, z: number) => {
      const [X, Y] = toPx(x, z);
      return Y > 648 && 45 * (Y - 720) + 72 * (X - 140) > 0 && Math.hypot(x - fc.x, z - fc.y) > 10.2;
    };
    const aisles = [sceneAngle(-24), sceneAngle(20)];
    const tA = sceneAngle(-64);
    const tB = sceneAngle(64);
    for (let i = 0; i < ROWS; i++) {
      const r0 = R0 + i * DR;
      const r1 = r0 + DR;
      const top = RISE * (i + 1);
      const steps = Math.ceil(((tB - tA) * r1) / 0.9);
      const Q = (r: number, t: number, h: number) => {
        const x = sc.x + r * Math.cos(t);
        const z = sc.y + r * Math.sin(t);
        return new THREE.Vector3(x, floorY(x, z) + h, z);
      };
      const ok = (t: number) => {
        const x = sc.x + (r0 + DR / 2) * Math.cos(t);
        const z = sc.y + (r0 + DR / 2) * Math.sin(t);
        return clear(x, z, 0.55) && inFan(x, z);
      };
      for (let s = 0; s < steps; s++) {
        const t0 = tA + ((tB - tA) * s) / steps;
        const t1 = tA + ((tB - tA) * (s + 1)) / steps;
        if (!ok((t0 + t1) / 2)) continue;
        const mid = (t0 + t1) / 2;
        const out = new THREE.Vector3(Math.cos(mid), 0, Math.sin(mid));
        fx.set("#e9e6df", new THREE.Vector2(sc.x + r0 * Math.cos(mid), sc.y + r0 * Math.sin(mid)));
        fx.face(Q(r0, t0, top), Q(r0, t1, top), Q(r1, t0, top), Q(r1, t1, top), UP);
        fx.face(Q(r0, t0, -0.3), Q(r0, t1, -0.3), Q(r0, t0, top), Q(r0, t1, top), out.clone().negate());
        if (i === ROWS - 1) fx.face(Q(r1, t0, -0.3), Q(r1, t1, -0.3), Q(r1, t0, top), Q(r1, t1, top), out);
        for (const [tt, sgn] of [
          [t0, -1],
          [t1, 1],
        ]) {
          const nb = sgn < 0 ? t0 - (t1 - t0) / 2 : t1 + (t1 - t0) / 2;
          if (ok(nb)) continue;
          const side = new THREE.Vector3(-Math.sin(tt), 0, Math.cos(tt)).multiplyScalar(sgn);
          fx.face(Q(r0, tt, -0.3), Q(r1, tt, -0.3), Q(r0, tt, top), Q(r1, tt, top), side);
        }
      }
      if (coarse && i % 2) continue;
      // Seats along the row, facing the stage, with aisles
      const rs = r0 + 0.5;
      const n = Math.floor(((tB - tA) * rs) / 0.56);
      for (let s = 0; s <= n; s++) {
        const t = tA + ((tB - tA) * s) / n;
        if (aisles.some((a) => Math.abs(t - a) * rs < 0.65)) continue;
        const x = sc.x + rs * Math.cos(t);
        const z = sc.y + rs * Math.sin(t);
        if (!ok(t) || !clear(x, z, 0.35) || !inFan(x, z)) continue;
        const y = floorY(x, z) + top;
        const yaw = faceYaw(sc.x - x, sc.y - z);
        const ts = startAt(x, z);
        seats.push({ x, y, z, yaw, c: "#b8323a", t: ts });
        sit(x, y, z, yaw, ts, coarse ? 0.15 : 0.38);
      }
    }
    // The back wall, where it is inside
    const wall = arc(sc, R0 + ROWS * DR + 0.3, tA, tB, 0.6);
    let run: V2[] = [];
    const flush = () => {
      if (run.length > 1) fx.set("#ecebe6", run[Math.floor(run.length / 2)]).ribbon(run, false, 0.22, -0.3, 3.1);
      run = [];
    };
    for (const p of wall) {
      if (clear(p.x, p.y, 0.2)) run.push(p);
      else flush();
    }
    flush();
  }

  /* Lounges, the west lounge with its curved sofas, poufs along the patios, a long bench */
  for (const [X, Y, deg] of LOUNGES) {
    const c = P(X, Y);
    const yaw = alongYaw(sceneAngle(deg));
    if (!fits(c.x, c.y, yaw, 2.2, 1.9)) continue;
    const col = pick(LOUNGE);
    const t = startAt(c.x, c.y);
    fx.set(pick(RUGS), c).cap(blob(c, 2.7, 2.3, 2.6, 36, yaw), c, 0.025, 3);
    const [sx, sz] = at(c.x, c.y, yaw, 0, -1.15);
    sofas.push({ x: sx, y: floorY(sx, sz), z: sz, yaw, c: col, t });
    shade.add(sx, sz, yaw, 2.5, 1.3, t);
    for (const k of [-0.5, 0.5]) {
      const [px, pz] = at(c.x, c.y, yaw, k, -1.1);
      sit(px, floorY(px, pz) - 0.02, pz, yaw, t);
    }
    for (const side of [-1, 1]) {
      const [lx, lz] = at(c.x, c.y, yaw, side * 1.3, 0.7);
      const ly = yaw + Math.PI + side * 0.9;
      lounges.push({ x: lx, y: floorY(lx, lz), z: lz, yaw: ly, c: pick(LOUNGE), t });
      shade.add(lx, lz, 0, 1.2, 1.2, t, true);
      sit(lx, floorY(lx, lz) - 0.02, lz, ly, t);
    }
    roundTable(c.x, c.y, 0.45, 0, { low: true });
    const [fx2, fz2] = at(c.x, c.y, yaw, 1.8, -1.3);
    lamp(fx2, floorY(fx2, fz2), fz2, t, [1.5, 3.9, 1.5], 2.4);
    const [px2, pz2] = at(c.x, c.y, yaw, -1.85, -1.3);
    plant(px2, pz2, 1.15);
  }
  {
    const c = P(110, 376);
    const rug = blob(c, 12.6, 7.6, 2.6, 48);
    fx.set("#d3cabb", c).cap(rug, c, 0.025, 4);
    for (const [X, Y, r, deg] of C_SOFAS) {
      const s = P(X, Y);
      const open = sceneAngle(deg);
      const t0 = open + 0.95;
      const t1 = open + Math.PI * 2 - 0.95;
      const col = pick(LOUNGE);
      fx.set(col, s).ribbon(arc(s, r, t0, t1, 0.35), false, 0.7, -0.25, 0.42);
      fx.set(col, s).ribbon(arc(s, r + 0.42, t0, t1, 0.35), false, 0.16, 0.42, 0.86);
      roundTable(s.x, s.y, 0.45, 0, { low: true });
      for (let k = 0; k < 3; k++) {
        const t = t0 + (t1 - t0) * (0.2 + 0.3 * k);
        const x = s.x + Math.cos(t) * r;
        const z = s.y + Math.sin(t) * r;
        sit(x, floorY(x, z) - 0.02, z, faceYaw(s.x - x, s.y - z), startAt(x, z), coarse ? 0.25 : 0.5);
      }
      lamp(s.x + 0.8, floorY(s.x + 0.8, s.y), s.y, startAt(s.x, s.y), [0.001, 0.001, 0.001], 2.4);
    }
    // the ring sofa in the library (magenta on the plan)
    const ring = P(825, 285);
    fx.set("#d6336c", ring).ribbon(arc(ring, 1.5, 0.6, Math.PI * 2 - 0.2, 0.3), false, 0.65, -0.25, 0.42);
    fx.set("#d6336c", ring).ribbon(arc(ring, 1.9, 0.6, Math.PI * 2 - 0.2, 0.3), false, 0.14, 0.42, 0.82);
    roundTable(ring.x, ring.y, 0.4, 0, { low: true });
  }
  function patioPoufs(name: string, deg0: number, deg1: number, step = 1.7) {
    const p = PATIOS.find((q) => q.name === name)!;
    for (let deg = deg0; deg <= deg1;) {
      const t = sceneAngle(deg);
      const e = patioPoint(p, t, GLASS_IN + 0.95);
      pouf(e.x, e.y, undefined, faceYaw(e.x - p.x, e.y - p.z) + Math.PI);
      deg += ((step / patioRadius(p, t)) * 180) / Math.PI;
    }
  }
  patioPoufs("North-west", 125, 205);
  patioPoufs("North-west, small", -180, 175, 1.6);
  patioPoufs("Entrée Nord", 105, 172, 1.8);
  patioPoufs("Entrée Ouest", -95, -40);
  patioPoufs("South", -158, -122);
  {
    const a = P(275, 345);
    const b = P(322, 390);
    const n = Math.round(a.distanceTo(b) / 1.7);
    for (let i = 0; i <= n; i++) pouf(a.x + ((b.x - a.x) * i) / n, a.y + ((b.y - a.y) * i) / n);
    // the south-east lounge: a grid of poufs and a big table
    for (const Y of [889, 914]) for (let X = 871; X <= 981; X += 22) pouf(P(X, Y).x, P(X, Y).y);
    for (let X = 882; X <= 970; X += 22) pouf(P(X, 901).x, P(X, 901).y);
    const big = P(880, 864);
    roundTable(big.x, big.y, 0.85, coarse ? 3 : 6, { lamp: true });
    // the long bench along the south facade
    const b0 = P(560, 902);
    const b1 = P(820, 902);
    fx.set("#dcc7a4", b0.clone().add(b1).multiplyScalar(0.5)).ribbon([b0, b1], false, 0.55, -0.3, 0.45);
    for (let x = Math.min(b0.x, b1.x) + 1; x < Math.max(b0.x, b1.x) - 1; x += 1.3)
      if (rnd() < 0.3) sit(x, floorY(x, b0.y) + 0.01, b0.y, Math.PI, startAt(x, b0.y));
  }
  for (const [i, [X, Y]] of PLANTS.entries()) {
    if (coarse && i % 2) continue;
    const p = P(X, Y);
    plant(p.x, p.y, 0.9 + rnd() * 0.5);
  }
  for (const [X, Y, n] of GROUPS) {
    const c = P(X, Y);
    const a0 = rnd() * 6.28;
    for (let k = 0; k < n; k++) {
      const a = a0 + (k / n) * Math.PI * 2;
      const x = c.x + Math.cos(a) * 0.6;
      const z = c.y + Math.sin(a) * 0.6;
      stand(x, z, faceYaw(c.x - x, c.y - z) + (rnd() - 0.5) * 0.5);
    }
  }

  /* ---------- Meshes ---------- */

  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const v = new THREE.Vector3();
  const sv = new THREE.Vector3();
  const col = new THREE.Color();
  function instanced(name: string, geo: Geo, mat: THREE.Material, items: Item[], colored = false) {
    if (!items.length) {
      geo.dispose();
      return null;
    }
    const mesh = new THREE.InstancedMesh(geo, mat, items.length);
    const pop = new Float32Array(items.length * 2);
    items.forEach((it, i) => {
      q.setFromAxisAngle(UP, it.yaw);
      sv.set(...(it.s ?? [1, 1, 1]));
      m4.compose(v.set(it.x, it.y, it.z), q, sv);
      mesh.setMatrixAt(i, m4);
      if (colored) mesh.setColorAt(i, col.set(it.c ?? WHITE));
      pop[i * 2] = it.t;
      pop[i * 2 + 1] = 0.5;
    });
    geo.setAttribute("aPop", new THREE.InstancedBufferAttribute(pop, 2));
    mesh.name = name;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  }
  instanced("desks", deskGeo(), furnMat, desks);
  instanced("chairs", chairGeo(), furnMat, chairs, true);
  instanced("tables", tableGeo(), furnMat, tables);
  instanced("lounge chairs", loungeGeo(), furnMat, lounges, true);
  instanced("sofas", sofaGeo(), furnMat, sofas, true);
  instanced("poufs", poufGeo(), furnMat, poufs, true);
  instanced("forum seats", seatGeo(), furnMat, seats, true);
  instanced("shelves", shelfGeo(), shelfMat, shelves);
  instanced("plants", plantGeo(), plantMat, plants);
  instanced("lamps", lampGeo(), lampMat, lamps);

  // People: walkers first (their matrices change every frame), then those standing, then those sitting
  interface Walker {
    path: { pts: V2[]; cum: number[]; len: number };
    s: number;
    speed: number;
    lane: number;
  }
  const walkers: Walker[] = [];
  const walks = WALKS.map((w) => {
    const pts = w.map(([X, Y]) => P(X, Y));
    const cum = [0];
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + pts[i].distanceTo(pts[i - 1]));
    return { pts, cum, len: cum[cum.length - 1] };
  });
  walks.forEach((path) => {
    const n = Math.max(1, Math.round(path.len / (coarse ? 14 : 7)));
    for (let k = 0; k < n; k++)
      walkers.push({
        path,
        s: (k / n) * 2 * path.len + rnd() * 3,
        speed: 0.6 + rnd() * 0.45,
        lane: rnd() * 0.5 + 0.25,
      });
  });
  const walkPos = (w: Walker, time: number) => {
    const { pts, cum, len } = w.path;
    let d = (w.s + time * w.speed) % (2 * len);
    const back = d > len;
    if (back) d = 2 * len - d;
    let k = 0;
    while (k < pts.length - 2 && cum[k + 1] < d) k++;
    const a = pts[k];
    const b = pts[k + 1];
    const f = (d - cum[k]) / (cum[k + 1] - cum[k] || 1);
    let dx = b.x - a.x;
    let dz = b.y - a.y;
    const l = Math.hypot(dx, dz) || 1;
    if (back) {
      dx = -dx;
      dz = -dz;
    }
    // keep to the right
    const x = a.x + (b.x - a.x) * f - (dz / l) * w.lane;
    const z = a.y + (b.y - a.y) * f + (dx / l) * w.lane;
    return { x, z, yaw: faceYaw(dx, dz) };
  };
  const bodies: Body[] = [
    ...walkers.map((w) => {
      const p = walkPos(w, 0);
      return { x: p.x, y: floorY(p.x, p.z), z: p.z, yaw: p.yaw, t: startAt(p.x, p.z) + 0.4, walk: 1 + rnd() * 6 };
    }),
    ...standers,
  ];
  function crowd(name: string, geo: Geo, list: Body[]) {
    const n = list.length;
    const skin = new Float32Array(n * 3);
    const legs = new Float32Array(n * 3);
    const hair = new Float32Array(n * 3);
    const walk = new Float32Array(n);
    list.forEach((b, i) => {
      b.c = b.c ?? pick(CLOTHES);
      b.s = b.s ?? [1, 0.92 + rnd() * 0.14, 1];
      col.set(pick(SKIN)).toArray(skin, i * 3);
      col.set(pick(LEGS)).toArray(legs, i * 3);
      col.set(pick(HAIR)).toArray(hair, i * 3);
      walk[i] = b.walk ?? 0;
    });
    geo.setAttribute("aSkin", new THREE.InstancedBufferAttribute(skin, 3));
    geo.setAttribute("aLegs", new THREE.InstancedBufferAttribute(legs, 3));
    geo.setAttribute("aHair", new THREE.InstancedBufferAttribute(hair, 3));
    geo.setAttribute("aWalk", new THREE.InstancedBufferAttribute(walk, 1));
    return instanced(name, geo, peopleMat, list, true);
  }
  const people = crowd("people", standingGeo(), bodies);
  if (people) people.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 2, 0), 110);
  crowd("people sitting", sittingGeo(), sitters);

  const fixMesh = new THREE.Mesh(fx.geometry(), fixMat);
  fixMesh.name = "fixtures";
  fixMesh.receiveShadow = true;
  fixMesh.frustumCulled = false;
  const glassMesh = new THREE.Mesh(glass.geometry(), glassMat);
  glassMesh.name = "glass pods";
  glassMesh.frustumCulled = false;
  glassMesh.renderOrder = 1;
  const shadeMesh = new THREE.Mesh(shade.geometry(), shadowMat);
  shadeMesh.name = "contact shadows";
  shadeMesh.frustumCulled = false;
  const poolMesh = new THREE.Mesh(pools.geometry(), poolMat);
  poolMesh.name = "light pools";
  poolMesh.frustumCulled = false;
  group.add(fixMesh, glassMesh, shadeMesh, poolMesh);

  const c = new THREE.Color();
  let lastWalk = -1;
  return {
    object: group,
    applyLook(night) {
      uFill.value.copy(mixColor("#121211", "#5a3a1e", night, c));
      uLamp.value.setRGB(0.22, 0.22, 0.21).lerp(c.setRGB(3.2, 2.2, 1.25), night);
      lampMat.color.setRGB(0.82, 0.81, 0.78).lerp(c.setRGB(6, 3.9, 2.0), night);
      poolMat.opacity = 0.6 * night;
      poolMesh.visible = night > 0.01;
      shadowMat.opacity = 0.42 - 0.12 * night;
      glassMat.opacity = 0.26 + 0.06 * night;
    },
    update(f: Frame) {
      uClock.value = f.clock;
      if (!people || !walkers.length || f.clock === lastWalk) return;
      lastWalk = f.clock;
      walkers.forEach((w, i) => {
        const p = walkPos(w, f.clock);
        const b = bodies[i];
        q.setFromAxisAngle(UP, p.yaw);
        sv.set(...(b.s ?? [1, 1, 1]));
        m4.compose(v.set(p.x, floorY(p.x, p.z), p.z), q, sv);
        people.setMatrixAt(i, m4);
      });
      people.instanceMatrix.clearUpdateRanges();
      people.instanceMatrix.addUpdateRange(0, walkers.length * 16);
      people.instanceMatrix.needsUpdate = true;
    },
  };
}
