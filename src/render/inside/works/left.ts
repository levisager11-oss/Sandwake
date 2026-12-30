// What works in an abandoned haven: the bell over the well. Somebody pulls at its rope, it swings further and further until it sounds; with the third stroke the sand runs. Drawn here as well: the shaft of daylight, the footprints of whoever was here before and one's own, and the lamp in one's hand.
import { AddEquation, BufferAttribute, BufferGeometry, CustomBlending, DstColorFactor, GLSL3, InstancedBufferAttribute, InstancedBufferGeometry, Matrix4, Mesh, OneFactor, RawShaderMaterial, ZeroFactor, type Color, type PerspectiveCamera, type Vector3 } from "three";
import { bellForm, clapper, driftForm, keeps, much, newBell, newDraught, rope, stepBell, stepDraught } from "../../../inside/left/bell";
import { DOOR_AT, HIDDEN_AT, printsIn, wayTo } from "../../../inside/left/house";
import { BELL, HEAP, SHAFT, type Print } from "../../../inside/left/shape";
import { createLantern } from "../lantern";
import { lanternUniforms } from "../lantern.glsl";
import { THROUGH_GLSL } from "../left.glsl";
import { f, ROOM_HEAD } from "../room.glsl";
import { TURN_GLSL } from "../../sure.glsl";
import { showTrickles } from "../trickle";
import type { Raises } from "../works";

/** Light in the dust. One looks through it at so many places: how thick the dust is there, and that it is cut into threads by the edges of the break. In its middle falls sand. */
const SHAFT_VERTEX = ROOM_HEAD + TURN_GLSL + THROUGH_GLSL + /* glsl */`
uniform mat4 viewMatrix, projectionMatrix; in vec3 position; out vec3 vW;
void main() { vec3 x = normalize(cross(UP, vec3(0.0, 0.0, 1.0))), z = cross(x, UP); float t = mix(-1.6, LONG_ + 0.6, position.z); vW = SPOT + UP * t + (x * position.x + z * position.y) * mix(1.55, 1.15, position.z);
  // (Drawn by its far side; but whatever stands behind its middle is behind it, and whatever stands before that is not.)
  vec4 c = projectionMatrix * viewMatrix * vec4(vW, 1.0); vec3 to = uEyeAt - vW; float d = length(to); vec4 n = projectionMatrix * viewMatrix * vec4(vW + to * min(0.96, 1.9 / d), 1.0); gl_Position = vec4(c.xy, clamp(n.z / max(n.w, 0.05), -0.999, 1.0) * c.w, c.w); }`;
