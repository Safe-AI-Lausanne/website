/*
 * Camera views for the Rolex Learning Center scene, and how to move between them.
 *
 * A view is a point the camera looks at (target) and where the eye sits from it: azimuth
 * (radians, from +z, the north, towards +x, the west), polar angle (from straight up) and
 * distance. Every camera in the scene (the orbit round the building, a place inside it, the
 * street view by the EPFL letters) is a view, so a flight between any two of them is a
 * blend of two views: the target moves in a straight line, the angles take the short way
 * round and the distance changes on a log scale (so zooming in and out feels even).
 */
import * as THREE from "three";
import { CAMPUS_BLOCKS } from "./campus-data";
import { D, L } from "./plan";
import { onLetters } from "./landmarks";

export interface View {
  target: THREE.Vector3;
  az: number;
  polar: number;
  dist: number;
}

export const makeView = (target = new THREE.Vector3(), az = 0, polar = Math.PI / 2, dist = 100): View => ({
  target,
  az,
  polar,
  dist,
});

export function copyView(out: View, v: View) {
  out.target.copy(v.target);
  out.az = v.az;
  out.polar = v.polar;
  out.dist = v.dist;
  return out;
}

export const cloneView = (v: View) => copyView(makeView(new THREE.Vector3()), v);

/** Wraps an angle to (-π, π] */
export const wrapAngle = (a: number) => a - Math.PI * 2 * Math.floor((a + Math.PI) / (Math.PI * 2));

/** Where the eye is for a view */
export function eyeOf(v: View, out = new THREE.Vector3()) {
  const s = Math.sin(v.polar);
  return out.set(
    v.target.x + v.dist * s * Math.sin(v.az),
    v.target.y + v.dist * Math.cos(v.polar),
    v.target.z + v.dist * s * Math.cos(v.az),
  );
}

/** The view of an eye looking along yaw (from +z towards +x) and pitch (up is positive), with its target ahead at reach metres */
export function viewFromLook(eye: THREE.Vector3, yaw: number, pitch: number, reach: number, out: View) {
  const c = Math.cos(pitch);
  out.target.set(eye.x + reach * c * Math.sin(yaw), eye.y + reach * Math.sin(pitch), eye.z + reach * c * Math.cos(yaw));
  out.az = wrapAngle(yaw + Math.PI);
  out.polar = Math.PI / 2 + pitch;
  out.dist = reach;
  return out;
}

/** Yaw and pitch of the line from an eye to a point */
export function lookAngles(eye: THREE.Vector3, look: THREE.Vector3) {
  const dx = look.x - eye.x;
  const dy = look.y - eye.y;
  const dz = look.z - eye.z;
  return { yaw: Math.atan2(dx, dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)) };
}

/** Blends two views (k from 0 to 1) */
export function lerpView(out: View, a: View, b: View, k: number) {
  out.target.lerpVectors(a.target, b.target, k);
  out.az = a.az + wrapAngle(b.az - a.az) * k;
  out.polar = a.polar + (b.polar - a.polar) * k;
  out.dist = Math.exp(Math.log(a.dist) + (Math.log(b.dist) - Math.log(a.dist)) * k);
  return out;
}

/** How long a flight between two views should take, in seconds */
export function flightTime(a: View, b: View) {
  const move = a.target.distanceTo(b.target) / Math.max(60, Math.min(a.dist, b.dist));
  const turn = Math.abs(wrapAngle(b.az - a.az)) + Math.abs(b.polar - a.polar);
  const zoom = Math.abs(Math.log(b.dist / a.dist));
  return Math.min(2.2, 0.9 + 0.35 * move + 0.3 * turn + 0.22 * zoom);
}

/* ---------- Walking in the street view ---------- */

/** Is a point (x, z) inside a polygon? */
function inside(poly: [number, number][], x: number, z: number) {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i];
    const [xj, zj] = poly[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) hit = !hit;
  }
  return hit;
}

export const WALK_LIMIT = 420;

/** Can someone stand at (x, z)? Not inside the building, the letters or a campus building, and not too far out. */
export function canStand(x: number, z: number) {
  if (Math.abs(x) > WALK_LIMIT || Math.abs(z) > WALK_LIMIT) return false;
  if (Math.abs(x) < L / 2 + 1.2 && Math.abs(z) < D / 2 + 1.2) return false;
  if (onLetters(x, z)) return false;
  for (const b of CAMPUS_BLOCKS) if (inside(b.outline, x, z)) return false;
  return true;
}
