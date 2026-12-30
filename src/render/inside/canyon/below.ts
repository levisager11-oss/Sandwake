// What is small out there because it is far away: birds that circle under one's feet, the landing at the river to which the basket goes down, with its boats and tents, the rope that hangs down there from the basket, and the lamps that burn there at night.
// One piece, moved by its vertices; coloured as things are that stand so far off in the haze of the canyon (canyon.glsl.ts). Everything is brought nearer on the line it is seen along, so that it lies before the box on which the canyon is drawn.
import { BufferAttribute, BufferGeometry, CustomBlending, GLSL3, Mesh, OneFactor, OneMinusSrcAlphaFactor, RawShaderMaterial, Vector4, type IUniform } from "three";
import { HOLE } from "../../../inside/canyon/plan";
import type { Winch } from "../../../inside/canyon/winch";
import { CANYON_HAZE } from "../canyon.glsl";
import type { Shown } from "../part";
import { ROOM_HEAD } from "../room.glsl";

type V3 = readonly [number, number, number];
/** The landing: where the rope ends, straight below the hole and a little out from it. */
const AT: V3 = [HOLE.x - 11.5, -93.6, HOLE.z + 2.5];
/** So many birds, in flocks: the middle of the circle, how large that is, how high, how many. */
const FLOCKS: readonly (readonly [number, number, number, number, number])[] = [[-9.5, 1.0, 7.0, -38, 6], [-15, -7, 11, -55, 5], [-30, -22, 13, -9, 5], [-34, 9, 15, 7, 4]];
/** What a point does: 0 stands still; 1 belongs to a bird; 2 to the rope; 3 is a lamp. */
const STILL = 0, BIRD = 1, ROPE = 2, LAMP = 3;

