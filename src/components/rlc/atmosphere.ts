/*
 * Light and air: the sky, the haze, the sun (or moon) with its shadows, sky light, reflections,
 * warm light pools under the arches at night, and how a frame is rendered.
 *
 *   atmosphere-haze.ts  height fog for every material, coloured by the sky in each direction
 *   atmosphere-shadow.ts  the shadow box, fitted to the view, with soft edges
 *   atmosphere-sky.ts   the sky dome (sun, clouds, moon, stars, city glow) and the reflections
 *   post-pipeline.ts    MSAA HDR render, ambient occlusion, bloom, grading, tone mapping
 *   post-bloom.ts       the bloom chain
 *
 * Quality: the frame is drawn at a pixel ratio of at most 1.5 (the browser scales it to the
 * screen; at 2 it would cost nearly twice as much for little to see), with AO on computers and
 * without on phones and tablets (ctx.coarse). On "auto", frames are timed once the building
 * stands: if they come late or the GPU is near its budget, the quality steps down (pixel ratio,
 * then AO, then more pixel ratio); with plenty of headroom it steps back up.
 *
 * The shadow map is only drawn again when it has to be: while the building goes up, when the
 * sun, the moon or the shadow box moves, and a few times a second for the people and cars.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { HAZE, installHaze } from "./atmosphere-haze";
import { installShadowEdge, shadowFitter } from "./atmosphere-shadow";
import { createEnvironment, mixLook, newLook, setSky, skyMaterial } from "./atmosphere-sky";
import { canvas, lerp, mixColor, smooth, T, texture, type Ctx, type Frame, type Part } from "./core";
import { PLACES } from "./plan";
import { createPost, type PostLook, type Tier } from "./post-pipeline";

export type Quality = "auto" | Tier;

/** How the scene paces its frames: idle (only the slow turn), and the planned time between frames (ms) */
export interface Pace {
  idle: boolean;
  ms: number;
}

/** A step of the quality ladder: the pixel ratio the frame is drawn at, and the post tier */
interface Level {
  dpr: number;
  tier: Tier;
}

/** From best to cheapest; the pixel ratio never above the screen's */
function qualityLevels(coarse: boolean): Level[] {
  const screen = typeof window === "undefined" ? 1 : window.devicePixelRatio || 1;
  const steps: [number, Tier][] = coarse
    ? [
        [1.5, "medium"],
        [1.25, "medium"],
        [1, "medium"],
        [0.8, "low"],
      ]
    : [
        [1.5, "high"],
        [1.25, "high"],
        [1.25, "medium"],
        [1, "medium"],
        [0.8, "low"],
      ];
  const out: Level[] = [];
  for (const [cap, tier] of steps) {
    const dpr = Math.min(screen, cap);
    const prev = out[out.length - 1];
    if (!prev || prev.tier !== tier || Math.abs(prev.dpr - dpr) > 0.01) out.push({ dpr, tier });
  }
  return out;
}

export interface AtmosphereStats {
  quality: Quality;
  tier: Tier;
  /** Step of the quality ladder (0 best) */
  level: number;
  /** Average time between frames (ms) */
  frameMs: number;
  /** GPU time of a frame (ms), or -1 where the browser does not tell */
  gpuMs: number;
  dpr: number;
  ao: boolean;
  /** Time spent building the reflection maps (ms) */
  envMs: number;
}

export interface Atmosphere extends Part {
  /** Fits the haze (and the AO reach) to the camera distance from what it looks at */
  fit(distance: number): void;
  setSize(width: number, height: number): void;
  /** Draws a frame; pace: how the scene paces its frames (for the shadow updates and the frame timing) */
  render(camera: THREE.PerspectiveCamera, pace?: Pace): void;
  /**
   * Gets ready for the first frame without blocking the page: compiles the shaders (in parallel,
   * where the browser can), uploads the textures and prefilters both reflection maps, a piece at a time.
   */
  warm(camera: THREE.PerspectiveCamera): Promise<void>;
  /** "auto" (default) lowers the quality by itself if frames are slow */
  setQuality(quality: Quality): void;
  stats(): AtmosphereStats;
}

