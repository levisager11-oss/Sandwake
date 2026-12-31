// The sand that runs off the whale when it comes up: curtains that hang from its flanks, its jaw and its fins and tear as they fall, the clods that fly when the dune bursts, fall and roll, the sand that lies heaped against its skin (heap.ts), and the birds that sat on the sand and are up before it comes. A curtain is made of threads: every so often each
// place along its edges lets go of some sand, and from then on that only falls. So it hangs behind wherever the body has gone, as water does behind a whale.
import { AddEquation, BufferAttribute, BufferGeometry, CustomBlending, DynamicDrawUsage, GLSL3, Mesh, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, Vector4, type IUniform } from "three";
import { hypot } from "../../world/length";
import { CORNER, FIN, FLUKE, HINGE, lipAt, lower, trunk, wideAt } from "../../world/whale-form";
import { DROPS, frameAt, newFrame, type Body } from "../../world/whale-body";
import { LIT_GLSL } from "../rocks/lit.glsl";
import { TURN_GLSL } from "../sure.glsl";
import type { PerLevel } from "../stage";
import { createHeap, ROWS as DEEP, STATIONS, type Heap, type Place } from "./heap";
import { SHADE_GLSL } from "./shade.glsl";

/** Threads fall for so many rows; a new row every so often (s). And lumps, for each level of quality. */
const ROWS = 26, EVERY = 0.10; export const LUMPS: PerLevel = [60, 100, 160, 220, 320];
/** So many birds at once, and for so long one sees them (s). */
const BIRDS = 44, CIRCLE = 15, FLY = 17, ROLLS = 9;
const { cos, exp, max, min, PI, random, sin } = Math;
interface Edge { on: "trunk" | "jaw" | "throat" | "fin" | "fluke"; s: number; b: number; h: number; much: number }
/** Along these edges it lets go of the sand. */
const LINES: Edge[][] = (() => {
  const p = { b: 0, h: 0 }, out: Edge[][] = [], round = (a: number, from: number, to: number, n: number, much: number): Edge[] => Array.from({ length: n }, (_, k) => { const s = from + (to - from) * k / (n - 1); trunk(s, a, p); return { on: "trunk", s, b: p.b, h: p.h, much: much * min(1, 0.3 + k * 0.4, 0.3 + (n - 1 - k) * 0.4) }; });
  out.push(round(PI * 0.55, 26, 104, 30, 1), round(-PI * 0.55, 26, 104, 30, 1), round(PI * 0.96, 30, 98, 20, 0.7));
  out.push(Array.from({ length: 27 }, (_, k) => { const t = k / 13 - 1, s = max(-1.5, 25 - 26.5 * (1 - Math.abs(t)) ** 0.75), w = s < 0 ? 0.6 + 2.2 * (s + 1.5) / 1.5 : wideAt(s); return { on: "jaw", s, b: (t < 0 ? -1 : 1) * w * min(1, Math.abs(t) * 6), h: lipAt(s) - 0.4, much: min(1, (1 - Math.abs(t)) * 5) }; }));
  // Its throat, from chin to breast; and the ridge of its snout.
  for (const j of [0.42, -0.42]) out.push(Array.from({ length: 13 }, (_, k) => { const s = 1.5 + 24 * k / 12; lower(s, j, p); return { on: "throat", s, b: p.b, h: p.h - 0.1, much: 0.9 * min(1, 0.3 + k * 0.4, 0.3 + (12 - k) * 0.4) }; }));
  for (const side of [1, -1]) out.push(Array.from({ length: 13 }, (_, k) => { const t = 0.08 + 0.9 * k / 12; return { on: "fin", s: FIN.long * t, b: side, h: -3.0 * (1 - 0.55 * t), much: 0.85 * min(1, 0.1 + k * 0.4, (12 - k) * 0.35) }; }));
  out.push(Array.from({ length: 15 }, (_, k) => ({ on: "fluke", s: 8.5 + 3 * Math.abs(k / 7 - 1) ** 2, b: FLUKE.wide * 0.94 * (k / 7 - 1), h: 0, much: min(1, k * 0.4, (14 - k) * 0.4) })));
  return out;
})();
const MANY = LINES.reduce((n, l) => n + l.length, 0);

