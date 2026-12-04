/*
 * GLSL for the projection (neural.ts): the network as light on the building's own surfaces, and the
 * SAIL logo it writes in the sky. Everything moves on the GPU: the network draws itself (uBuild),
 * forward passes sweep through it (uClock), and each node's activation is a function of its
 * position, its layer and the pass, so no per-frame work happens in JS.
 *
 * Output is premultiplied: (colour × coverage, coverage × uOver). With uOver = 1 it composites
 * like paint (day, on the pale roof and against a bright sky); with uOver near 0 it adds light
 * (night, neon glow).
 */

/** Shared by every shader of the projection */
export const COMMON = /* glsl */ `
  uniform float uClock;   // seconds, for the forward passes and ripples
  uniform float uBuild;   // 0..1, how far the network has drawn itself on the building
  uniform float uNight;   // 0 day … 1 night
  uniform float uStatic;  // 1 with reduced motion: a still pattern instead of passes
  uniform float uOver;    // 1 paint-like compositing … 0 additive
  uniform float uS[7];    // the size of each layer (0 the roof's edge, 1–5 the rings, 6 the logo)
  uniform vec3 uPal[5];   // the activation palette, low → high (linear RGB)
  uniform vec3 uRed;      // the circuit, SAIL red
  uniform float uReveal;  // 0..1, the circuit is found: it turns red from the entrances up to the logo
  uniform float uWrite;   // 0..1, how much of the logo is written
  // The output layer, the SAIL logo in the sky: a plane with centre C and axes U (right), V (up the plane), in metres
  uniform vec3 uLogoC;
  uniform vec3 uLogoU;
  uniform vec3 uLogoV;
  uniform float uLogoRise; // 0..1, how far the logo's plane has risen

  #define PASS 4.2        // seconds between forward passes
  #define STEP .46        // seconds for a pass to cross one layer
  #define HALF vec2(83., 62.5)
  #define REVEAL 6.6      // uReveal × REVEAL: the layer the circuit's red has reached

  float hash(float n) { return fract(sin(n) * 43758.5453123); }
  float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3. - 2. * f);
    return mix(mix(hash2(i), hash2(i + vec2(1., 0.)), f.x), mix(hash2(i + vec2(0., 1.)), hash2(i + vec2(1., 1.)), f.x), f.y);
  }

  vec3 palette(float t) {
    t = clamp(t, 0., 1.) * 4.;
    if (t < 1.) return mix(uPal[0], uPal[1], t);
    if (t < 2.) return mix(uPal[1], uPal[2], t - 1.);
    if (t < 3.) return mix(uPal[2], uPal[3], t - 2.);
    return mix(uPal[3], uPal[4], t - 3.);
  }

  // 0..1: how far layer k has been drawn (the roof's edge first, then the rings inwards; the logo as it rises)
  float rise(int k, vec2 xz) {
    if (k >= 6) return uLogoRise;
    float s = float(k) * .12;
    return smoothstep(s, s + .3, uBuild);
  }

  // p = where a node lies on the building (for the logo: (u, 0, v) in its plane); returns where it is now
  vec3 nodePos(vec3 p, float layer) {
    if (layer > 5.5) return uLogoC + p.x * uLogoU + p.z * uLogoV;
    return p;
  }

  /* ---- Forward passes: every PASS seconds an input arrives and crosses the layers ---- */

  float passAge(float layer, float jitter, out float pid) {
    // (still, with reduced motion: every layer shows the same pass)
    float t = uClock - (layer * STEP + jitter) * (1. - uStatic);
    pid = floor(t / PASS);
    return t - pid * PASS;
  }

  // How bright a layer is, some seconds after the pass reached it
  float envelope(float age) {
    float e = smoothstep(0., .1, age) * exp(-age * .65);
    return mix(e, .8, uStatic);
  }

  // The input of a pass: a few blobs of evidence, drawn towards the middle as they go in
  float field(vec2 xz, float pid, float layer) {
    float s = uS[int(clamp(layer, 0., 6.) + .5)];
    float f = 0.;
    for (int k = 0; k < 3; k++) {
      float q = pid * 5.37 + float(k) * 1.91;
      vec2 c = (vec2(hash(q), hash(q + 3.3)) - .5) * HALF * 1.5 * s;
      float r = 24. * (.55 + .45 * s);
      vec2 d = xz - c;
      f += exp(-dot(d, d) / (r * r)) * (.55 + .45 * hash(q + 7.7));
    }
    return f + (vnoise(xz * .065 + vec2(pid * 17.3, layer * 4.1)) - .5) * .7;
  }

  // 0..1: how red the circuit is in layer k (it is found from the entrances inwards, the logo last)
  float found(float layer) { return smoothstep(layer - .15, layer + .35, uReveal * REVEAL); }

  // What a node holds between passes: a faint, slowly drifting tint
  float resting(vec2 xz, float layer) {
    return .32 * vnoise(xz * .045 + vec2(layer * 7.3, uClock * .05 * (1. - uStatic)));
  }

  // Activation 0..1 of a node in this pass; age = seconds since the pass reached it
  float activation(vec2 xz, float layer, float seed, out float age) {
    float pid;
    age = passAge(layer, hash(seed) * .1, pid);
    float a = smoothstep(.3, 1., field(xz, pid, layer));
    return max(a, step(.955, hash(seed * 61.7 + pid * 3.1)) * (.55 + .45 * hash(seed + pid)));
  }
`;

