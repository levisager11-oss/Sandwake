// What makes a landing table a place where people land: masts with long streamers that show the
// wind, a fire bowl that is kept burning, and its smoke, which one sees from far away.
import { AddEquation, BufferGeometry, CustomBlending, Float32BufferAttribute, GLSL3, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, type IUniform, type Texture } from "three";
import { WIND } from "../../world/dunes";
import { rand2 } from "../../world/noise";
import { BEFORE_GLSL, OVER_GLSL, overUniforms, regain, REGAINED_GLSL } from "../over";
import { LIT_GLSL } from "./lit.glsl";
import { STONE as ROCK } from "./skins";

/** Tables shown at once. */
const MOST = 4;
const DOWNWIND = Math.atan2(WIND.z, WIND.x);
/** Place of the fire on the table (m from the middle), and how high its flame begins. */
const FIRE = { x: Math.cos(DOWNWIND) * 25.5, y: 3.1, z: Math.sin(DOWNWIND) * 25.5 };
const WOOD = 0, CLOTH = 1, METAL = 2, STONE = 3;

/** Masts, streamers, plinth and bowl as one mesh, relative to the middle of the table's top. */
function fittings(): BufferGeometry {
  const at: number[] = [], normal: number[] = [], more: number[] = [], index: number[] = [];
  const point = (p: number[], n: number[], m: number[]): number => { at.push(...p); normal.push(...n); more.push(...m); return at.length / 3 - 1; };
  /** A turned piece round an upright axis: radius at each height. */
  const turned = (x: number, z: number, lean: number[], rings: number[][], sides: number, what: number): void => {
    let last = -1;
    rings.forEach(([r, y], k) => {
      const [r0, y0] = rings[Math.max(0, k - 1)], [r1, y1] = rings[Math.min(rings.length - 1, k + 1)], l = Math.hypot(r1 - r0, y1 - y0) || 1, first = at.length / 3;
      for (let i = 0; i <= sides; i++) {
        const a = i / sides * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
        point([x + lean[0] * y + c * r, y, z + lean[1] * y + s * r], [c * (y1 - y0) / l, -(r1 - r0) / l, s * (y1 - y0) / l], [what, y, a * r, 0]);
        if (last >= 0 && i < sides) { const p = last + i, q = first + i; index.push(p, q, p + 1, p + 1, q, q + 1); }
      }
      last = first;
    });
  };
  // Five masts on the side the wind blows to: the other sides stay open for landing.
  [-1.25, -0.68, 0.16, 0.74, 1.32].forEach((off, i) => {
    const a = DOWNWIND + off, r = 28.6, x = Math.cos(a) * r, z = Math.sin(a) * r, tall = i === 2 ? 25 : 13.5 + 4 * rand2(i, 1, 301), lean = [Math.cos(a) * 0.05, Math.sin(a) * 0.05];
    turned(x, z, lean, [[0.62, -0.6], [0.55, 0.7], [0.20, 0.9], [0.17, tall * 0.5], [0.20, tall * 0.5 + 0.05], [0.12, tall * 0.52], [0.06, tall]], 7, WOOD);
    // Streamers: strips of cloth that the shader lets fly.
    const strips = i === 2 ? 2 : 1;
    for (let k = 0; k < strips; k++) {
      const long = (i === 2 ? 17 : 10 + 4 * rand2(i, 3, 301)) * (1 - k * 0.35), top = tall - 0.3 - k * 3.2, first = at.length / 3, N = 26;
      for (let s = 0; s <= N; s++) for (let e = 0; e < 2; e++) {
        point([x + lean[0] * top, top - e * (1.15 - 0.55 * s / N), z + lean[1] * top], [0, 0, 1], [CLOTH, s / N, long, i * 1.7 + k * 0.9 + e * 100]);
        if (s < N && e === 0) { const o = first + s * 2; index.push(o, o + 1, o + 2, o + 2, o + 1, o + 3); }
      }
    }
  });
  turned(FIRE.x, FIRE.z, [0, 0], [[1.25, -0.5], [1.2, 0.35], [0.8, 0.4], [0.7, 1.7], [0.95, 1.75], [0.95, 2.0], [0.01, 2.0]], 10, STONE);
  turned(FIRE.x, FIRE.z, [0, 0], [[0.3, 2.0], [0.75, 2.2], [1.25, 2.65], [1.45, 3.1], [1.38, 3.1], [1.1, 2.75], [0.01, 2.6]], 14, METAL);
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(at, 3)); g.setAttribute("normal", new Float32BufferAttribute(normal, 3)); g.setAttribute("aMore", new Float32BufferAttribute(more, 4));
  g.setIndex(index);
  return g;
}

