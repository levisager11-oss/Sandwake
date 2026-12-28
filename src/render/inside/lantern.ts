// The lamp one carries through an abandoned haven: held low on the left, brass, a glass and a flame in it that ducks and leans when the draught goes by. With every step it swings a little, and so does its light; and in that light hangs dust, which shows as well where the draught goes to.
import { AddEquation, BufferAttribute, BufferGeometry, CustomBlending, GLSL3, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, OneFactor, RawShaderMaterial, Vector2, Vector3, Vector4, type IUniform, type PerspectiveCamera } from "three";
import type { House } from "../../inside/house";
import { mix, raise, TAU, type P3 } from "../../inside/form";
import { made } from "../../inside/left/kit";
import { THROUGH_GLSL } from "./left.glsl";
import { lanternUniforms } from "./lantern.glsl";
import type { Shown } from "./part";
import { f, ROOM_HEAD } from "./room.glsl";
import { TURN_GLSL } from "../sure.glsl";
import { SHAFT } from "../../inside/left/shape";

/** Where in the picture its flame is (-1 to 1, to the right), how high over the lower edge (m: its foot is cut off by it), how far before the eyes (m); and where its light comes from: to the left, ahead, below the eyes. */
const PLACE = [-0.72, 0.122, 0.57] as const, LIGHT = [0.30, 0.16, 0.46] as const;
/** How bright it is. */
export const BRIGHT = 5.2;
const glows = { transparent: true, depthWrite: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneFactor } as const;