const UP = new THREE.Vector3(0, 1, 0);
/** Late-afternoon sun from the west-south-west, about 26° up; it swings slowly, so the shadows move */
const SUN = new THREE.Vector3(0.62, 0.42, -0.55).normalize();
/** The moon's bearing: over the Alps, right of the middle of the opening view (clear of the caption) */
const MOON_H = new THREE.Vector3(-0.66, 0, -0.75).normalize().applyAxisAngle(new THREE.Vector3(0, 1, 0), -0.19);
/** The moon itself, low over the mountains */
const MOON = MOON_H.clone().multiplyScalar(Math.cos(0.059)).setY(Math.sin(0.059));
/** Moonlight: from the moon's bearing but higher, so the shadows stay short and the lake glints below it */
const MOONLIGHT = MOON_H.clone().multiplyScalar(Math.cos(0.8)).setY(Math.sin(0.8));

const POST_DAY: PostLook = {
  ao: 1,
  bloom: 0.16,
  threshold: 1.6,
  knee: 0.6,
  gain: new THREE.Color(1.035, 1, 0.955),
  saturation: 1.08,
  contrast: 0.16,
  vignette: 0.28,
};
const POST_NIGHT: PostLook = {
  ao: 0.75,
  bloom: 0.45,
  threshold: 0.95,
  knee: 0.45,
  gain: new THREE.Color(0.98, 1, 1.03),
  saturation: 1.1,
  contrast: 0.1,
  vignette: 0.42,
};

