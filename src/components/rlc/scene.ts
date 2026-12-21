/*
 * The Rolex Learning Center at EPFL (SANAA, 2010), built in front of you, then turning slowly.
 *
 * This file puts the parts together and runs them: the renderer, the camera and its controls,
 * the modes (look inside, street view, the AI lens), the theme (day in the light theme, night
 * in the dark one), the construction clock and the render loop.
 *
 *   plan.ts         the shape and plan of the building (patios, arches, named places)
 *   building.ts     the shell, facade and patios, assembled tile by tile
 *   interior.ts     what is inside
 *   site.ts         lawns, paths, people, trees, Lake Geneva and the mountains
 *   campus.ts       the EPFL faculty buildings round it
 *   atmosphere.ts   sky, haze, sun and moon, reflections, and how a frame is rendered
 *   neural.ts       the AI safety layer ("AI lens"): the building read as a neural network
 *   camera-rig.ts   camera views and flights between them; where you can walk in the street view
 *   ui-hotspots.ts  the named places shown as HTML markers over the model
 *   core.ts         the construction timeline and shared helpers
 *
 * Controls: drag to turn (right- or shift-drag to pan); pinch, ctrl/⌘ + wheel, or the wheel
 * once the model has been clicked, to zoom; the +/− buttons; arrow keys and +/− when the model
 * has focus. In the street view, drag to look round and walk with the arrow keys or WASD.
 * The page always scrolls as usual with one finger or an unengaged wheel.
 */
import * as THREE from "three";
import { createAtmosphere } from "./atmosphere";
import { createBuilding } from "./building";
import { createCampus } from "./campus";
import {
  cloneView,
  copyView,
  eyeOf,
  flightTime,
  lerpView,
  lookAngles,
  makeView,
  viewFromLook,
  wrapAngle,
  type View,
} from "./camera-rig";
import { EYE, getDestinations, getPlanMap, nearestStand, openYaw, pickWalk, standY, stepTo } from "./camera-walk";
import {
  BUILD_SPEED,
  clamp01,
  disposeTree,
  ease,
  PHASES,
  T,
  uTime,
  type Ctx,
  type Part,
  type Phase,
  type Theme,
} from "./core";
import { createInterior } from "./interior";
import { STREET_VIEW } from "./landmarks";
import { createNeural, LENS_VIEW } from "./neural";
import { createSite } from "./site";
import { createMarkers, HOTSPOTS, hotspotY, type MarkerEl } from "./ui-hotspots";

export type { Phase, Theme } from "./core";
export { HOTSPOTS, type Hotspot, type MarkerEl } from "./ui-hotspots";
export { getDestinations, getPlanMap, type Destination, type PlanMap } from "./camera-walk";

/** orbit: turning round the building; inside: the roof lifted off; street: standing by the EPFL letters */
export type Mode = "orbit" | "inside" | "street";

export interface SceneState {
  mode: Mode;
  /** The AI lens is fully on */
  lens: boolean;
  /** The wheel zooms the model (after a click into it, until a click outside, Esc, or the page scrolls) */
  engaged: boolean;
}

/** How much of the AI lens shows when it is off, once the building is complete */
export const LENS_AMBIENT = 0.25;

export interface SceneHandle {
  setTheme(theme: Theme): void;
  replay(): void;
  setActive(active: boolean): void;
  /** Switches mode, flying the camera there (and lifting or closing the roof) */
  setMode(mode: Mode): void;
  /** The AI lens on (full) or off (back to the ambient level) */
  setLensOn(on: boolean): void;
  /** Zooms by a factor: above 1 closer, below 1 further */
  zoomBy(factor: number): void;
  /** Flies to a hotspot (an id from HOTSPOTS) */
  flyTo(id: string): void;
  /** Back to the opening view */
  resetView(): void;
  /** The hotspot markers to keep over the model (an empty list hides them), clear of the given captions and buttons */
  setMarkers(markers: MarkerEl[], keepClear?: HTMLElement[]): void;
  /** Street view: go to one of the destinations (an id from getDestinations), flying there from wherever you are */
  goTo(id: string): void;
  /** Street view: walk to (x, z), or fly there if it is far (from the plan, or anywhere) */
  walkTo(x: number, z: number): void;
  /** Street view: hold a walking key down or let it go (the on-screen buttons): w, s, arrowleft, arrowright */
  press(key: string, down: boolean): void;
  /** The plan (map) the scene keeps up to date in the street view: its svg (the view follows you) and your arrow */
  setPlan(svg: SVGSVGElement | null, me: SVGGraphicsElement | null): void;
  /** For tests: the camera and modes */
  state(): SceneState & { eye: number[]; target: number[]; dist: number; fov: number; roof: number };
  /** Lifts the roof off at once, without changing mode (0 closed … 1 open); for tests and screenshots */
  setRoofOpen(t: number): void;
  /** Sets the AI lens level at once (0 off … 1 full); for tests and screenshots */
  setLens(t: number): void;
  /** Sets day or night at once (0 day … 1 night) until the theme changes; for tests and screenshots */
  setTime(t: number): void;
  /** For tests and screenshots: hold the camera at eye, looking at look; null goes back to the orbit */
  peek(eye: [number, number, number] | null, look?: [number, number, number]): void;
  /** For tests and screenshots: skip to the end of the construction */
  finish(): void;
  /** For tests: what the last frame cost */
  stats(): { calls: number; triangles: number; geometries: number; textures: number; programs: number };
  dispose(): void;
}

interface Options {
  canvas: HTMLCanvasElement;
  /** The element round the canvas (for the wheel, pinch and clicks outside); defaults to the canvas's parent */
  panel?: HTMLElement | null;
  theme: Theme;
  reducedMotion: boolean;
  onReady?: () => void;
  onPhase?: (phase: Phase) => void;
  onInteract?: () => void;
  onState?: (state: SceneState) => void;
  /** The wheel was turned over the model without engaging it: show how to zoom */
  onHint?: () => void;
  /** Double-clicking the ground walks there (the street view). Off where the page shows no way back to the orbit. */
  walkOnDoubleClick?: boolean;
  /** The AI lens: the building read as a neural network, and the SAIL logo it lights in the sky. Off: never shown. */
  projection?: boolean;
}