const f = newFrame();
/** Where a place on an edge is in the world. (The same turns as in whale.glsl.ts.) */
function where(b: Body, e: Edge, o: { x: number; y: number; z: number }): void {
  let { s, b: r, h } = e, at = s;
  if (e.on === "jaw" || e.on === "throat") { const a = DROPS * b.gape * min(1, (HINGE - s) / 9), c = cos(a), n = sin(a), on = HINGE - s, up = h - CORNER; s = HINGE - (on * c + up * n); h = CORNER + up * c - on * n; r += Math.sign(r) * b.pouch * 0.8; at = HINGE; }
  else if (e.on === "fin") { const q = b.fins[r > 0 ? 0 : 1], a = q.raise * (1 + 0.25 * s / FIN.long), out = s * cos(a), up = s * sin(a), c = cos(q.sweep), n = sin(q.sweep); const side = r; r = side * (wideAt(FIN.s) * 0.9 - 0.6 + out * c + h * n); s = FIN.s + out * n - h * c; h = FIN.h + up; at = FIN.s; }
  else if (e.on === "fluke") { const a = b.fluke + b.lags * 0.9 * Math.abs(r) / FLUKE.wide, on = s; s = FLUKE.s + on * cos(a); h = on * sin(a); at = FLUKE.s; }
  frameAt(b, at, f); const on = at - s; o.x = f.x + f.wx * on + f.ax * r + f.ux * h; o.y = f.y + f.wy * on + f.ay * r + f.uy * h; o.z = f.z + f.wz * on + f.az * r + f.uz * h;
}

