/*
 * The landscape round the Rolex Learning Center: the ground (lawns, meadows, paving, the roads
 * and paths of the campus, lawn mounds), the red path to the north arch and the setting-out
 * lines of the construction, street lamps, the red EPFL letters, trees, people and cyclists,
 * Lake Geneva with the lights of the French shore, and the mountains round it all.
 *
 *   site-layout.ts     the shore, the ways, the placement mask, the ground height
 *   site-ground.ts     the ground mesh and its painted textures (with the night light pools)
 *   site-lamps.ts      street lamps
 *   site-letters.ts    the EPFL letters
 *   site-trees.ts      trees and shrubs
 *   site-people.ts     walkers and cyclists
 *   site-lake.ts       the lake, the shore rocks, the town lights and their reflections
 *   site-mountains.ts  the Alps, the Jura and the hills, with aerial haze
 *   site-glow.ts       night halos of the lamps and towns, in one draw call
 */
import * as THREE from "three";
import { animate, Builder, mixColor, smooth, T, uDraw, uPulse, type Ctx, type Frame, type Part } from "./core";
import { EPFL_LETTERS } from "./landmarks";
import { D, L, PATIOS, patioPoint } from "./plan";
import { Glows } from "./site-glow";
import { createGround } from "./site-ground";
import { createLake } from "./site-lake";
import { createLamps, lampPools, placeLamps } from "./site-lamps";
import { createLayout, RED_PATH } from "./site-layout";
import { createLetters, letterPools } from "./site-letters";
import { createMountains } from "./site-mountains";
import { createPeople } from "./site-people";
import { createTrees } from "./site-trees";

export function createSite(ctx: Ctx): Part {
  const group = new THREE.Group();
  group.name = "site";
  const up = new THREE.Vector3(0, 1, 0);

  const lay = createLayout();
  const lamps = placeLamps(lay, ctx.coarse);
  const glows = new Glows();

  const ground = createGround(ctx, lay, [...lampPools(lamps), ...letterPools()]);
  const lake = createLake(ctx, lay, glows);
  const mountains = createMountains(ctx);
  const lampPart = createLamps(ctx, lamps, glows);
  const letters = createLetters(ctx, glows, lay.heightAt(EPFL_LETTERS.x, EPFL_LETTERS.z));
  const trees = createTrees(ctx, lay, lamps);
  const people = createPeople(ctx, lay);
  group.add(ground.mesh, lake.object, mountains.object, lampPart.object, letters.object, trees.object, people.object);

  /* The red path itself: it draws in, with a pulse running along it */
  let redPath: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  {
    const pts = RED_PATH;
    const b = new Builder({ aT: 1 });
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i];
      const p1 = pts[i + 1];
      const side = new THREE.Vector3().subVectors(p1, p0).cross(up).normalize().multiplyScalar(0.55);
      const quad = [
        [p0.clone().sub(side), i],
        [p0.clone().add(side), i],
        [p1.clone().sub(side), i + 1],
        [p0.clone().add(side), i],
        [p1.clone().add(side), i + 1],
        [p1.clone().sub(side), i + 1],
      ] as const;
      for (const [p, t] of quad) b.vertex(p.setY(0.07), up, { aT: [t / (pts.length - 1)] });
    }
    const mat = animate(new THREE.MeshBasicMaterial({ color: "#ed1d24", transparent: true }), "draw");
    redPath = new THREE.Mesh(b.geometry(), mat);
    redPath.renderOrder = 1;
    redPath.name = "red path";
    group.add(redPath);
  }

  /* Setting out: string lines on the ground (red for the building, ink for the grid of axes) */
  const line = (pts: THREE.Vector3[]) => pts.flatMap((p, i) => (i ? [pts[i - 1], p] : []));
  const at = (x: number, z: number) => new THREE.Vector3(x, 0.09, z);
  const red = [
    ...line([at(-L / 2, D / 2), at(L / 2, D / 2), at(L / 2, -D / 2), at(-L / 2, -D / 2), at(-L / 2, D / 2)]),
    ...PATIOS.flatMap((p) =>
      line(
        Array.from({ length: 61 }, (_, i) => {
          const q = patioPoint(p, (i / 60) * Math.PI * 2);
          return at(q.x, q.y);
        }),
      ),
    ),
  ];
  const axes: THREE.Vector3[] = [];
  for (let i = 0; i <= 10; i += 2)
    axes.push(at(-L / 2 + (i * L) / 10, D / 2 + 34), at(-L / 2 + (i * L) / 10, -D / 2 - 34));
  for (let i = 0; i <= 8; i += 2)
    axes.push(at(-L / 2 - 34, -D / 2 + (i * D) / 8), at(L / 2 + 34, -D / 2 + (i * D) / 8));
  const redLineMat = new THREE.LineBasicMaterial({ color: "#ed1d24", transparent: true, depthWrite: false });
  const lineMat = new THREE.LineBasicMaterial({ transparent: true, depthWrite: false });
  const redLines = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(red), redLineMat);
  const axisLines = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(axes), lineMat);
  group.add(redLines, axisLines);

  /* Night halos: built last, once everything has added its lights */
  const glow = glows.build(ctx);
  group.add(glow.object);

  const c = new THREE.Color();
  let night = 0;
  return {
    object: group,
    applyLook(k) {
      night = k;
      ground.applyLook(k);
      lake.applyLook(k);
      mountains.applyLook(k);
      lampPart.applyLook(k);
      letters.applyLook(k);
      trees.applyLook(k);
      glow.applyLook(k);
      lineMat.color.copy(mixColor("#2a2a2a", "#e8e8e8", k, c));
    },
    update(f: Frame) {
      const still = f.build > 50 && ctx.reducedMotion;
      uDraw.value = still ? 1 : smooth(0.15, 2.3, f.build);
      uPulse.value = ctx.reducedMotion ? -1 : ((f.clock * 0.11) % 1.6) - 0.15;
      // Setting-out lines draw in, then fade back once the building stands on them
      const lineIn = smooth(0, 1.7, f.build);
      const lineFade = smooth(T.done - 1, T.done + 0.6, f.build);
      redLines.geometry.setDrawRange(0, Math.floor((red.length * lineIn) / 2) * 2);
      axisLines.geometry.setDrawRange(0, Math.floor((axes.length * smooth(0.3, 1.9, f.build)) / 2) * 2);
      redLineMat.opacity = 0.95 - 0.83 * lineFade;
      // The red path is a line drawn on the plan: seen from above it is fine, at eye level (the street
      // view) it would be a broad glowing band, so it fades out as the camera comes down to the ground
      const low = smooth(30, 8, f.camera.position.y);
      redPath.material.opacity = 1 - low;
      redPath.visible = low < 0.99;
      lineMat.opacity = (0.55 - 0.43 * lineFade) * (1 - night * 0.4);
      ground.update(f);
      lake.update(f);
      mountains.update(f);
      trees.update(f);
      people.update(f);
      glow.update(f);
    },
  };
}