const AZ = 0.55; // from the north-west, looking south-east over the lake to the Alps
// The opening view: the horizon (lake, Alps) about a fifth of the way down the plate, the building about two thirds
const HORIZON_AT = 0.2;
const BUILDING_AT = 0.68;
const POLAR_MIN = 0.12;
const POLAR_MAX = 1.45;
const MIN_DIST = 60;
const MAX_DIST = 1500;
const PAN_LIMIT = 320;
const IDLE = 8; // seconds without input before the slow turn resumes
const ROOF_TIME = 1.2;
const REACH = 20; // street view: how far ahead the eye's target sits
const WALK = 7; // m/s
// How much of the plate the building fills: half-width and half-height kept in view, in metres
const FRAME_W = 172;
const FRAME_H = 76;
const FRAME_BACK = 40; // and step back a little, as the near corner of the building comes closer

export function createScene({
  canvas: el,
  panel: panelOpt,
  theme,
  reducedMotion,
  onReady,
  onPhase,
  onInteract,
  onState,
  onHint,
  walkOnDoubleClick = true,
  projection = true,
}: Options): SceneHandle {
  const panel = panelOpt ?? el.parentElement ?? el;
  const coarse = window.matchMedia("(pointer: coarse)").matches;
  const renderer = new THREE.WebGLRenderer({ canvas: el, antialias: false, powerPreference: "high-performance" });
  // The atmosphere sets the pixel ratio the frame is drawn at: at most 1.5, lower if frames come late
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  // Reading each shader's log waits for it to compile: only in development
  renderer.debug.checkShaderErrors = process.env.NODE_ENV !== "production";

  renderer.info.autoReset = false; // count a whole frame, whatever passes it takes
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(28, 1, 5, 12000);
  const disposables: { dispose(): void }[] = [];
  const ctx: Ctx = {
    renderer,
    scene,
    keep: (x) => (disposables.push(x), x),
    coarse,
    reducedMotion,
  };

  const atmosphere = createAtmosphere(ctx);
  const building = createBuilding(ctx);
  const neural = createNeural(ctx);
  const parts: Part[] = [atmosphere, building, createInterior(ctx), createSite(ctx), createCampus(ctx), neural];
  for (const p of parts) scene.add(p.object);

  /* ---------- Day and night ---------- */

  let night = theme === "dark" ? 1 : 0;
  let nightTarget = night;
  const applyLook = () => parts.forEach((p) => p.applyLook(night));
  applyLook();

  /* ---------- State ---------- */

  let buildTime = reducedMotion ? 100 : 0;
  let clock = 0;
  let complete = false;
  let mode: Mode = "orbit";
  let engaged = false;
  let lensTarget = projection ? LENS_AMBIENT : 0;
  let lensOn = false; // the page's AI lens button
  let roofK = 0; // 0 closed … 1 open, linear; eased when applied
  let roofGoal = 0;
  let lastInput = -Infinity; // when the last input came (seconds)
  let busyUntil = 0; // keep rendering until then (performance.now ms), for eases in other parts

  const emit = () => onState?.({ mode, lens: lensOn, engaged });
  const secs = () => performance.now() / 1000;
  const kick = (s = 1.5) => (busyUntil = Math.max(busyUntil, performance.now() + s * 1000));

  /** The roof and the AI lens above it lift off together */
  function setRoof(t: number) {
    building.setRoofOpen(t);
    neural.setRoofOpen?.(t);
  }

  /* ---------- The AI lens: ambient once the building is complete, full when on ---------- */

  function applyLens() {
    neural.setLens(complete || lensTarget !== LENS_AMBIENT ? lensTarget : 0);
    kick();
  }
  applyLens();

  /* ---------- Camera ---------- */

  const HOME = new THREE.Vector3(0, 5, 0);
  let base = 700; // the distance that frames the building; set by fit()
  let insideDist = 450; // close enough to look in, with all of the building in view
  let orbitFov = 30;
  let streetFov = 55;
  let streetZoom = 1;
  let tilt = 0.08; // look a little above the target, so the building sits low with sky and mountains above
  let homePolar = 1.3; // set by fit()
  const cur = makeView(HOME.clone(), AZ, homePolar, base);
  let fov = orbitFov;
  let tiltK = 1; // how much of the tilt: 1 in the opening view, 0 when looking straight at something
  let tiltGoal = 1;
  let distGoal = 0; // smooth zoom target; 0 = none
  let spin = 0; // momentum after a drag
  let auto = 0; // the slow turn, 0..1
  let introCamera = !reducedMotion;
  const introFrom = makeView(HOME.clone());
  const street = { eye: new THREE.Vector3(...STREET_VIEW.eye), yaw: 0, pitch: 0 };
  let returnView: View | null = null; // where the street view goes back to
  let held: { eye: THREE.Vector3; look: THREE.Vector3 } | null = null;
  let walkGoal: [number, number] | null = null; // street view: where a click sent you
  const goalRing = new THREE.Mesh(
    ctx.keep(new THREE.RingGeometry(0.45, 0.62, 40).rotateX(-Math.PI / 2)),
    ctx.keep(
      new THREE.MeshBasicMaterial({ color: 0xd7141b, transparent: true, opacity: 0.9, depthWrite: false, fog: false }),
    ),
  );
  goalRing.visible = false;
  goalRing.renderOrder = 5;
  scene.add(goalRing);
  // The plan (map) shown in the street view
  let plan: { svg: SVGSVGElement; me: SVGGraphicsElement; box: string; tx: string } | null = null;
  let width = 1;
  let height = 1;

  interface Flight {
    from: View;
    to: View;
    t: number;
    dur: number;
    fov0: number;
    fov1: number;
    tilt0: number;
    tilt1: number;
    /** How high the path arcs at its middle (m), to pass over the campus on the way down to the street */
    lift: number;
  }
  let flight: Flight | null = null;
  const eyeA = new THREE.Vector3();
  const eyeB = new THREE.Vector3();

  const homeView = (az = AZ) => makeView(HOME.clone(), az, homePolar, base);
  /** The building with the logo the projection writes in the sky above it */
  const lensView = (az: number) =>
    makeView(new THREE.Vector3(0, LENS_VIEW.targetY, 0), az, LENS_VIEW.polar, base * LENS_VIEW.distK);
  let lensFlown = false; // the camera flew to lensView and has not been taken since
  const insideView = (az: number) => makeView(new THREE.Vector3(0, 0, -3), az, 0.92, insideDist);
  const streetFovNow = () => streetFov * streetZoom;
  const fovGoal = () => (mode === "street" ? streetFovNow() : orbitFov);

  function resetStreet() {
    street.eye.set(STREET_VIEW.eye[0], (standY(STREET_VIEW.eye[0], STREET_VIEW.eye[2]) ?? 0) + EYE, STREET_VIEW.eye[2]);
    const a = lookAngles(street.eye, new THREE.Vector3(...STREET_VIEW.look));
    street.yaw = a.yaw;
    street.pitch = a.pitch;
    streetZoom = 1;
  }
  resetStreet();

  function fit() {
    width = el.clientWidth || 1;
    height = el.clientHeight || 1;
    renderer.setSize(width, height, false);
    atmosphere.setSize(width, height);
    camera.aspect = width / height;
    orbitFov = camera.aspect < 1.1 ? 34 : 30;
    const v = THREE.MathUtils.degToRad(orbitFov) / 2;
    const hz = Math.atan(Math.tan(v) * camera.aspect);
    // Look down far enough to see over the campus in front, with the horizon still in the plate
    tilt = Math.atan((2 * BUILDING_AT - 1) * Math.tan(v));
    homePolar = Math.PI / 2 - tilt - Math.atan((1 - 2 * HORIZON_AT) * Math.tan(v));
    const next = Math.min(MAX_DIST, Math.max(FRAME_W / Math.tan(hz), FRAME_H / Math.tan(v)) + FRAME_BACK);
    insideDist = Math.max(112 / Math.tan(hz), 68 / Math.tan(v)) + 20;
    // The street view sees about 58° across, within 40–56° up and down
    const sv = (2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(29)) / camera.aspect) * 180) / Math.PI;
    streetFov = Math.min(56, Math.max(40, sv));
    // Keep the same framing when the panel changes size
    if (mode !== "street" && !flight) cur.dist = Math.min(MAX_DIST, Math.max(MIN_DIST, (cur.dist * next) / base));
    base = next;
    introFrom.dist = base * 1.25;
    if (!flight) fov = fovGoal();
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }

  /** Leaves the intro camera where it is now (k: how far through it) */
  function endIntro(k = ease(clamp01(buildTime / T.camera))) {
    if (!introCamera) return;
    introCamera = false;
    lerpView(cur, introFrom, homeView(), k);
    tiltK = k;
  }

  function fly(to: View, fov1: number, tilt1: number, arc = false, pace = 1) {
    endIntro();
    distGoal = 0;
    spin = 0;
    if (reducedMotion) {
      copyView(cur, to);
      fov = fov1;
      tiltK = tilt1;
      tiltGoal = tilt1;
      flight = null;
      kick(0.5);
    } else {
      const lift = arc ? 0.12 * eyeOf(cur, eyeA).distanceTo(eyeOf(to, eyeB)) : 0;
      const dur = (flightTime(cur, to) + (arc ? 0.4 : 0)) * pace;
      flight = { from: cloneView(cur), to, t: 0, dur, fov0: fov, fov1, tilt0: tiltK, tilt1, lift };
      tiltGoal = tilt1;
    }
    wake();
  }

  /** The user takes the camera: stop a flight where it is (a flight into the street view is cancelled) */
  function takeOver() {
    endIntro();
    lastInput = secs();
    auto = 0;
    lensFlown = false;
    if (!flight) return;
    flight = null;
    if (mode === "street") {
      mode = "orbit";
      emit();
    }
  }

  function setMode(next: Mode) {
    const prev = mode;
    if (next === prev && next !== "street" && !flight) return;
    endIntro();
    lensFlown = false;
    lastInput = secs();
    if (next === "street") {
      if (prev === "orbit") returnView = cloneView(cur);
      else if (prev === "inside") returnView = homeView(cur.az);
      roofGoal = 0;
      mode = "street";
      resetStreet();
      fly(viewFromLook(street.eye, street.yaw, street.pitch, REACH, makeView()), streetFovNow(), 0, true);
    } else if (next === "inside") {
      walkGoal = null;
      roofGoal = 1;
      mode = "inside";
      fly(insideView(prev === "street" ? (returnView?.az ?? AZ) : cur.az), orbitFov, 0, prev === "street");
    } else {
      walkGoal = null;
      roofGoal = 0;
      mode = "orbit";
      const to = prev === "street" && returnView ? returnView : homeView(prev === "street" ? AZ : cur.az);
      returnView = null;
      fly(to, orbitFov, 1, prev === "street");
    }
    emit();
  }

  /** Back to the opening state: the turning view from the north-west, roof on, AI lens off, no labels */
  /** Stands at (x, z) at eye level, looking at a point (or along yaw), flying there from wherever the camera is */
  function goStreet(x: number, z: number, look?: THREE.Vector3, yaw?: number) {
    const prev = mode;
    endIntro();
    lastInput = secs();
    if (prev === "orbit") returnView = cloneView(cur);
    else if (prev === "inside") returnView = homeView(cur.az);
    const from = street.eye.clone();
    street.eye.set(x, (standY(x, z) ?? 0) + EYE, z);
    if (look) {
      const a = lookAngles(street.eye, look);
      street.yaw = a.yaw;
      street.pitch = Math.max(-0.5, Math.min(0.4, a.pitch));
    } else if (yaw !== undefined) {
      street.yaw = openYaw(x, z, yaw);
      street.pitch = -0.04;
    }
    walkGoal = null;
    roofGoal = 0;
    mode = "street";
    const far = prev !== "street" || from.distanceTo(street.eye) > 60;
    fly(viewFromLook(street.eye, street.yaw, street.pitch, REACH, makeView()), streetFovNow(), 0, far);
    emit();
  }

  /** Walks to (x, z) if it is near; flies there if it is far, or from the orbit */
  function walkTo(x: number, z: number) {
    const at = nearestStand(x, z, 30);
    if (!at) return;
    const [tx, tz] = at;
    const yaw = Math.atan2(tx - camera.position.x, tz - camera.position.z);
    if (mode !== "street" || flight) {
      goStreet(tx, tz, undefined, yaw);
      return;
    }
    lastInput = secs();
    if (Math.hypot(tx - street.eye.x, tz - street.eye.z) > 70) goStreet(tx, tz, undefined, yaw);
    else walkGoal = [tx, tz];
    wake();
  }

  /** The point of the site under a pixel of the canvas, to walk to */
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  function pickAt(clientX: number, clientY: number) {
    const r = el.getBoundingClientRect();
    ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    camera.updateMatrixWorld();
    raycaster.setFromCamera(ndc, camera);
    return pickWalk(raycaster.ray, mode !== "street" && roofK < 0.5);
  }

  /**
   * The projection on or off. Seen from the orbit, turning it on frames the logo in the sky (unless
   * the camera is in use: auto, when the building completes); turning it off flies back, if the
   * camera is still where it took it.
   */
  function setProjection(on: boolean, byItself = false) {
    if (!projection) return;
    // Someone is using the camera: a drag, a pinch, keys, a zoom or a flight, or input in the last 3 s
    const inUse =
      drag !== null ||
      touches.size > 0 ||
      flight !== null ||
      keys.size > 0 ||
      distGoal !== 0 ||
      spin !== 0 ||
      secs() - lastInput < 3;
    lensOn = on;
    lensTarget = on ? 1 : LENS_AMBIENT;
    applyLens();
    if (mode === "orbit" && !(byItself && inUse)) {
      if (on && !lensFlown) {
        // (quicker when it comes on by itself, straight after the building is complete)
        fly(lensView(cur.az), orbitFov, 0, false, byItself ? 0.6 : 1);
        lensFlown = true;
      } else if (!on && lensFlown) {
        fly(homeView(cur.az), orbitFov, 1);
        lensFlown = false;
      }
    }
    emit();
  }

  function resetView() {
    endIntro();
    lensFlown = false;
    lastInput = -Infinity; // the slow turn resumes at once
    roofGoal = 0;
    // The projection stays as it is (the page has no button to bring it back), and while it is on the
    // start is the view that frames its logo, as once the building is complete
    const fromStreet = mode === "street";
    mode = "orbit";
    returnView = null;
    walkGoal = null;
    streetZoom = 1;
    if (lensOn) {
      fly(lensView(AZ), orbitFov, 0, fromStreet);
      lensFlown = true;
    } else fly(homeView(), orbitFov, 1, fromStreet);
    emit();
  }

  function flyTo(id: string) {
    const h = HOTSPOTS.find((s) => s.id === id);
    if (!h) return;
    endIntro();
    lastInput = secs();
    const fromStreet = mode === "street";
    if (fromStreet) {
      mode = "orbit";
      returnView = null;
      emit();
    }
    const target = new THREE.Vector3(h.x, hotspotY(h.x, h.z, roofGoal), h.z);
    const polar = mode === "inside" ? 0.78 : Math.min(cur.polar, 1.1);
    fly(makeView(target, cur.az, polar, Math.min(320, Math.max(110, base * 0.3))), orbitFov, 0, fromStreet);
  }

  function zoomBy(factor: number, now = false) {
    endIntro();
    lastInput = secs();
    auto = 0;
    onInteract?.();
    wake();
    if (flight) {
      // Zooming during a flight changes where it lands
      if (mode === "street") {
        streetZoom = Math.min(1.25, Math.max(0.35, streetZoom / factor));
        flight.fov1 = streetFovNow();
      } else flight.to.dist = Math.min(MAX_DIST, Math.max(MIN_DIST, flight.to.dist / factor));
      return;
    }
    if (mode === "street") {
      streetZoom = Math.min(1.25, Math.max(0.35, streetZoom / factor));
      if (reducedMotion) fov = streetFovNow();
    } else {
      const from = distGoal || cur.dist;
      const d = Math.min(MAX_DIST, Math.max(MIN_DIST, from / factor));
      if (now || reducedMotion) {
        cur.dist = d;
        distGoal = 0;
      } else distGoal = d;
    }
  }

  /** The plan follows you: its view is centred on where you stand (inside the site), your arrow turns with you */
  function updatePlan() {
    if (!plan) return;
    const map = getPlanMap();
    const [u0, v0, w, h] = map.extent;
    const win = map.window;
    const u = -street.eye.x;
    const v = -street.eye.z;
    const cu = Math.min(u0 + w - win / 2, Math.max(u0 + win / 2, u));
    const cv = Math.min(v0 + h - win / 2, Math.max(v0 + win / 2, v));
    const box = `${(cu - win / 2).toFixed(0)} ${(cv - win / 2).toFixed(0)} ${win} ${win}`;
    if (box !== plan.box) plan.svg.setAttribute("viewBox", (plan.box = box));
    const tx = `translate(${u.toFixed(1)} ${v.toFixed(1)}) rotate(${((-street.yaw * 180) / Math.PI).toFixed(1)})`;
    if (tx !== plan.tx) plan.me.setAttribute("transform", (plan.tx = tx));
  }

  function placeCamera() {
    if (mode === "street") updatePlan();
    else goalRing.visible = false;
    if (held) {
      camera.position.copy(held.eye);
      camera.lookAt(held.look);
      return;
    }
    eyeOf(cur, camera.position);
    camera.lookAt(cur.target);
    camera.rotateX(tilt * tiltK);
    // Near plane with the distance, so close views stay crisp and far ones keep their depth precision
    const near = Math.max(0.3, cur.dist * 0.05);
    if (Math.abs(camera.near - near) > near * 0.02 || camera.fov !== fov) {
      camera.near = near;
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
  }

  let fitDistance = 0;
  function fitHaze() {
    const d = held ? held.eye.distanceTo(held.look) : camera.position.distanceTo(HOME);
    if (Math.abs(d - fitDistance) > Math.max(1, fitDistance * 0.01)) {
      fitDistance = d;
      atmosphere.fit(d);
    }
  }

  /* ---------- Input: drag, pinch, wheel, keys ---------- */

  interface Drag {
    x: number;
    y: number;
    id: number;
    pan: boolean;
    /** A touch becomes a drag only once it moves sideways (an upward or downward swipe scrolls the page) */
    live: boolean;
  }
  let drag: Drag | null = null;
  const touches = new Map<number, { x: number; y: number }>();
  let pinch: { d0: number; dist0: number; zoom0: number } | null = null;
  const keys = new Set<string>();
  const right = new THREE.Vector3();

  const touchSpan = () => {
    const [a, b] = [...touches.values()];
    return Math.hypot(a.x - b.x, a.y - b.y) || 1;
  };

  // A click or tap (pressed and let go without moving) walks there in the street view
  let press: { x: number; y: number; t: number; id: number } | null = null;

  const onDown = (e: PointerEvent) => {
    const touch = e.pointerType === "touch";
    press = e.button === 0 ? { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId } : null;
    if (touch) {
      touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (touches.size === 2) {
        press = null;
        takeOver();
        drag = null;
        pinch = { d0: touchSpan(), dist0: distGoal || cur.dist, zoom0: streetZoom };
        return;
      }
      if (touches.size > 2) return;
    } else if (e.button !== 0 && e.button !== 2) return;
    drag = { x: e.clientX, y: e.clientY, id: e.pointerId, pan: !touch && (e.button === 2 || e.shiftKey), live: !touch };
    if (touch) return;
    takeOver();
    try {
      el.setPointerCapture(e.pointerId);
    } catch {
      // a synthetic event has no pointer to capture
    }
    el.style.cursor = "grabbing";
    onInteract?.();
    wake();
  };

  const onMove = (e: PointerEvent) => {
    if (e.pointerType === "touch" && touches.has(e.pointerId)) {
      touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pinch && touches.size >= 2) {
        const f = touchSpan() / pinch.d0;
        lastInput = secs();
        if (mode === "street") {
          streetZoom = Math.min(1.25, Math.max(0.35, pinch.zoom0 / f));
          fov = streetFovNow();
        } else {
          cur.dist = Math.min(MAX_DIST, Math.max(MIN_DIST, pinch.dist0 / f));
          distGoal = 0;
        }
        wake();
        return;
      }
    }
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    if (!drag.live) {
      if (Math.abs(dx) < 6 || Math.abs(dx) < Math.abs(dy)) return;
      drag.live = true;
      takeOver();
      onInteract?.();
    }
    drag.x = e.clientX;
    drag.y = e.clientY;
    lastInput = secs();
    auto = 0;
    if (mode === "street") {
      const k = (0.0032 * fov) / 50;
      street.yaw += dx * k;
      street.pitch = Math.min(0.6, Math.max(-0.5, street.pitch + dy * k));
    } else if (drag.pan) {
      // Move the target over the ground, like a map
      const s = (cur.dist * 1.15 * Math.tan(THREE.MathUtils.degToRad(fov) / 2)) / (height / 2);
      right.setFromMatrixColumn(camera.matrixWorld, 0).setY(0).normalize();
      cur.target.addScaledVector(right, -dx * s);
      cur.target.x -= Math.sin(cur.az) * dy * s;
      cur.target.z -= Math.cos(cur.az) * dy * s;
      cur.target.x = Math.min(PAN_LIMIT, Math.max(-PAN_LIMIT, cur.target.x));
      cur.target.z = Math.min(PAN_LIMIT, Math.max(-PAN_LIMIT, cur.target.z));
    } else {
      cur.az -= dx * 0.006;
      spin = Math.max(-0.04, Math.min(0.04, -dx * 0.006)); // a flick coasts on, but not round and round
      cur.polar = Math.min(POLAR_MAX, Math.max(POLAR_MIN, cur.polar - dy * 0.004));
      if (reducedMotion) spin = 0;
    }
    wake();
  };

  const onUp = (e: PointerEvent) => {
    if (e.pointerType === "touch") {
      touches.delete(e.pointerId);
      if (touches.size < 2) pinch = null;
    }
    if (
      press &&
      press.id === e.pointerId &&
      e.type === "pointerup" &&
      Math.hypot(e.clientX - press.x, e.clientY - press.y) < 7 &&
      performance.now() - press.t < 500 &&
      mode === "street" &&
      !flight
    ) {
      const at = pickAt(e.clientX, e.clientY);
      if (at) walkTo(at[0], at[1]);
    }
    press = null;
    if (!drag || e.pointerId !== drag.id) return;
    drag = null;
    if (el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId);
    if (!coarse) el.style.cursor = "grab";
  };

  const onContext = (e: MouseEvent) => e.preventDefault(); // right-drag pans

  // Double-click anywhere on the site (or on the roof) to stand there at eye level
  const onDouble = (e: MouseEvent) => {
    if (!walkOnDoubleClick || mode === "street") return; // a click already walks there
    const at = pickAt(e.clientX, e.clientY);
    if (!at) return;
    e.preventDefault();
    onInteract?.();
    goStreet(at[0], at[1], undefined, Math.atan2(at[0] - camera.position.x, at[1] - camera.position.z));
    wake();
  };

  // The wheel zooms only when asked: pinch on a trackpad (ctrl), ⌘/alt held, or after a click into the model
  let gesture = false;
  const onWheel = (e: WheelEvent) => {
    const pinchy = e.ctrlKey;
    if (!(pinchy || e.metaKey || e.altKey || engaged)) {
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) onHint?.();
      return;
    }
    e.preventDefault();
    if (gesture) return;
    const dy = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1);
    const k = Math.max(-0.5, Math.min(0.5, -dy * (pinchy ? 0.01 : 0.0016)));
    zoomBy(Math.exp(k), pinchy);
  };
  // Safari sends pinches as gesture events: zoom on a trackpad; never zoom the page over the model
  let gestureScale = 1;
  const onGesture = (e: Event) => {
    e.preventDefault();
    const scale = (e as Event & { scale?: number }).scale ?? 1;
    if (e.type === "gesturestart") {
      gesture = true;
      gestureScale = 1;
    } else if (e.type === "gestureend") gesture = false;
    else if (!touches.size && scale > 0) {
      zoomBy(scale / gestureScale, true);
      gestureScale = scale;
    }
  };

  const setEngaged = (on: boolean) => {
    if (engaged === on) return;
    engaged = on;
    emit();
  };
  const onPanelDown = () => setEngaged(true);
  const onDocDown = (e: PointerEvent) => {
    if (!panel.contains(e.target as Node)) setEngaged(false);
  };
  const onScroll = () => setEngaged(false);

  const MOVE_KEYS = ["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright"];
  const onKey = (e: KeyboardEvent) => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented) return;
    if ((e.target as HTMLElement).closest?.("select, input, textarea, [data-own-keys]")) return; // e.g. the "Go to" list
    const k = e.key.toLowerCase();
    if (k === "escape") {
      if (mode !== "orbit") setMode("orbit");
      else setEngaged(false);
      return;
    }
    let used = true;
    if (k === "+" || k === "=") zoomBy(1.3);
    else if (k === "-" || k === "_") zoomBy(1 / 1.3);
    else if (k === "0" || k === "home") resetView();
    else if (mode === "street" && MOVE_KEYS.includes(k)) {
      lastInput = secs();
      keys.add(k);
    } else if (k === "arrowleft" || k === "arrowright") {
      takeOver();
      const d = k === "arrowleft" ? 1 : -1;
      if (reducedMotion) cur.az += d * 0.12;
      else spin = d * 0.012;
    } else if (k === "arrowup" || k === "arrowdown") {
      takeOver();
      cur.polar = Math.min(POLAR_MAX, Math.max(POLAR_MIN, cur.polar + (k === "arrowup" ? -0.06 : 0.06)));
    } else used = false;
    if (used) {
      e.preventDefault();
      onInteract?.();
      wake();
    }
  };
  const onKeyUp = (e: KeyboardEvent) => keys.delete(e.key.toLowerCase());
  const onBlur = () => keys.clear();

  el.addEventListener("pointerdown", onDown);
  el.addEventListener("pointermove", onMove);
  el.addEventListener("pointerup", onUp);
  el.addEventListener("pointercancel", onUp);
  el.addEventListener("contextmenu", onContext);
  el.addEventListener("dblclick", onDouble);
  panel.addEventListener("keydown", onKey);
  panel.addEventListener("keyup", onKeyUp);
  panel.addEventListener("focusout", onBlur);
  panel.addEventListener("wheel", onWheel, { passive: false });
  panel.addEventListener("pointerdown", onPanelDown, true);
  for (const g of ["gesturestart", "gesturechange", "gestureend"]) panel.addEventListener(g, onGesture);
  document.addEventListener("pointerdown", onDocDown, true);
  window.addEventListener("scroll", onScroll, { passive: true });
  if (!coarse) el.style.cursor = "grab";

  /* ---------- Hotspot markers ---------- */

  const markers = createMarkers(el);

  /* ---------- The loop ---------- */
  // At most 60 frames a second, and 30 while only the slow turn and the people move (less than a
  // pixel a frame); any input, flight or change brings the full rate back at once. The first frame
  // waits for the shaders, compiled without blocking the page (atmosphere.warm).

  const FULL_MS = 1000 / 60;
  const IDLE_MS = 1000 / 30;
  let last = performance.now(); // when the last frame was drawn
  let raf = 0;
  let active = true;
  let phase: Phase | null = null;
  let ready = false;
  let warm = false;
  let tick = 0; // the last animation frame, drawn or not
  let vsync = FULL_MS; // the display's frame interval, measured
  let urgent = true; // draw at the next animation frame, whatever the pace
  let idle = false;
  const pace = { idle: false, ms: FULL_MS };
  const frameInfo = { build: 0, clock: 0, dt: 0, night: 0, camera };
  const fwd = new THREE.Vector3();
  const side = new THREE.Vector3();
  const step = new THREE.Vector3();

  function walk(dt: number) {
    const has = (...k: string[]) => k.some((x) => keys.has(x));
    if (has("arrowleft")) street.yaw += dt * 1.5;
    if (has("arrowright")) street.yaw -= dt * 1.5;
    const f = (has("w", "arrowup") ? 1 : 0) - (has("s", "arrowdown") ? 1 : 0);
    const r = (has("d") ? 1 : 0) - (has("a") ? 1 : 0);
    const { x, z } = street.eye;
    const y0 = street.eye.y - EYE;
    step.set(0, 0, 0);
    if (f || r) {
      walkGoal = null; // the keys take over from a click
      fwd.set(Math.sin(street.yaw), 0, Math.cos(street.yaw));
      side.set(-Math.cos(street.yaw), 0, Math.sin(street.yaw));
      step
        .copy(fwd.multiplyScalar(f))
        .addScaledVector(side, r)
        .normalize()
        .multiplyScalar(WALK * dt);
    } else if (walkGoal) {
      const gx = walkGoal[0] - x;
      const gz = walkGoal[1] - z;
      const d = Math.hypot(gx, gz);
      if (d < 0.35) walkGoal = null;
      else {
        const sp = Math.min(d, WALK * 1.4 * dt * Math.min(1, d / 2 + 0.35)); // slow down on arrival
        step.set((gx / d) * sp, 0, (gz / d) * sp);
        // Turn gently to face the way you walk
        street.yaw += wrapAngle(Math.atan2(gx, gz) - street.yaw) * Math.min(1, dt * 2.5);
        street.pitch += (-0.04 - street.pitch) * Math.min(1, dt * 2);
      }
    }
    if (step.x || step.z) {
      // Slide along walls rather than stop dead; step up onto the floor of the building, never off a ledge
      let y = stepTo(y0, x + step.x, z + step.z);
      if (y !== null) street.eye.set(x + step.x, street.eye.y, z + step.z);
      else if ((y = stepTo(y0, x + step.x, z)) !== null) street.eye.x += step.x;
      else if ((y = stepTo(y0, x, z + step.z)) !== null) street.eye.z += step.z;
      else walkGoal = null; // nowhere to go that way
    }
    // The eye follows the ground or floor smoothly
    const ground = standY(street.eye.x, street.eye.z) ?? y0;
    street.eye.y += (ground + EYE - street.eye.y) * Math.min(1, dt * 10);
    // Where a click sent you: a red ring on the ground
    goalRing.visible = walkGoal !== null;
    if (walkGoal) {
      goalRing.position.set(walkGoal[0], (standY(walkGoal[0], walkGoal[1]) ?? 0) + 0.04, walkGoal[1]);
      goalRing.scale.setScalar(1 + 0.12 * Math.sin(clock * 6));
    }
  }

  function moveCamera(dt: number) {
    if (introCamera) {
      const k = ease(clamp01(buildTime / T.camera));
      lerpView(cur, introFrom, homeView(), k);
      tiltK = k;
      if (k >= 1) introCamera = false;
      return;
    }
    if (flight) {
      flight.t += dt;
      const k = ease(clamp01(flight.t / flight.dur));
      lerpView(cur, flight.from, flight.to, k);
      cur.target.y += Math.sin(Math.PI * k) * flight.lift;
      fov = flight.fov0 + (flight.fov1 - flight.fov0) * k;
      tiltK = flight.tilt0 + (flight.tilt1 - flight.tilt0) * k;
      if (k >= 1) flight = null;
      return;
    }
    const smooth = reducedMotion ? 1 : 1 - Math.exp(-dt * 8);
    fov += (fovGoal() - fov) * smooth;
    tiltK += (tiltGoal - tiltK) * smooth;
    if (mode === "street") {
      walk(dt);
      viewFromLook(street.eye, street.yaw, street.pitch, REACH, cur);
      return;
    }
    if (distGoal) {
      cur.dist += (distGoal - cur.dist) * (reducedMotion ? 1 : 1 - Math.exp(-dt * 10));
      if (Math.abs(distGoal - cur.dist) < 0.05) distGoal = 0;
    }
    if (drag)
      spin *= 0.6; // holding still before letting go leaves no momentum
    else {
      cur.az += spin;
      spin *= 0.9;
      if (Math.abs(spin) < 1e-5) spin = 0;
      // The slow turn, after a while without input; never with reduced motion
      if (!reducedMotion && secs() - lastInput > IDLE && !touches.size) auto = Math.min(1, auto + dt * 0.4);
      else auto = 0;
      cur.az += dt * 0.045 * auto;
    }
  }

  function update(dt: number) {
    if (!reducedMotion) {
      buildTime += dt * BUILD_SPEED;
      clock += dt;
    }
    uTime.value = buildTime;

    // Theme: ease between day and night
    if (night !== nightTarget) {
      night = reducedMotion
        ? nightTarget
        : night + Math.sign(nightTarget - night) * Math.min(Math.abs(nightTarget - night), dt / 0.9);
      applyLook();
    }

    // The roof lifts off and settles back over about a second
    if (roofK !== roofGoal) {
      roofK = reducedMotion
        ? roofGoal
        : roofK + Math.sign(roofGoal - roofK) * Math.min(Math.abs(roofGoal - roofK), dt / ROOF_TIME);
      setRoof(ease(roofK));
    }

    moveCamera(dt);
    placeCamera();
    fitHaze();

    Object.assign(frameInfo, { build: buildTime, clock, dt, night });
    for (const p of parts) p.update?.(frameInfo);

    let p = PHASES[0][1];
    for (const [t, name] of PHASES) if (buildTime >= t) p = name;
    if (p !== phase) {
      phase = p;
      onPhase?.(p);
    }
    // Once the building stands, the projection comes on by itself (the page's button follows)
    if (!complete && buildTime >= T.done) {
      complete = true;
      setProjection(true, true);
    }
  }

  const busy = () =>
    drag !== null ||
    touches.size > 0 ||
    flight !== null ||
    spin !== 0 ||
    distGoal !== 0 ||
    keys.size > 0 ||
    walkGoal !== null ||
    night !== nightTarget ||
    roofK !== roofGoal ||
    Math.abs(fov - fovGoal()) > 0.01 ||
    Math.abs(tiltK - tiltGoal) > 0.001 ||
    performance.now() < busyUntil;

  function frame(now: number) {
    raf = 0;
    // The display's frame interval: quick to follow down, slow up (a late frame is not a slower screen)
    const gap = now - tick;
    tick = now;
    if (gap > 3 && gap < 40) vsync += (gap - vsync) * (gap < vsync ? 0.3 : 0.02);
    // Draw every so many display frames (every other one at 120 Hz, or at 60 Hz when idle)
    const every = Math.max(1, Math.round((idle ? IDLE_MS : FULL_MS) / vsync - 0.25));
    if (!urgent && now - last < (every - 0.5) * vsync) {
      raf = requestAnimationFrame(frame);
      return;
    }
    urgent = false;
    // The frame timestamp can be a little earlier than the last performance.now()
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    update(dt);
    renderer.info.reset();
    pace.idle = idle;
    pace.ms = every * vsync;
    atmosphere.render(camera, pace);
    camera.updateMatrixWorld();
    markers.update(camera, width, height, ease(roofK));
    if (!ready) {
      ready = true;
      onReady?.();
    }
    // Idle: the building stands, and nothing moves but the slow turn and the people
    idle = complete && !introCamera && !busy() && secs() - lastInput > 1.5;
    // Keep going while visible; with reduced motion, only while something changes
    if (active && (!reducedMotion || busy())) raf = requestAnimationFrame(frame);
  }

  function wake() {
    idle = false;
    if (!raf && active && warm) {
      last = performance.now();
      urgent = true;
      raf = requestAnimationFrame(frame);
    }
  }

  fit();
  copyView(cur, homeView());
  copyView(introFrom, makeView(HOME.clone(), AZ - 0.9, 0.72, base * 1.25));
  const ro = new ResizeObserver(() => {
    fit();
    markers.measure();
    wake();
  });
  ro.observe(el);
  // The first frame once the shaders are compiled and the textures uploaded (or after 8 s regardless)
  const start = () => {
    if (warm) return;
    warm = true;
    wake();
  };
  atmosphere.warm(camera).then(start, start);
  const startTimer = setTimeout(start, 8000);

  return {
    setTheme(t) {
      nightTarget = t === "dark" ? 1 : 0;
      wake();
    },
    replay() {
      buildTime = reducedMotion ? 100 : 0;
      lensFlown = false;
      phase = null;
      complete = false;
      // A rebuild starts afresh: the lens comes back at its ambient level once the building stands
      lensOn = false;
      lensTarget = projection ? LENS_AMBIENT : 0;
      applyLens();
      introCamera = !reducedMotion;
      flight = null;
      mode = "orbit";
      returnView = null;
      roofK = roofGoal = 0;
      setRoof(0);
      copyView(cur, homeView());
      copyView(introFrom, makeView(HOME.clone(), AZ - 0.9, 0.72, base * 1.25));
      fov = orbitFov;
      tiltK = tiltGoal = 1;
      spin = auto = distGoal = 0;
      lastInput = -Infinity;
      emit();
      wake();
    },
    setMode(m) {
      setMode(m);
      kick();
    },
    setLensOn(on) {
      lastInput = secs();
      setProjection(on);
      wake();
    },
    zoomBy: (f) => zoomBy(f),
    flyTo(id) {
      flyTo(id);
      kick();
    },
    resetView() {
      resetView();
      kick();
    },
    goTo(id) {
      const d = getDestinations().find((q) => q.id === id);
      if (!d) return;
      onInteract?.();
      goStreet(d.eye[0], d.eye[1], new THREE.Vector3(...d.look));
      kick();
    },
    walkTo(x, z) {
      onInteract?.();
      walkTo(x, z);
      kick();
    },
    press(key, down) {
      const k = key.toLowerCase();
      if (down) {
        keys.add(k);
        lastInput = secs();
        onInteract?.();
      } else keys.delete(k);
      wake();
    },
    setPlan(svg, me) {
      plan = svg && me ? { svg, me, box: "", tx: "" } : null;
      if (plan) updatePlan();
    },
    setMarkers(list, keepClear) {
      markers.set(list, keepClear);
      kick(0.3);
      wake();
    },
    state() {
      return {
        mode,
        lens: lensOn,
        engaged,
        eye: camera.position.toArray(),
        target: cur.target.toArray(),
        dist: cur.dist,
        fov,
        roof: roofK,
      };
    },
    setRoofOpen(t) {
      roofK = roofGoal = clamp01(t);
      setRoof(roofK);
      wake();
    },
    setTime(t) {
      night = nightTarget = clamp01(t);
      applyLook();
      wake();
    },
    setLens(t) {
      // The level itself, for tests and screenshots: the page's lens button and captions stay as they are
      lensTarget = clamp01(t);
      applyLens();
      wake();
    },
    peek(eye, look = [0, 4, 0]) {
      held = eye ? { eye: new THREE.Vector3(...eye), look: new THREE.Vector3(...look) } : null;
      fit();
      if (held) {
        camera.near = Math.max(0.3, Math.min(camera.near, held.eye.distanceTo(held.look) * 0.05));
        camera.updateProjectionMatrix();
      }
      wake();
    },
    stats() {
      const { render, memory, programs } = renderer.info;
      return {
        ...render,
        calls: render.calls,
        triangles: render.triangles,
        ...memory,
        programs: programs?.length ?? 0,
      };
    },
    finish() {
      buildTime = Math.max(buildTime, 100);
      endIntro(1);
      wake();
    },
    setActive(on) {
      active = on;
      if (on) wake();
      else {
        setEngaged(false);
        keys.clear();
        drag = null;
        touches.clear();
        pinch = null;
        if (raf) {
          cancelAnimationFrame(raf);
          raf = 0;
        }
      }
    },
    dispose() {
      active = false;
      clearTimeout(startTimer);
      if (raf) cancelAnimationFrame(raf);
      ro.disconnect();
      el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerup", onUp);
      el.removeEventListener("pointercancel", onUp);
      el.removeEventListener("contextmenu", onContext);
      el.removeEventListener("dblclick", onDouble);
      panel.removeEventListener("keydown", onKey);
      panel.removeEventListener("keyup", onKeyUp);
      panel.removeEventListener("focusout", onBlur);
      panel.removeEventListener("wheel", onWheel);
      panel.removeEventListener("pointerdown", onPanelDown, true);
      for (const g of ["gesturestart", "gesturechange", "gestureend"]) panel.removeEventListener(g, onGesture);
      document.removeEventListener("pointerdown", onDocDown, true);
      window.removeEventListener("scroll", onScroll);
      markers.set([]);
      for (const p of parts) {
        p.dispose?.();
        disposeTree(p.object);
      }
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
    },
  };
}
