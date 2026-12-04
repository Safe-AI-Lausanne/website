/*
 * How a frame is drawn:
 *
 *   scene      → an HDR target (half float, multisampled for anti-aliasing, with a depth texture)
 *   GTAO       ambient occlusion from that depth (normals rebuilt from depth, so it follows the
 *              construction shaders exactly), at half resolution, only round the campus
 *   bloom      the glow of HDR light (post-bloom.ts)
 *   output     one full-screen pass: AO × scene + bloom, white balance, tone mapping
 *              (renderer.toneMapping), saturation, vignette, sRGB, dither
 *
 * No intermediate full-size copies: a frame costs the scene, two half-size AO passes, the small
 * bloom chain and one output pass. The depth is only resolved out of the multisampled target
 * when the AO reads it.
 *
 * warm() compiles every pass's shader without blocking the page, so none compiles mid-animation
 * (the AO only starts once the building stands).
 */
import * as THREE from "three";
import { GTAOPass } from "three/addons/postprocessing/GTAOPass.js";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";
import { Bloom } from "./post-bloom";

/** Grading and effect amounts, set by the atmosphere from the day/night look */
export interface PostLook {
  /** 0..1 ambient occlusion */
  ao: number;
  bloom: number;
  threshold: number;
  knee: number;
  /** White balance (multiplies linear light before tone mapping) */
  gain: THREE.Color;
  saturation: number;
  /** S-curve amount in display space */
  contrast: number;
  vignette: number;
}

/** high: with AO; medium: without; low: without, and a smaller bloom and fewer AA samples */
export type Tier = "high" | "medium" | "low";

/** AO taps per pixel, and the denoiser's: 12/8 looks like 16/16 once denoised, for two thirds of the cost */
const AO_SAMPLES = 12;
const AO_DENOISE_SAMPLES = 8;

const OUTPUT_VERTEX = /* glsl */ `
  precision highp float;
  uniform mat4 modelViewMatrix;
  uniform mat4 projectionMatrix;
  attribute vec3 position;
  attribute vec2 uv;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1. );
  }`;

const OUTPUT_FRAGMENT = /* glsl */ `
  precision highp float;
  uniform sampler2D tDiffuse;
  uniform sampler2D tBloom;
  uniform sampler2D tAO;
  uniform float uAO;
  uniform float uBloom;
  uniform vec3 uGain;
  uniform float uSaturation;
  uniform float uContrast;
  uniform float uVignette;
  uniform int uDebug;
  #include <tonemapping_pars_fragment>
  #include <colorspace_pars_fragment>
  varying vec2 vUv;
  void main() {
    vec4 c = texture2D( tDiffuse, vUv );
    c.rgb *= mix( 1., texture2D( tAO, vUv ).r, uAO );
    c.rgb += texture2D( tBloom, vUv ).rgb * uBloom;
    c.rgb *= uGain;
    #ifdef LINEAR_TONE_MAPPING
      c.rgb = LinearToneMapping( c.rgb );
    #elif defined( REINHARD_TONE_MAPPING )
      c.rgb = ReinhardToneMapping( c.rgb );
    #elif defined( CINEON_TONE_MAPPING )
      c.rgb = CineonToneMapping( c.rgb );
    #elif defined( ACES_FILMIC_TONE_MAPPING )
      c.rgb = ACESFilmicToneMapping( c.rgb );
    #elif defined( AGX_TONE_MAPPING )
      c.rgb = AgXToneMapping( c.rgb );
    #elif defined( NEUTRAL_TONE_MAPPING )
      c.rgb = NeutralToneMapping( c.rgb );
    #elif defined( CUSTOM_TONE_MAPPING )
      c.rgb = CustomToneMapping( c.rgb );
    #endif
    float l = dot( c.rgb, vec3( .2126, .7152, .0722 ) );
    c.rgb = clamp( mix( vec3( l ), c.rgb, uSaturation ), 0., 1. );
    vec2 q = vUv - .5;
    c.rgb *= 1. - uVignette * dot( q, q );
    #ifdef SRGB_TRANSFER
      c = sRGBTransferOETF( c );
    #endif
    c.rgb = mix( c.rgb, c.rgb * c.rgb * ( 3. - 2. * c.rgb ), uContrast );
    // Dither, so the sky gradients do not band
    c.rgb += ( fract( sin( dot( gl_FragCoord.xy, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ) - .5 ) / 255.;
    if ( uDebug == 1 ) c.rgb = vec3( mix( 1., texture2D( tAO, vUv ).r, uAO ) );
    if ( uDebug == 2 ) c.rgb = sqrt( texture2D( tBloom, vUv ).rgb );
    gl_FragColor = vec4( c.rgb, 1. );
  }`;

const TONE_DEFINES: Partial<Record<THREE.ToneMapping, string>> = {
  [THREE.LinearToneMapping]: "LINEAR_TONE_MAPPING",
  [THREE.ReinhardToneMapping]: "REINHARD_TONE_MAPPING",
  [THREE.CineonToneMapping]: "CINEON_TONE_MAPPING",
  [THREE.ACESFilmicToneMapping]: "ACES_FILMIC_TONE_MAPPING",
  [THREE.AgXToneMapping]: "AGX_TONE_MAPPING",
  [THREE.NeutralToneMapping]: "NEUTRAL_TONE_MAPPING",
  [THREE.CustomToneMapping]: "CUSTOM_TONE_MAPPING",
};