/** Soft uneven clouds, from the same skins as the stone. */
const CLOUD = /* glsl */`precision highp sampler2DArray;
uniform sampler2DArray uSkins;
float cloud(vec2 p) { return clamp((texture(uSkins, vec3(p, ${ROCK}.0)).a - 0.5) * 1.8 + 0.5, 0.0, 1.0); }`;

const FIT_VERTEX = /* glsl */`
uniform float uTime; uniform vec2 uWindTo;
in vec4 aMore, aTable; // kind, along, length or round, dice; place of the table and how strongly it is shown (and ten times its temper)
out vec3 vPos, vNormal;
flat out float vKind, vTemper;
out vec2 vOn;
void main() {
  vec3 p = position, n = normal;
  vKind = aMore.x; vTemper = floor(aTable.w * 0.1); vOn = aMore.yz;
  if (aMore.x > 0.5 && aMore.x < 1.5) {
    // Cloth in the wind: waves that run out along it and grow, and it sinks a little in a lull.
    float s = aMore.y, low = step(50.0, aMore.w), seed = aMore.w - low * 100.0, w = s * aMore.z;
    float gust = 0.75 + 0.25 * sin(uTime * 0.7 + seed), beat = uTime * 7.5 - w * 1.05 + seed * 3.0;
    float swing = (sin(beat) + 0.45 * sin(beat * 1.9 + 1.3)) * 0.62 * smoothstep(0.0, 0.5, s) * gust, slope = -cos(beat) * 0.62 * smoothstep(0.0, 0.5, s) * gust;
    vec2 side = vec2(-uWindTo.y, uWindTo.x);
    p.xz += uWindTo * w * (0.93 + 0.05 * gust) + side * (swing + low * 0.12 * sin(beat * 0.7));
    p.y -= w * w * 0.012 * (1.5 - gust) + 0.25 * sin(beat * 0.5) * s;
    n = normalize(vec3(side.x, 0.12, side.y) - vec3(uWindTo.x, 0.0, uWindTo.y) * slope);
    vOn = vec2(w, low);
  }
  vPos = aTable.xyz + p; vNormal = n;
  gl_Position = projectionMatrix * viewMatrix * vec4(vPos, 1.0);
}
`;
const FIT_FRAGMENT = LIT_GLSL + /* glsl */`
${CLOUD}
uniform vec3 uFire; uniform float uGlow;
in vec3 vPos, vNormal;
flat in float vKind, vTemper;
in vec2 vOn;
out vec4 oColour;
void main() {
  vec3 to = uEye - vPos; float dist = length(to); vec3 V = to / dist, N = normalize(vNormal);
  bool cloth = vKind > 0.5 && vKind < 1.5;
  if (dot(N, V) < 0.0) N = -N;
  vec4 g = vec4(cloud(vOn * vec2(0.21, 0.37)));
  vec3 colour = vKind < 0.5 ? vec3(0.30, 0.26, 0.22) * (0.7 + g.a * 0.6) : cloth ? mix(vec3(0.190, 0.082, 0.064), vec3(0.36, 0.28, 0.22), smoothstep(0.30, 0.8, g.a) * 0.6)
    : vKind < 2.5 ? vec3(0.16, 0.12, 0.085) * (0.6 + g.a * 0.8) : vec3(0.36, 0.32, 0.275) * (0.6 + g.a * 0.8);
  if (cloth && vTemper > 0.5) {
    // Cold havens fly plain grey linen. In the half abandoned ones the sun has bleached it and the wind has torn it.
    colour = vTemper < 1.5 ? mix(vec3(0.185, 0.200, 0.220), vec3(0.27, 0.28, 0.29), g.a) : mix(vec3(0.33, 0.265, 0.20), vec3(0.42, 0.355, 0.285), g.a);
    if (vTemper > 1.5 && cloud(vOn * vec2(0.055, 0.16) + 0.37) < 0.22 + 0.030 * vOn.x) discard;
  }
  // Thin cloth lets the sun through.
  float sunny = reaches(vPos), back = cloth ? max(-dot(N, uLamp), 0.0) * 0.4 : 0.0;
  vec3 lit = uSunLight * sunny * (rough(N, V) + back) + around(N, 0.9);
  colour *= lit;
  if (vKind > 1.5 && vKind < 2.5) colour += vec3(1.0, 0.42, 0.12) * uGlow * smoothstep(0.6, 1.0, N.y) * 0.9;
  oColour = vec4(through(colour, vPos, V, dist), 1.0);
}
`;