/** Fragment shaders only: tone-maps and encodes like the built-in materials, then premultiplies */
const PREMUL = /* glsl */ `
  vec4 premul(vec3 c, float a) {
    #ifdef TONE_MAPPING
      c = toneMapping(c);
    #endif
    c = linearToOutputTexel(vec4(c, 1.)).rgb;
    return vec4(c * a, a * uOver);
  }
`;

/* ---------- Nodes: discs of light lying on the roof; the circuit's carry a ring ---------- */

export const NODE_VERT = /* glsl */ `
  ${COMMON}
  uniform float uScale; // pixels per metre at unit depth
  uniform float uPx;    // device pixels per CSS pixel
  uniform vec2 uRes;
  attribute vec4 aNode; // layer, circuit (0/1), seed, the output node (0/1)
  varying vec3 vCol;
  varying float vHot;
  varying float vA;
  varying float vCirc;
  varying vec2 vAxis;
  varying float vSquash;

  void main() {
    float layer = aNode.x;
    float circ = aNode.y * found(layer);
    float r = rise(int(layer + .5), position.xz);
    vec3 p = nodePos(position, layer);
    float age;
    float act = activation(position.xz, layer, aNode.z, age);
    float env = envelope(age);
    float hot = mix(act, 1., circ) * env;
    vHot = hot;
    vCirc = circ;
    vCol = mix(palette(pow(max(hot, resting(position.xz, layer)), .7)), uRed, circ);
    vA = smoothstep(0., .45, r) * (layer < .5 ? .85 : 1.);

    vec4 mv = modelViewMatrix * vec4(p, 1.);
    gl_Position = projectionMatrix * mv;
    // lying on the roof: squashed along the screen's image of the roof's normal, as the roof is foreshortened
    vec4 up = projectionMatrix * modelViewMatrix * vec4(p + vec3(0., 1., 0.), 1.);
    vec2 d = (up.xy / up.w - gl_Position.xy / gl_Position.w) * uRes;
    vAxis = length(d) > 1e-5 ? normalize(d) : vec2(0., 1.);
    vec3 wp = (modelMatrix * vec4(p, 1.)).xyz;
    vSquash = clamp(abs(normalize(cameraPosition - wp).y), .42, 1.);
    float size = mix(mix(1.1, 1.3, uNight) + 2.4 * hot, 2.8 + 1.6 * hot, circ) * (1. + aNode.w * .9);
    size *= .4 + .6 * smoothstep(0., .6, r);
    // hot nodes keep a few pixels even from far away
    gl_PointSize = r <= 0. ? 0. : max(size * uScale / -mv.z, (2.5 + 4. * max(hot, circ * .35)) * uPx * smoothstep(0., .6, r));
  }
`;

