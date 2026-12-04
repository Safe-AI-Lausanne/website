/*
 * Facade textures for the EPFL campus buildings, painted on canvases.
 *
 * Each look is one repeating tile of `bays` x `storeys` window cells. UVs on the walls are in
 * metres along the perimeter and in storeys (see campus.ts), so one tile covers
 * bays * bay metres and `storeys` storeys of any building.
 *
 * Every look has two maps:
 *   map   the facade by day (metal panels, glass, concrete, sunscreens...)
 *   glow  what each window gives off at night (warm or cool office light). Its alpha holds one
 *         random number per window cell: a window is lit when that number is below the
 *         building's own occupancy (aLit), so each building has its own pattern.
 */
import * as THREE from "three";
import { canvas, random, texture } from "./core";

export type Look = "glass" | "metal" | "concrete" | "brick" | "white" | "wood" | "solar";

export interface Style {
  /** Metres per bay (window cell width) */
  bay: number;
  /** Bays and storeys in one texture tile */
  bays: number;
  storeys: number;
  roughness: number;
  metalness: number;
  /** Parapet and roof-edge colour */
  coping: string;
  /** Per-building tints (multiply the texture) */
  tints: string[];
}

export const STYLES: Record<Look, Style> = {
  // EPFL's 1970s-80s core: bronze / grey-brown metal panels, horizontal window bands, orange sunscreens
  metal: {
    bay: 2.7,
    bays: 16,
    storeys: 6,
    roughness: 0.5,
    metalness: 0.3,
    coping: "#6f6253",
    tints: ["#ffffff", "#f1ebe6", "#e3e7ec", "#fff4e8", "#d9dde2"],
  },
  // Curtain walls: SG, the newer labs
  glass: {
    bay: 1.5,
    bays: 24,
    storeys: 6,
    roughness: 0.16,
    metalness: 0.35,
    coping: "#c9cfd3",
    tints: ["#ffffff", "#e8f3f5", "#eef0fb", "#f4f8f2"],
  },
  concrete: {
    bay: 3,
    bays: 12,
    storeys: 6,
    roughness: 0.92,
    metalness: 0,
    coping: "#bdb8ae",
    tints: ["#ffffff", "#f3f0ea", "#e9e7e2"],
  },
  white: {
    bay: 2.4,
    bays: 16,
    storeys: 6,
    roughness: 0.7,
    metalness: 0.05,
    coping: "#e7e6e1",
    tints: ["#ffffff", "#f7f6f2", "#f1f3f5"],
  },
  wood: {
    bay: 2.4,
    bays: 16,
    storeys: 6,
    roughness: 0.85,
    metalness: 0,
    coping: "#7d6046",
    tints: ["#ffffff", "#f6eee4", "#ebe2d6"],
  },
  brick: {
    bay: 3,
    bays: 12,
    storeys: 6,
    roughness: 0.9,
    metalness: 0,
    coping: "#d6d0c5",
    tints: ["#ffffff", "#f4ece6", "#ebe4e0"],
  },
  // The SwissTech Convention Center's west facade: louvres of coloured dye solar cells
  solar: {
    bay: 1.25,
    bays: 24,
    storeys: 4,
    roughness: 0.28,
    metalness: 0.15,
    coping: "#3d4347",
    tints: ["#ffffff"],
  },
};

/** Pixels per bay in the texture (about 15 px a metre) */
const PX_BAY: Record<Look, number> = { metal: 40, glass: 24, concrete: 44, white: 36, wood: 36, brick: 44, solar: 20 };

const WARM = ["#ffcf94", "#ffc07a", "#ffd9aa", "#ffb86a", "#ffe2b8", "#ffc98a"];
const COOL = ["#eef2ff", "#dfe8ff", "#f6f6ff"];
const BLINDS = ["#e3672b", "#d9532b", "#ec8a2c", "#cc432f", "#e87a2a"];
const SOLAR = ["#b8222b", "#d23a2a", "#e3602a", "#ee8a2a", "#f2ae33", "#e0c23c", "#a6b83b", "#6a9e3a", "#3f8340"];