const SHAFT_FRAGMENT = ROOM_HEAD + TURN_GLSL + THROUGH_GLSL + /* glsl */`
in vec3 vW; out vec4 o; const vec3 TOP = SPOT + UP * LONG_, SLOPE = ${`vec3(${(([a, b, c]) => { const x = a - HEAP.x, z = c - HEAP.z, l = Math.hypot(x, z), k = Math.hypot(HEAP.k, 1); void b; return [HEAP.k * x / l / k, 1 / k, HEAP.k * z / l / k]; })(SHAFT.spot).map(f).join(", ")})`};
float n2(vec2 p) { vec2 i = floor(p), g = fract(p); g = g * g * (3.0 - 2.0 * g); vec4 h = fract(sin(vec4(dot(i, vec2(127.1, 311.7)), dot(i + vec2(1.0, 0.0), vec2(127.1, 311.7)), dot(i + vec2(0.0, 1.0), vec2(127.1, 311.7)), dot(i + 1.0, vec2(127.1, 311.7)))) * 43758.5453); return mix(mix(h.x, h.y, g.x), mix(h.z, h.w, g.x), g.y); }
void main() {
  vec3 d = normalize(vW - uEyeAt), e = uEyeAt - SPOT; float du = dot(d, UP), eu = dot(e, UP); vec3 a3 = d - UP * du, b3 = e - UP * eu; float a = max(dot(a3, a3), 1e-4), b = dot(a3, b3), h = b * b - a * (dot(b3, b3) - 2.2), sum = 0.0; if (h <= 0.0) { o = vec4(0.0); return; }
  h = sqrt(h); float t0 = max((-b - h) / a, 0.15), t1 = (-b + h) / a, step_ = (t1 - t0) / 7.0; if (t1 <= t0) { o = vec4(0.0); return; } vec3 x = normalize(cross(UP, vec3(0.0, 0.0, 1.0))), z = cross(x, UP); /* (Not at the same places for all pixels: else one would see seven slices of it.) */ float jitter = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  for (int i = 0; i < 7; i++) { vec3 p = uEyeAt + d * (t0 + step_ * (float(i) + 0.32 + 0.36 * jitter)); vec2 s = inShaft(p); if (s.x > 1.25 || s.y > LONG_) continue; vec3 r = p - SPOT; vec2 q = vec2(dot(r, x), dot(r, z)) / mix(${f(SHAFT.r0)}, ${f(SHAFT.r1)}, clamp(s.y / LONG_, 0.0, 1.0));
    float threads = 0.10 + 1.5 * n2(q * 3.7 + 7.0) * (0.35 + 1.1 * n2(q * 9.0 + 2.0)), drifts = 0.70 + 0.45 * n2(vec2(q.x * 1.7 + 0.05 * uSeconds, s.y * 0.75 + 0.10 * uSeconds)); sum += smoothstep(1.16, 0.55, s.x) * threads * drifts * smoothstep(0.0, 0.25, dot(p - SPOT, SLOPE)) * (0.75 + 0.6 * exp(-s.y * 0.5)) * smoothstep(LONG_, LONG_ - 1.4, s.y); }
  // The thread of sand that still falls from the break: straight down, faster and faster.
  vec2 f0 = vec2(${f(SHAFT.top[0] + 0.12)}, ${f(SHAFT.top[2] + 0.10)}), eh = uEyeAt.xz - f0; float ah = max(dot(d.xz, d.xz), 1e-4), th = -dot(eh, d.xz) / ah, off = length(eh + d.xz * th), y = uEyeAt.y + d.y * th, fell = max(TOP.y - y, 0.0), wide = 0.012 + 0.006 * fell + 0.0012 * th; float streak = 0.35 + 0.9 * n2(vec2(off * 60.0 * sign(d.x * eh.y - d.z * eh.x), (uSeconds - sqrt(2.0 * fell / 9.8)) * 11.0)); float falls_ = exp(-off * off / (wide * wide)) * streak * step(0.0, th) * step(y, TOP.y) * smoothstep(${f(HEAP.k * (HEAP.r - 0.75) - 0.25)}, ${f(HEAP.k * (HEAP.r - 0.75) + 0.1)}, y) * 0.020 / wide;
  float ahead = 0.70 + 0.9 * pow(max(dot(d, UP), 0.0), 3.0); float haze = sum * step_ * 0.095 * ahead; /* (However deep one looks into it: it never gets brighter than what it is made of.) */ haze = 0.55 * (1.0 - exp(-haze / 0.55)); o = vec4(through() * (haze + falls_ * 0.36 * vec3(0.95, 0.80, 0.62)), 0.0);
}`;
/** Footprints: each a small piece of ground that lies a finger deeper; only what that does to the light is drawn, over whatever is there. */
const PRINT_VERTEX = ROOM_HEAD + /* glsl */`
uniform mat4 viewMatrix, projectionMatrix; in vec2 aCorner; in vec4 aAt; in vec4 aUp; out vec2 vC; out vec3 vW; flat out vec4 vUp; flat out vec2 vWay; void main() {
  float s = sin(aAt.w), c = cos(aAt.w); vec2 way = vec2(s, -c), side = vec2(c, s), at = way * aCorner.y * 0.220 + side * aCorner.x * 0.120; vec3 n = normalize(vec3(aUp.x, 1.0, aUp.z)); vW = aAt.xyz + vec3(at.x, 0.006 - (at.x * aUp.x + at.y * aUp.z), at.y); vUp = vec4(n, aUp.w); vWay = way; vC = aCorner; vec4 p = projectionMatrix * viewMatrix * vec4(vW, 1.0), q = projectionMatrix * viewMatrix * vec4(mix(vW, uEyeAt, 0.035), 1.0); gl_Position = vec4(p.xy, q.z / q.w * p.w, p.w); }`;
const PRINT_FRAGMENT = ROOM_HEAD + /* glsl */`
uniform vec4 uLantern; in vec2 vC; in vec3 vW; flat in vec4 vUp; flat in vec2 vWay; out vec4 o;
// (A boot, pressed in: round at the heel, narrow under the arch, broad before it; and round it a little wall that it has pushed up.)
float deep(vec2 p) { float left = vUp.w > 0.0 ? 1.0 : -1.0, y = p.y / 0.80, x = p.x - left * (0.10 * y - 0.16 * y * y + 0.05), w = 0.375 + 0.065 * y + 0.055 * cos(4.6 * y - 1.5) - 0.12 * smoothstep(0.55, 1.05, y), m = x * x / (w * w) + pow(y * y, 2.5); return -smoothstep(1.35, 0.35, m) * (0.86 + 0.14 * smoothstep(0.35, 0.6, abs(y + 0.18))) + 0.26 * smoothstep(1.0, 1.7, m) * smoothstep(3.4, 1.7, m); }
void main() {
  float e = 0.07, h0 = deep(vC), hx = deep(vC + vec2(e, 0.0)) - h0, hy = deep(vC + vec2(0.0, e)) - h0, much = abs(vUp.w), far = distance(uEyeAt, vW), fade = much * smoothstep(13.0, 7.0, far); vec2 side = vec2(-vWay.y, vWay.x); vec2 g = (side * hx / 0.120 + vWay * hy / 0.220) / e * 0.021;
  vec3 n = vUp.xyz, N = normalize(n - vec3(g.x, 0.0, g.y)), to = uLantern.xyz - vW; to /= max(length(to), 1e-3); float k = (max(dot(N, to), 0.0) + 0.10) / (max(dot(n, to), 0.0) + 0.10); k = clamp(k, 0.25, 1.9) * (1.0 + 0.42 * min(h0, 0.0)); o = vec4(vec3(mix(1.0, k, fade)), 1.0);
}`;
/** One's own feet: so many of them are remembered. */
const OWN = 56;