export const NODE_FRAG = /* glsl */ `
  ${COMMON}
  ${PREMUL}
  varying vec3 vCol;
  varying float vHot;
  varying float vA;
  varying float vCirc;
  varying vec2 vAxis;
  varying float vSquash;

  void main() {
    vec2 q = gl_PointCoord * 2. - 1.;
    q.y = -q.y;
    // into the frame of the disc as it lies on the roof
    float d = length(vec2(dot(q, vec2(vAxis.y, -vAxis.x)), dot(q, vAxis) / vSquash));
    if (d > 1.) discard;
    // a crisp disc in the middle half, a soft halo that grows with activation
    float aa = fwidth(d) * 1.2;
    float disc = 1. - smoothstep(.42 - aa, .42 + aa, d);
    float halo = (1. - smoothstep(.2, 1., d)) * (.08 + .6 * vHot);
    // the circuit's nodes: a thin ring round the disc
    float ring = vCirc * (1. - smoothstep(.03, .03 + aa * 1.5, abs(d - .8))) * (.35 + .5 * vHot);
    float idle = mix(.4, .45, uNight);
    float core = disc * mix(idle, 1., smoothstep(0., .35, vHot) * .9 + vCirc * .1);
    // night: hot cores burn (HDR, for bloom); day: stay saturated
    float burn = mix(1., 1.2 + 3.2 * vHot, uNight);
    vec3 c = vCol * burn;
    vec3 col = (c * core + vCol * (halo + ring)) / max(core + halo + ring, 1e-3);
    gl_FragColor = premul(col, clamp(core + halo + ring, 0., 1.) * vA);
  }
`;

/* ---------- Edges, the circuit, the rings' outlines and the beams to the logo: ribbons a few pixels wide ---------- */