interface Paint {
  /** Day facade */
  b: CanvasRenderingContext2D;
  /** Night light (black where nothing glows) */
  g: CanvasRenderingContext2D;
  W: number;
  H: number;
  /** Pixels per bay and per storey */
  bw: number;
  sh: number;
  rnd: () => number;
  /** Canvas rectangle of bay i, storey j (0 = the bottom of the tile), between fractions of the cell */
  r(i: number, j: number, x0: number, x1: number, y0: number, y1: number): [number, number, number, number];
  pick<X>(list: X[]): X;
  light(coolShare?: number): string;
}

function glassFill(p: Paint, [x, y, w, h]: [number, number, number, number], top: string, bottom: string) {
  const gr = p.b.createLinearGradient(0, y, 0, y + h);
  gr.addColorStop(0, top);
  gr.addColorStop(1, bottom);
  p.b.fillStyle = gr;
  p.b.fillRect(x, y, w, h);
}

const PAINTERS: Record<Look, (p: Paint, look: Style) => void> = {
  metal(p, s) {
    const { b, g, W, H, rnd } = p;
    b.fillStyle = "#9b9083";
    b.fillRect(0, 0, W, H);
    for (let j = 0; j < s.storeys; j++) {
      const blindy = rnd() < 0.5 ? 0.55 : 0.12; // some storeys keep their sunscreens down
      for (let i = 0; i < s.bays; i++) {
        // Panels: spandrel below, head band above, each a little different
        const v = rnd() * 0.1 - 0.05;
        b.fillStyle = v > 0 ? `rgba(255,240,220,${v})` : `rgba(30,20,10,${-v})`;
        b.fillRect(...p.r(i, j, 0, 1, 0, 0.31));
        b.fillRect(...p.r(i, j, 0, 1, 0.79, 1));
        b.fillStyle = "rgba(40,30,20,0.12)";
        b.fillRect(...p.r(i, j, 0, 1, 0.15, 0.16));
        // Window band
        const win = p.r(i, j, 0, 1, 0.31, 0.79);
        glassFill(p, win, "#4d5a64", "#29323a");
        b.fillStyle = "#b3a493"; // sill
        b.fillRect(...p.r(i, j, 0, 1, 0.3, 0.315));
        b.fillStyle = "rgba(0,0,0,0.38)"; // shadow under the head band
        b.fillRect(...p.r(i, j, 0, 1, 0.765, 0.79));
        // Light comes on behind the glass
        g.fillStyle = p.light(0.3);
        g.fillRect(...win);
        // Sunscreens: orange fabric blinds, partly down
        if (rnd() < blindy) {
          const down = 0.12 + rnd() * 0.34;
          const blind = p.r(i, j, 0.02, 0.98, 0.79 - down, 0.79);
          const col = p.pick(BLINDS);
          b.fillStyle = col;
          b.fillRect(...blind);
          b.fillStyle = "rgba(255,255,255,0.13)";
          for (let x = blind[0] + 2; x < blind[0] + blind[2]; x += 4) b.fillRect(x, blind[1], 1, blind[3]);
          b.fillStyle = "rgba(60,25,10,0.55)";
          b.fillRect(blind[0], blind[1] + blind[3] - 2, blind[2], 2);
          g.fillStyle = col;
          g.globalAlpha = 0.45;
          g.fillRect(...blind);
          g.globalAlpha = 1;
        }
        // Mullions at the bay edge and half way
        for (const f of [0, 0.5]) {
          const [x, y, , h] = p.r(i, j, f, f, 0.31, 0.79);
          b.fillStyle = "#5d5044";
          b.fillRect(x - 1, y, 2, h);
          g.fillStyle = "#000";
          g.fillRect(x - 1, y, 2, h);
        }
        // Panel joints
        const [jx, jy, , jh] = p.r(i, j, 0, 0, 0, 1);
        b.fillStyle = "rgba(40,30,20,0.25)";
        b.fillRect(jx, jy, 1, jh);
      }
    }
  },

  glass(p, s) {
    const { b, g, W, H, rnd } = p;
    b.fillStyle = "#5b7383";
    b.fillRect(0, 0, W, H);
    for (let j = 0; j < s.storeys; j++) {
      for (let i = 0; i < s.bays; i++) {
        const k = rnd();
        const pane = p.r(i, j, 0, 1, 0.1, 1);
        glassFill(p, pane, k < 0.5 ? "#8aa5b5" : "#7d98a9", k < 0.3 ? "#3c5464" : "#46606f");
        // A glimpse of the ceiling inside, and some internal blinds
        b.fillStyle = "rgba(205,215,220,0.35)";
        b.fillRect(...p.r(i, j, 0, 1, 0.86, 0.93));
        if (rnd() < 0.22) {
          b.fillStyle = "rgba(225,228,226,0.75)";
          b.fillRect(...p.r(i, j, 0, 1, 0.98 - 0.25 - rnd() * 0.45, 0.98));
        }
        g.fillStyle = p.light(0.5);
        g.fillRect(...pane);
        g.fillStyle = "rgba(255,255,255,0.35)";
        g.fillRect(...p.r(i, j, 0, 1, 0.86, 0.93));
        // Slab edge and mullion
        b.fillStyle = "#d6dbde";
        b.fillRect(...p.r(i, j, 0, 1, 0, 0.1));
        b.fillStyle = "rgba(0,0,0,0.22)";
        b.fillRect(...p.r(i, j, 0, 1, 0.1, 0.12));
        const [x, y, , h] = p.r(i, j, 0, 0, 0, 1);
        b.fillStyle = "#dce1e4";
        b.fillRect(x, y, 2, h);
        g.fillStyle = "#000";
        g.fillRect(x, y, 2, h);
        g.fillRect(...p.r(i, j, 0, 1, 0, 0.1));
      }
    }
  },

  concrete(p, s) {
    const { b, g, W, H, rnd } = p;
    b.fillStyle = "#cbc6bc";
    b.fillRect(0, 0, W, H);
    for (let k = 0; k < 40; k++) {
      b.fillStyle = `rgba(60,55,50,${0.02 + rnd() * 0.04})`;
      b.fillRect(rnd() * W, rnd() * H, 2 + rnd() * 6, 10 + rnd() * 40);
    }
    for (let j = 0; j < s.storeys; j++) {
      b.fillStyle = "rgba(0,0,0,0.09)";
      b.fillRect(...p.r(0, j, 0, s.bays, 0, 0.012));
      for (let i = 0; i < s.bays; i++) {
        const frame = p.r(i, j, 0.17, 0.83, 0.28, 0.86);
        b.fillStyle = "#8d8880";
        b.fillRect(...frame);
        const win = p.r(i, j, 0.2, 0.8, 0.3, 0.84);
        glassFill(p, win, "#56636c", "#2d363d");
        g.fillStyle = p.light(0.35);
        g.fillRect(...win);
        if (rnd() < 0.2) {
          const blind = p.r(i, j, 0.2, 0.8, 0.84 - 0.15 - rnd() * 0.39, 0.84);
          b.fillStyle = "#b9ae9c";
          b.fillRect(...blind);
          g.fillStyle = "#000";
          g.fillRect(...blind);
        }
        b.fillStyle = "rgba(255,255,255,0.35)";
        b.fillRect(...p.r(i, j, 0.17, 0.83, 0.26, 0.28));
      }
    }
  },

  white(p, s) {
    const { b, g, W, H, rnd } = p;
    b.fillStyle = "#efeee9";
    b.fillRect(0, 0, W, H);
    for (let j = 0; j < s.storeys; j++) {
      for (let i = 0; i < s.bays; i++) {
        const win = p.r(i, j, 0, 1, 0.34, 0.84);
        glassFill(p, win, "#64798a", "#33414c");
        g.fillStyle = p.light(0.45);
        g.fillRect(...win);
        if (rnd() < 0.18) {
          const blind = p.r(i, j, 0, 1, 0.84 - 0.12 - rnd() * 0.3, 0.84);
          b.fillStyle = rnd() < 0.3 ? "#e9b949" : "#d8d3c6";
          b.fillRect(...blind);
          g.fillStyle = "rgba(0,0,0,0.6)";
          g.fillRect(...blind);
        }
        b.fillStyle = "rgba(0,0,0,0.25)";
        b.fillRect(...p.r(i, j, 0, 1, 0.82, 0.84));
        const [x, y, , h] = p.r(i, j, 0, 0, 0.34, 0.84);
        b.fillStyle = "#e4e3de";
        b.fillRect(x - 1, y, 3, h);
        g.fillStyle = "#000";
        g.fillRect(x - 1, y, 3, h);
        if (i % 2 === 0) {
          // Vertical fins
          const [fx, fy, , fh] = p.r(i, j, 0, 0, 0, 1);
          b.fillStyle = "#fbfbf8";
          b.fillRect(fx - 2, fy, 4, fh);
          b.fillStyle = "rgba(0,0,0,0.12)";
          b.fillRect(fx + 2, fy, 2, fh);
        }
      }
    }
  },

  wood(p, s) {
    const { b, g, W, H, rnd } = p;
    const woods = ["#a77c52", "#b48a5e", "#9a7049", "#ad8457", "#93693f"];
    for (let x = 0; x < W; x += 3) {
      b.fillStyle = p.pick(woods);
      b.fillRect(x, 0, 3, H);
      b.fillStyle = "rgba(40,25,10,0.25)";
      b.fillRect(x + 2, 0, 1, H);
    }
    for (let j = 0; j < s.storeys; j++) {
      for (let i = 0; i < s.bays; i++) {
        const frame = p.r(i, j, 0.18, 0.82, 0.24, 0.88);
        b.fillStyle = "#6a4c31";
        b.fillRect(...frame);
        const win = p.r(i, j, 0.21, 0.79, 0.26, 0.86);
        glassFill(p, win, "#56646e", "#2a3238");
        g.fillStyle = p.light(0.2);
        g.fillRect(...win);
        if (rnd() < 0.25) {
          // Wooden sliding shutter
          const sh = p.r(i, j, 0.21, 0.79, 0.26, 0.86);
          b.fillStyle = "#b8905f";
          b.fillRect(...sh);
          b.fillStyle = "rgba(60,35,15,0.35)";
          for (let y = sh[1]; y < sh[1] + sh[3]; y += 3) b.fillRect(sh[0], y, sh[2], 1);
          g.fillStyle = "rgba(0,0,0,0.85)";
          g.fillRect(...sh);
        }
      }
    }
  },

  brick(p, s) {
    const { b, g, W, H, rnd } = p;
    b.fillStyle = "#a45f47";
    b.fillRect(0, 0, W, H);
    for (let y = 0, row = 0; y < H; y += 3, row++) {
      for (let x = row % 2 ? -4 : 0; x < W; x += 8) {
        const v = rnd() * 0.16 - 0.08;
        b.fillStyle = v > 0 ? `rgba(255,220,190,${v})` : `rgba(50,20,10,${-v})`;
        b.fillRect(x, y, 7, 2);
      }
      b.fillStyle = "rgba(225,210,190,0.28)";
      b.fillRect(0, y + 2, W, 1);
    }
    for (let j = 0; j < s.storeys; j++) {
      for (let i = 0; i < s.bays; i++) {
        b.fillStyle = "#d2cbbf";
        b.fillRect(...p.r(i, j, 0.24, 0.76, 0.82, 0.87));
        b.fillStyle = "#ece7dd";
        b.fillRect(...p.r(i, j, 0.27, 0.73, 0.29, 0.82));
        const win = p.r(i, j, 0.3, 0.7, 0.31, 0.8);
        glassFill(p, win, "#5a6670", "#2b3339");
        g.fillStyle = p.light(0.25);
        g.fillRect(...win);
        const [x, y, , h] = p.r(i, j, 0.5, 0.5, 0.31, 0.8);
        b.fillStyle = "#ece7dd";
        b.fillRect(x - 1, y, 2, h);
      }
    }
  },

  solar(p, s) {
    const { b, g, W, H, rnd } = p;
    b.fillStyle = "#1f262b";
    b.fillRect(0, 0, W, H);
    const rows = s.storeys * 8;
    const ph = H / rows;
    for (let i = 0; i < s.bays; i++) {
      const [x0, , w] = p.r(i, 0, 0.1, 0.9, 0, 1);
      for (let k = 0; k < rows; k++) {
        // Colour drifts in broad diagonal bands, as on the real facade, with a little randomness
        const t =
          0.5 + 0.32 * Math.sin(i * 0.42 + k * 0.11) + 0.18 * Math.sin(i * 0.13 - k * 0.07 + 1) + (rnd() - 0.5) * 0.35;
        const col = SOLAR[Math.max(0, Math.min(SOLAR.length - 1, Math.floor(t * SOLAR.length)))];
        const y = H - (k + 1) * ph;
        b.fillStyle = col;
        b.globalAlpha = 0.82; // coloured glass over the dark facade behind
        b.fillRect(x0, y + 0.5, w, ph - 1);
        b.globalAlpha = 1;
        b.fillStyle = "rgba(255,255,255,0.22)";
        b.fillRect(x0, y + 0.5, w, 1);
        b.fillStyle = "rgba(0,0,0,0.25)";
        b.fillRect(x0 + w - 1, y, 1, ph);
        g.fillStyle = col;
        g.globalAlpha = 0.22;
        g.fillRect(x0, y + 0.5, w, ph - 1);
        g.globalAlpha = 1;
      }
    }
  },
};