export function createAtmosphere(ctx: Ctx): Atmosphere {
  installHaze();
  installShadowEdge();
  const { renderer, scene, coarse } = ctx;
  const group = new THREE.Group();
  group.name = "atmosphere";

  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  // Asked once and kept: later, with the GPU busy compiling, the answer would wait for it
  renderer.capabilities.getMaxAnisotropy();
  renderer.toneMapping = THREE.NeutralToneMapping;

  scene.fog = new THREE.Fog(0xffffff, 300, 6000);
  const fog = scene.fog as THREE.Fog;

  /* The sky dome, drawn after the opaque scene so its shader only runs where the sky shows */
  const octaves = coarse ? 4 : 5;
  const skyMat = skyMaterial(false, octaves);
  const sky = new THREE.Mesh(new THREE.SphereGeometry(100, 48, 24), skyMat);
  sky.renderOrder = 100000;
  sky.frustumCulled = false;
  group.add(sky);

  /* Reflections: the day and night skies, prefiltered once (the other theme's while warming up) */
  const env = createEnvironment(renderer, octaves);
  env.setDirections(SUN, MOON);
  let envMs = 0;
  const prepareEnv = (k: 0 | 1) => {
    const t0 = performance.now();
    if (env.prepare(k)) envMs += performance.now() - t0;
  };

  /* Sun by day, moon by night */
  const sun = new THREE.DirectionalLight(0xffffff, 3);
  sun.castShadow = true;
  const size = coarse ? 2048 : 4096;
  sun.shadow.mapSize.set(size, size);
  sun.shadow.radius = coarse ? 1.6 : 2.6;
  const fitShadow = shadowFitter(sun);
  renderer.shadowMap.autoUpdate = false; // see render()
  group.add(sun, sun.target);
  // Sky light for materials that do not take the environment (Lambert, Phong)
  const hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1);
  group.add(hemi);

  /* Warm light pools under the arches and at the entrances at night (instead of point lights) */
  const [pc, pg] = canvas(128, 128);
  const grad = pg.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.35, "rgba(255,255,255,0.5)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  pg.fillStyle = grad;
  pg.fillRect(0, 0, 128, 128);
  const poolMat = new THREE.MeshBasicMaterial({
    map: ctx.keep(texture(pc)),
    color: "#ffae6a",
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const pools = new THREE.Mesh(
    mergeGeometries(
      PLACES.filter((p) => ["nord", "ouest", "est"].includes(p.id)).map((p) =>
        new THREE.PlaneGeometry(30, 30).rotateX(-Math.PI / 2).translate(p.x, 0.06, p.z),
      ),
    ),
    poolMat,
  );
  pools.renderOrder = 1;
  group.add(pools);

  const post = createPost(renderer, scene, coarse);
  const look = newLook();
  const c = new THREE.Color();
  const sunDir = SUN.clone();
  const lightDir = new THREE.Vector3();
  let night = 0;
  let viewDistance = 400;
  let build = 0;

  /* Shadows: the light direction the map was last drawn with, frames since, and how far the box has moved */
  const shadowDir = new THREE.Vector3();
  let shadowAge = 0;
  let shadowDrift = Infinity;

  /* Quality */
  let quality: Quality = "auto";
  const levels = qualityLevels(coarse);
  let level = 0;
  let tier: Tier = levels[0].tier;
  renderer.setPixelRatio(levels[0].dpr);
  post.setTier(tier);
  const css = new THREE.Vector2(1, 1);
  const buffer = new THREE.Vector2();
  const timing = {
    /** When the last frame was drawn, and the average time between frames (ms) */
    last: 0,
    frameMs: 0,
    /** The current window: frames timed, how many came late, and how many at the full rate */
    frames: 0,
    late: 0,
    full: 0,
    /** No timing until then (after a change of size or quality) */
    quietUntil: 0,
    /** When to try a step up again, how long to wait after that, and when the last step up was */
    probeAt: 0,
    probeWait: 15000,
    upAt: -Infinity,
  };
  const DEFAULT_PACE: Pace = { idle: false, ms: 1000 / 60 };
  const BUDGET = 1000 / 60;

  function quiet(ms = 1000) {
    timing.quietUntil = performance.now() + ms;
    timing.frames = timing.late = timing.full = 0;
  }

  function applyLevel(i: number) {
    level = i;
    tier = levels[i].tier;
    if (Math.abs(renderer.getPixelRatio() - levels[i].dpr) > 0.01) {
      renderer.setPixelRatio(levels[i].dpr);
      renderer.setSize(css.x, css.y, false);
    }
    post.setTier(tier);
    renderer.getDrawingBufferSize(buffer);
    post.setSize(buffer.x, buffer.y);
    quiet();
  }

  /**
   * Frame timing. On "auto", once the building stands, in windows of 90 frames: if more than a
   * fifth came late (a frame missed at the planned pace) or, at the full rate, the GPU time is
   * above 80% of a 60 Hz frame, one step down (when idle the GPU clocks down, and its time looks
   * longer). With plenty of headroom (GPU time under 35%, or, where the browser does not tell it,
   * no late frames), one step up after a while; a step up that does not hold doubles the wait
   * before the next.
   */
  function measure(now: number, pace: Pace) {
    const gap = now - timing.last;
    timing.last = now;
    if (!(gap > 0 && gap < 250)) return;
    timing.frameMs = timing.frameMs ? timing.frameMs * 0.95 + gap * 0.05 : gap;
    if (quality !== "auto" || build < T.done + 1 || now < timing.quietUntil) return;
    timing.frames++;
    if (!pace.idle) timing.full++;
    if (gap > pace.ms * 1.4 + 2) timing.late++;
    if (timing.frames < 90) return;
    const late = timing.late / timing.frames;
    const gpu = post.gpuMs;
    const hot = gpu > BUDGET * 0.8 && timing.full > timing.frames / 2;
    timing.frames = timing.late = timing.full = 0;
    if ((late > 0.2 || hot) && level < levels.length - 1) {
      if (now - timing.upAt < 10000) timing.probeWait *= 2;
      timing.probeAt = now + timing.probeWait;
      applyLevel(level + 1);
    } else if (level > 0 && late < 0.03 && now > timing.probeAt && (gpu < 0 || gpu < BUDGET * 0.35)) {
      timing.upAt = now;
      timing.probeAt = now + timing.probeWait;
      applyLevel(level - 1);
    }
  }

  function publishStats() {
    // Read by __rlc.stats(), which spreads renderer.info.render
    Object.assign(renderer.info.render as object, {
      frameMs: Math.round(timing.frameMs * 10) / 10,
      gpuMs: Math.round(post.gpuMs * 10) / 10,
      tier,
      level,
      dpr: renderer.getPixelRatio(),
      ao: post.aoActive,
    });
  }

  /**
   * Every texture the scene's materials use, once compiled (their uniforms then include the
   * textures that onBeforeCompile patches add), to upload them ahead of the first frame
   */
  function sceneTextures() {
    const found = new Set<THREE.Texture>();
    const add = (v: unknown) => {
      const t = v as (THREE.Texture & { isRenderTargetTexture?: boolean }) | null;
      if (t && t.isTexture && !t.isRenderTargetTexture && !(t as THREE.CubeTexture).isCubeTexture) found.add(t);
    };
    scene.traverse((o) => {
      const mats = (o as THREE.Mesh).material;
      for (const m of Array.isArray(mats) ? mats : mats ? [mats] : []) {
        const u = (renderer.properties.get(m) as { uniforms?: Record<string, THREE.IUniform> }).uniforms;
        if (u) for (const k in u) add(u[k]?.value);
      }
    });
    return [...found];
  }

  /**
   * Stand-ins for what the shadow map draws (each caster with the depth material it will get,
   * set up as WebGLShadowMap does), so its shaders compile ahead too. Materials that compile to
   * the same program share it, so three's own depth material then finds its programs ready.
   */
  const SHADOW_SIDE: Record<number, THREE.Side> = {
    [THREE.FrontSide]: THREE.BackSide,
    [THREE.BackSide]: THREE.FrontSide,
    [THREE.DoubleSide]: THREE.DoubleSide,
  };
  const depthStandIns: THREE.Material[] = [];
  function shadowCasters() {
    const group = new THREE.Group();
    scene.traverseVisible((o) => {
      const mesh = o as THREE.Mesh;
      if (!o.castShadow || !(mesh.isMesh || (o as THREE.Line).isLine || (o as THREE.Points).isPoints)) return;
      for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
        if (!m?.visible) continue;
        let d = o.customDepthMaterial as THREE.MeshDepthMaterial | undefined;
        if (!d) {
          d = new THREE.MeshDepthMaterial();
          depthStandIns.push(d);
        }
        const src = m as THREE.MeshStandardMaterial;
        d.side = m.shadowSide ?? SHADOW_SIDE[m.side];
        d.alphaMap = src.alphaMap ?? null;
        d.alphaTest = m.alphaToCoverage ? 0.5 : m.alphaTest;
        d.map = src.map ?? null;
        d.displacementMap = src.displacementMap ?? null;
        d.displacementScale = src.displacementScale ?? 1;
        const standIn = Object.create(o) as THREE.Mesh;
        standIn.material = d;
        standIn.children = [];
        group.children.push(standIn);
      }
    });
    return group;
  }

  /**
   * The scene in pieces to compile one at a time: the parts' children (a light must not be in a
   * piece: compile() would count it twice)
   */
  function compilePieces() {
    const out: THREE.Object3D[] = [];
    const lit = (o: THREE.Object3D) => {
      let found = false;
      o.traverse((x) => (found ||= (x as THREE.Light).isLight === true));
      return found;
    };
    const visit = (o: THREE.Object3D, depth: number) => {
      if ((o as THREE.Light).isLight) return;
      if ((depth > 0 || !o.children.length) && !lit(o)) out.push(o);
      else for (const child of o.children) visit(child, depth + 1);
    };
    for (const child of scene.children) visit(child, 0);
    return out;
  }

  /** Yields to the page (a message is not throttled as nested timeouts are) */
  const channel = typeof MessageChannel === "undefined" ? null : new MessageChannel();
  const waiting: (() => void)[] = [];
  if (channel) channel.port1.onmessage = () => waiting.shift()?.();
  const nextTask = () =>
    new Promise<void>((resolve) => {
      if (!channel) return void setTimeout(resolve, 0);
      waiting.push(resolve);
      channel.port2.postMessage(0);
    });
  /** Runs jobs a few milliseconds' worth per task */
  async function inSlices<X>(jobs: X[], run: (job: X) => void, ms = 8) {
    let t0 = performance.now();
    for (const job of jobs) {
      if (performance.now() - t0 > ms) {
        await nextTask();
        t0 = performance.now();
      }
      run(job);
    }
  }

  const handle: Atmosphere = {
    object: group,
    applyLook(k) {
      night = k;
      mixLook(k, look);
      setSky(skyMat.uniforms, look, k, sunDir, MOON);
      const u = skyMat.uniforms;
      Object.assign(HAZE.a, { x: u.uHazeA.value.x, y: u.uHazeA.value.y, z: u.uHazeA.value.z, w: look.density });
      Object.assign(HAZE.b, { x: u.uHazeB.value.x, y: u.uHazeB.value.y, z: u.uHazeB.value.z, w: look.falloff });
      Object.assign(HAZE.c, { x: look.city.r, y: look.city.g, z: look.city.b, w: 1 });
      fog.color.copy(look.horizon);
      renderer.setClearColor(look.horizon);

      sun.color.copy(mixColor("#ffeedb", "#a9bde0", k, c));
      sun.intensity = lerp(5.2, 0.5, k);
      sun.shadow.intensity = lerp(1, 0.55, k);
      hemi.color.copy(mixColor("#dde8f3", "#32405c", k, c));
      hemi.groundColor.copy(mixColor("#b3a98f", "#0c0c0e", k, c));
      hemi.intensity = lerp(0.25, 0.45, k);
      if (k <= 0 || k >= 1) prepareEnv(k <= 0 ? 0 : 1);
      scene.environment = env.texture(k);
      scene.environmentIntensity = lerp(0.5, 2.5, k);
      renderer.toneMappingExposure = lerp(1, 1.1, k);

      const p = post.look;
      for (const key of ["ao", "bloom", "threshold", "knee", "saturation", "contrast", "vignette"] as const)
        p[key] = lerp(POST_DAY[key], POST_NIGHT[key], k);
      p.gain.copy(POST_DAY.gain).lerp(POST_NIGHT.gain, k);
    },
    update(f: Frame) {
      build = f.build;
      const swing = ctx.reducedMotion ? 0 : Math.sin(f.clock * 0.05) * 0.3;
      sunDir.copy(SUN).applyAxisAngle(UP, swing);
      lightDir.copy(sunDir).lerp(MOONLIGHT, night).normalize();
      shadowDrift = fitShadow.fit(lightDir, f.camera, viewDistance);

      // The glow follows the sun as it swings
      const u = skyMat.uniforms;
      u.uSunDir.value.copy(sunDir);
      if (night < 0.5) {
        u.uHazeA.value.setX(sunDir.x).setY(sunDir.y).setZ(sunDir.z);
        Object.assign(HAZE.a, { x: sunDir.x, y: sunDir.y, z: sunDir.z });
      }
      u.uTime.value = ctx.reducedMotion ? 0 : f.clock;
      sky.position.copy(f.camera.position);

      // AO comes in once the tiles have landed, so it never shimmers on moving pieces
      post.setAOFade(smooth(T.done, T.done + 1.4, f.build));
      poolMat.opacity = 0.55 * night * smooth(T.trees, T.done, f.build);

      // The other theme's reflections, if warm() did not run
      if (f.build > T.done + 1.5) prepareEnv(night < 0.5 ? 1 : 0);
    },
    fit(distance) {
      viewDistance = distance;
      // Clear air round what the camera looks at; the haze thickens beyond it
      fog.near = Math.max(0, distance * 0.55);
      fog.far = fog.near + 6000;
      post.setAORadius(THREE.MathUtils.clamp(distance * 0.016, 0.8, 9), distance * 1.5 + 60);
    },
    setSize(width, height) {
      css.set(width, height);
      renderer.getDrawingBufferSize(buffer);
      post.setSize(buffer.x, buffer.y);
      quiet();
    },
    render(camera, pace = DEFAULT_PACE) {
      lastCamera = camera;
      measure(performance.now(), pace);
      skyMat.uniforms.uPixel.value = (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2)) / Math.max(1, buffer.y);

      // Shadows: every frame while the building goes up, or when the sun, the moon or the box has
      // moved; otherwise every other frame, or every fourth when idle and far (the people and cars
      // that cast them move less than a texel in between)
      const every = !pace.idle || viewDistance < 300 ? 2 : 4;
      const redraw =
        build < T.done + 1 || shadowDrift > 0.05 || lightDir.angleTo(shadowDir) > 0.003 || ++shadowAge >= every;
      renderer.shadowMap.needsUpdate = redraw;
      if (redraw) {
        shadowAge = 0;
        shadowDir.copy(lightDir);
        fitShadow.drawn();
      }

      post.render(camera);
      publishStats();
    },
    async warm(camera) {
      // Shaders first, a few pieces of the scene per task, so the GPU process compiles them while
      // the rest goes on; each for the target it draws into (the scene's into the HDR target: no
      // tone mapping, linear output)
      const pending: Promise<unknown>[] = [post.warm(camera)];
      const casters = shadowCasters();
      await nextTask();
      await inSlices([...compilePieces(), casters], (piece) => {
        const prev = renderer.getRenderTarget();
        renderer.setRenderTarget(post.target);
        // The shadow map draws its casters without the scene's fog and environment
        const { fog: sceneFog, environment } = scene;
        if (piece === casters) Object.assign(scene, { fog: null, environment: null });
        pending.push(renderer.compileAsync(piece, camera, scene));
        Object.assign(scene, { fog: sceneFog, environment });
        renderer.setRenderTarget(prev);
      });
      // Bounds for culling, computed on the first frame otherwise
      const bounded: (THREE.Mesh | THREE.InstancedMesh)[] = [];
      scene.traverse((o) => {
        const g = (o as THREE.Mesh).geometry;
        if (g && o.frustumCulled) bounded.push(o as THREE.Mesh);
      });
      await inSlices(bounded, (o) => {
        if ((o as THREE.InstancedMesh).isInstancedMesh) (o as THREE.InstancedMesh).computeBoundingSphere();
        else if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
      });
      await Promise.all(pending);
      // Then the GPU is free: the other theme's reflections, the textures (an upload waits while
      // the GPU process compiles), and each program's uniforms (quick now that they are linked)
      await nextTask();
      prepareEnv(night < 0.5 ? 1 : 0);
      await nextTask();
      await inSlices(sceneTextures(), (t) => renderer.initTexture(t));
      await inSlices(renderer.info.programs ?? [], (program) => program.getUniforms());
    },
    setQuality(q) {
      quality = q;
      timing.probeAt = 0;
      timing.probeWait = 15000;
      if (q === "auto") applyLevel(0);
      else {
        const i = levels.findIndex((l) => l.tier === q);
        applyLevel(i >= 0 ? i : q === "high" ? 0 : levels.length - 1);
      }
    },
    stats() {
      return {
        quality,
        tier,
        level,
        frameMs: timing.frameMs,
        gpuMs: post.gpuMs,
        dpr: renderer.getPixelRatio(),
        ao: post.aoActive,
        envMs: Math.round(envMs * 10) / 10,
      };
    },
    dispose() {
      post.dispose();
      env.dispose();
      depthStandIns.forEach((d) => d.dispose());
      channel?.port1.close();
      scene.environment = null;
      renderer.shadowMap.autoUpdate = true;
      if (devHook()) delete devHook()!.__rlcAtmosphere;
    },
  };

  let lastCamera: THREE.PerspectiveCamera | null = null;
  /** For tests: the wall time of n frames rendered back to back (ms each), with effects on or off */
  function bench(n = 30, o: { ao?: boolean; bloom?: boolean; shadow?: boolean; dpr?: number } = {}) {
    if (!lastCamera) return -1;
    const gl = renderer.getContext();
    const px = new Uint8Array(4);
    const dpr0 = renderer.getPixelRatio();
    if (o.dpr) {
      renderer.setPixelRatio(o.dpr);
      renderer.setSize(css.x, css.y, false);
      renderer.getDrawingBufferSize(buffer);
      post.setSize(buffer.x, buffer.y);
    }
    post.flags.ao = o.ao ?? true;
    post.flags.bloom = o.bloom ?? true;
    const once = () => {
      renderer.shadowMap.needsUpdate = o.shadow ?? true;
      post.render(lastCamera!);
    };
    for (let i = 0; i < 3; i++) once();
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    const t0 = performance.now();
    for (let i = 0; i < n; i++) once();
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    const ms = (performance.now() - t0) / n;
    post.flags.ao = post.flags.bloom = true;
    if (o.dpr) {
      renderer.setPixelRatio(dpr0);
      renderer.setSize(css.x, css.y, false);
      renderer.getDrawingBufferSize(buffer);
      post.setSize(buffer.x, buffer.y);
    }
    return Math.round(ms * 100) / 100;
  }

  const hook = devHook();
  if (hook) hook.__rlcAtmosphere = Object.assign(handle, { debug: post.debug, light: sun, bench, renderer });
  return handle;
}

/** In development, window.__rlcAtmosphere exposes setQuality(), stats() and bench() for tests */
function devHook() {
  if (process.env.NODE_ENV === "production" || typeof window === "undefined") return null;
  return window as unknown as { __rlcAtmosphere?: Atmosphere };
}