export const EDGE_VERT = /* glsl */ `
  ${COMMON}
  uniform vec2 uRes;   // drawing-buffer size in pixels
  uniform float uPx;
  attribute vec3 aOther;  // the other end of this piece of the edge
  attribute float aTo;    // where along the edge that other end is (0 lower node … 1 upper node)
  attribute vec4 aLink;   // layer of the lower node, of the upper, seed of the lower, of the upper
  attribute vec4 aEdge;   // where along the edge this end is, side (-1/1), kind (0 edge, 1 circuit, 2 outline, 3 input), seed
  attribute vec4 aEnds;   // the lower node's xz, the upper node's xz
  varying vec3 vCol;
  varying float vSide;
  varying float vHw;
  varying float vT;
  varying float vA;
  varying float vPulse;
  varying float vRed;
  varying float vFan;
  varying float vDraw;

  void main() {
    float t = aEdge.x;
    float kind = aEdge.z;
    bool circ = abs(kind - 1.) < .5;
    bool outline = abs(kind - 2.) < .5;
    float loL = aLink.x;
    float hiL = aLink.y;
    vec3 S = nodePos(position, t > .999 ? hiL : loL);
    vec3 O = nodePos(aOther, aTo > .999 ? hiL : loL);
    vec2 lo = aEnds.xy;
    vec2 hi = aEnds.zw;

    float rHi = rise(int(hiL + .5), hi);
    // how far up this edge the circuit's red has been drawn
    vRed = circ ? clamp(uReveal * REVEAL - loL, 0., 1.) : 0.;
    float red = circ ? found(loL) : 0.;
    float ageLo;
    float ageHi;
    float aLo = mix(activation(lo, loL, aLink.z, ageLo), 1., red);
    float aHi = mix(activation(hi, hiL, aLink.w, ageHi), 1., red);
    float hLo = aLo * envelope(ageLo);
    float hHi = aHi * envelope(ageHi);
    float own = mix(hLo, hHi, t);

    // a pulse leaves the lower node as the pass reaches it, and arrives with the pass
    float speed = STEP * (.92 + .16 * hash(aEdge.w));
    vPulse = (ageLo / speed) * step(.25, aLo) * (1. - uStatic);
    vPulse = vPulse > 1.25 ? -1. : vPulse;

    // the beams into the logo exist only as far as the circuit has drawn them
    vFan = step(5.5, hiL);
    float lit = min(aLo, aHi);
    if (outline) {
      // the outline of a ring: a thin rule that flares as the ring is drawn
      float flare = 4. * rHi * (1. - rHi);
      vCol = mix(mix(uPal[0], uPal[2], flare), mix(uPal[1], vec3(1.), .45), uNight) * (1. + 2.5 * flare * uNight);
      vA = (mix(.34, .24, uNight) + mix(.35, .7, uNight) * flare) * smoothstep(0., .25, rHi);
      vPulse = -1.;
      vDraw = 2.;
    } else {
      vCol = palette(.12 + .88 * pow(max(own, resting(mix(lo, hi, t), mix(loL, hiL, t))), .7));
      float base = kind > 2.5 ? mix(.3, .16, uNight) : mix(.24, .11, uNight);
      vA = base + .75 * lit * max(hLo, hHi);
      // an edge draws itself from the outer node inwards as the inner ring appears
      vDraw = vFan > .5 ? 2. : rHi * 1.15 - .05;
    }
    vT = t;

    // widen the piece to a ribbon in screen space
    vec4 cS = projectionMatrix * modelViewMatrix * vec4(S, 1.);
    vec4 cO = projectionMatrix * modelViewMatrix * vec4(O, 1.);
    vec2 pS = cS.xy / cS.w * uRes * .5;
    vec2 pO = cO.xy / cO.w * uRes * .5;
    vec2 dir = t < aTo ? pO - pS : pS - pO;
    float len = length(dir);
    dir = len > 1e-3 ? dir / len : vec2(1., 0.);
    float w = (vFan > .5 ? 1. : circ ? 1.3 + red : outline ? 1.1 : 1.25) * uPx;
    vHw = w * .5 + .75;
    cS.xy += vec2(-dir.y, dir.x) * aEdge.y * vHw / (uRes * .5) * cS.w;
    vSide = aEdge.y;
    gl_Position = cS;
  }
`;

export const EDGE_FRAG = /* glsl */ `
  ${COMMON}
  ${PREMUL}
  varying vec3 vCol;
  varying float vSide;
  varying float vHw;
  varying float vT;
  varying float vA;
  varying float vPulse;
  varying float vRed;
  varying float vFan;
  varying float vDraw;

  void main() {
    // coverage across the ribbon, with a one-pixel soft edge
    float cover = clamp((1. - abs(vSide)) * vHw, 0., 1.);
    float a = vA;
    vec3 col = vCol;
    // the circuit: red where it has been found, drawn up the edge
    float red = vRed > 0. ? 1. - smoothstep(vRed - .04, vRed, vT) : 0.;
    if (red > 0.) {
      col = mix(col, uRed, red);
      a = mix(a, .55 + .45 * a, red);
    }
    // the beams into the sky: only what the circuit has drawn, and lighter than the circuit on the roof
    a *= mix(1., red * .5 * (1. - .5 * vT), vFan);
    // drawn so far: the edge grows inwards, its tip bright as it goes
    // (only behind the tip: ahead of it the exponent would overflow, and the glow bloom into a blot)
    float tip = vDraw < 1. ? exp(-max(vDraw - vT, 0.) * 30.) : 0.;
    a *= 1. - smoothstep(vDraw - .03, vDraw, vT);
    col = mix(col, uPal[4], tip * .6);
    if (vPulse >= 0.) {
      // a comet: a bright head where the pulse is, a tail behind it
      float d = vT - vPulse;
      float comet = d < 0. ? exp(d * 7.) : exp(-d * d * 1200.);
      comet *= smoothstep(1.25, 1., vPulse);
      a = a + (1. - a) * comet * .85;
      col = mix(col, mix(vec3(1., .93, .8), uRed, red), comet * .35) * (1. + comet * 2.5 * uNight);
    }
    gl_FragColor = premul(col * mix(1., 1.6, uNight), clamp(a, 0., 1.) * cover);
  }
`;

