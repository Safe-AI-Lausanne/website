/*
 * Lake Geneva: the water from our shore out to the mountains across the lake, with moving
 * ripples (a normal map computed here, sampled at three scales), Fresnel reflection of the sky,
 * a sun (or moon) glitter path, turquoise in the shallows and deep blue further out.
 *
 * Also the shore (rip-rap rocks at the water's edge), and at night the lights of the towns:
 * Évian, Thonon and the villages along the French shore at the foot of the mountains, Lausanne
 * and Morges along ours, with their long broken reflections on the water.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { mixColor, random, type Ctx, type Frame } from "./core";
import { GlowKind, type Glows } from "./site-glow";
import { SHORE_GLSL, shoreZ, WATER_Y, type Layout } from "./site-layout";
import { mountainHeight, R0 } from "./site-mountains";

const FAR = 7000;

/** A tileable ripple normal map: a sum of waves with whole wave numbers, so it wraps */
function rippleTexture(N = 256) {
  const rnd = random(17);
  const waves: [number, number, number, number][] = [];
  while (waves.length < 30) {
    const kx = Math.round((rnd() * 2 - 1) * 13);
    const ky = Math.round((rnd() * 2 - 0.6) * 9); // mostly from one side: a breeze off the lake
    const k2 = kx * kx + ky * ky;
    if (k2 < 2) continue;
    waves.push([kx, ky, 1 / k2 ** 0.85, rnd() * Math.PI * 2]);
  }
  const data = new Uint8Array(N * N * 4);
  const tau = (Math.PI * 2) / N;
  let max = 0;
  const dx = new Float32Array(N * N);
  const dy = new Float32Array(N * N);
  // cos(a + b) = cos a cos b - sin a sin b: one table per wave along x and along y
  const W = waves.length;
  const cx = new Float64Array(W * N);
  const sx_ = new Float64Array(W * N);
  const cy = new Float64Array(W * N);
  const sy_ = new Float64Array(W * N);
  waves.forEach(([kx, ky, , ph], w) => {
    for (let i = 0; i < N; i++) {
      cx[w * N + i] = Math.cos(tau * kx * i + ph);
      sx_[w * N + i] = Math.sin(tau * kx * i + ph);
      cy[w * N + i] = Math.cos(tau * ky * i);
      sy_[w * N + i] = Math.sin(tau * ky * i);
    }
  });
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      let sx = 0;
      let sy = 0;
      for (let w = 0; w < W; w++) {
        const [kx, ky, amp] = waves[w];
        const c = (cx[w * N + x] * cy[w * N + y] - sx_[w * N + x] * sy_[w * N + y]) * amp;
        sx += c * kx;
        sy += c * ky;
      }
      dx[y * N + x] = sx;
      dy[y * N + x] = sy;
      max = Math.max(max, Math.abs(sx), Math.abs(sy));
    }
  for (let i = 0; i < N * N; i++) {
    const nx = (-dx[i] / max) * 0.8;
    const ny = (-dy[i] / max) * 0.8;
    const nz = Math.sqrt(Math.max(0.05, 1 - nx * nx - ny * ny));
    data[i * 4] = (nx * 0.5 + 0.5) * 255;
    data[i * 4 + 1] = (ny * 0.5 + 0.5) * 255;
    data[i * 4 + 2] = (nz * 0.5 + 0.5) * 255;
    data[i * 4 + 3] = 255;
  }
  const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

/** A light on the far shore, with or without a reflection */
interface Light {
  p: THREE.Vector3;
  c: THREE.Color;
  /** where its reflection starts on the water, if it has one */
  w?: THREE.Vector2;
}

