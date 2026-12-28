// Sand that trickles through the holes of the dome while a storm passes over the roof (inside/gust.ts): thin veils that fall from there to the floor, always turned to the eye.
import { BufferAttribute, BufferGeometry, Color, GLSL3, Mesh, RawShaderMaterial, type IUniform } from "three";
import { DOME, HALL } from "../../inside/dunes/hall";
import type { Shown } from "./part";

const VERTEX = /* glsl */`precision highp float;
uniform mat4 viewMatrix, projectionMatrix; uniform vec3 uEyeAt; uniform float uOver, uSeconds;
in vec3 position; in vec2 aCorner; in float aWhich; out vec2 vAt; out float vMuch, vDice, vHigh;
void main() {
  float down = aCorner.y, t = uSeconds * 0.4 + aWhich * 2.1; vec3 p = vec3(position.x, position.y * (1.0 - down), position.z); p.xz += down * down * 0.22 * vec2(sin(t), cos(t * 0.83));
  vec2 d = uEyeAt.xz - p.xz; vec2 side = normalize(vec2(-d.y, d.x) + 1e-4); p.xz += side * aCorner.x * mix(0.05, 0.40, pow(down, 0.7));
  vAt = vec2(aCorner.x, down); vHigh = position.y; vDice = aWhich * 7.31; vMuch = smoothstep(0.16 + 0.07 * aWhich, 0.52 + 0.07 * aWhich, uOver) * smoothstep(0.6, 2.2, length(d)); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`;
const FRAGMENT = /* glsl */`precision highp float;
uniform vec3 uLit, uTint; uniform float uSeconds; in vec2 vAt; in float vMuch, vDice, vHigh; out vec4 o;
float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + 1.0), f.x), f.y); }
void main() {
  // It falls faster and faster: what is at one height now was higher up by just that long ago.
  float fell = sqrt(2.0 * vAt.y * vHigh / 9.8), y = (uSeconds - fell) * 5.0; vec2 q = vec2(vAt.x * 2.6 + vDice, y);
  float streaks = n(q * vec2(3.0, 0.9)) * 0.6 + n(q * vec2(9.0, 2.3)) * 0.4, puffs = 0.45 + 0.75 * n(vec2(vDice, y * 0.22));
  float a = smoothstep(1.0, 0.25, abs(vAt.x)) * smoothstep(0.30, 0.85, streaks * puffs + 0.18) * mix(0.80, 0.36, vAt.y) * smoothstep(0.0, 0.015, vAt.y);
  o = vec4(uTint * uLit, a * vMuch);
}`;
/** The same as one sees it in a still room, where there is only the sand and no dust: from every hole two or three threads, no thicker than string, that wander, break off and come again. One notices them rather than sees them. (`vAt`: -1 to 1 across a strip that is a hand's breadth wide at its foot.) */
const THREADS = VERTEX.replace("mix(0.05, 0.40, pow(down, 0.7))", "mix(0.030, 0.13, pow(down, 0.8))").replace("down * down * 0.22", "down * down * 0.10"), THREAD = FRAGMENT.slice(0, FRAGMENT.indexOf("void main()")) + /* glsl */`
void main() {
  float fell = sqrt(2.0 * vAt.y * vHigh / 9.8), y = (uSeconds - fell) * 5.0, px = fwidth(vAt.x) + 1e-4, a = 0.0;
  for (int i = 0; i < 3; i++) {
    float k = float(i), c = 0.62 * sin(k * 2.3 + vDice) * mix(0.35, 1.0, vAt.y) + 0.16 * sin(vAt.y * (3.0 + k) + uSeconds * (0.23 + 0.07 * k) + vDice * 3.0) * vAt.y, own = mix(0.075, 0.115, vAt.y) * (1.0 - 0.22 * k), wide = max(own, px * 1.1);
    float runs = n(vec2(k * 7.0 + vDice, y * 0.9)) * 0.55 + n(vec2(k * 5.0 + vDice * 2.0, y * 3.1)) * 0.45, stops = smoothstep(0.30, 0.55, n(vec2(vDice + k * 3.0, uSeconds * 0.16 - fell * 0.16)));
    a += exp(-(vAt.x - c) * (vAt.x - c) / (wide * wide)) * min(1.0, own / wide * 1.5) * mix(0.55, smoothstep(0.30, 0.75, runs), 0.40 + 0.5 * vAt.y) * stops * (1.0 - 0.25 * k);
  }
  o = vec4(uTint * uLit, min(a, 1.0) * mix(0.62, 0.30, vAt.y) * smoothstep(0.0, 0.01, vAt.y) * smoothstep(1.0, 0.86, abs(vAt.x)) * vMuch);
}`;
/** Six of the holes that lie over the open floor. */
export function trickles(): [number, number, number][] {
  const all: [number, number, number][] = []; for (const [r, many, , phase] of DOME.rings) if (r > HALL.rim + 0.8 && r < HALL.front - 0.8) for (let j = 0; j < many; j++) { const a = (j + phase) * 2 * Math.PI / many; all.push([Math.sin(a) * r, DOME.foot + DOME.high * Math.sqrt(1 - (r / DOME.wide) ** 2), Math.cos(a) * r]); }
  const step = all.length / 6; return Array.from({ length: Math.min(6, all.length) }, (_, k) => all[Math.floor(k * step + (k * 0.37 % 1) * step * 0.9)]);
}
/** `from`: where it comes in; `tint`: sand, or whatever the house is built of; `by`: a place in the hall whose light it has; `thin`: threads instead of veils. */
export function showTrickles(hall: Shown, from: readonly (readonly [number, number, number])[] = trickles(), tint: readonly [number, number, number] = [0.70, 0.50, 0.31], by: readonly [number, number, number] = [0, 3, 6.4], thin = false): { show(over: number): void } {
  const at: number[] = [], corner: number[] = [], which: number[] = [], index: number[] = []; from.forEach((p, k) => { const f = at.length / 3; for (let j = 0; j <= 10; j++) for (const x of [-1, 1]) { at.push(...p); corner.push(x, j / 10); which.push(k); if (j && x > 0) { const a = f + j * 2; index.push(a - 2, a, a - 1, a - 1, a, a + 1); } } });
  const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array(at), 3)); g.setAttribute("aCorner", new BufferAttribute(new Float32Array(corner), 2)); g.setAttribute("aWhich", new BufferAttribute(new Float32Array(which), 1)); g.setIndex(index);
  const over: IUniform = { value: 0 }, lit = new Color(), probe = new Float32Array(12), mesh = new Mesh(g, new RawShaderMaterial({ name: "trickle", glslVersion: GLSL3, transparent: true, depthWrite: false, side: 2, uniforms: { uEyeAt: hall.uniforms.uEyeAt, uSeconds: hall.uniforms.uSeconds, uOver: over, uLit: { value: lit }, uTint: { value: new Color(...tint) } }, vertexShader: thin ? THREADS : VERTEX, fragmentShader: thin ? THREAD : FRAGMENT })); mesh.frustumCulled = false; /* (Seen once at the very beginning, with nothing in it: or the first storm would hold up a picture.) */ hall.hang(mesh, 6);
  return { show(v) { over.value = v; mesh.visible = v > 0.1; if (mesh.visible) { hall.probe(...by, probe); lit.setRGB(probe[0] + probe[6], probe[1] + probe[7], probe[2] + probe[8]).multiplyScalar(thin ? 1.25 : 1.9); } } };
}