/* ---------- Pulses: bright dots that carry each pass along the edges ---------- */

export const PULSE_VERT = /* glsl */ `
  ${COMMON}
  uniform float uScale;
  uniform float uPx;
  attribute vec3 aOther; // upper end; position is the lower end
  attribute vec4 aLink;  // lower layer, upper layer, lower seed, upper seed
  attribute vec2 aKind;  // kind (as edges), seed
  varying vec3 vCol;
  varying float vHot;
  varying float vA;

  void main() {
    float red = abs(aKind.x - 1.) < .5 ? found(aLink.y) : 0.;
    vec3 P = nodePos(position, aLink.x);
    vec3 Q = nodePos(aOther, aLink.y);
    float age;
    float act = mix(activation(position.xz, aLink.x, aLink.z, age), 1., red);
    float t = age / (STEP * (.92 + .16 * hash(aKind.y)));
    float on = step(0., t) * step(t, 1.) * smoothstep(.25, .6, act) * (1. - uStatic);
    on *= smoothstep(.6, 1., rise(int(aLink.y + .5), aOther.xz));
    if (aLink.y > 5.5) on *= step(.5, found(6.)); // into the logo: once the circuit has reached it
    float e = t * t * (3. - 2. * t);
    vec3 p = mix(P, Q, e);
    // on the roof, a little arc over its curve
    p.y += aLink.y < 5.5 ? 1.6 * e * (1. - e) : 0.;
    vHot = act;
    vCol = mix(palette(.35 + .65 * act), uRed, red);
    vA = on * smoothstep(0., .12, t) * (1. - smoothstep(.85, 1., t) * .6);

    vec4 mv = modelViewMatrix * vec4(p, 1.);
    gl_Position = projectionMatrix * mv;
    float size = 1.6 + 1.4 * act + 1.2 * red;
    gl_PointSize = on <= 0. ? 0. : max(size * uScale / -mv.z, (3. + 2.5 * act) * uPx);
  }
`;

export const PULSE_FRAG = /* glsl */ `
  ${COMMON}
  ${PREMUL}
  varying vec3 vCol;
  varying float vHot;
  varying float vA;

  void main() {
    vec2 q = gl_PointCoord * 2. - 1.;
    float d = dot(q, q);
    if (d > 1.) discard;
    float core = exp(-d * 9.);
    float halo = (1. - d) * .5;
    vec3 c = mix(vCol, vec3(1., .96, .88), core * .45 * uNight) * mix(1., 1.5 + 3. * core, uNight);
    gl_FragColor = premul(c, clamp(core + halo * .6, 0., 1.) * vA);
  }
`;

/* ---------- Cells: the roof's feature map (2.5 m cells rippling out from the patios), and the facade ---------- */