/** Paints a look; returns its day map and its night glow map. Scale < 1 for small screens. */
export function facadeTextures(look: Look, scale = 1) {
  const s = STYLES[look];
  const bw = Math.round(PX_BAY[look] * scale);
  const sh = Math.round((look === "solar" ? 64 : 56) * scale);
  const W = bw * s.bays;
  const H = sh * s.storeys;
  const [bc, b] = canvas(W, H);
  const [, g] = canvas(W, H);
  g.fillStyle = "#000";
  g.fillRect(0, 0, W, H);
  const rnd = random(look.length * 97 + 13);
  const pick = <X>(list: X[]) => list[Math.floor(rnd() * list.length)];
  const p: Paint = {
    b,
    g,
    W,
    H,
    bw,
    sh,
    rnd,
    r: (i, j, x0, x1, y0, y1) => {
      const x = (i + x0) * bw;
      const y = H - (j + y1) * sh;
      return [x, y, (x1 - x0) * bw, (y1 - y0) * sh];
    },
    pick,
    light: (cool = 0.3) => (rnd() < cool ? pick(COOL) : pick(WARM)),
  };
  PAINTERS[look](p, s);

  // The glow map, with one random number per window cell in alpha (rows flipped: v = 0 at the bottom)
  const cells = Array.from({ length: s.bays * s.storeys }, () => (look === "solar" ? 0 : rnd()));
  const src = g.getImageData(0, 0, W, H).data;
  const data = new Uint8Array(W * H * 4);
  for (let y = 0; y < H; y++) {
    const row = H - 1 - y; // texture row, from the bottom
    const j = Math.min(s.storeys - 1, Math.floor(row / sh));
    for (let x = 0; x < W; x++) {
      const i = Math.min(s.bays - 1, Math.floor(x / bw));
      const o = (row * W + x) * 4;
      const q = (y * W + x) * 4;
      data[o] = src[q];
      data[o + 1] = src[q + 1];
      data[o + 2] = src[q + 2];
      data[o + 3] = Math.round(cells[j * s.bays + i] * 255);
    }
  }
  const glow = new THREE.DataTexture(data, W, H, THREE.RGBAFormat, THREE.UnsignedByteType);
  glow.colorSpace = THREE.SRGBColorSpace;
  glow.wrapS = glow.wrapT = THREE.RepeatWrapping;
  glow.generateMipmaps = true;
  glow.minFilter = THREE.LinearMipmapLinearFilter;
  glow.magFilter = THREE.LinearFilter;
  glow.anisotropy = 4;
  glow.needsUpdate = true;

  const map = texture(bc);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;

  // Roughness: the glass in the windows is smooth and reflects the sky, the panels round it are not
  let rough: THREE.Texture | null = null;
  if (look !== "glass" && look !== "solar") {
    const [rc, rx] = canvas(W, H);
    const img = rx.createImageData(W, H);
    const smooth = Math.round(Math.min(1, 0.14 / s.roughness) * 255);
    for (let q = 0; q < W * H * 4; q += 4) {
      const v = src[q] + src[q + 1] + src[q + 2] > 40 ? smooth : 255;
      img.data[q] = img.data[q + 1] = img.data[q + 2] = v;
      img.data[q + 3] = 255;
    }
    rx.putImageData(img, 0, 0);
    rough = texture(rc, false);
    rough.wrapS = rough.wrapT = THREE.RepeatWrapping;
  }
  return { map, glow, rough, style: s };
}