export function showBelow(hall: Shown): { show(w: Winch): void } {
  const at: number[] = [], own: number[] = [], tint: number[] = [], index: number[] = [];
  const put = (p: V3, o: readonly [number, number, number, number], c: V3): number => { at.push(...p); own.push(...o); tint.push(...c); return at.length / 3 - 1; }, face = (...p: number[]): void => { for (let i = 2; i < p.length; i++) index.push(p[0], p[i - 1], p[i]); };
  // The landing: planks on stones out into the water, bales, two boats, three round tents, a few people; as large as they are.
  const C = (x: number, y: number, z: number): V3 => [AT[0] + x, AT[1] + y, AT[2] + z], S = [STILL, 0, 0, 0] as const, flat = (x: number, z: number, hx: number, hz: number, turn: number, y: number, c: V3): void => { const k = Math.cos(turn), s = Math.sin(turn); face(...([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([a, b]) => put(C(x + k * a * hx + s * b * hz, y, z - s * a * hx + k * b * hz), S, c))); }, cone = (x: number, z: number, r: number, h: number, c: V3, d: V3): void => { const N = 9, top = put(C(x, h, z), S, d), ring = Array.from({ length: N }, (_, i) => { const a = i / N * Math.PI * 2; return put(C(x + Math.sin(a) * r, 0, z + Math.cos(a) * r), S, i % 3 ? c : [c[0] * 0.55, c[1] * 0.55, c[2] * 0.55]); }); ring.forEach((p, i) => face(top, p, ring[(i + 1) % N])); };
  flat(-2.2, 0, 3.0, 0.70, 0.10, 0.5, [0.20, 0.145, 0.095]); flat(-5.2, 0.3, 0.70, 1.7, 0.10, 0.5, [0.17, 0.125, 0.085]); for (const [x, z, turn, c] of [[-4.1, 3.0, 0.25, [0.20, 0.09, 0.05]], [-6.7, -1.6, -0.15, [0.07, 0.13, 0.19]]] as const) { const k = Math.cos(turn), s = Math.sin(turn), L = 2.6, W = 0.62, Q = (l: number, w: number, y: number, d: V3): number => put(C(x + s * l + k * w, y, z + k * l - s * w), S, d); face(...[[-L, 0], [-L * 0.5, W], [L * 0.45, W], [L, 0], [L * 0.45, -W], [-L * 0.5, -W]].map(([l, w]) => Q(l, w, 0.35, c))); face(...[[-L * 0.8, 0], [-L * 0.45, W * 0.68], [L * 0.4, W * 0.68], [L * 0.78, 0], [L * 0.4, -W * 0.68], [-L * 0.45, -W * 0.68]].map(([l, w]) => Q(l, w, 0.36, [0.36, 0.28, 0.18]))); }
  cone(4.0, -4.6, 1.9, 2.3, [0.58, 0.46, 0.31], [0.66, 0.54, 0.38]); cone(5.6, 0.4, 1.7, 2.1, [0.46, 0.105, 0.055], [0.54, 0.17, 0.09]); cone(4.2, 5.0, 2.0, 2.4, [0.52, 0.29, 0.075], [0.64, 0.41, 0.14]); for (const [x, z, c] of [[0.9, 1.0, [0.62, 0.51, 0.36]], [1.5, 0.3, [0.42, 0.10, 0.055]], [1.3, 1.6, [0.55, 0.44, 0.29]], [2.6, -1.4, [0.10, 0.17, 0.27]], [-1.6, -0.3, [0.58, 0.47, 0.33]]] as const) flat(x, z, 0.42, 0.38, x, 0.7, c); for (const [x, z, c] of [[0.1, -0.9, [0.045, 0.07, 0.16]], [3.0, 1.2, [0.33, 0.075, 0.04]], [-4.4, -0.1, [0.60, 0.50, 0.36]], [3.4, -2.2, [0.06, 0.05, 0.05]]] as const) flat(x, z, 0.24, 0.17, z, 1.6, c);
  // The rope: a band that always turns its face to whoever looks, from the bottom of the basket down to the landing; and three lamps.
  { const N = 14; for (let j = 0; j <= N; j++) for (const e of [-1, 1]) put([0, 0, 0], [ROPE, j / N, e, 0], [0.50, 0.40, 0.26]); const o = at.length / 3 - 2 * (N + 1); for (let j = 0; j < N; j++) face(o + j * 2, o + j * 2 + 1, o + j * 2 + 3, o + j * 2 + 2); }
  for (const [x, y, z] of [[-5.2, 1.6, 1.7], [3.4, 1.0, -2.6], [4.4, 1.2, 1.8], [1.0, 1.3, 0.2]]) face(...([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([a, b]) => put(C(x, y, z), [LAMP, a, b, x], [1, 0.62, 0.30])));
  // Birds: two wings, each bent once, a body and a tail; seen from above pale, with dark tips. (`own`: what, which flock and place in it, how far out on the wing.)
  let n = 0; for (const [, , , , many] of FLOCKS) { for (let k = 0; k < many; k++) { const id = n + k * 0.137 + 0.01, P = (x: number, z: number, out: number, c: V3): number => put([x, 0, z], [BIRD, id, out, n], c), PALE: V3 = [0.86, 0.82, 0.75], GREY: V3 = [0.62, 0.58, 0.53], DARK: V3 = [0.055, 0.05, 0.055];
    const a = P(0, -0.42, 0, PALE), b = P(0, 0.52, 0, GREY), h = P(0, -0.66, 0, DARK), t1 = P(-0.13, 0.62, 0, DARK), t2 = P(0.13, 0.62, 0, DARK); face(b, t1, t2); for (const e of [-1, 1]) { const w1 = P(e * 0.10, -0.24, 0.05, PALE), w2 = P(e * 0.62, -0.38, 0.5, PALE), w3 = P(e * 1.18, -0.02, 1, DARK), w4 = P(e * 0.64, 0.02, 0.5, GREY), w5 = P(e * 0.10, 0.14, 0.05, GREY); face(a, w1, w5, b); face(w1, w2, w4, w5); face(w2, w3, w4); face(h, a, w1); } } n++; }
  const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array(at), 3)); g.setAttribute("aOwn", new BufferAttribute(new Float32Array(own), 4)); g.setAttribute("aTint", new BufferAttribute(new Float32Array(tint), 3)); g.setIndex(index); const hangs: IUniform = { value: new Vector4() };
  hall.hang(new Mesh(g, new RawShaderMaterial({ name: "far below", glslVersion: GLSL3, side: 2, transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, uniforms: { ...hall.uniforms, uHangs: hangs, uFlocks: { value: FLOCKS.map(([x, z, r, y]) => new Vector4(x, y, z, r)) } },
    vertexShader: ROOM_HEAD + CANYON_HAZE + `uniform mat4 viewMatrix, projectionMatrix, uRoom; uniform vec4 uHangs, uFlocks[${FLOCKS.length}]; in vec3 position, aTint; in vec4 aOwn; out vec4 vColour; out vec2 vC;
void main() {
  vec3 p = position, n = vec3(0.0, 1.0, 0.0), dye = aTint; float t = uSeconds, seen = 1.0, glow = 0.0; vC = vec2(0.0);
  if (aOwn.x > 2.5) { vec3 d = normalize(p - uEyeAt), r = normalize(cross(vec3(0.0, 0.0, 1.0), d)), u = cross(d, r); p += (r * aOwn.y + u * aOwn.z) * 1.9; vC = aOwn.yz; glow = max(uLampTint.r - 0.17, 0.0) * 5.0 * (0.85 + 0.15 * sin(t * 7.0 + aOwn.w)); }
  else if (aOwn.x > 1.5) { vec3 a = uHangs.xyz, b = ${`vec3(${AT.map((v) => v.toFixed(2)).join(", ")})`}; float k = aOwn.y; p = mix(a, b, k); p.y -= 5.5 * sin(3.14159 * k) * k; p.x += 0.5 * sin(3.14159 * k) * sin(t * 0.4 + k * 3.0); vec3 d = p - uEyeAt; float far = length(d), wide = max(0.016, 0.0009 * far); seen = min(1.0, 0.030 / wide) * smoothstep(0.0, 0.02, k); p += normalize(cross(d, b - a)) * wide * aOwn.z; n = vec3(-0.6, 0.6, 0.5); }
  else if (aOwn.x > 0.5) {
    // Each flies its circle at its own pace, a little higher and lower as the air carries it, lies in the curve, and beats its wings only now and then.
    int f = int(aOwn.w + 0.5); vec4 c = f == 0 ? uFlocks[0] : f == 1 ? uFlocks[1] : f == 2 ? uFlocks[2] : uFlocks[3]; float id = fract(aOwn.y), h = fract(sin(id * 91.7 + aOwn.w * 17.3) * 437.5), a = (f == 1 ? -1.0 : 1.0) * t * (0.105 + 0.03 * h) + id * 45.0, r = c.w * (0.72 + 0.5 * h), s = sin(a), k = cos(a), turn = f == 1 ? -1.0 : 1.0; vec3 way = vec3(-s, 0.0, k) * turn, out_ = vec3(k, 0.0, s);
    float beats = smoothstep(0.35, 0.8, sin(t * 0.37 + h * 40.0)), flap = beats * sin(t * 6.5 + h * 30.0) * 0.55 + 0.16; vec3 mid = c.xyz + out_ * r + vec3(0.0, 2.5 * sin(t * 0.21 + h * 20.0) + 6.0 * (h - 0.5), 0.0), side = normalize(cross(way, vec3(0.0, 1.0, 0.0))); float lean = 0.42; vec3 e = side * cos(lean) + vec3(0.0, sin(lean) * -sign(dot(side, out_)) * -1.0, 0.0), up = normalize(cross(e, way)) * -1.0; up *= sign(up.y);
    seen = 1.0 - smoothstep(0.20, 0.30, uLampTint.r); /* (At night they sleep.) */ p = mid + e * position.x + way * -position.z + up * (aOwn.z * abs(position.x) * flap); n = normalize(up + e * -sign(position.x) * flap * aOwn.z); }
  vec3 d = p - uEyeAt; float far = length(d); d /= far; vec3 light = uSkyTint * (0.55 + 0.35 * n.y) + uSunTint_ * 0.50 * max(dot(n, uSunAt), 0.0); vec3 c = mix(dye * light, hazy(d), 1.0 - exp(-max(far - 6.0, 0.0) * mix(0.0031, 0.0067, smoothstep(8.0, -80.0, p.y)))) * dusk();
  if (aOwn.x > 1.5 && aOwn.x < 2.5) c *= mix(0.30, 1.0, smoothstep(1.0, -7.0, p.y)); vColour = glow > 0.0 ? vec4(dye * glow * exp(-far * 0.004) * OUT, -1.0) : vec4(c * OUT, seen); if (aOwn.x > 2.5 && glow <= 0.0) vColour = vec4(0.0);
  p = uEyeAt + d * far * mix(1.0, 0.55, smoothstep(20.0, 60.0, far)); gl_Position = projectionMatrix * viewMatrix * uRoom * vec4(p, 1.0);
}`,
    fragmentShader: ROOM_HEAD + "in vec4 vColour; in vec2 vC; out vec4 oColour; void main() { if (vColour.a < 0.0) { float d = dot(vC, vC); oColour = vec4(vColour.rgb * (exp(-d * 9.0) + 0.25 * exp(-d * 2.6) * max(0.0, 1.0 - d)), 0.0); } else oColour = vec4(vColour.rgb * vColour.a, vColour.a); }" })), 4);
  return { show(w) { (hangs.value as Vector4).set(HOLE.x + w.sway[0], w.high, HOLE.z + w.sway[1], 0); } };
}