/** The smoke in a row of pieces, then the flame, then its glow: all turned to the eye. */
const PUFFS = 36, HIGH = 760;
/** What the smoke is like: how high it reaches (m), and how much of that is told with each fire instead (in the tens of its strength); how much wider it gets than this one; from which
 * share of its height on it thins out. And how bright. */
const TABLE_SMOKE = { uShape: { value: [HIGH, 0, 1, 0.72] }, uPale: { value: 1 } };
const AIR_VERTEX = /* glsl */`
uniform float uTime; uniform vec2 uWindTo; uniform vec3 uEye, uFire; uniform vec4 uShape;
in vec4 aTable;
out vec3 vPos;
out vec2 vOn;
flat out float vPart;
flat out float vStrong, vTop;
#ifdef OVER
${BEFORE_GLSL}
out vec2 vSeen; // how far away, and how much of it the storm leaves
#endif
vec3 line(float h) { float a = h / ${HIGH}.0; return vec3(uWindTo.x, 0.0, uWindTo.y) * (230.0 * a * a + 36.0 * a) + vec3(uWindTo.y, 0.0, -uWindTo.x) * (sin(h * 0.021 - uTime * 0.09) * 7.0 * a + sin(h * 0.057 - uTime * 0.21) * 1.6 * min(1.0, h / 30.0)) + vec3(0.0, h, 0.0); }
void main() {
  vPart = position.z; vStrong = mod(aTable.w, 10.0); vTop = uShape.x + uShape.y * floor(aTable.w * 0.1);
  vec3 from = aTable.xyz + uFire;
  float dist = distance(from, uEye);
  if (vPart < 0.5) {
    float h = position.x * position.x * vTop;
    vec3 p = from + line(h), way = normalize(line(h + 1.0) - line(h)), side = normalize(cross(way, uEye - p));
    // Never thinner than a line in the picture, or it would flicker far away.
    float wide = max((0.7 + 0.036 * h + 2.2 * sqrt(h / ${HIGH}.0)) * mix(1.0, uShape.z, min(h * 0.04, 1.0)), distance(p, uEye) * 0.0022);
    vPos = p + side * position.y * wide; vOn = vec2(position.y, h);
  } else {
    float size = vPart < 1.5 ? 1.7 : max(5.0, dist * 0.012);
    vec3 z = normalize(uEye - from), x = normalize(cross(vec3(0.0, 1.0, 0.0), z)), y = cross(z, x);
    vPos = from + (vPart < 1.5 ? x * position.x * size + vec3(0.0, 1.0, 0.0) * (position.y * 0.95 + 0.75) * size : (x * position.x + y * position.y) * size + z * 2.0 + vec3(0.0, 0.8, 0.0));
    vOn = position.xy;
  }
  gl_Position = projectionMatrix * viewMatrix * vec4(vPos, 1.0);
#ifdef OVER
  vSeen = vec2(gl_Position.w, unveiled(vPos));
#endif
}
`;
const AIR_FRAGMENT = LIT_GLSL + /* glsl */`
#ifdef OVER
${OVER_GLSL}${REGAINED_GLSL}
in vec2 vSeen;
#define DONE(c) regained(c, vSeen.x, 1.0, vSeen.y)
#else
#define DONE(c) c
#endif
${CLOUD}
uniform float uTime, uGlow, uNight, uPale; uniform vec4 uShape;
in vec3 vPos;
in vec2 vOn;
flat in float vPart, vStrong, vTop;
out vec4 oColour;
void main() {
  vec3 to = uEye - vPos; float dist = length(to); vec3 V = to / dist;
  float murk = exp(-0.6 * stormMurk(-V, dist)); vec3 t = left(vPos, dist) * murk;
  vec3 light = vec3(0.0); float a = 0.0;
  if (vPart < 0.5) {
    float h = vOn.y, wide = 0.7 + 0.036 * h, x = vOn.x;
    // Wisps that climb with the smoke, finer near the fire.
    vec2 q = vec2(x * 0.055 + h * 0.0004, sqrt(max(h, 0.0)) * 0.10 - uTime * 0.028);
    float n = cloud(q.yx * vec2(1.0, 1.9)) * 0.6 + cloud(q * vec2(3.1, 2.3) + 0.4) * 0.4;
    float body = 1.0 - x * x;
    a = body * smoothstep(0.20, 0.75, n + body * 0.35 - 0.10) * (0.86 * exp(-h / 520.0)) * (1.0 - smoothstep(vTop * uShape.w, vTop, h)) * smoothstep(0.0, 4.0, h);
    // Seen from afar it stays a clear line.
    a = clamp(a * mix(1.0, 2.4, smoothstep(900.0, 5000.0, dist)), 0.0, 0.92) * vStrong;
    vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), V));
    float turned = 0.5 + 0.5 * dot(side, uLamp) * x, ahead = max(dot(-V, uLamp), 0.0);
    float sunny = reaches(vPos);
    light = vec3(0.33, 0.315, 0.30) * uPale * (0.75 + 0.6 * h / 760.0) * (uSunLight * sunny * (0.16 + 0.55 * turned * turned + 0.9 * ahead * ahead * ahead * ahead * ahead * ahead) + around(vec3(0.0, 0.3, 0.0), 0.75));
    // The fire lights its own smoke. At night that is the mark one sees over the dunes: a warm
    // thread that slowly swells and sinks.
    // (Bright only where the fire reaches; higher up a dull red that goes with the wisps, or it would stand there like a tube.)
    light += uGlow * (vec3(1.0, 0.40, 0.12) * (1.5 * exp(-h / 9.0) + uNight * (0.75 + 0.25 * sin(uTime * 0.8 - h * 0.05)) * 0.62 * exp(-h / 42.0)) + vec3(0.62, 0.215, 0.105) * uNight * 0.15 * (1.0 + 3.0 * smoothstep(700.0, 3000.0, dist)) * exp(-h / 260.0));
  } else if (vPart < 1.5) {
    // Tongues of flame.
    float y = vOn.y * 0.5 + 0.5, n = cloud(vec2(vOn.x * 0.10 + 0.3, y * 0.13 - uTime * 0.42)), r = abs(vOn.x + (n - 0.5) * 1.3 * y);
    float f = smoothstep(0.62 * (1.0 - y) + 0.05, 0.0, r) * smoothstep(0.0, 0.15, y) * smoothstep(1.0, 0.45, y + (n - 0.5) * 0.7);
    light = mix(vec3(1.0, 0.28, 0.05), vec3(1.0, 0.72, 0.32), f) * f * uGlow * 5.0; a = 0.0;
    oColour = DONE(vec4(light * t * vStrong, 0.0)); return;
  } else {
    // Its light in the dusty air, swelling and sinking slowly: a star one can fly towards.
    float r = length(vOn), slow = 0.72 + 0.28 * sin(uTime * 0.8);
    float f = pow(max(0.0, 1.0 - r), 3.0) * 0.22 + smoothstep(0.13, 0.0, r) * 1.1;
    oColour = vec4(vec3(1.0, 0.52, 0.22) * f * uGlow * slow * mix(0.12, 1.0, uNight) * mix(t, vec3(1.0), 0.3) * vStrong, 0.0);
    oColour = DONE(oColour); return;
  }
  a *= murk;
  oColour = vec4((light * t / max(murk, 0.01) * stormShade(vPos, uEye) + stormAir(airLight(-V), vPos, uEye, uLamp, uSky0) * (1.0 - t / max(murk, 0.01))) * a, a);
  oColour = DONE(oColour);
}
`;