function townLights(coarse: boolean) {
  const rnd = random(23);
  const gauss = () => (rnd() + rnd() + rnd() - 1.5) / 1.5;
  const lights: Light[] = [];
  const sodium = new THREE.Color("#ffad55");
  const led = new THREE.Color("#fff1dc");
  const k = coarse ? 0.55 : 1;
  const pick = (warm: number, s: number) =>
    (rnd() < warm ? sodium : led).clone().multiplyScalar(s * (0.45 + rnd() * 0.5));
  // The French shore: [azimuth, spread (rad), count, how far up the slope (m)]
  const towns: [number, number, number, number][] = [
    [-2.62, 0.02, 14, 60], // Saint-Gingolph
    [-2.4, 0.015, 10, 50], // Meillerie
    [-2.26, 0.022, 16, 120], // Lugrin
    [-2.06, 0.05, 80, 260], // Évian-les-Bains
    [-1.93, 0.04, 40, 160], // Amphion, Publier
    [-1.73, 0.075, 130, 320], // Thonon-les-Bains
    [-1.47, 0.04, 30, 120], // Sciez, Excenevex
    [-1.27, 0.02, 16, 40], // Yvoire
    [-1.12, 0.03, 18, 80], // Nernier, Messery
  ];
  for (const [a0, spread, count, up] of towns)
    for (let i = 0; i < count * k; i++) {
      const a = a0 + gauss() * spread;
      const onShore = rnd() < 0.45;
      const r = R0 + (onShore ? 14 + rnd() * 16 : 30 + rnd() ** 1.6 * up * 1.6);
      const y = Math.max(mountainHeight(a, r), 0) + 2 + rnd() * 6;
      lights.push({
        p: new THREE.Vector3(r * Math.cos(a), y, r * Math.sin(a)),
        c: pick(0.6, 1.7),
        w: onShore && rnd() < 0.35 ? new THREE.Vector2((R0 - 6) * Math.cos(a), (R0 - 6) * Math.sin(a)) : undefined,
      });
    }
  // The coast road along the French shore: a string of small lights
  for (let a = -2.75; a < -1.02; a += coarse ? 0.009 : 0.0045) {
    const r = R0 + 20 + 6 * Math.sin(a * 40);
    lights.push({
      p: new THREE.Vector3(r * Math.cos(a), Math.max(mountainHeight(a, r), 0) + 3, r * Math.sin(a)),
      c: sodium.clone().multiplyScalar(0.55 + rnd() * 0.3),
    });
  }
  // Villages up the slopes
  for (let i = 0; i < 90 * k; i++) {
    const a = -2.7 + rnd() * 1.7;
    const r = R0 + 180 + rnd() * 700;
    const h = mountainHeight(a, r);
    if (h > 120 || h < 5) continue;
    lights.push({ p: new THREE.Vector3(r * Math.cos(a), h + 3, r * Math.sin(a)), c: pick(0.7, 0.9) });
  }
  // Our shore: Lausanne to the east (on its hill), Morges to the west
  const city = (x0: number, x1: number, n: number, depth: number, s: number) => {
    for (let i = 0; i < n * k; i++) {
      const x = x0 + rnd() * (x1 - x0);
      const sz = shoreZ(x);
      const back = rnd() ** 1.4 * depth;
      const z = sz + 12 + back;
      lights.push({
        p: new THREE.Vector3(x, 3 + back * 0.04 + rnd() * 4, z),
        c: pick(0.5, s),
        w: back < 40 && rnd() < 0.5 ? new THREE.Vector2(x, sz - 6) : undefined,
      });
    }
  };
  city(-2150, -1250, 260, 900, 1.5); // Lausanne, Ouchy
  city(-1250, -900, 40, 300, 1.2); // Vidy
  city(1500, 2150, 90, 400, 1.3); // Morges
  return lights;
}

