/*
 * The sun's shadow box: one shadow map, placed round what the camera looks at and sized to the
 * view, so the shadows reach as far as the eye does without wasting texels on a close view.
 *
 * - Sizes come in steps (x1.25), so zooming does not make the shadow edges crawl.
 * - The box is snapped to the shadow map's texels, so turning round the building does not either.
 * - Bias scales with the texel size, so the ground neither self-shadows nor lets shadows float.
 * - Shadows fade out at the edge of the box instead of stopping on a line (a patch of three's
 *   shadow chunk, installed once for every material, like the haze).
 */
import * as THREE from "three";

/** Half-size of the box for close views (street and building), in metres */
const BASE = 175;
/** ...and for the widest views */
const MAX = 700;
const STEP = 1.25;
/** At BASE: depth bias in metres and normal bias */
const BIAS_M = 0.34;
const NORMAL_BIAS = 0.12;

const EDGE = /* glsl */ `vec2 rlcEdge = min( shadowCoord.xy, 1. - shadowCoord.xy );
			return mix( 1.0, shadow, shadowIntensity * smoothstep( 0., .06, min( rlcEdge.x, rlcEdge.y ) ) );`;

let installed = false;

/** Shadows of directional and spot lights fade out over the outer 6% of their map */
export function installShadowEdge() {
  if (installed) return;
  installed = true;
  const chunk = THREE.ShaderChunk as unknown as Record<string, string>;
  const src = chunk.shadowmap_pars_fragment;
  const at = src.indexOf("float getPointShadow");
  if (at < 0) return;
  chunk.shadowmap_pars_fragment =
    src.slice(0, at).split("return mix( 1.0, shadow, shadowIntensity );").join(EDGE) + src.slice(at);
}

// Atmosphere is imported before the other parts, so this runs before their materials are made
installShadowEdge();

const UP = new THREE.Vector3(0, 1, 0);
const f = new THREE.Vector3();
const c = new THREE.Vector3();
const x = new THREE.Vector3();
const y = new THREE.Vector3();

/**
 * Places the light's shadow box for each view: fit(dir, camera, distance) (dir: towards the light)
 * returns how far the box has moved since the map was last drawn (drawn()), in half-sizes of the
 * box (Infinity once it has changed size), so the map is only drawn again when it has to be.
 */
export function shadowFitter(light: THREE.DirectionalLight) {
  const cam = light.shadow.camera;
  let half = 0;
  let reach = 0;
  const drawnAt = new THREE.Vector3();
  let drawnHalf = -1;
  return {
    fit(dir: THREE.Vector3, camera: THREE.Camera, distance: number) {
      const want = THREE.MathUtils.clamp(distance * 0.5, BASE, MAX);
      const h = Math.min(MAX, BASE * Math.pow(STEP, Math.round(Math.log(want / BASE) / Math.log(STEP))));
      if (h !== half) {
        half = h;
        // Along the light the box spans the ground under it (2h / tan(elevation), the sun is 26° up) and the casters
        reach = 2.1 * h + 100;
        Object.assign(cam, { left: -h, right: h, top: h, bottom: -h, near: 20, far: 2 * reach });
        cam.updateProjectionMatrix();
        const s = h / BASE;
        light.shadow.bias = (-BIAS_M * s) / (2 * reach - 20);
        light.shadow.normalBias = NORMAL_BIAS * s;
      }
      // Centre: where the view meets the ground, or the point it looks at
      camera.getWorldDirection(f);
      const p = camera.position;
      const t = f.y < -1e-3 ? Math.min(-p.y / f.y, distance * 1.5) : distance;
      c.copy(p).addScaledVector(f, t).setY(0).clampLength(0, 900);
      // Snapped to whole texels in the light's view (its axes as lookAt builds them)
      x.crossVectors(UP, dir).normalize();
      y.crossVectors(dir, x);
      const texel = (2 * h) / light.shadow.mapSize.x;
      const cx = Math.round(c.dot(x) / texel) * texel;
      const cy = Math.round(c.dot(y) / texel) * texel;
      const cz = c.dot(dir);
      c.copy(x).multiplyScalar(cx).addScaledVector(y, cy).addScaledVector(dir, cz);
      light.target.position.copy(c);
      light.position.copy(c).addScaledVector(dir, reach);
      return h !== drawnHalf ? Infinity : c.distanceTo(drawnAt) / h;
    },
    /** The map has been drawn with the box where it is now */
    drawn() {
      drawnAt.copy(c);
      drawnHalf = half;
    },
  };
}