/** The smoke of a fire, a flame and its glow: each fire is an instance (`aTable`: where, how strong). Twice, with the same points: in the scene, and once more over the
 * picture for what the storm's veil would hide of it. */
export function createAir(uniforms: Record<string, IUniform>, list: InstancedBufferAttribute, parts: readonly number[]): { shape: InstancedBufferGeometry; air: Mesh; again: Mesh; corners: number; dispose(): void } {
  const at: number[] = [], index: number[] = [];
  for (let i = 0; i <= PUFFS; i++) for (const e of [-1, 1]) { at.push(i / PUFFS, e, 0); if (i < PUFFS && e < 0) { const o = i * 2; index.push(o, o + 1, o + 2, o + 2, o + 1, o + 3); } }
  for (const part of parts) { const o = at.length / 3; at.push(-1, -1, part, 1, -1, part, -1, 1, part, 1, 1, part); index.push(o, o + 1, o + 2, o + 2, o + 1, o + 3); }
  const shape = new InstancedBufferGeometry();
  shape.setAttribute("position", new Float32BufferAttribute(at, 3)); shape.setIndex(index); shape.setAttribute("aTable", list);
  const floating = (over: boolean): Mesh<InstancedBufferGeometry, ShaderMaterial> => new Mesh(shape, new ShaderMaterial({ glslVersion: GLSL3, vertexShader: AIR_VERTEX, fragmentShader: AIR_FRAGMENT, uniforms: over ? { ...uniforms, ...overUniforms } : uniforms, defines: over ? { OVER: 1 } : {}, side: 2, transparent: true, depthWrite: false, depthTest: !over, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor }));
  const air = floating(false), again = floating(true);
  regain(again);
  for (const m of [air, again]) { m.frustumCulled = false; m.matrixAutoUpdate = false; m.visible = false; m.renderOrder = 3; }
  return { shape, air, again, corners: index.length, dispose() { shape.dispose(); air.material.dispose(); again.material.dispose(); again.removeFromParent(); } };
}