const VERTEX = TURN_GLSL + /* glsl */`
in vec4 aFrom, aGoes; in vec3 aSide; in float aFloor; // where it was let go, and when; how fast it went, and how much of it there is; for a lump: its corner and its size; for a bird that size is less than 0
uniform float uNow; uniform vec2 uDrift, uMoved; uniform vec3 uEye;
out vec3 vPos; out vec4 vHow; out vec2 vAt; // how much, how old, how far along the edge, how far it has fallen
// The sand that lies against its skin. It is torn and boils where that goes through it.
out vec3 vWay;
void heap() {
  float boils = aFloor, t = uNow * 1.7; vec3 p = aFrom.xyz + vec3(uMoved.x, 0.0, uMoved.y), n = aGoes.xyz; float up = aSide.y, mid = up * (1.0 - up) * 4.0;
  float a = sin(aSide.x * 0.9 + t * 2.1) * sin(aSide.x * 0.37 - t * 1.3) + 0.5 * sin(aSide.x * 2.3 - t * 3.7 + up * 5.0); p += (n * 0.55 * a + vec3(0.0, 0.40 * abs(a), 0.0)) * boils * mid;
  vPos = p; vWay = n; vHow = vec4(aGoes.w, boils, aSide.x, -3.0); vAt = vec2(up, aFrom.w); gl_Position = aGoes.w < 0.003 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(p, 1.0);
}
// Two wings that fold along its back. It is up in a moment, and then away in wide bends with the others.
uniform vec4 uOver_; // those that go along with it wheel over this place; w: how many of them are there, 0 to 1
void bird() {
  if (aGoes.w < 0.0) {
    // One of those that follow it: in wide rings over the crest of its wave, now beating, now sailing, each at its own height.
    float own = -aGoes.w, a = aFrom.x + uNow * aFrom.w, far = aFrom.y * (1.0 + 0.22 * sin(uNow * 0.21 + own * 40.0)) + 60.0 * (1.0 - uOver_.w), beat = sin(uNow * 13.0 + own * 50.0) * (0.25 + 0.75 * smoothstep(0.0, 0.5, sin(uNow * 0.8 + own * 20.0))), tilt = 0.32; vec3 F = vec3(cos(a), 0.0, -sin(a)) * sign(aFrom.w), R = vec3(F.z, 0.0, -F.x);
    vec3 p = uOver_.xyz + vec3(sin(a) * far, aFrom.z + 2.0 * sin(uNow * 0.4 + own * 30.0) + 25.0 * (1.0 - uOver_.w), cos(a) * far); float size = -aSide.z * 1.12 * smoothstep(own * 0.8, own * 0.8 + 0.2, uOver_.w); R = normalize(R + vec3(0.0, tilt * sign(aFrom.w), 0.0));
    p += (R * aSide.x * (1.0 - 0.2 * abs(beat)) + F * aSide.y * 0.62 + vec3(0.0, 1.0, 0.0) * abs(aSide.x) * (0.14 + 0.5 * beat)) * size; vPos = p; vHow = vec4(1.0, uNow, beat, -2.0); vAt = aSide.xy; gl_Position = size < 0.01 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(p, 1.0); return;
  }
  float age = uNow - aFrom.w, own = aGoes.w, v = length(aGoes.xz), way = turnOf(vec2(aGoes.z, aGoes.x)) + 0.75 * sin(age * 0.33 + aGoes.y * 0.3) * min(age * 0.2, 1.0) + 0.10 * sin(age * 1.7 + own * 40.0), quick = smoothstep(0.0, 1.6, age), size = -aSide.z * smoothstep(0.0, 0.25, age) * smoothstep(${FLY.toFixed(1)}, ${(FLY - 4).toFixed(1)}, age);
  vec3 F = vec3(sin(way), 0.0, cos(way)), R = vec3(F.z, 0.0, -F.x), p = aFrom.xyz + vec3(uMoved.x, 0.0, uMoved.y) + vec3(aGoes.x, 0.0, aGoes.z) * (age - 0.9 * (1.0 - exp(-age / 0.9))) + R * (4.0 * sin(age * 0.5 + own * 20.0) * quick); p.y += aGoes.y * (1.0 - exp(-age * 0.42)) + 0.8 * sin(age * 2.1 + own * 30.0);
  // (It beats hard as it rises, and later sails between two beats.)
  float beat = sin(age * mix(23.0, 15.0, quick) + own * 50.0) * mix(1.0, 0.35 + 0.65 * smoothstep(-0.2, 0.4, sin(age * 0.9 + own * 12.0)), smoothstep(3.0, 6.0, age)); vec3 lean = normalize(F + vec3(0.0, 0.55 * exp(-age * 0.42), 0.0));
  p += (R * aSide.x * (1.0 - 0.25 * abs(beat)) + lean * aSide.y * 0.62 + vec3(0.0, 1.0, 0.0) * abs(aSide.x) * (0.10 + 0.62 * beat)) * size;
  vPos = p; vHow = vec4(1.0, age, beat, -2.0); vAt = aSide.xy; gl_Position = age < 0.0 || age > ${FLY.toFixed(1)} || own <= 0.0 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(p, 1.0);
}
void main() {
  vWay = vec3(0.0, 1.0, 0.0); if (aSide.z < 0.0) { bird(); return; } if (aSide.z > 50.0) { heap(); return; }
  float whole = max(uNow - aFrom.w, 0.0), lump = step(0.001, aSide.z), lands = lump > 0.5 ? aGoes.w : 1e6, age = min(whole, lands), c = mix(0.62, 0.12, lump), slow = (1.0 - exp(-c * age)) / c; vec3 p = aFrom.xyz + vec3(uMoved.x, 0.0, uMoved.y);
  p += aGoes.xyz * slow; float fell = 11.0 * (age - slow) / c; p.y -= fell; p.xz += uDrift * max(age - slow, 0.0) * mix(0.8, 0.1, lump);
  // (A clod that has come down rolls on for a little, slower and slower, and lies there until the wind has worn it away.)
  float rolls = 1.0 - exp(-1.5 * max(whole - lands, 0.0)); if (lump > 0.5) { p.xz += aGoes.xz * exp(-c * lands) * 0.42 * rolls; p.y = max(p.y, aFloor + aSide.z * 0.45); }
  float life = mix(${(ROWS * EVERY - 0.35).toFixed(2)}, ${ROLLS.toFixed(1)}, lump); vHow = vec4(mix(aGoes.w * step(age, life), smoothstep(${ROLLS.toFixed(1)}, ${(ROLLS - 3).toFixed(1)}, whole), lump), age, mix(aSide.x, 0.0, lump), fell); vAt = aSide.xy;
  if (lump < 0.5) p.xz += vec2(sin(aSide.x * 2.1 + aFrom.w * 3.0), cos(aSide.x * 1.7 + aFrom.w * 2.3)) * 0.55 * age; 
  float over = p.y - aFloor; if (lump < 0.5) vHow.x *= smoothstep(-1.5, 3.0, over);
  if (lump > 0.5) { vec3 to = normalize(uEye - p), a = normalize(cross(vec3(0.0, 1.0, 0.0), to)), b = cross(to, a); float turn = aFrom.w * 7.0 + age * 3.0 + rolls * 4.0 + aGoes.x, s = sin(turn), k = cos(turn); p += (a * (aSide.x * k - aSide.y * s) + b * (aSide.x * s + aSide.y * k)) * aSide.z; }
  vPos = p; vHow.w = mix(vHow.w, -1.0, lump); gl_Position = vHow.x < 0.002 && lump > 0.5 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(p, 1.0);
}
`;
const FRAGMENT = LIT_GLSL + SHADE_GLSL + /* glsl */`
in vec3 vWay; in vec3 vPos; in vec4 vHow; in vec2 vAt; out vec4 oColour; uniform sampler2D uVeil; uniform float uNow;
void main() {
  vec3 to = uEye - vPos; float dist = length(to); vec3 V = to / dist; float a, side = 1.0;
  if (vHow.w < -2.5) {
    // Loose sand, thrown up against it: lumpy where it boils, smooth where only the wind has been; it ends in grains and not in a line.
    vec2 q = vPos.xz + vec2(vPos.y, -vPos.y) * 0.8; vec4 large = texture(uVeil, q / 17.0 + vHow.y * vec2(uNow * 0.09, -uNow * 0.05)), small = texture(uVeil, q / 4.3 - vHow.y * vec2(uNow * 0.21, uNow * 0.13)); float up = vAt.x, tear = 0.55 * (large.y - 0.5) + 0.60 * (small.y - 0.5);
    a = smoothstep(0.02, 0.30, up + tear * mix(0.30, 0.55, vHow.y)) * smoothstep(1.0, 0.60, up + 0.5 * tear) * vHow.x; if (a < 0.01) { oColour = vec4(0.0); return; }
    vec3 N = normalize(vWay + (vec3(large.x, 0.5, large.z) - 0.5) * mix(0.7, 1.1, vHow.y) + (vec3(small.x, 0.5, small.z) - 0.5) * mix(0.6, 0.9, vHow.y)); if (dot(N, V) < 0.0) N = normalize(N - V * dot(N, V) * 1.02); vec2 shade = pastWhale(vPos + vWay * 0.4); float foot = mix(0.55, 1.0, smoothstep(0.0, 0.5, up));
    vec3 colour = SAND * mix(vec3(0.96, 0.955, 0.95), vec3(0.76, 0.735, 0.70), vHow.y) * (0.80 + 0.30 * small.w + 0.25 * (large.y - 0.5)) * (uSunLight * rough(N, V) * reaches(vPos) * shaded(vPos) * shade.x + around(N, foot * mix(1.0, shade.y, 0.6))); oColour = vec4(through(colour, vPos, V, dist) * a, a); return;
  }
  // (A bird: pale below, dark above and at the ends of its wings, and far off no more than a fleck.)
  if (vHow.w < -1.5) { vec3 n = normalize(cross(dFdx(vPos), dFdy(vPos))); if (n.y < 0.0) n = -n; float under = step(V.y, 0.0); vec3 own = mix(vec3(0.115, 0.088, 0.062), vec3(0.42, 0.37, 0.30), 0.65 * under) * (1.0 - 0.65 * smoothstep(0.55, 0.95, abs(vAt.x))); vec3 seen = own * (uSunLight * reaches(vPos) * max(dot(n, uLamp) * (1.0 - 2.0 * under), 0.12) + around(vec3(0.0, 1.0 - 1.6 * under, 0.0), 1.0)); oColour = vec4(through(seen, vPos, V, dist), 1.0); return; }
  if (vHow.w < 0.0) {
    // (A clod of sand that still holds together: a rough ball, lit as one; it crumbles as it flies.)
    vec3 A = normalize(cross(vec3(0.0, 1.0, 0.0), V)), B = cross(V, A); vec4 torn = texture(uVeil, vAt * 0.23 + vHow.y * 0.004 + vWay.xz * 0.1), fine = texture(uVeil, vAt * 0.71 + 0.3); float r = length(vAt) * (0.70 + 0.42 * torn.y + 0.34 * (fine.y - 0.3)); a = smoothstep(0.98, 0.84, r) * vHow.x * smoothstep(3.0, 9.0, dist); if (a < 0.02) { oColour = vec4(0.0); return; }
    vec3 N = normalize(A * (vAt.x + 1.4 * (torn.x - 0.5) + 0.9 * (fine.x - 0.5)) + B * (vAt.y + 1.4 * (torn.z - 0.5) + 0.9 * (fine.z - 0.5)) + V * sqrt(max(1.0 - min(dot(vAt, vAt), 0.98), 0.02))); vec3 colour = SAND * (0.72 + 0.4 * fine.y) * (uSunLight * rough(N, V) * reaches(vPos) * pastWhale(vPos).x + around(N, 0.85)); oColour = vec4(through(colour, vPos, V, dist) * a, a); return;
  }
  {
    // It leaves the edge as a sheet, falls apart into strings, and what is left of those is dust.
    vec4 one = texture(uVeil, vec2(vHow.z / 39.0, (vHow.w - 4.0 * uNow) / 88.0)), two = texture(uVeil, vec2(vHow.z / 12.0 + 0.4, vHow.w / 31.0 - uNow * 0.29)), wide = texture(uVeil, vec2(vHow.z / 90.0 + uNow * 0.013, vHow.w / 85.0 - uNow * 0.09)); float old = vHow.y / ${(ROWS * EVERY).toFixed(2)}, torn = one.x * 0.38 + two.x * 0.24 + 0.55 * wide.y + 0.18 * (wide.z - 0.5);
    // (Where there is a lot of it it falls in strings; what is drawn out thin has no strings any more and is only a veil.)
    float strings = smoothstep(0.50 + 0.30 * old, 0.86 + 0.20 * old, torn + 0.42 * (vHow.x - 0.55)), veil = 0.62 * vHow.x * smoothstep(0.15, 0.75, wide.y + 0.4 * (wide.z - 0.5)); a = mix(veil, strings, smoothstep(0.30, 0.72, vHow.x)) * smoothstep(0.0, 0.35, vHow.x) * mix(0.80, 0.22, smoothstep(0.0, 0.85, old)) * (1.0 - smoothstep(0.75, 1.0, old)); side = 0.60 + 0.9 * (two.x - 0.35) + 0.5 * (wide.y - 0.5);
  }
  a *= smoothstep(1.0, 6.0, dist); if (a < 0.004) { oColour = vec4(0.0); return; }
  float ahead = max(dot(-V, uLamp), 0.0), sun = reaches(vPos); vec3 colour = vec3(0.660, 0.560, 0.430) * (uSunLight * sun * (0.40 * side + 0.75 * ahead * ahead * ahead) + around(vec3(0.0, 0.35, 0.0), 0.9) * 0.95);
  oColour = vec4(through(colour, vPos, V, dist) * a, a);
}
`;