type TimerExt = { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number };

/** GPU time of a frame, where the browser allows it (EXT_disjoint_timer_query_webgl2) */
function gpuTimer(renderer: THREE.WebGLRenderer) {
  const gl = renderer.getContext() as WebGL2RenderingContext;
  const ext = gl.getExtension("EXT_disjoint_timer_query_webgl2") as TimerExt | null;
  const pending: WebGLQuery[] = [];
  let active: WebGLQuery | null = null;
  let ms = -1;
  return {
    get ms() {
      return ms;
    },
    begin() {
      if (!ext || active || pending.length > 2) return;
      active = gl.createQuery();
      if (active) gl.beginQuery(ext.TIME_ELAPSED_EXT, active);
    },
    end() {
      if (!ext || !active) return;
      gl.endQuery(ext.TIME_ELAPSED_EXT);
      pending.push(active);
      active = null;
      while (pending.length && gl.getQueryParameter(pending[0], gl.QUERY_RESULT_AVAILABLE)) {
        const q = pending.shift()!;
        const t = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6;
        if (!gl.getParameter(ext.GPU_DISJOINT_EXT)) ms = ms < 0 ? t : ms * 0.92 + t * 0.08;
        gl.deleteQuery(q);
      }
    },
    /** Forget the average (after the frame changed size or quality) */
    reset() {
      ms = ext ? -1 : ms;
    },
  };
}