export function createLake(ctx: Ctx, lay: Layout, glows: Glows) {
  const group = new THREE.Group();
  group.name = "lake";

  /* The water */
  const shape = new THREE.Shape();
  shape.moveTo(-FAR, -(shoreZ(-FAR) + 6));
  for (let x = -FAR; x <= FAR; x += 20) shape.lineTo(x, -(shoreZ(x) + 6));
  shape.lineTo(FAR, FAR);
  shape.lineTo(-FAR, FAR);
  const geo = new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2); // shape y → scene -z
  const ripples = ctx.keep(rippleTexture());
  const uniforms = {
    ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
    uRipples: { value: ripples },
    uClock: { value: 0 },
    uSunDir: { value: new THREE.Vector3(0.5, 0.5, -0.5).normalize() },
    uSunCol: { value: new THREE.Color(1, 1, 1) },
    uHorizon: { value: new THREE.Color() },
    uZenith: { value: new THREE.Color() },
    uShallow: { value: new THREE.Color() },
    uDeep: { value: new THREE.Color() },
    uNight: { value: 0 },
  };
  const waterMat = new THREE.ShaderMaterial({
    uniforms,
    fog: true,
    vertexShader: /* glsl */ `
      #include <common>
      #include <fog_pars_vertex>
      varying vec3 vW;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.);
        vW = w.xyz;
        vec4 mvPosition = viewMatrix * w;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      #include <common>
      #include <fog_pars_fragment>
      uniform sampler2D uRipples;
      uniform float uClock;
      uniform vec3 uSunDir;
      uniform vec3 uSunCol;
      uniform vec3 uHorizon;
      uniform vec3 uZenith;
      uniform vec3 uShallow;
      uniform vec3 uDeep;
      uniform float uNight;
      varying vec3 vW;
      ${SHORE_GLSL}
      vec2 rip(vec2 uv) { return texture2D(uRipples, uv).xy * 2. - 1.; }
      void main() {
        vec2 p = vW.xz;
        vec3 V = normalize(cameraPosition - vW);
        float dist = length(cameraPosition - vW);
        // Ripples at three scales, drifting; they flatten out with distance (mipmaps)
        // (each scale turned a little, so the tiles do not line up)
        vec2 n = rip(mat2(.96, .28, -.28, .96) * p / 41. + uClock * vec2(.006, .011)) * .5
               + rip(mat2(.8, -.6, .6, .8) * p / 13.3 + uClock * vec2(-.017, .021)) * .35
               + rip(p / 4.1 + uClock * vec2(.03, -.045)) * .25 * (1. - smoothstep(30., 160., dist))
               + rip(mat2(.6, .8, -.8, .6) * p / 331. + uClock * vec2(.001, .002)) * .25;
        n *= 1. - .55 * smoothstep(300., 2500., dist);
        vec3 N = normalize(vec3(n.x * .3, 1., n.y * .3));
        float NV = max(dot(N, V), .02);
        float F = .02 + .98 * pow(clamp(1. - NV, 0., 1.), 5.);
        vec3 R = reflect(-V, N);
        R.y = abs(R.y);
        vec3 sky = mix(uHorizon, uZenith, smoothstep(.0, .55, R.y));
        // Turquoise in the shallows, deep blue out in the lake; foam at the water's edge
        float off = shoreZ(p.x) - p.y;
        vec3 body = mix(uShallow, uDeep, smoothstep(0., 360., off));
        body = mix(body, uShallow * 1.25, (1. - smoothstep(-3.5, 14., off)) * .5);
        vec3 col = mix(body, sky, F);
        float foam = (1. - smoothstep(-3.8, -1.6, off)) * (.55 + .45 * n.x);
        col = mix(col, vec3(.92, .95, .95) * (1. - .85 * uNight), clamp(foam, 0., 1.) * .5);
        // The glitter path of the sun (the moon at night), under it on the water. The light is taken
        // a little lower than it is, so its path falls on the lake rather than at our feet.
        vec3 Lg = normalize(vec3(uSunDir.x, mix(uSunDir.y, .2, mix(.55, .8, uNight)), uSunDir.z));
        vec3 H = normalize(Lg + V);
        float nh = max(H.y, 1e-3);
        float t2 = (1. - nh * nh) / (nh * nh);
        float m2 = mix(.012, .02, uNight);
        float D = exp(-t2 / m2) / (3.14159 * m2 * nh * nh * nh * nh);
        float FH = .02 + .98 * pow(clamp(1. - dot(H, V), 0., 1.), 5.);
        // sparkle: ripple facets that catch the light
        float spark = pow(max(dot(reflect(-Lg, N), V), 0.), 90.);
        float glit = D * FH * .2 / max(NV, .15) * (.35 + 2.2 * spark);
        col += uSunCol * min(glit, mix(6., 1.6, uNight)) * step(0., uSunDir.y);
        gl_FragColor = vec4(col, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  const water = new THREE.Mesh(geo, waterMat);
  water.position.y = WATER_Y;
  water.name = "water";
  group.add(water);

  /* Rocks along the shore, in stretches, at the water's edge */
  if (!ctx.coarse) {
    const rnd = random(61);
    const rocks: THREE.BufferGeometry[] = [];
    const base = new THREE.DodecahedronGeometry(1, 0);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const s = new THREE.Vector3();
    const v = new THREE.Vector3();
    const tones = ["#9c968b", "#b3ad9f", "#8a857c", "#c2bcae", "#a7a093"];
    for (let x = -780; x < 780; x += 0.9 + rnd() * 0.8) {
      if (Math.sin(x / 90 + 1.3) + Math.sin(x / 37) * 0.4 < -0.1) continue; // beaches between
      const sz = 0.35 + rnd() ** 2 * 0.8;
      const sOff = -1 + rnd() * 6;
      const z = shoreZ(x) + sOff;
      const y = lay.heightAt(x, z);
      m.compose(
        v.set(x, y + sz * 0.25, z),
        q.setFromEuler(e.set(rnd() * 3, rnd() * 3, rnd() * 3)),
        s.set(sz * (0.9 + rnd() * 0.5), sz * (0.55 + rnd() * 0.3), sz * (0.9 + rnd() * 0.4)),
      );
      const g = base.clone().applyMatrix4(m);
      const c = new THREE.Color(tones[Math.floor(rnd() * tones.length)]);
      const n = g.getAttribute("position").count;
      const cols = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) cols.set([c.r, c.g, c.b], i * 3);
      g.setAttribute("color", new THREE.BufferAttribute(cols, 3));
      g.deleteAttribute("uv");
      rocks.push(g);
    }
    if (rocks.length) {
      const mesh = new THREE.Mesh(
        mergeGeometries(rocks)!,
        new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true }),
      );
      mesh.receiveShadow = true;
      mesh.name = "shore rocks";
      group.add(mesh);
    }
    base.dispose();
  }

  /* Lights across the lake and along the shore, and their reflections */
  const lights = townLights(ctx.coarse);
  for (const l of lights) glows.add(l.p.x, l.p.y, l.p.z, l.c, 2.6, -1, GlowKind.Town, 1.5);
  const refl = lights.filter((l) => l.w);
  const streakGeo = new THREE.InstancedBufferGeometry();
  streakGeo.setAttribute("corner", new THREE.Float32BufferAttribute([-0.5, 0, 0.5, 0, -0.5, 1, 0.5, 1], 2));
  streakGeo.setIndex([0, 1, 2, 2, 1, 3]);
  const rs = random(8);
  streakGeo.setAttribute(
    "aPos",
    new THREE.InstancedBufferAttribute(new Float32Array(refl.flatMap((l) => [l.w!.x, WATER_Y, l.w!.y])), 3),
  );
  streakGeo.setAttribute(
    "aCol",
    new THREE.InstancedBufferAttribute(new Float32Array(refl.flatMap((l) => [l.c.r, l.c.g, l.c.b])), 3),
  );
  streakGeo.setAttribute(
    "aDim",
    new THREE.InstancedBufferAttribute(
      new Float32Array(refl.flatMap(() => [300 + rs() * 600, 3.5 + rs() * 4, rs()])),
      3,
    ),
  );
  streakGeo.instanceCount = refl.length;
  const streakUniforms = { uClock: { value: 0 }, uNight: { value: 0 } };
  const streakMat = new THREE.ShaderMaterial({
    uniforms: streakUniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute vec2 corner;
      attribute vec3 aPos;
      attribute vec3 aCol;
      attribute vec3 aDim; // length, width, seed
      varying vec2 vC;
      varying vec3 vCol;
      varying float vSeed;
      varying float vLen;
      void main() {
        vec2 toCam = cameraPosition.xz - aPos.xz;
        float d = length(toCam);
        toCam /= max(d, 1.);
        vec2 side = vec2(-toCam.y, toCam.x);
        float len = min(aDim.x, d * .75);
        vec2 xz = aPos.xz + toCam * corner.y * len + side * corner.x * aDim.y * (1. + corner.y * 1.4);
        vec4 mv = viewMatrix * vec4(xz.x, aPos.y + .35, xz.y, 1.);
        gl_Position = projectionMatrix * mv;
        vC = corner;
        vCol = aCol * exp(-d / 9000.);
        vSeed = aDim.z;
        vLen = len;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uClock;
      uniform float uNight;
      varying vec2 vC;
      varying vec3 vCol;
      varying float vSeed;
      varying float vLen;
      void main() {
        float across = vC.x * 2.;
        float a = exp(-across * across * 5.) * pow(clamp(1. - vC.y, 0., 1.), 1.8);
        float rip = sin(vC.y * vLen * .23 + uClock * 1.7 + vSeed * 30.) * sin(vC.y * vLen * .083 - uClock * .8 + vSeed * 11.);
        a *= .25 + .75 * smoothstep(-.2, .75, rip);
        gl_FragColor = vec4(vCol * a * uNight * .3, 1.);
      }`,
  });
  const streaks = new THREE.Mesh(streakGeo, streakMat);
  streaks.frustumCulled = false;
  streaks.renderOrder = 2;
  streaks.name = "reflections";
  group.add(streaks);

  /* Sun or moon: read from the scene's shadow-casting light */
  let sun: THREE.DirectionalLight | null = null;
  const c = new THREE.Color();
  let night = 0;
  return {
    object: group,
    applyLook(k: number) {
      night = k;
      uniforms.uNight.value = k;
      streakUniforms.uNight.value = k;
      streaks.visible = k > 0.01;
      uniforms.uShallow.value.copy(mixColor("#3fa5a3", "#0b1a1f", k, c));
      uniforms.uDeep.value.copy(mixColor("#1f5b86", "#04080e", k, c));
      uniforms.uZenith.value.copy(mixColor("#6f9cc8", "#0a0f1a", k, c));
    },
    update(f: Frame) {
      uniforms.uClock.value = f.clock;
      streakUniforms.uClock.value = f.clock;
      const fog = ctx.scene.fog as THREE.Fog | null;
      uniforms.uHorizon.value.copy(fog ? fog.color : mixColor("#e9eef2", "#15171c", night, c));
      if (!sun)
        ctx.scene.traverse((o) => {
          if (!sun && (o as THREE.DirectionalLight).isDirectionalLight && o.castShadow)
            sun = o as THREE.DirectionalLight;
        });
      if (sun) {
        const s = sun as THREE.DirectionalLight;
        uniforms.uSunDir.value.subVectors(s.position, s.target.position).normalize();
        uniforms.uSunCol.value.copy(s.color).multiplyScalar(s.intensity * (1 + 1.2 * night) * 0.5);
      }
    },
  };
}