export interface Pours {
  readonly mesh: Mesh; /** The places at which it goes into the sand just now (see heap.ts). */ readonly rim: readonly Place[];
  /** On by `dt`: what its edges let go of. `ground`: how high the sand lies there. */
  step(b: Body, t: number, dt: number, origin: { x: number; z: number }, ground: (x: number, z: number) => number): void;
  /** So many birds (0 to 1) wheel over that place in the world. */
  wheels(x: number, y: number, z: number, much: number, t: number, origin: { x: number; z: number }): void;
  /** Birds go up there, away towards `way`. */
  flock(x: number, z: number, way: number, t: number, origin: { x: number; z: number }, ground: (x: number, z: number) => number): void;
  /** The dune bursts there: lumps fly. */
  bursts(x: number, y: number, z: number, way: number, fast: number, hard: number, t: number, origin: { x: number; z: number }, ground: (x: number, z: number) => number): void;
  setLevel(level: number): void; clear(): void; dispose(): void;
}
export function createPours(sand: Record<string, IUniform>, level0: number): Pours {
  const most = LUMPS[4], points = MANY * ROWS + (most + BIRDS + CIRCLE) * 4 + STATIONS[4] * DEEP, from = new Float32Array(points * 4), goes = new Float32Array(points * 4), side = new Float32Array(points * 3), floor = new Float32Array(points), index: number[] = [];
  let first = 0; for (const l of LINES) { for (let k = 0; k + 1 < l.length; k++) for (let r = 0; r < ROWS; r++) { const a = r * MANY + first + k, b = (r + 1) % ROWS * MANY + first + k; index.push(a, b, a + 1, a + 1, b, b + 1); } first += l.length; }
  { let on = 0, last: Edge | null = null, n = 0; for (const l of LINES) { last = null; on += 7; for (const e of l) { if (last) on += hypot(e.s - last.s, e.b - last.b, e.h - last.h); last = e; for (let r = 0; r < ROWS; r++) { side[(r * MANY + n) * 3] = on; } n++; } } }
  const at0 = MANY * ROWS; for (let k = 0; k < most; k++) { for (let c = 0; c < 4; c++) { const i = at0 + k * 4 + c; side[i * 3] = c === 0 || c === 3 ? -1 : 1; side[i * 3 + 1] = c < 2 ? -1 : 1; side[i * 3 + 2] = 0; } index.push(at0 + k * 4, at0 + k * 4 + 1, at0 + k * 4 + 2, at0 + k * 4, at0 + k * 4 + 2, at0 + k * 4 + 3); }
  // (Nose, one wing, tail, the other wing: it folds from nose to tail.)
  const at1 = at0 + most * 4; for (let k = 0; k < BIRDS + CIRCLE; k++) { [[0, 1], [-1, -0.25], [0, -0.75], [1, -0.25]].forEach(([x, y], c) => { const i = (at1 + k * 4 + c) * 3; side[i] = x; side[i + 1] = y; side[i + 2] = -0.62 - 0.25 * random(); if (c) side[i + 2] = side[i - 1]; }); index.push(at1 + k * 4, at1 + k * 4 + 1, at1 + k * 4 + 2, at1 + k * 4, at1 + k * 4 + 2, at1 + k * 4 + 3); }
  // The sand against its skin: a band of so many places by so many rows, closed.
  const at2 = at1 + (BIRDS + CIRCLE) * 4, bands: number[] = STATIONS.map((n) => { const from1 = index.length; for (let k = 0; k < n; k++) for (let j = 0; j + 1 < DEEP; j++) { const a = at2 + k * DEEP + j, c = at2 + (k + 1) % n * DEEP + j; index.push(a, a + 1, c, c, a + 1, c + 1); } return from1; }); bands.push(index.length); for (let k = 0; k < STATIONS[4]; k++) for (let j = 0; j < DEEP; j++) { const i = (at2 + k * DEEP + j) * 3; side[i] = k * 1.3; side[i + 1] = j / (DEEP - 1); side[i + 2] = 99; }
  const g = new BufferGeometry(), aFrom = new BufferAttribute(from, 4).setUsage(DynamicDrawUsage), aGoes = new BufferAttribute(goes, 4).setUsage(DynamicDrawUsage), aSide = new BufferAttribute(side, 3), aFloor = new BufferAttribute(floor, 1).setUsage(DynamicDrawUsage); g.setAttribute("position", aSide); g.setAttribute("aFrom", aFrom); g.setAttribute("aGoes", aGoes); g.setAttribute("aSide", aSide); g.setAttribute("aFloor", aFloor); g.setIndex(index); /* (Of the bands only the one for this level is drawn: they lie one after the other at the end.) */ const draws = (l: number): void => { g.clearGroups(); const first = bands[l], many = bands[l + 1] - first, all = whole.slice(0, bands[0]).concat(whole.slice(first, first + many)); g.setIndex(all); }; const whole = [...index]; draws(level0);
  const uniforms = { uNow: { value: 0 }, uMoved: { value: [0, 0] }, uDrift: { value: [2.6, 1.4] }, uOver_: { value: new Vector4() } }, material = new ShaderMaterial({ name: "whale's sand", glslVersion: GLSL3, vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: { ...sand, ...uniforms }, side: 2, transparent: true, depthWrite: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor });
  const mesh = new Mesh(g, material); mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.renderOrder = 2.5; mesh.visible = false;
  let head = 0, next = 0, began = 0, until = 0, lumps = LUMPS[level0], base: { x: number; z: number } | null = null, thrown = 0, bird = 0, wheel = false, heap: Heap = createHeap(level0), level1 = level0; const held = new Float32Array(MANY), last = new Float64Array(MANY * 3).fill(NaN), p = { x: 0, y: 0, z: 0 }, speed = new Float64Array(MANY * 3), stray = new Float64Array(MANY * 3);
  /** (Numbers stay small: what falls is told from where the scene's middle was when it began.) */
  const from0 = (origin: { x: number; z: number }): { x: number; z: number } => base ??= { x: origin.x, z: origin.z };
  const clear = (): void => { goes.fill(0); wheel = false; aGoes.clearUpdateRanges(); aGoes.needsUpdate = true; held.fill(0); last.fill(NaN); heap.clear(); base = null; until = 0; mesh.visible = false; };
  return {
    mesh, clear,
    step(b, t, dt, origin, ground) {
      if (began > t || !mesh.visible && !b.there) began = t; const z0 = from0(origin); uniforms.uNow.value = t - began; uniforms.uMoved.value[0] = z0.x - origin.x; uniforms.uMoved.value[1] = z0.z - origin.z; if (dt <= 0) return;
      // The row that hangs at its edges goes along with them; every so often it is let go, and the next one begins there.
      const now = t - began, lets = now >= next || next > now + EVERY; if (lets) { head = (head + 1) % ROWS; next = now + EVERY; } let any = false, k = 0;
      if (b.there && b.sheds > 0.004) for (const l of LINES) for (const e of l) {
        where(b, e, p); const y = ground(p.x, p.z), i = head * MANY + k, q = k * 3; if (last[q] === last[q]) for (const [c, v] of [[0, p.x], [1, p.y], [2, p.z]] as const) { const u = (v - last[q + c]) / dt; speed[q + c] += (max(-45, min(45, u)) - speed[q + c]) * min(1, dt * 14); } else speed[q] = speed[q + 1] = speed[q + 2] = 0; last[q] = p.x; last[q + 1] = p.y; last[q + 2] = p.z;
        // (Under the sand it takes up as much as it can carry, and out of it that is gone within some seconds.)
        const over = p.y - y; if (over < 0.5) held[k] = min(1, held[k] + dt * 6); else held[k] *= exp(-dt / 4.6); /* (The faster an edge goes the thinner is what hangs behind it: what it has let go of is a third as fast.) */ const thin = 1 + (hypot(speed[q], speed[q + 1], speed[q + 2]) * 0.64 * EVERY / 1.4) ** 2.3, much = over > 0 ? held[k] * e.much * b.sheds ** 0.25 / thin : 0; any ||= much > 0.02;
        from[i * 4] = p.x - z0.x; from[i * 4 + 1] = p.y; from[i * 4 + 2] = p.z - z0.z; from[i * 4 + 3] = now; if (lets) { stray[q] = 5 * (random() - 0.5); stray[q + 1] = 4 * (random() - 0.6); stray[q + 2] = 5 * (random() - 0.5); } goes[i * 4] = speed[q] * 0.36 + stray[q]; goes[i * 4 + 1] = speed[q + 1] * 0.36 + stray[q + 1]; goes[i * 4 + 2] = speed[q + 2] * 0.36 + stray[q + 2]; goes[i * 4 + 3] = b.sheds > 0.01 ? much : 0; floor[i] = y; k++;
      } else { if (!b.there) { heap.clear(); for (let i = at2; i < at2 + heap.places.length * DEEP; i++) goes[i * 4 + 3] = 0; } for (let i = head * MANY; i < (head + 1) * MANY; i++) goes[i * 4 + 3] = 0; held.fill(0); last.fill(NaN); any = false; if (now < until || mesh.visible) aGoes.needsUpdate = true; }
      // Where it lies in the sand, or goes through it, that is heaped against it.
      heap.step(b, dt, ground); const lies = b.there && heap.places.some((q) => q.much > 0.01); if (b.there) heap.places.forEach((q, k0) => {
        const shut_ = !heap.closed && (k0 === 0 || k0 === heap.places.length - 1), g1 = ground(q.x + q.ox * q.wide * 0.45, q.z + q.oz * q.wide * 0.45), g2 = ground(q.x + q.ox * q.wide, q.z + q.oz * q.wide), c1 = (g1 - q.y - 0.45 * (g2 - q.y)) / (0.45 * 0.45 - 0.45), b1 = g2 - q.y - c1;
        for (let j = 0; j < DEEP; j++) { const e = j / (DEEP - 1), i = at2 + k0 * DEEP + j, up = q.high * (1 - e) ** 2.1, d = 0.12 + q.wide * e, steep = 2.1 * q.high * (1 - e) ** 1.1 / q.wide, nx = q.ox * (steep + 0.04), nz = q.oz * (steep + 0.04), l = hypot(nx, 1, nz); from[i * 4] = q.x + q.ox * d + q.tx * up - z0.x; from[i * 4 + 1] = q.y + b1 * e + c1 * e * e + q.ty * up + 0.07 * (1 - e * e); from[i * 4 + 2] = q.z + q.oz * d + q.tz * up - z0.z; from[i * 4 + 3] = q.high; goes[i * 4] = nx / l; goes[i * 4 + 1] = 1 / l; goes[i * 4 + 2] = nz / l; goes[i * 4 + 3] = shut_ ? 0 : q.much; floor[i] = q.boils; }
      }); if (lies) until = max(until, now + 0.3);
      if (any) until = max(until, now + ROWS * EVERY); if (any || b.there && (mesh.visible || lies)) { for (const a of [aFrom, aGoes, aFloor] as const) { a.clearUpdateRanges(); if (!thrown) { a.addUpdateRange(head * MANY * a.itemSize, MANY * a.itemSize); a.addUpdateRange(at2 * a.itemSize, heap.places.length * DEEP * a.itemSize); } a.needsUpdate = true; } thrown = 0; }
      mesh.visible = now < until; if (!mesh.visible && !b.there) { base = null; began = t; next = 0; until = 0; }
    },
    wheels(x, y, z, much, t, origin) {
      uniforms.uOver_.value.set(x - origin.x, y, z - origin.z, much); if (much <= 0) return; if (!mesh.visible) began = min(began, t); until = max(until, t - began + 0.4); mesh.visible = true; if (wheel) return; wheel = true;
      for (let k = 0; k < CIRCLE; k++) { const own = 0.04 + 0.92 * k / CIRCLE, a = random() * PI * 2, r = 12 + 34 * random(), up = 9 + 22 * random(), turns = (random() < 0.72 ? 1 : -1) * (9 + 4 * random()) / r; for (let c = 0; c < 4; c++) { const i = at1 + (BIRDS + k) * 4 + c; from[i * 4] = a; from[i * 4 + 1] = r; from[i * 4 + 2] = up; from[i * 4 + 3] = turns; goes[i * 4 + 3] = -own; } }
      thrown = 1; for (const a of [aFrom, aGoes]) { a.clearUpdateRanges(); a.needsUpdate = true; }
    },
    flock(x, z, way, t, origin, ground) {
      const z0 = from0(origin); if (!mesh.visible) began = min(began, t); const now = t - began, n = 11 + Math.floor(random() * 10);
      for (let k = 0; k < n; k++) {
        const at = at1 + (bird = (bird + 1) % BIRDS) * 4, px = x + (random() - 0.5) * 26, pz = z + (random() - 0.5) * 26, y = ground(px, pz) + 0.3, a = way + (random() - 0.5) * 0.7, v = 11 + 5 * random(), up = 16 + 15 * random(), late = random() ** 2 * 1.1, own = 0.05 + 0.95 * random();
        for (let i = at; i < at + 4; i++) { from[i * 4] = px - z0.x; from[i * 4 + 1] = y; from[i * 4 + 2] = pz - z0.z; from[i * 4 + 3] = now + late; goes[i * 4] = sin(a) * v; goes[i * 4 + 1] = up; goes[i * 4 + 2] = -cos(a) * v; goes[i * 4 + 3] = own; }
      }
      thrown = 1; for (const a of [aFrom, aGoes]) { a.clearUpdateRanges(); a.needsUpdate = true; } until = max(until, now + FLY + 1.2); mesh.visible = true;
    },
    bursts(x, y, z, way, fast, hard, t, origin, ground) {
      const z0 = from0(origin), now = t - began, n = Math.round(lumps), drag = 0.12; for (let k = 0; k < n; k++) {
        const a = random() * PI * 2, r = 6 + 9 * random(), v = hard * (4 + 14 * random()), up = hard * (6 + 23 * random() ** 1.4), size = 0.16 + 1.15 * random() ** 3.2, px = x + sin(a) * r, pz = z - cos(a) * r, py = y - 1 + 2 * random(), vx = sin(a) * v + sin(way) * fast * 0.6, vz = -cos(a) * v - cos(way) * fast * 0.6;
        // Where and when does it come down? (Asked of the ground at the place it would have come to, three times over.)
        let lands = 0, down = ground(px, pz); for (let m = 0; m < 3; m++) { let lo = 0, hi = 9; for (let q = 0; q < 14; q++) { const mid = (lo + hi) / 2, slow = (1 - exp(-drag * mid)) / drag; if (py + up * slow - 11 * (mid - slow) / drag > down + size * 0.45) lo = mid; else hi = mid; } lands = max(0.05, lo); const slow = (1 - exp(-drag * lands)) / drag + (m === 2 ? 0.42 * exp(-drag * lands) : 0); down = ground(px + vx * slow, pz + vz * slow); }
        for (let c = 0; c < 4; c++) { const i = at0 + k * 4 + c; from[i * 4] = px - z0.x; from[i * 4 + 1] = py; from[i * 4 + 2] = pz - z0.z; from[i * 4 + 3] = now; goes[i * 4] = vx; goes[i * 4 + 1] = up; goes[i * 4 + 2] = vz; goes[i * 4 + 3] = lands; side[i * 3 + 2] = size; floor[i] = down; }
      }
      aSide.needsUpdate = true; thrown = 1; for (const a of [aFrom, aGoes, aFloor]) { a.clearUpdateRanges(); a.needsUpdate = true; } until = max(until, now + ROLLS + 0.2); mesh.visible = true;
    },
    get rim() { return heap.places; }, setLevel(level) { lumps = LUMPS[level]; if (level !== level1) { level1 = level; heap = createHeap(level); draws(level); goes.fill(0); wheel = false; aGoes.clearUpdateRanges(); aGoes.needsUpdate = true; } }, dispose() { g.dispose(); material.dispose(); mesh.removeFromParent(); },
  };
}
