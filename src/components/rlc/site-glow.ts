/*
 * Points of light for the night, in one draw call: the halos of the street lamps, the spots at
 * the EPFL letters, and the lights of the towns across the lake (Évian, Thonon and the villages
 * along the French shore) and along ours. Additive, HDR (above 1, for the bloom), and dimmed
 * with distance rather than shrunk, so far lights stay crisp points.
 */
import * as THREE from "three";
import { random, uTime, type Ctx, type Frame } from "./core";

export const GlowKind = {
  /** A street lamp's head: appears when the lamp is built */
  Lamp: 0,
  /** A distant light: twinkles a little */
  Town: 1,
  /** A spot light at the letters */
  Spot: 2,
} as const;
export type GlowKind = (typeof GlowKind)[keyof typeof GlowKind];

export class Glows {
  private pos: number[] = [];
  private col: number[] = [];
  private info: number[] = [];
  private rnd = random(99);

  /** size: the halo's diameter in metres; minPx: its smallest size on screen */
  add(x: number, y: number, z: number, color: THREE.Color, size: number, start: number, kind: GlowKind, minPx = 2.5) {
    this.pos.push(x, y, z);
    this.col.push(color.r, color.g, color.b);
    this.info.push(size, start, kind + Math.min(minPx, 9.9) / 10, this.rnd());
  }

  get count() {
    return this.pos.length / 3;
  }

  build(ctx: Ctx) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3));
    geo.setAttribute("aCol", new THREE.Float32BufferAttribute(this.col, 3));
    geo.setAttribute("aInfo", new THREE.Float32BufferAttribute(this.info, 4));
    const uniforms = {
      uScale: { value: 800 },
      uNight: { value: 0 },
      uClock: { value: 0 },
      uTime,
    };
    const mat = new THREE.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        uniform float uScale;
        uniform float uNight;
        uniform float uClock;
        uniform float uTime;
        attribute vec3 aCol;
        attribute vec4 aInfo; // size (m), start (s), kind + minPx / 10, seed
        varying vec3 vCol;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.);
          gl_Position = projectionMatrix * mv;
          float kind = floor(aInfo.z);
          float minPx = fract(aInfo.z) * 10.;
          float px = aInfo.x * uScale / max(-mv.z, .1);
          float on = smoothstep(aInfo.y, aInfo.y + .35, uTime);
          float tw = kind == 1. ? .72 + .28 * sin(uClock * (1.1 + aInfo.w * 2.3) + aInfo.w * 40.) : 1.;
          // Too small to see: keep a minimum size and dim it instead, so the light fades with distance
          float energy = clamp(px / minPx, 0., 1.);
          float haze = exp(-length(mv.xyz) / 9000.);
          vCol = aCol * uNight * on * tw * mix(energy * energy, energy, .5) * haze;
          gl_PointSize = clamp(px, minPx, 90.);
          if (dot(vCol, vec3(1.)) < .002) gl_Position = vec4(2., 2., 2., 1.);
        }`,
      fragmentShader: /* glsl */ `
        varying vec3 vCol;
        void main() {
          vec2 c = gl_PointCoord * 2. - 1.;
          float d2 = dot(c, c);
          if (d2 > 1.) discard;
          float core = exp(-d2 * 16.);
          float halo = exp(-d2 * 4.) * .3 * (1. - d2);
          gl_FragColor = vec4(vCol * (core + halo), 1.);
        }`,
    });
    const points = new THREE.Points(geo, mat);
    points.frustumCulled = false;
    points.renderOrder = 3;
    points.name = "glows";
    const size = new THREE.Vector2();
    return {
      object: points,
      applyLook(night: number) {
        uniforms.uNight.value = night;
        points.visible = night > 0.01;
      },
      update(f: Frame) {
        ctx.renderer.getDrawingBufferSize(size);
        uniforms.uScale.value = size.y / (2 * Math.tan(THREE.MathUtils.degToRad(f.camera.fov) / 2));
        uniforms.uClock.value = f.clock;
      },
    };
  }
}