/** Both the lamp and its flame stand at one place in the picture, however wide that is, upright in the room, and before everything else. */
const HELD = /* glsl */`
uniform vec4 uSways; // how far it hangs aside and ahead (radians), how far it lags behind (m)
vec4 held(vec3 p, out vec3 way) {
  vec3 C = vec3(vec2(${f(PLACE[0] * PLACE[2])} / projectionMatrix[0][0], ${f(-PLACE[2])} / projectionMatrix[1][1] + ${f(PLACE[1])}) + uSways.zw, ${f(-PLACE[2])}); vec3 up = mat3(viewMatrix) * vec3(0.0, 1.0, 0.0); up = normalize(mix(vec3(0.0, 1.0, 0.0), up, 0.75) + vec3(uSways.x, 0.0, uSways.y)); vec3 x = normalize(cross(up, vec3(0.0, 0.0, 1.0))), z = cross(x, up);
  way = x * p.x + up * p.y + z * p.z; vec3 at = C + way; vec4 q = projectionMatrix * vec4(at, 1.0); q.z = (-1.0 + 0.03 * clamp((-at.z - 0.25) / 0.6, 0.0, 1.0)) * q.w; return q;
}
`;
const BODY_VERTEX = "precision highp float;\nuniform mat4 viewMatrix, projectionMatrix;\n" + HELD + /* glsl */`
in vec3 position, normal, aTint; in vec4 aHow; out vec3 vP, vN, vV, vTint; out float vShine;
void main() { vec3 way; gl_Position = held(position, way); vec3 n; held(normal, n); vP = position; vN = normal; vV = way; vTint = aTint; vShine = aHow.z; }`;
/** Brass before one's own eyes: from inside the flame shines on it, from outside only what the room gives back; its edges shine. */
const BODY_FRAGMENT = ROOM_HEAD + /* glsl */`
uniform vec4 uLantern; uniform float uKeeps, uTone; uniform vec3 uRound; in vec3 vP, vN, vV, vTint; in float vShine; out vec4 o;
float h_(vec3 p) { return fract(sin(dot(floor(p), vec3(127.1, 311.7, 74.7))) * 43758.5453); }
void main() {
  vec3 n = normalize(vN), to = vec3(0.0, 0.008, 0.0) - vP; float q = dot(to, to), in_ = max(dot(n, to * inversesqrt(q)), 0.0); vec3 warm = vec3(1.0, 0.72, 0.42), v = vec3(0.0, 0.32, 0.94);
  float worn = 0.90 + 0.10 * sin(vP.y * 210.0 + 3.0 * sin(vP.x * 90.0)) * sin(vP.z * 130.0 + vP.y * 70.0), spots = smoothstep(0.80, 0.98, h_(vP * 420.0)) * 0.22; vec3 tint = vTint * worn * (1.0 - spots);
  vec3 r = reflect(-v, n); float shines = pow(max(r.y * 0.4 + 0.6 * r.z, 0.0), 3.0) * 0.6 + pow(max(dot(r, normalize(vec3(0.5, 0.35, 0.6))), 0.0), 26.0) * 2.2, edge = pow(1.0 - max(dot(n, v), 0.0), 3.0);
  vec3 c = tint * uRound * (0.55 + 0.45 * n.y) * 1.3 + vTint * 2.4 * uRound * shines * vShine + vTint * uRound * edge * 0.9; c += tint * warm * uKeeps * uTone * in_ * min(0.0011 / q, 2.4) * 3.0; o = vec4(max(c, 0.0), 1.0);
}`;
const FLAME_VERTEX_ = "precision highp float;\nuniform mat4 viewMatrix, projectionMatrix;\n" + HELD + /* glsl */`
in vec3 position; out vec2 vC; void main() { vec3 way; vC = position.xy; gl_Position = held(position, way); }`;
/** The flame: a drop of light on a wick, blue at its foot; `uBends`: how far it leans to the right and away from one, in the picture. Round it the glass, which one only sees by what shines in it. */
const FLAME_FRAGMENT_ = ROOM_HEAD + /* glsl */`
uniform float uKeeps, uTone; uniform vec2 uBends; in vec2 vC; out vec4 o;
void main() {
  float t = uSeconds, trembles = 0.05 * sin(t * 11.3) * sin(t * 6.7 + 1.0), low = sqrt(clamp(uKeeps, 0.05, 1.2)), high = 0.056 * mix(0.45, 1.0, low) * (1.0 + trembles) * (1.0 - 0.25 * abs(uBends.y)); vec2 q = vC - vec2(0.0, -0.014); float l = length(q);
  float turn = (uBends.x * 1.25 + 0.05 * sin(t * 5.1) * sin(t * 2.3)) * smoothstep(-0.2, 1.0, l / high), c = cos(turn), s = sin(turn); vec2 p = vec2(c * q.x - s * q.y, s * q.x + c * q.y); float y = p.y / high, w = 0.0098 * mix(0.75, 1.0, low) * sqrt(max(y + 0.12, 0.0)) * max(1.0 - y, 0.0) * 2.1, d = abs(p.x) / max(w, 1e-4), in_ = smoothstep(1.0, 0.55, d) * step(-0.12, y) * step(y, 1.0);
  vec3 body = mix(vec3(1.0, 0.46, 0.12), vec3(1.0, 0.83, 0.50), smoothstep(1.0, 0.25, d)) * mix(1.0, 0.55, smoothstep(0.45, 1.0, y)); vec3 col = body * in_ * 7.5 * mix(0.5, 1.0, low) + vec3(0.10, 0.22, 0.75) * smoothstep(0.012, 0.0, length(q - vec2(0.0, 0.002))) * 0.8;
  vec2 m = q - vec2(uBends.x * 0.02, 0.022); float r = length(m); col += vec3(1.0, 0.56, 0.22) * uKeeps * (0.85 * exp(-r * 62.0) + 0.16 * exp(-r * 21.0)) * smoothstep(0.17, 0.10, length(vC));
  // The glass: a thin bright line at either side, and the flame once more, small and pale, in its back.
  float glass = smoothstep(-0.036, -0.026, vC.y) * smoothstep(0.076, 0.066, vC.y), side = abs(vC.x); col += vec3(1.0, 0.70, 0.40) * uKeeps * glass * (0.30 * exp(-pow((side - 0.0425) / 0.0016, 2.0)) + 0.10 * exp(-pow((side - 0.036) / 0.0045, 2.0)) + 0.55 * exp(-pow((vC.x - 0.026) / 0.0022, 2.0) - pow((vC.y - 0.018) / 0.013, 2.0)));
  o = vec4(col * uTone, 0.0);
}`;
/** Dust: hardly a point of light each. Most of it hangs round whoever carries the lamp; the rest is in the shaft of daylight. */
const MOTE_VERTEX = ROOM_HEAD + TURN_GLSL + THROUGH_GLSL + /* glsl */`
uniform mat4 viewMatrix, projectionMatrix; uniform vec4 uLantern, uLeans; uniform vec3 uEye, uDrift; uniform float uPixel; in vec2 aCorner; in vec4 aSeed; out vec2 vC; out vec3 vLit;
void main() {
  float t = uSeconds, near_ = step(aSeed.w, 1.0); vec3 w = vec3(sin(t * 0.31 + aSeed.x * 40.0), 0.6 * sin(t * 0.23 + aSeed.y * 50.0), cos(t * 0.27 + aSeed.z * 45.0)) * 0.16, p, lit;
  if (near_ > 0.5) { vec3 b = aSeed.xyz * 4.6 + w + uDrift; p = uEye + mod(b - uEye + 2.3, 4.6) - 2.3; vec3 to = uLantern.xyz - p; float q = dot(to, to); lit = vec3(1.0, 0.64, 0.32) * uLantern.w * uLampTint.r * 0.42 / (0.12 + q) * smoothstep(2.3, 1.5, distance(p, uEye)); }
  else { float a = aSeed.x * 6.2832 + 0.05 * t, r = 1.05 * sqrt(aSeed.y), h = mod(aSeed.z * LONG_ - t * 0.05, LONG_ * 0.9); vec3 x = normalize(cross(UP, vec3(0.0, 0.0, 1.0))), z = cross(x, UP); p = SPOT + UP * h + (x * cos(a) + z * sin(a)) * r + w * 1.4 + uLeans.xyz * uLeans.w * 0.25; lit = through() * 0.55 * smoothstep(1.02, 0.80, inShaft(p).x); }
  float d = distance(p, uEye); vec4 c = viewMatrix * vec4(p, 1.0); vec2 blown = (viewMatrix * vec4(uLeans.xyz, 0.0)).xy * uLeans.w * near_; float len = length(blown), size = max((0.0010 + 0.0016 * fract(aSeed.x * 97.0)), d * uPixel * 0.75), dim = min(1.0, (0.0022 / size) * (0.0022 / size) * 2.0); vec2 e = len > 0.02 ? blown / len : vec2(1.0, 0.0); vec2 off = e * aCorner.x * size * (1.0 + 9.0 * len) + vec2(-e.y, e.x) * aCorner.y * size; c.xy += off; vC = aCorner;
  vLit = lit * dim * smoothstep(0.45, 1.3, d) / (1.0 + 3.0 * len); gl_Position = projectionMatrix * c; }`;