export function createPost(renderer: THREE.WebGLRenderer, scene: THREE.Scene, coarse: boolean) {
  const depthTexture = new THREE.DepthTexture(1, 1, THREE.UnsignedIntType);
  const target = new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType,
    samples: 4,
    depthTexture,
    generateMipmaps: false,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
  });
  target.texture.name = "scene-hdr";

  // AO: half size, only where it matters (the campus, not the mountains and the sky)
  const gtao = new GTAOPass(scene, new THREE.PerspectiveCamera(), 2, 2, { depthTexture });
  gtao.output = GTAOPass.OUTPUT.Off;
  gtao.updateGtaoMaterial({
    radius: 4,
    thickness: 6,
    distanceExponent: 1.6,
    distanceFallOff: 1,
    scale: 1.5,
    samples: AO_SAMPLES,
  });
  gtao.updatePdMaterial({
    lumaPhi: 10,
    depthPhi: 2,
    normalPhi: 3,
    radius: 8,
    rings: 2,
    samples: AO_DENOISE_SAMPLES,
  });
  gtao.setSceneClipBox(new THREE.Box3(new THREE.Vector3(-320, -5, -320), new THREE.Vector3(320, 70, 320)));
  // ...and only out to a little beyond what the camera looks at: grazing far ground only gives noise
  const m = gtao.gtaoMaterial;
  m.uniforms.uAOFar = { value: 700 };
  m.fragmentShader = m.fragmentShader
    .replace("uniform float scale;", "uniform float scale;\nuniform float uAOFar;")
    .replace(
      "vec3 viewPos = getViewPosition(vUv, depth);",
      "vec3 viewPos = getViewPosition(vUv, depth);\nif (-viewPos.z > uAOFar) { discard; return; }",
    )
    .replace("ao = pow(ao, scale);", "ao = mix(pow(ao, scale), 1., smoothstep(uAOFar * .6, uAOFar, -viewPos.z));");
  m.needsUpdate = true;
  const white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
  white.needsUpdate = true;

  const bloom = new Bloom(coarse ? 5 : 6, coarse ? 4 : 2);

  const uniforms = {
    tDiffuse: { value: target.texture as THREE.Texture },
    tBloom: { value: bloom.texture },
    tAO: { value: white as THREE.Texture },
    toneMappingExposure: { value: 1 },
    uAO: { value: 0 },
    uBloom: { value: 0 },
    uGain: { value: new THREE.Color(1, 1, 1) },
    uSaturation: { value: 1 },
    uContrast: { value: 0 },
    uVignette: { value: 0 },
    uDebug: { value: 0 },
  };
  const outputMat = new THREE.RawShaderMaterial({
    name: "rlc-output",
    uniforms,
    vertexShader: OUTPUT_VERTEX,
    fragmentShader: OUTPUT_FRAGMENT,
    depthTest: false,
    depthWrite: false,
  });
  const output = new FullScreenQuad(outputMat);
  let outputKey = "";
  /** Tone mapping and the output transfer are compiled in, as three's OutputPass does */
  function syncOutput() {
    const key = `${renderer.toneMapping}|${renderer.outputColorSpace}`;
    if (key === outputKey) return;
    outputKey = key;
    const defines: Record<string, string> = {};
    const tone = TONE_DEFINES[renderer.toneMapping];
    if (tone) defines[tone] = "";
    if (THREE.ColorManagement.getTransfer(renderer.outputColorSpace) === THREE.SRGBTransfer) defines.SRGB_TRANSFER = "";
    outputMat.defines = defines;
    outputMat.needsUpdate = true;
  }

  const timer = gpuTimer(renderer);
  const look: PostLook = {
    ao: 0,
    bloom: 0.2,
    threshold: 1.2,
    knee: 0.5,
    gain: new THREE.Color(1, 1, 1),
    saturation: 1,
    contrast: 0,
    vignette: 0,
  };
  let tier: Tier = coarse ? "medium" : "high";
  /** For tests: switch effects off */
  const flags = { ao: true, bloom: true };
  let width = 1;
  let height = 1;
  /** AO fades in once the building stands (0..1), times look.ao */
  let aoFade = 0;

  function applySize() {
    // Small pixels (a high pixel ratio) need fewer samples; so does the lowest tier
    const samples = tier === "low" || coarse || renderer.getPixelRatio() >= 1.75 ? 2 : 4;
    if (target.samples !== samples) {
      target.samples = samples;
      target.dispose();
    }
    target.setSize(width, height);
    gtao.setSize(Math.max(1, Math.round(width / 2)), Math.max(1, Math.round(height / 2)));
    bloom.divisor = coarse || tier === "low" ? 4 : 2;
    bloom.setSize(width, height);
    timer.reset();
  }

  return {
    look,
    flags,
    /** The HDR target the scene is drawn into (for compiling the scene's shaders against it) */
    target,
    get tier() {
      return tier;
    },
    /** GPU time of a frame (ms, averaged), or -1 where the browser does not tell */
    get gpuMs() {
      return timer.ms;
    },
    get aoActive() {
      return tier === "high" && aoFade * look.ao > 0.001;
    },
    setTier(t: Tier) {
      tier = t;
      applySize();
    },
    /** Size of the drawing buffer, in pixels */
    setSize(w: number, h: number) {
      width = Math.max(1, Math.round(w));
      height = Math.max(1, Math.round(h));
      applySize();
    },
    /** AO reach and the distance it fades out at, in metres */
    setAORadius(r: number, far: number) {
      gtao.updateGtaoMaterial({ radius: r, thickness: r * 1.5 });
      m.uniforms.uAOFar.value = far;
    },
    setAOFade(k: number) {
      aoFade = k;
    },
    /** For tests: 0 the picture, 1 the AO, 2 the bloom */
    debug(view: number) {
      uniforms.uDebug.value = view;
    },
    /**
     * Compiles the passes' shaders without blocking (KHR_parallel_shader_compile), each for the
     * target it draws into, as render() will use them.
     */
    warm(camera: THREE.Camera) {
      syncOutput();
      // The same attributes as FullScreenQuad's triangle (no normals), so the programs match
      const quad = new THREE.BufferGeometry();
      quad.setAttribute("position", new THREE.Float32BufferAttribute([-1, 3, 0, -1, -1, 0, 3, -1, 0], 3));
      quad.setAttribute("uv", new THREE.Float32BufferAttribute([0, 2, 0, 0, 2, 0], 2));
      const into = (materials: THREE.Material[]) => {
        const s = new THREE.Scene();
        for (const mat of materials) s.add(new THREE.Mesh(quad, mat));
        return s;
      };
      const prev = renderer.getRenderTarget();
      renderer.setRenderTarget(bloom.levels[0]);
      const passes = renderer.compileAsync(into([gtao.gtaoMaterial, gtao.pdMaterial, ...bloom.materials]), camera);
      renderer.setRenderTarget(null);
      const out = renderer.compileAsync(into([outputMat]), camera);
      renderer.setRenderTarget(prev);
      return Promise.all([passes, out]).then(() => quad.dispose());
    },
    render(camera: THREE.PerspectiveCamera) {
      timer.begin();
      const ao = tier === "high" && flags.ao ? aoFade * look.ao : 0;
      // The multisampled depth is resolved (copied out) only for the AO
      target.resolveDepthBuffer = ao > 0.001;
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);

      if (ao > 0.001) {
        gtao.camera = camera;
        gtao.render(renderer, target, target, 0, false);
      }
      const u = uniforms;
      u.tAO.value = ao > 0.001 ? gtao.gtaoMap : white;
      u.uAO.value = ao;

      if (look.bloom > 0 && flags.bloom) {
        bloom.threshold = look.threshold;
        bloom.knee = look.knee;
        bloom.render(renderer, target.texture, width, height);
      }
      u.tBloom.value = bloom.texture;
      u.uBloom.value = look.bloom;
      u.uGain.value.copy(look.gain);
      u.uSaturation.value = look.saturation;
      u.uContrast.value = look.contrast;
      u.uVignette.value = look.vignette;
      u.toneMappingExposure.value = renderer.toneMappingExposure;
      syncOutput();
      renderer.setRenderTarget(null);
      output.render(renderer);
      timer.end();
    },
    dispose() {
      target.dispose();
      depthTexture.dispose();
      gtao.dispose();
      white.dispose();
      bloom.dispose();
      outputMat.dispose();
      output.dispose();
    },
  };
}

export type Post = ReturnType<typeof createPost>;