export interface Marks {
  solid: Mesh; air: Mesh; triangles: number;
  /** The tables in the scene: middle of the top, and how strongly each is shown (0 to 1), plus 10 for a cold haven, 20 for one half abandoned. */
  show(count: number, t: number): void;
  readonly places: Float32Array;
  dispose(): void;
}

export function createMarks(skins: Texture, shared: Record<string, IUniform>): Marks {
  const places = new Float32Array(MOST * 4), list = new InstancedBufferAttribute(places, 4);
  const uTime = { value: 0 }, uniforms: Record<string, IUniform> = { ...shared, uSkins: { value: skins }, uTime, uWindTo: { value: [WIND.x, WIND.z] }, uFire: { value: [FIRE.x, FIRE.y, FIRE.z] }, uGlow: { value: 1 }, ...TABLE_SMOKE };
  const fit = fittings(), solidShape = new InstancedBufferGeometry();
  solidShape.index = fit.index;
  for (const n of ["position", "normal", "aMore"]) solidShape.setAttribute(n, fit.getAttribute(n));
  solidShape.setAttribute("aTable", list);
  const { shape: airShape, air, again, corners, dispose } = createAir(uniforms, list, [1, 2]), solid = new Mesh(solidShape, new ShaderMaterial({ glslVersion: GLSL3, vertexShader: FIT_VERTEX, fragmentShader: FIT_FRAGMENT, uniforms, side: 2 }));
  solid.frustumCulled = false; solid.matrixAutoUpdate = false; solid.visible = false; solid.renderOrder = -1;
  const self: Marks = {
    solid, air, places, triangles: 0,
    show(count, t) {
      const n = Math.min(MOST, count);
      solidShape.instanceCount = airShape.instanceCount = n;
      solid.visible = air.visible = again.visible = n > 0;
      uTime.value = t % 3600;
      list.needsUpdate = n > 0;
      self.triangles = n * (fit.index!.count + corners) / 3;
    },
    dispose() { fit.dispose(); solidShape.dispose(); solid.material.dispose(); dispose(); },
  };
  return self;
}
