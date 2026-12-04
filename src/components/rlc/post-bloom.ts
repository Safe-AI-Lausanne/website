/*
 * Bloom: a cheap mip-chain glow (dual filter). Only light above the threshold blooms: by design
 * the lamps, lit windows, the moon and the AI lens are HDR emissive (above 1), lit surfaces are not.
 *
 *   prefilter  full-res HDR → level 0 (half or quarter size), soft threshold, anti-firefly average
 *   down       level i → level i+1, 5 taps
 *   up         level i+1 → added onto level i, 9-tap tent
 * Level 0 then holds the glow at every scale, for the output pass to add.
 */
import * as THREE from "three";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";

const VERTEX = /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 0., 1. ); }`;

const PREFILTER = /* glsl */ `
  uniform sampler2D tSrc;
  uniform vec2 uTexel;
  uniform vec3 uThreshold; // threshold, knee, clamp
  varying vec2 vUv;
  vec3 tap( vec2 o ) { return min( texture2D( tSrc, vUv + o * uTexel ).rgb, vec3( uThreshold.z ) ); }
  float w( vec3 c ) { return 1. / ( 1. + max( c.r, max( c.g, c.b ) ) ); }
  void main() {
    vec3 a = tap( vec2( -1., -1. ) );
    vec3 b = tap( vec2( 1., -1. ) );
    vec3 c = tap( vec2( -1., 1. ) );
    vec3 d = tap( vec2( 1., 1. ) );
    float wa = w( a ), wb = w( b ), wc = w( c ), wd = w( d );
    vec3 col = ( a * wa + b * wb + c * wc + d * wd ) / ( wa + wb + wc + wd );
    float br = max( col.r, max( col.g, col.b ) );
    float soft = clamp( br - uThreshold.x + uThreshold.y, 0., 2. * uThreshold.y );
    soft = soft * soft / ( 4. * uThreshold.y + 1e-4 );
    col *= max( soft, br - uThreshold.x ) / max( br, 1e-4 );
    gl_FragColor = vec4( col, 1. );
  }`;

const DOWN = /* glsl */ `
  uniform sampler2D tSrc;
  uniform vec2 uTexel;
  varying vec2 vUv;
  void main() {
    vec3 s = texture2D( tSrc, vUv ).rgb * 4.;
    s += texture2D( tSrc, vUv + vec2( -1., -1. ) * uTexel ).rgb;
    s += texture2D( tSrc, vUv + vec2( 1., -1. ) * uTexel ).rgb;
    s += texture2D( tSrc, vUv + vec2( -1., 1. ) * uTexel ).rgb;
    s += texture2D( tSrc, vUv + vec2( 1., 1. ) * uTexel ).rgb;
    gl_FragColor = vec4( s / 8., 1. );
  }`;

const UP = /* glsl */ `
  uniform sampler2D tSrc;
  uniform vec2 uTexel;
  uniform float uScatter;
  varying vec2 vUv;
  vec3 t( float x, float y ) { return texture2D( tSrc, vUv + vec2( x, y ) * uTexel ).rgb; }
  void main() {
    vec3 s = t( 0., 0. ) * 4.;
    s += ( t( -1., 0. ) + t( 1., 0. ) + t( 0., -1. ) + t( 0., 1. ) ) * 2.;
    s += t( -1., -1. ) + t( 1., -1. ) + t( -1., 1. ) + t( 1., 1. );
    gl_FragColor = vec4( s / 16. * uScatter, 1. );
  }`;

const material = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>, additive = false) =>
  new THREE.ShaderMaterial({
    uniforms: { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, ...uniforms },
    vertexShader: VERTEX,
    fragmentShader,
    depthTest: false,
    depthWrite: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NoBlending,
  });

export class Bloom {
  threshold = 1.2;
  knee = 0.5;
  /** How much each coarser level adds to the finer one (glow radius) */
  scatter = 0.85;
  readonly levels: THREE.WebGLRenderTarget[] = [];
  private pre = material(PREFILTER, { uThreshold: { value: new THREE.Vector3() } });
  private down = material(DOWN, {});
  private up = material(UP, { uScatter: { value: 1 } }, true);
  private quad = new FullScreenQuad();

  /**
   * @param count number of levels
   * @param divisor size of level 0 relative to the input (2 = half, 4 = quarter)
   */
  constructor(
    count: number,
    public divisor = 2,
  ) {
    for (let i = 0; i < count; i++) {
      const rt = new THREE.WebGLRenderTarget(1, 1, {
        type: THREE.HalfFloatType,
        depthBuffer: false,
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        generateMipmaps: false,
      });
      rt.texture.name = `bloom-${i}`;
      this.levels.push(rt);
    }
  }

  get texture() {
    return this.levels[0].texture;
  }

  /** The passes' materials (to compile them ahead) */
  get materials() {
    return [this.pre, this.down, this.up];
  }

  /** Size of the input, in pixels */
  setSize(width: number, height: number) {
    let w = Math.max(1, Math.round(width / this.divisor));
    let h = Math.max(1, Math.round(height / this.divisor));
    for (const rt of this.levels) {
      rt.setSize(w, h);
      w = Math.max(1, Math.round(w / 2));
      h = Math.max(1, Math.round(h / 2));
    }
  }

  /** Renders the glow of input (width x height pixels) into this.texture */
  render(renderer: THREE.WebGLRenderer, input: THREE.Texture, width: number, height: number) {
    const pass = (m: THREE.ShaderMaterial, src: THREE.Texture, w: number, h: number, dst: THREE.WebGLRenderTarget) => {
      m.uniforms.tSrc.value = src;
      m.uniforms.uTexel.value.set(1 / w, 1 / h);
      this.quad.material = m;
      renderer.setRenderTarget(dst);
      this.quad.render(renderer);
    };
    const autoClear = renderer.autoClear;
    renderer.autoClear = false; // the upsamples add onto what is there
    const L = this.levels;
    this.pre.uniforms.uThreshold.value.set(this.threshold, this.knee, 60);
    pass(this.pre, input, width, height, L[0]);
    for (let i = 1; i < L.length; i++) pass(this.down, L[i - 1].texture, L[i - 1].width, L[i - 1].height, L[i]);
    this.up.uniforms.uScatter.value = this.scatter;
    for (let i = L.length - 1; i > 0; i--) pass(this.up, L[i].texture, L[i].width, L[i].height, L[i - 1]);
    renderer.autoClear = autoClear;
  }

  dispose() {
    this.levels.forEach((l) => l.dispose());
    this.pre.dispose();
    this.down.dispose();
    this.up.dispose();
    this.quad.dispose();
  }
}
