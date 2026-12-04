/*
 * Hotspots: the named places of the Rolex Learning Center, shown as small HTML markers over the
 * model in "Look inside", each with a short note on what the place is.
 *
 * The markers are DOM elements owned by HeroModel; the scene moves them every frame by writing
 * a transform (no React state per frame), and hides those behind the camera, under the roof or a
 * hill of the shell, too close to the edge, or whose label would overlap a nearer one (they keep
 * their dot).
 */
import * as THREE from "three";
import { D, floorY, L, PATIOS, PLACES, roofY, underRoof } from "./plan";

export interface Hotspot {
  id: string;
  label: string;
  note: string;
  x: number;
  z: number;
}

const patio = PATIOS.find((p) => p.name === "South-east") ?? PATIOS[0];

export const HOTSPOTS: Hotspot[] = [
  ...PLACES.map((p) => ({ id: p.id, label: p.label, note: p.note, x: p.x, z: p.z })),
  {
    id: "patio",
    label: "Patios",
    note: "Open courtyards cut through the building, bringing light into its middle.",
    x: patio.x,
    z: patio.z,
  },
];

/** Height of a hotspot: on the roof while it is closed, on the floor once it is open */
export function hotspotY(x: number, z: number, roofOpen: number) {
  if (!underRoof(x, z)) return floorY(x, z) + 1.6;
  return roofY(x, z) + 1.4 + (floorY(x, z) + 1.8 - roofY(x, z) - 1.4) * roofOpen;
}

/** A marker element and where it stands */
export interface MarkerEl {
  el: HTMLElement;
  x: number;
  z: number;
}

interface Tracked extends MarkerEl {
  label: HTMLElement | null;
  w: number;
  h: number;
  state: string;
  side: string;
  tx: string;
}

const EDGE = 22; // px kept clear round the panel edge
const p = new THREE.Vector3();
const s = new THREE.Vector3();
const camSpace = new THREE.Vector3();

/** Is the line from a point to the eye blocked by the roof (closed) or the floor shell (open), or the ground? */
function occluded(from: THREE.Vector3, eye: THREE.Vector3, roofOpen: number) {
  const n = 14;
  for (let i = 1; i < n; i++) {
    s.lerpVectors(from, eye, i / n);
    if (s.y < -0.2) return true;
    if (Math.abs(s.x) < L / 2 && Math.abs(s.z) < D / 2 && underRoof(s.x, s.z)) {
      const h = roofOpen < 0.5 ? roofY(s.x, s.z) : floorY(s.x, s.z);
      if (s.y < h - 0.3) return true;
    }
  }
  return false;
}

type Box = [number, number, number, number];

/** Markers over the canvas (positions are in its pixels) */
export function createMarkers(canvas: HTMLElement) {
  let list: Tracked[] = [];
  let avoid: HTMLElement[] = [];
  let keepOut: Box[] = []; // captions and buttons over the canvas, in canvas pixels
  const placed: Box[] = [];
  const order: { m: Tracked; d: number; x: number; y: number }[] = [];

  function write(m: Tracked, state: string, side: string, tx: string) {
    if (m.state !== state) {
      m.el.dataset.state = state; // HeroModel's CSS hides "off" (visibility, so it cannot be focused) and shows "dot" without its label
      m.state = state;
    }
    if (m.side !== side) {
      m.el.dataset.side = side;
      m.side = side;
    }
    if (tx && m.tx !== tx) {
      m.el.style.transform = tx;
      m.tx = tx;
    }
  }

  /** Measures the elements to keep clear of (once per change, never per frame) */
  function measure() {
    const c = canvas.getBoundingClientRect();
    keepOut = avoid.map((e) => {
      const r = e.getBoundingClientRect();
      return [r.left - c.left - 6, r.top - c.top - 6, r.right - c.left + 6, r.bottom - c.top + 6] as Box;
    });
  }

  return {
    measure,
    /** The markers to move (an empty list hides them all), and the elements over the canvas they keep clear of */
    set(markers: MarkerEl[], keepClear: HTMLElement[] = []) {
      avoid = keepClear;
      measure();
      for (const m of list) if (!markers.some((n) => n.el === m.el)) write(m, "off", m.side, "");
      list = markers.map((m) => {
        const label = m.el.querySelector<HTMLElement>("[data-label]");
        return {
          ...m,
          label,
          w: label?.offsetWidth ?? 0,
          h: label?.offsetHeight ?? 0,
          state: m.el.dataset.state ?? "",
          side: m.el.dataset.side ?? "",
          tx: "",
        };
      });
    },
    get count() {
      return list.length;
    },
    /** Projects the markers for this frame and writes their positions */
    update(camera: THREE.PerspectiveCamera, width: number, height: number, roofOpen: number) {
      if (!list.length) return;
      order.length = 0;
      for (const m of list) {
        p.set(m.x, hotspotY(m.x, m.z, roofOpen), m.z);
        camSpace.copy(p).applyMatrix4(camera.matrixWorldInverse);
        if (camSpace.z > -1) {
          write(m, "off", m.side, "");
          continue;
        }
        const d = -camSpace.z;
        p.project(camera);
        const x = (p.x * 0.5 + 0.5) * width;
        const y = (0.5 - p.y * 0.5) * height;
        if (x < EDGE || x > width - EDGE || y < EDGE + 34 || y > height - EDGE - 30) {
          write(m, "off", m.side, "");
          continue;
        }
        p.set(m.x, hotspotY(m.x, m.z, roofOpen), m.z);
        if (occluded(p, camera.position, roofOpen)) {
          write(m, "off", m.side, "");
          continue;
        }
        order.push({ m, d, x, y });
      }
      // Nearer labels first; a label that would overlap one already placed, or a caption, keeps only its dot
      order.sort((a, b) => a.d - b.d);
      placed.length = 0;
      placed.push(...keepOut);
      for (const { m, x, y } of order) {
        if (keepOut.some((b) => x > b[0] - 4 && x < b[2] + 4 && y > b[1] - 4 && y < b[3] + 4)) {
          write(m, "off", m.side, "");
          continue;
        }
        const left = x + 10 + m.w > width - 8;
        const x0 = left ? x - 10 - m.w : x + 10;
        const box: [number, number, number, number] = [x0 - 3, y - 9, x0 + m.w + 3, y - 9 + m.h + 2];
        const clash = placed.some((b) => box[0] < b[2] && box[2] > b[0] && box[1] < b[3] && box[3] > b[1]);
        if (!clash) placed.push(box);
        write(m, clash ? "dot" : "on", left ? "l" : "r", `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`);
      }
    },
  };
}