export const leftWorks: Raises = function* (inside, house) {
  const hall = inside.part(0)!, b = newBell(), wind = newDraught(), anywhere = (m: Mesh, order: number): void => { hall.hang(m, order); inside.scene.add(m); }; house.opened = 0;
  const bell = hall.moving(bellForm()); yield false; const tongue = hall.moving(clapper()); yield false; const hemp = hall.moving(rope()); yield false; const heap = hall.moving(driftForm(), 1); yield false;
  const making = createLantern(hall, house, (k) => inside.part(k), anywhere); let lantern; for (;;) { const s = making.next(); if (s.done) { lantern = s.value; break; } yield false; }
  // --- The shaft of light -------------------------------------------------------------------------------------------------------------------------
  { const N = 18, at: number[] = [], index: number[] = []; for (let j = 0; j <= 1; j++) for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2; at.push(Math.cos(a), Math.sin(a), j); if (i < N && j < 1) index.push(i, i + 1, i + N + 2, i, i + N + 2, i + N + 1); } const o = at.length / 3; for (const j of [0, 1]) { at.push(0, 0, j); for (let i = 0; i < N; i++) index.push(o + j, j * (N + 1) + (j ? i : i + 1), j * (N + 1) + (j ? i + 1 : i)); }
    const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array(at), 3)); g.setIndex(index); hall.hang(new Mesh(g, new RawShaderMaterial({ name: "shaft", glslVersion: GLSL3, uniforms: hall.uniforms, vertexShader: SHAFT_VERTEX, fragmentShader: SHAFT_FRAGMENT, transparent: true, depthWrite: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneFactor, side: 1 })), 3); } yield false;
  // --- Footprints -------------------------------------------------------------------------------------------------------------------------------------
  const old = printsIn(house), many = old.length + OWN, prints = new Float32Array(many * 4), ups = new Float32Array(many * 4), P = new InstancedBufferAttribute(prints, 4), U = new InstancedBufferAttribute(ups, 4), press = (i: number, p: Print, y: number, deep: number, h = (x: number, z: number): number => house.floor(x, z, y + 0.3)): void => { const e = 0.12, y0 = h(p.x, p.z), gx = (h(p.x + e, p.z) - h(p.x - e, p.z)) / (2 * e), gz = (h(p.x, p.z + e) - h(p.x, p.z - e)) / (2 * e); prints.set([p.x, y0, p.z, p.yaw], i * 4); ups.set([-gx, 1, -gz, y0 < -50 || Math.hypot(gx, gz) > 1.2 ? 0 : (p.left ? 1 : -1) * deep], i * 4); };
  /* (Where the drift is now they lead under it.) */ old.forEach((p, i) => press(i, p, 0, p.deep, house.part(p.x, p.z) ? undefined : (x, z) => hall.room.floor(x, z, 0))); { const g = new InstancedBufferGeometry(); g.setAttribute("aCorner", new BufferAttribute(new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), 2)); g.setIndex([0, 1, 2, 0, 2, 3]); P.usage = U.usage = 35048; g.setAttribute("aAt", P); g.setAttribute("aUp", U); g.instanceCount = many; anywhere(new Mesh(g, new RawShaderMaterial({ name: "prints", glslVersion: GLSL3, uniforms: { ...hall.uniforms, ...lanternUniforms }, vertexShader: PRINT_VERTEX, fragmentShader: PRINT_FRAGMENT, transparent: true, depthWrite: false, side: 2, blending: CustomBlending, blendSrc: DstColorFactor, blendDst: ZeroFactor })), 1); } yield false;
  const falls = showTrickles(hall, undefined, [0.82, 0.70, 0.54], undefined, true); yield false;
  // People and whatever one picks up stand in the light of the lamp as well.
  const lit = new Set<number>(), lights = (k: number): void => { const p = inside.part(k); if (!p || lit.has(k)) return; lit.add(k); const was = p.probe, o = { x: 0, z: 0 }; p.probe = (x, y, z, out, own) => { was(x, y, z, out, false); if (!k) { /* (All daylight has come down the shaft: left.glsl.ts.) */ const { uSkyTint, uSunTint_, uSunAt } = hall.uniforms, sky = uSkyTint.value as Color, sun = uSunTint_.value as Color, t = Math.max(0, Math.min(1, (uSunAt.value as Vector3).y / 0.45)), up = 0.34 * t * t * (3 - 2 * t); for (const [i, c] of (["r", "g", "b"] as const).entries()) out[i] *= 1.8 * (1.15 + up * sun[c] / Math.max(sky[c], 1e-5)); } house.back(k, x, z, o); lantern.shine(o.x, y, o.z, out); if (own) { const t = house.parts[k].turn, c = Math.cos(t), s = Math.sin(t); for (const i of [3, 9]) { const a = out[i], d = out[i + 2]; out[i] = a * c - d * s; out[i + 2] = a * s + d * c; } } }; };
  const m = new Matrix4(), q = new Matrix4(), turn = house.parts[HIDDEN_AT].turn, way = { x: 0, z: -1 }, at = { x: 0, z: 0, y: -99 }, foot = { x: 0, z: 0, n: 0 }; let found = false; heap.each!.setXYZ(0, 0, 0, 0);
  return {
    says: "pullIt", get much() { return much(b); }, get runs() { return wind.blows; },
    step(held, dt, hears) {
      const what = stepBell(b, held, dt); if (what === "rings") hears("bell", 0, BELL.y - 1.2, 0, Math.min(1, 0.6 + b.strokes * 0.13)); else if (what === "creaks") hears("wood", BELL.rope, BELL.y, 0, 0.22); else if (what === "runs") { hears("dust", 0, 8, 6, 1); hears("dust", DOOR_AT(house).x, 1, DOOR_AT(house).z, 1); }
      house.opened = b.gone >= 0.96 ? 1 : b.gone; if (at.y > -50) { found ||= house.part(at.x, at.z) === HIDDEN_AT; if (stepDraught(wind, found, dt, Math.random)) wayTo(house, at.x, at.z, way); }
    },
    show(t, over, eye?: PerspectiveCamera) {
      for (let k = 0; k < house.parts.length; k++) lights(k); const { uBell } = lanternUniforms;
      m.makeRotationX(b.a).setPosition(0, BELL.y, 0); const s = Math.sin(b.a), c = Math.cos(b.a), mid = 1.25; uBell.value.set(0, BELL.y - c * mid, -s * mid, b.sound); bell.put(m, [0, 3.1, 0]); m.makeRotationX(b.c).setPosition(0, BELL.y, 0); tongue.put(m, [0, 3.1, 0]);
      m.makeScale(1, 1 + BELL.wheel * b.a / (BELL.y - BELL.low), 1).premultiply(q.makeRotationX(0.03 * b.v)).premultiply(q.makeTranslation(BELL.rope, BELL.y, BELL.wheel + 0.016)); hemp.put(m, [BELL.rope, 1.4, BELL.wheel]);
      heap.each!.setX(0, b.gone); heap.each!.needsUpdate = true; m.makeRotationY(turn); house.back(HIDDEN_AT, 0, 10.6, way0); heap.put(m, [way0.x, 1.4, way0.z]); falls.show(Math.max(over, b.falls));
      if (!eye) return; at.x = eye.matrixWorld.elements[12]; at.y = eye.matrixWorld.elements[13]; at.z = eye.matrixWorld.elements[14];
      // One's own feet, on whatever is dusty enough.
      { const dx = at.x - foot.x, dz = at.z - foot.z, d = Math.hypot(dx, dz); if (d > 0.72) { if (d < 2) { const left = foot.n % 2 === 0, yaw = Math.atan2(dx, -dz), e = (left ? -1 : 1) * 0.105, i = old.length + foot.n % OWN, y = at.y - 1.68; press(i, { x: at.x + Math.cos(yaw) * e, z: at.z + Math.sin(yaw) * e, yaw: yaw + (left ? -0.1 : 0.1), left }, y, 1); if (Math.abs(prints[i * 4 + 1] - y) > 0.25) ups[i * 4 + 3] = 0; P.needsUpdate = U.needsUpdate = true; } foot.x = at.x; foot.z = at.z; foot.n++; } }
      // (The deep sound makes the flame tremble.)
      lantern.show(t, eye, keeps(wind) * (1 - 0.10 * b.sound * (0.5 + 0.5 * Math.sin(t * 31))), way, wind.blows);
    },
  };
};
const way0 = { x: 0, z: 0 };