export const ROOF_VERT = /* glsl */ `
  ${COMMON}
  uniform float uAmb;   // the ambient level (0..1)
  uniform float uFull;  // the full projection (0..1)
  attribute vec2 aUv;   // corner of the cell, 0..1
  // roof: distance to the nearest patio edge, its index, the same for the second nearest;
  // facade: metres to the nearest entrance, which, arc length round the facade, -
  attribute vec4 aNear;
  // roof: the same for the third nearest patio, the cell's seed, 0; facade: bottom, top, seed, 1
  attribute vec4 aFar;
  attribute vec2 aCentre;
  varying vec2 vUv;
  varying vec3 vCol;
  varying float vA;
  varying float vFac;   // 1 on the facade
  varying float vFill;  // facade: how high the panel is lit (0..1)
  varying float vS;     // facade: arc length round it (m)
  varying float vH;     // facade: height of the glass (m)
  varying float vEcho;  // facade: the logo's echo (0..1)

  // A patio fires now and then; its ring of activation spreads over the roof
  float ripple(float d, float i) {
    float period = 5.5 + 6. * hash(i * 3.1 + 1.);
    float age = mod(uClock + hash(i * 7.7) * period, period);
    float r = age * 7.5;
    float ring = exp(-pow((d - r) / 2.8, 2.));
    return ring * exp(-age * .32) * (.6 + .4 * hash(i * 1.7 + 4.));
  }

  void main() {
    vUv = aUv;
    vec4 wp = modelMatrix * vec4(position, 1.);
    vec3 toEye = cameraPosition - wp.xyz;
    vFac = aFar.w;
    vFill = 1.;
    vS = aNear.z;
    vH = aFar.y - aFar.x;
    vEcho = 0.;
    if (aFar.w > .5) {
      // The facade: each glass panel is lit from below as the pass climbs it into the roof's edge;
      // it comes on from the entrances round as the projection starts
      float on = uFull * smoothstep(0., 16., uBuild * 440. - aNear.x);
      float pid;
      float age = passAge(-.7, hash(aFar.z) * .06, pid);
      float inp = smoothstep(.25, 1., field(aCentre, pid, 0.));
      // a wave runs round from each entrance, again and again
      float wave = exp(-pow((aNear.x - mod(uClock * 22. + aNear.y * 40., 200.)) / 8., 2.)) * (1. - uStatic);
      float val = max(inp * envelope(age), .45 * wave);
      float rising = mix(clamp(age / (.7 * STEP), 0., 1.), 1., uStatic);
      vFill = .14 + .86 * max(rising * (.3 + .7 * inp), wave);
      vCol = palette(.2 + .8 * val) * mix(1., 1.3 + 1.4 * val, uNight);
      vA = on * (.3 + .7 * smoothstep(0., .6, val)) * mix(.8, .85, uNight);
      vEcho = on * smoothstep(.75, 1., uWrite);
      // only from outside: the panel faces out along its side's normal
      float s = mod(aNear.z, 582.);
      vec2 n = s < 166. ? vec2(0., 1.) : s < 291. ? vec2(1., 0.) : s < 457. ? vec2(0., -1.) : vec2(-1., 0.);
      vA *= step(0., dot(toEye.xz, n));
      vEcho *= step(0., dot(toEye.xz, n));
    } else {
      float v = ripple(aNear.x, aNear.y) + ripple(aNear.z, aNear.w) + .8 * ripple(aFar.x, aFar.y);
      // the patios glow faintly, like the bodies of neurons
      float soma = exp(-aNear.x / 4.) * .25;
      // a few cells flicker
      float seed = aFar.z;
      float tick = floor(uClock * 1.6 + seed * 17.);
      float fl = step(.982, hash(seed * 131.1 + tick)) * (1. - fract(uClock * 1.6 + seed * 17.)) * (1. - uStatic * .5);
      // the input of each forward pass, when the projection is on (quieter, so the network on top reads)
      float pid;
      float age = passAge(0., 0., pid);
      float inp = smoothstep(.42, 1.05, field(aCentre, pid, 0.)) * envelope(age);
      float base = mix((v * .55 + soma * .6) * uAmb, v * .35 + soma * .45 + inp * .7, uFull);
      float flick = fl * mix(.8 * uAmb, .4, uFull);
      float val = base + flick;
      vCol = mix(palette(.2 + .8 * clamp(base, 0., 1.)), uPal[2], flick / max(val, 1e-3) * .8);
      vCol *= mix(1., 1. + 1.6 * val, uNight);
      vA = smoothstep(.06, .6, val) * mix(.8, .75, uNight);
      // The cells lie 30 cm above the roof: seen edge-on or from below (the street) they would float in
      // the sky over the roof's edge, so they fade out when the eye is not well above them
      vA *= smoothstep(.04, .13, toEye.y / length(toEye));
    }
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

export const ROOF_FRAG = /* glsl */ `
  ${COMMON}
  ${PREMUL}
  uniform float uFade;
  uniform sampler2D uField; // the logo's distance field (neural-logo.ts), for the facade's echo
  uniform vec2 uFieldPx;
  varying vec2 vUv;
  varying vec3 vCol;
  varying float vA;
  varying float vFac;
  varying float vFill;
  varying float vS;
  varying float vH;
  varying float vEcho;

  void main() {
    if (vFac > .5) {
      if ((vA + vEcho) * uFade < .004) discard;
      // a glass panel between two mullions, lit from the bottom up to the activation's level
      vec2 fw = fwidth(vUv);
      float panel = smoothstep(.04, .04 + fw.x * 1.5, min(vUv.x, 1. - vUv.x));
      float lit = 1. - smoothstep(vFill - fw.y, vFill + fw.y, vUv.y);
      float a = vA * panel * mix(.28, 1., lit);
      vec3 col = vCol * mix(.75, 1.15, lit);
      // the logo's echo, running slowly round the facade: letters 62% of the glass's height, every 30 m
      if (vEcho > .001) {
        float ppm = 293. / (vH * .62);
        float x = mod(vS - uClock * 2.2 * (1. - uStatic), 30.) - 15.;
        vec2 uv = vec2(x, (vUv.y - .5) * vH) * ppm / uFieldPx + .5;
        if (abs(uv.x - .5) < .5) {
          float sd = texture2D(uField, uv).r;
          float aa = max(fwidth(sd), 1e-3);
          float g = (1. - smoothstep(-aa, aa, sd)) * vEcho;
          col = mix(col, uRed * mix(1., 1.8, uNight), g / max(a + g, 1e-3));
          a = a + g * .8 * (1. - a);
        }
      }
      gl_FragColor = premul(col, a * uFade);
      return;
    }
    if (vA * uFade < .004) discard;
    // a rounded square inside each cell, with a gap that closes when cells get small on screen
    vec2 q = abs(vUv - .5);
    vec2 fw = fwidth(vUv);
    float small = smoothstep(.12, .3, max(fw.x, fw.y));
    float box = length(max(q - .3, 0.)) + min(max(q.x, q.y) - .3, 0.);
    float inner = .1 + .08 * small;
    float aa = max(fw.x, fw.y) * .8;
    float shape = 1. - smoothstep(inner - aa, inner + aa, box);
    shape = mix(shape, .7, small * .6);
    gl_FragColor = premul(vCol, vA * shape * uFade);
  }