const MOTE_FRAGMENT = "precision highp float; in vec2 vC; in vec3 vLit; out vec4 o; void main() { o = vec4(vLit * smoothstep(1.0, 0.1, length(vC)), 0.0); }";

export interface Lantern {
  /** Once a picture: whose eyes, how much of its light it keeps, which way the draught goes (in the space of the house) and how strong it is. */
  show(t: number, eye: PerspectiveCamera, keeps: number, way: { x: number; z: number }, blows: number): void;
  /** Its light at a place in the house, for whatever moves about there: adds it to the light of lamps (6 to 11 of a probe). */
  shine(x: number, y: number, z: number, out: Float32Array): void;
}
export function* createLantern(hall: Shown, house: House, parts: (k: number) => Shown | null, hang: (m: Mesh, order: number) => void): Generator<boolean, Lantern> {
  const at = new Vector3(), ahead = new Vector3(), was = new Vector3(0, -99, 0), drift = new Vector3(), sways: IUniform = { value: new Vector4() }, keeps_: IUniform = { value: 1 }, tone: IUniform = { value: 0.1 }, round_: IUniform = { value: new Vector3() }, bends: IUniform = { value: new Vector2() }, eye_: IUniform = { value: new Vector3() }, pixel: IUniform = { value: 0.002 }, own = { uSways: sways, uKeeps: keeps_, uTone: tone, uSeconds: hall.uniforms.uSeconds };
  // --- The lamp: a round tank, four posts round the glass, a cap with holes in it, a handle that leads out of the picture ---------------------------
  const BRASS_ = { skin: 1, size: 0.4, tint: [0.50, 0.350, 0.165] as P3, shine: 0.8, rough: 0.3 } as const, DARK = { ...BRASS_, tint: [0.25, 0.175, 0.090] as P3, shine: 0.45 }; const form = made((m) => {
    m.turned("tank", BRASS_, 0, 0, 0, [[0.030, -0.150], [0.052, -0.146], [0.056, -0.132], [0.050, -0.122], [0.064, -0.100], [0.069, -0.074], [0.064, -0.052], [0.052, -0.040], [0.050, -0.034], [0.056, -0.031]], { round: 30, fine: 2 }); m.add("tank top", BRASS_, 30, 2, (u, v) => { const a = TAU * u, q = 0.056 * (1 - v); return [Math.sin(a) * q, -0.031 + 0.004 * v, Math.cos(a) * q]; });
    m.turned("burner", DARK, 0, 0, 0, [[0.018, -0.030], [0.015, -0.022], [0.008, -0.018], [0.007, -0.013]], { round: 14, fine: 1 }); for (let k = 0; k < 4; k++) { const a = 0.55 + TAU * k / 4, x = Math.sin(a) * 0.050, z = Math.cos(a) * 0.050; m.log("post " + k, BRASS_, [x, -0.034, z], [x, 0.078, z], 0.0026, 0.0026, 7); }
    m.turned("ring", BRASS_, 0, 0, 0, [[0.046, 0.074], [0.055, 0.074], [0.057, 0.079], [0.055, 0.085], [0.046, 0.090]], { round: 30, fine: 1 }); m.add("under the cap", BRASS_, 30, 2, (u, v) => { const a = -TAU * u, q = mix(0.047, 0.012, v); return [Math.sin(a) * q, 0.076 + 0.020 * v, Math.cos(a) * q]; });
    m.turned("cap", BRASS_, 0, 0, 0, [[0.047, 0.088], [0.044, 0.100], [0.034, 0.112], [0.020, 0.119], [0.016, 0.121], [0.016, 0.131], [0.025, 0.133], [0.024, 0.139], [0.012, 0.147], [0.001, 0.149]], { round: 30, fine: 2 });
    m.add("handle", DARK, 26, 8, (u, v) => { const a = mix(-0.6, Math.PI + 0.6, u) - Math.PI / 2, b = TAU * v, q = 0.052 + 0.0042 * Math.cos(b), x = -0.058 - Math.cos(a) * q * 0.85, y = -0.045 + Math.sin(a) * q * 1.25; return [x * 0.93 + 0.0042 * Math.sin(b) * 0.3, y, -x * 0.35 - 0.006 + 0.0042 * Math.sin(b)]; });
  }); let built; { const w = raise({ surfaces: form }, 256); for (;;) { const s = w.next(); if (s.done) { built = s.value; break; } yield false; } }
  const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(built.position, 3)); g.setAttribute("normal", new BufferAttribute(built.normal, 3)); g.setAttribute("aTint", new BufferAttribute(built.tint, 3)); g.setAttribute("aHow", new BufferAttribute(built.how, 4)); g.setIndex(new BufferAttribute(built.index, 1)); const body = new Mesh(g, new RawShaderMaterial({ name: "hand lamp", glslVersion: GLSL3, uniforms: { ...hall.uniforms, ...own, uRound: round_ }, vertexShader: BODY_VERTEX, fragmentShader: BODY_FRAGMENT, side: 2 })); hang(body, 7); yield false;
  const quad = new BufferGeometry(); quad.setAttribute("position", new BufferAttribute(new Float32Array([-0.17, -0.17, 0, 0.17, -0.17, 0, 0.17, 0.17, 0, -0.17, 0.17, 0]), 3)); quad.setIndex([0, 1, 2, 0, 2, 3]); const flame = new Mesh(quad, new RawShaderMaterial({ name: "hand flame", glslVersion: GLSL3, uniforms: { ...hall.uniforms, ...own, uBends: bends }, vertexShader: FLAME_VERTEX_, fragmentShader: FLAME_FRAGMENT_, ...glows })); hang(flame, 8); yield false;
  // --- The dust ----------------------------------------------------------------------------------------------------------------------------------------
  const NEAR = 150, IN = 170, seeds = new Float32Array((NEAR + IN) * 4); { let s = 77; const dice = (): number => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < NEAR + IN; i++) seeds.set([dice(), dice(), dice(), i < NEAR ? 0.5 : 2], i * 4); } const d = new InstancedBufferGeometry(); d.setAttribute("aCorner", new BufferAttribute(new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), 2)); d.setIndex([0, 1, 2, 0, 2, 3]); d.setAttribute("aSeed", new InstancedBufferAttribute(seeds, 4)); d.instanceCount = NEAR + IN;
  const dust = new Mesh(d, new RawShaderMaterial({ name: "dust", glslVersion: GLSL3, uniforms: { ...hall.uniforms, ...lanternUniforms, uEye: eye_, uDrift: { value: drift }, uPixel: pixel }, vertexShader: MOTE_VERTEX, fragmentShader: MOTE_FRAGMENT, ...glows })); hang(dust, 6); yield false;
  const burns = (k: number): number => ((parts(k) ?? hall).uniforms.uLampTint.value as { r: number }).r;
  let last = 0, gait = 0, yaw = 0, lag = 0, sway = 0, nod = 0; const { uLantern, uLeans } = lanternUniforms, q = { x: 0, z: 0 };
  return {
    show(t, eye, much, way, blows) {
      const dt = Math.min(0.1, Math.max(0, t - last)); last = t; at.setFromMatrixPosition(eye.matrixWorld); eye.getWorldDirection(ahead); const flat = Math.hypot(ahead.x, ahead.z) || 1e-6, fx = ahead.x / flat, fz = ahead.z / flat, turned = Math.atan2(fx, -fz);
      const far = was.y < -50 ? 0 : Math.hypot(at.x - was.x, at.z - was.z), pace = dt > 0 && far < 1 ? far / dt : 0; was.copy(at); gait += Math.min(far, 0.5) * Math.PI / 0.80; const spun = dt > 0 ? Math.atan2(Math.sin(turned - yaw), Math.cos(turned - yaw)) / dt : 0; yaw = turned;
      // (It lags behind when one turns, and swings with one's steps.)
      const k = 1 - Math.exp(-7 * dt); lag += (Math.max(-0.05, Math.min(0.05, spun * 0.014)) - lag) * k; const go = Math.min(1, pace / 2); sway += (go * 0.050 * Math.sin(gait) + lag * 1.6 - sway) * k; nod += (go * 0.035 * Math.sin(gait * 2 + 0.7) - nod) * k; (sways.value as Vector4).set(sway + 0.006 * Math.sin(t * 0.9), nod, -lag + 0.004 * go * Math.sin(gait), 0.005 * go * Math.sin(gait * 2) + 0.0022 * Math.sin(t * 1.3));
      // Its light comes from about where one sees it, and never out of a wall.
      q.x = at.x + fz * LIGHT[0] * 1 + fx * LIGHT[1]; q.z = at.z - fx * LIGHT[0] + fz * LIGHT[1]; house.solid(q, at.y - 1.6, () => true); const dx = q.x - at.x, dz = q.z - at.z, l = Math.hypot(dx, dz), m = l > 0.36 ? 0.36 / l : 1, flicker = 1 + 0.035 * Math.sin(t * 9.3) * Math.sin(t * 5.9 + 1) + 0.02 * Math.sin(t * 17.1);
      uLantern.value.set(at.x + dx * m + 0.25 * sway * -fz, at.y - LIGHT[2] + 0.02 * nod, at.z + dz * m + 0.25 * sway * fx, BRIGHT * much * flicker); keeps_.value = much * flicker; uLeans.value.set(way.x, 0, way.z, blows); drift.x += way.x * blows * 1.5 * dt; drift.z += way.z * blows * 1.5 * dt; drift.y -= 0.02 * dt;
      (bends.value as Vector2).set(way.x * -fz + way.z * fx, way.x * fx + way.z * fz).multiplyScalar(blows); (eye_.value as Vector3).copy(at); pixel.value = Math.tan(eye.fov * Math.PI / 360) / 540; /* (The hall knows the hour only while it is seen.) */ const lit = burns(house.part(at.x, at.z)); tone.value = lit * 5; (round_.value as Vector3).set(1.0, 0.74, 0.46).multiplyScalar(lit * BRIGHT * much * 0.10);
    },
    shine(x, y, z, out) {
      const L = uLantern.value, dx = L.x - x, dy = L.y - y, dz = L.z - z, r2 = dx * dx + dy * dy + dz * dz, l = Math.sqrt(r2) || 1e-3, lit = burns(house.part(x, z)), back = L.w * 0.55 / (1 + 0.10 * r2), straight = lit * L.w * 0.42 / (0.35 + r2 ** 0.88), a = out[6] * back, all = a + straight || 1e-6; out[6] = a + straight; out[7] = out[7] * back * 0.70 + straight * 0.70; out[8] = out[8] * back * 0.40 + straight * 0.40; const w = straight / all * 0.9; out[9] = out[9] * (1 - w) + dx / l * w; out[10] = out[10] * (1 - w) + dy / l * w; out[11] = out[11] * (1 - w) + dz / l * w;
    },
  };
}