`;

/* ---------- The output layer: the SAIL logo in the sky, written as a circuit (see neural-logo.ts) ---------- */

export const LOGO_VERT = /* glsl */ `
  ${COMMON}
  uniform vec2 uSize; // the quad, in metres
  attribute vec2 aUv;
  varying vec2 vUv;

  void main() {
    vUv = aUv;
    vec2 q = (aUv - .5) * uSize;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(uLogoC + q.x * uLogoU + q.y * uLogoV, 1.);
  }
`;

export const LOGO_FRAG = /* glsl */ `
  ${COMMON}
  uniform sampler2D uField; // distance to the letters, where along the path, to the centre line, to a node (logo px)
  uniform vec2 uFieldPx;    // the quad, in logo pixels
  uniform float uLen;       // the writing path, in metres

  varying vec2 vUv;

  vec3 toOut(vec3 c) {
    #ifdef TONE_MAPPING
      c = toneMapping(c);
    #endif
    return linearToOutputTexel(vec4(c, 1.)).rgb;
  }

  // Coverage of the band |d| < hw (logo px), aa logo px to a screen pixel: never much thinner than a pixel, fainter instead
  float band(float d, float hw, float aa) {
    float w = max(hw, aa * .6);
    return (1. - smoothstep(w - aa * .5, w + aa * .5, d)) * hw / w;
  }

  void main() {
    vec4 f = texture2D(uField, vUv);
    float sd = f.r;
    float w = f.g;
    float dc = f.b;
    float pd = f.a;
    float aa = max(length(fwidth(vUv * uFieldPx)) * .75, .05);
    float motion = 1. - uStatic;

    // the pen: what it has written so far, and its hot tip
    float ahead = uWrite - w;
    float written = smoothstep(0., .004, ahead);
    float pen = written * exp(-ahead * 40.) * motion;

    float inside = 1. - smoothstep(-aa * .5, aa * .5, sd);
    float fill = inside * written;
    float halo = 1. - smoothstep(0., 26., sd);
    halo *= halo * written;
    float trace = band(dc, 2.2, aa) * fill;
    // the nodes light up as the circuit reaches them, before the strokes join them
    float lit = found(6.);
    float node = (1. - smoothstep(-aa * .5, aa * .5, pd)) * lit;
    float ring = band(abs(pd - 4.), 1.1, aa) * lit * inside;

    // pulses run along the strokes, the way they are written
    float s = w * uLen;
    float x = fract((uClock * 14. - s) / 22.);
    float comet = (exp(-x * 22. / 4.) + exp(-pow((1. - x) * 22. / .6, 2.))) * written * motion;

    // each forward pass ends here: the logo flashes, and a bright wave writes it once more
    float pid;
    float age = passAge(6., 0., pid);
    float wave = exp(-pow((w - age * 1.1) / .028, 2.));
    float flash = smoothstep(0., .05, age) * exp(-age * 2.3);
    float hot = (wave + .45 * flash) * written * motion;

    // colours (linear); by night the letters burn above 1, for the bloom
    vec3 white = vec3(1., .93, .9);
    // (by night a little deeper than the brand's #ff5459, so the bloom round it stays red)
    vec3 red = mix(uRed, uRed * vec3(1., .55, .6), uNight) * mix(1., 1.35, uNight);
    vec3 trc = mix(uRed, white, mix(.4, .25, uNight)) * mix(1., 1.9, uNight);
    vec3 pad = mix(mix(uRed, white, mix(.8, .7, uNight)) * mix(1., 2.2, uNight), red, 1. - written);

    // back to front: a halo (light by day, dark by night), the letter, its centre trace, the nodes
    float a = halo * mix(.62, .5, uNight);
    vec3 c = mix(vec3(1.), vec3(0., 0., .01), uNight) * a;
    float k = fill * .96;
    c = red * k + c * (1. - k);
    a = k + a * (1. - k);
    k = trace * .85;
    c = trc * k + c * (1. - k);
    a = k + a * (1. - k);
    k = ring * .9;
    c = mix(red, red * .4, written) * k + c * (1. - k);
    a = k + a * (1. - k);
    k = node;
    c = pad * k + c * (1. - k);
    a = k + a * (1. - k);

    // light on top: the pulses, the pass, the pen
    vec3 light = mix(white, uRed + white * .5, .4) * mix(1.2, 3.2, uNight) * comet * (trace + .1 * fill);
    light += (uRed + white * .25) * hot * fill * mix(.6, 1.4, uNight);
    light += white * pen * fill * mix(1., 3., uNight);

    gl_FragColor = vec4(toOut(c / max(a, 1e-4)) * a + toOut(light), a * mix(1., .9, uNight));
  }
`;
