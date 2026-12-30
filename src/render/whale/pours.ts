// The sand that runs off the whale when it comes up: curtains that hang from its flanks, its jaw and its fins and tear as they fall, the lumps that fly when the dune bursts, and the birds that sat on the sand and are up before it comes. A curtain is made of threads: every so often each
// place along its edges lets go of some sand, and from then on that only falls. So it hangs behind wherever the body has gone, as water does behind a whale.
import { AddEquation, BufferAttribute, BufferGeometry, CustomBlending, DynamicDrawUsage, GLSL3, Mesh, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, type IUniform } from "three";
import { CORNER, FIN, FLUKE, HINGE, lipAt, trunk, wideAt } from "../../world/whale-form";
import { DROPS, frameAt, newFrame, type Body } from "../../world/whale-body";
import { LIT_GLSL } from "../rocks/lit.glsl";
import { TURN_GLSL } from "../sure.glsl";
import type { PerLevel } from "../stage";

/** Threads fall for so many rows; a new row every so often (s). And lumps, for each level of quality. */
const ROWS = 24, EVERY = 0.11; export const LUMPS: PerLevel = [60, 100, 160, 220, 320];
/** So many birds at once, and for so long one sees them (s). */
const BIRDS = 44, FLY = 17;
const { cos, exp, hypot, max, min, PI, random, sin } = Math;
interface Edge { on: "trunk" | "jaw" | "fin" | "fluke"; s: number; b: number; h: number; much: number }
/** Along these edges it lets go of the sand. */
const LINES: Edge[][] = (() => {
  const p = { b: 0, h: 0 }, out: Edge[][] = [], round = (a: number, from: number, to: number, n: number, much: number): Edge[] => Array.from({ length: n }, (_, k) => { const s = from + (to - from) * k / (n - 1); trunk(s, a, p); return { on: "trunk", s, b: p.b, h: p.h, much: much * min(1, 0.3 + k * 0.4, 0.3 + (n - 1 - k) * 0.4) }; });
  out.push(round(PI * 0.55, 26, 104, 30, 1), round(-PI * 0.55, 26, 104, 30, 1), round(PI * 0.96, 30, 98, 20, 0.7));
  out.push(Array.from({ length: 27 }, (_, k) => { const t = k / 13 - 1, s = max(-1.5, 25 - 26.5 * (1 - Math.abs(t)) ** 0.75), w = s < 0 ? 0.6 + 2.2 * (s + 1.5) / 1.5 : wideAt(s); return { on: "jaw", s, b: (t < 0 ? -1 : 1) * w * min(1, Math.abs(t) * 6), h: lipAt(s) - 0.4, much: min(1, (1 - Math.abs(t)) * 5) }; }));
  for (const side of [1, -1]) out.push(Array.from({ length: 13 }, (_, k) => { const t = 0.08 + 0.9 * k / 12; return { on: "fin", s: FIN.long * t, b: side, h: -3.0 * (1 - 0.55 * t), much: 0.85 * min(1, 0.1 + k * 0.4, (12 - k) * 0.35) }; }));
  out.push(Array.from({ length: 15 }, (_, k) => ({ on: "fluke", s: 8.5 + 3 * Math.abs(k / 7 - 1) ** 2, b: FLUKE.wide * 0.94 * (k / 7 - 1), h: 0, much: min(1, k * 0.4, (14 - k) * 0.4) })));
  return out;
})();
const MANY = LINES.reduce((n, l) => n + l.length, 0);

const f = newFrame();
/** Where a place on an edge is in the world. (The same turns as in whale.glsl.ts.) */
function where(b: Body, e: Edge, o: { x: number; y: number; z: number }): void {
  let { s, b: r, h } = e, at = s;
  if (e.on === "jaw") { const a = DROPS * b.gape * min(1, (HINGE - s) / 9), c = cos(a), n = sin(a), on = HINGE - s, up = h - CORNER; s = HINGE - (on * c + up * n); h = CORNER + up * c - on * n; r += Math.sign(r) * b.pouch * 0.8; at = HINGE; }
  else if (e.on === "fin") { const q = b.fins[r > 0 ? 0 : 1], a = q.raise * (1 + 0.25 * s / FIN.long), out = s * cos(a), up = s * sin(a), c = cos(q.sweep), n = sin(q.sweep); const side = r; r = side * (wideAt(FIN.s) * 0.9 - 0.6 + out * c + h * n); s = FIN.s + out * n - h * c; h = FIN.h + up; at = FIN.s; }
  else if (e.on === "fluke") { const a = b.fluke + b.lags * 0.9 * Math.abs(r) / FLUKE.wide, on = s; s = FLUKE.s + on * cos(a); h = on * sin(a); at = FLUKE.s; }
  frameAt(b, at, f); const on = at - s; o.x = f.x + f.wx * on + f.ax * r + f.ux * h; o.y = f.y + f.wy * on + f.ay * r + f.uy * h; o.z = f.z + f.wz * on + f.az * r + f.uz * h;
}

const VERTEX = TURN_GLSL + /* glsl */`
in vec4 aFrom, aGoes; in vec3 aSide; in float aFloor; // where it was let go, and when; how fast it went, and how much of it there is; for a lump: its corner and its size; for a bird that size is less than 0
uniform float uNow; uniform vec2 uDrift, uMoved; uniform vec3 uEye;
out vec3 vPos; out vec4 vHow; out vec2 vAt; // how much, how old, how far along the edge, how far it has fallen
// Two wings that fold along its back. It is up in a moment, and then away in wide bends with the others.
void bird() {
  float age = uNow - aFrom.w, own = aGoes.w, v = length(aGoes.xz), way = turnOf(vec2(aGoes.z, aGoes.x)) + 0.75 * sin(age * 0.33 + aGoes.y * 0.3) * min(age * 0.2, 1.0) + 0.10 * sin(age * 1.7 + own * 40.0), quick = smoothstep(0.0, 1.6, age), size = -aSide.z * smoothstep(0.0, 0.25, age) * smoothstep(${FLY.toFixed(1)}, ${(FLY - 4).toFixed(1)}, age);
  vec3 F = vec3(sin(way), 0.0, cos(way)), R = vec3(F.z, 0.0, -F.x), p = aFrom.xyz + vec3(uMoved.x, 0.0, uMoved.y) + vec3(aGoes.x, 0.0, aGoes.z) * (age - 0.9 * (1.0 - exp(-age / 0.9))) + R * (4.0 * sin(age * 0.5 + own * 20.0) * quick); p.y += aGoes.y * (1.0 - exp(-age * 0.42)) + 0.8 * sin(age * 2.1 + own * 30.0);
  // (It beats hard as it rises, and later sails between two beats.)
  float beat = sin(age * mix(23.0, 15.0, quick) + own * 50.0) * mix(1.0, 0.35 + 0.65 * smoothstep(-0.2, 0.4, sin(age * 0.9 + own * 12.0)), smoothstep(3.0, 6.0, age)); vec3 lean = normalize(F + vec3(0.0, 0.55 * exp(-age * 0.42), 0.0));
  p += (R * aSide.x * (1.0 - 0.25 * abs(beat)) + lean * aSide.y * 0.62 + vec3(0.0, 1.0, 0.0) * abs(aSide.x) * (0.10 + 0.62 * beat)) * size;
  vPos = p; vHow = vec4(1.0, age, beat, -2.0); vAt = aSide.xy; gl_Position = age < 0.0 || age > ${FLY.toFixed(1)} || own <= 0.0 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(p, 1.0);
}
void main() {
  if (aSide.z < 0.0) { bird(); return; }
  float age = max(uNow - aFrom.w, 0.0), lump = step(0.001, aSide.z), c = mix(0.62, 0.12, lump), slow = (1.0 - exp(-c * age)) / c; vec3 p = aFrom.xyz + vec3(uMoved.x, 0.0, uMoved.y);
  p += aGoes.xyz * slow; float fell = 11.0 * (age - slow) / c; p.y -= fell; p.xz += uDrift * max(age - slow, 0.0) * mix(0.8, 0.1, lump);
  float life = mix(${(ROWS * EVERY - 0.35).toFixed(2)}, 7.0, lump); vHow = vec4(aGoes.w * step(age, life), age, mix(aSide.x, 0.0, lump), fell); vAt = aSide.xy;
  if (lump < 0.5) p.xz += vec2(sin(aSide.x * 2.1 + aFrom.w * 3.0), cos(aSide.x * 1.7 + aFrom.w * 2.3)) * 0.55 * age; 
  float over = p.y - aFloor; vHow.x *= smoothstep(mix(-1.5, 0.0, lump), mix(3.0, 0.3, lump), over);
  if (lump > 0.5) { vec3 to = normalize(uEye - p), a = normalize(cross(vec3(0.0, 1.0, 0.0), to)), b = cross(to, a); float turn = aFrom.w * 7.0 + age * (3.0 + aSide.x) + aGoes.x, s = sin(turn), k = cos(turn); p += (a * (aSide.x * k - aSide.y * s) + b * (aSide.x * s + aSide.y * k)) * aSide.z; }
  vPos = p; vHow.w = mix(vHow.w, -1.0, lump); gl_Position = vHow.x < 0.002 && lump > 0.5 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(p, 1.0);
}
`;
const FRAGMENT = LIT_GLSL + /* glsl */`
in vec3 vPos; in vec4 vHow; in vec2 vAt; out vec4 oColour; uniform sampler2D uVeil; uniform float uNow;
void main() {
  vec3 to = uEye - vPos; float dist = length(to); vec3 V = to / dist; float a, side = 1.0;
  // (A bird: pale below, dark above and at the ends of its wings, and far off no more than a fleck.)
  if (vHow.w < -1.5) { vec3 n = normalize(cross(dFdx(vPos), dFdy(vPos))); if (n.y < 0.0) n = -n; float under = step(V.y, 0.0); vec3 own = mix(vec3(0.115, 0.088, 0.062), vec3(0.42, 0.37, 0.30), 0.65 * under) * (1.0 - 0.65 * smoothstep(0.55, 0.95, abs(vAt.x))); vec3 seen = own * (uSunLight * reaches(vPos) * max(dot(n, uLamp) * (1.0 - 2.0 * under), 0.12) + around(vec3(0.0, 1.0 - 1.6 * under, 0.0), 1.0)); oColour = vec4(through(seen, vPos, V, dist), 1.0); return; }
  if (vHow.w < 0.0) { // (Loose sand that still holds together: ragged, and it crumbles. One that flies past one's eyes is let go.)
    vec4 torn = texture(uVeil, vAt * 0.21 + vHow.y * 0.013 + vPos.xz * 0.0003); float r = length(vAt) * (0.62 + 0.55 * torn.y + 0.45 * torn.x) + 0.05 * vHow.y; a = smoothstep(0.95, 0.55, r) * vHow.x * smoothstep(9.0, 26.0, dist); side = 0.40 + 0.5 * vAt.y + 0.5 * torn.x; }
  else {
    // It leaves the edge as a sheet, falls apart into strings, and what is left of those is dust.
    vec4 one = texture(uVeil, vec2(vHow.z / 47.0, (vHow.w - 4.0 * uNow) / 150.0)), two = texture(uVeil, vec2(vHow.z / 17.0 + 0.4, vHow.w / 60.0 - uNow * 0.17)), wide = texture(uVeil, vec2(vHow.z / 90.0 + uNow * 0.013, vHow.w / 85.0 - uNow * 0.09)); float old = vHow.y / ${(ROWS * EVERY).toFixed(2)}, torn = one.x * 0.38 + two.x * 0.24 + 0.55 * wide.y + 0.18 * (wide.z - 0.5);
    a = smoothstep(0.50 + 0.30 * old, 0.86 + 0.20 * old, torn + 0.42 * (vHow.x - 0.55)) * smoothstep(0.0, 0.35, vHow.x) * mix(0.80, 0.22, smoothstep(0.0, 0.85, old)) * (1.0 - smoothstep(0.75, 1.0, old)); side = 0.60 + 0.9 * (two.x - 0.35) + 0.5 * (wide.y - 0.5);
  }
  a *= smoothstep(1.0, 6.0, dist); if (a < 0.004) { oColour = vec4(0.0); return; }
  float ahead = max(dot(-V, uLamp), 0.0), sun = reaches(vPos); vec3 colour = vec3(0.660, 0.560, 0.430) * (uSunLight * sun * (0.40 * side + 0.75 * ahead * ahead * ahead) + around(vec3(0.0, 0.35, 0.0), 0.9) * 0.95);
  oColour = vec4(through(colour, vPos, V, dist) * a, a);
}
`;

export interface Pours {
  readonly mesh: Mesh;
  /** On by `dt`: what its edges let go of. `ground`: how high the sand lies there. */
  step(b: Body, t: number, dt: number, origin: { x: number; z: number }, ground: (x: number, z: number) => number): void;
  /** Birds go up there, away towards `way`. */
  flock(x: number, z: number, way: number, t: number, origin: { x: number; z: number }, ground: (x: number, z: number) => number): void;
  /** The dune bursts there: lumps fly. */
  bursts(x: number, y: number, z: number, way: number, fast: number, hard: number, t: number, origin: { x: number; z: number }): void;
  setLevel(level: number): void; clear(): void; dispose(): void;
}
export function createPours(sand: Record<string, IUniform>, level0: number): Pours {
  const most = LUMPS[4], points = MANY * ROWS + (most + BIRDS) * 4, from = new Float32Array(points * 4), goes = new Float32Array(points * 4), side = new Float32Array(points * 3), floor = new Float32Array(points), index: number[] = [];
  let first = 0; for (const l of LINES) { for (let k = 0; k + 1 < l.length; k++) for (let r = 0; r < ROWS; r++) { const a = r * MANY + first + k, b = (r + 1) % ROWS * MANY + first + k; index.push(a, b, a + 1, a + 1, b, b + 1); } first += l.length; }
  { let on = 0, last: Edge | null = null, n = 0; for (const l of LINES) { last = null; on += 7; for (const e of l) { if (last) on += hypot(e.s - last.s, e.b - last.b, e.h - last.h); last = e; for (let r = 0; r < ROWS; r++) { side[(r * MANY + n) * 3] = on; } n++; } } }
  const at0 = MANY * ROWS; for (let k = 0; k < most; k++) { for (let c = 0; c < 4; c++) { const i = at0 + k * 4 + c; side[i * 3] = c === 0 || c === 3 ? -1 : 1; side[i * 3 + 1] = c < 2 ? -1 : 1; side[i * 3 + 2] = 0; } index.push(at0 + k * 4, at0 + k * 4 + 1, at0 + k * 4 + 2, at0 + k * 4, at0 + k * 4 + 2, at0 + k * 4 + 3); }
  // (Nose, one wing, tail, the other wing: it folds from nose to tail.)
  const at1 = at0 + most * 4; for (let k = 0; k < BIRDS; k++) { [[0, 1], [-1, -0.25], [0, -0.75], [1, -0.25]].forEach(([x, y], c) => { const i = (at1 + k * 4 + c) * 3; side[i] = x; side[i + 1] = y; side[i + 2] = -0.62 - 0.25 * random(); if (c) side[i + 2] = side[i - 1]; }); index.push(at1 + k * 4, at1 + k * 4 + 1, at1 + k * 4 + 2, at1 + k * 4, at1 + k * 4 + 2, at1 + k * 4 + 3); }
  const g = new BufferGeometry(), aFrom = new BufferAttribute(from, 4).setUsage(DynamicDrawUsage), aGoes = new BufferAttribute(goes, 4).setUsage(DynamicDrawUsage), aSide = new BufferAttribute(side, 3), aFloor = new BufferAttribute(floor, 1).setUsage(DynamicDrawUsage); g.setAttribute("position", aSide); g.setAttribute("aFrom", aFrom); g.setAttribute("aGoes", aGoes); g.setAttribute("aSide", aSide); g.setAttribute("aFloor", aFloor); g.setIndex(index);
  const uniforms = { uNow: { value: 0 }, uMoved: { value: [0, 0] }, uDrift: { value: [2.6, 1.4] } }, material = new ShaderMaterial({ name: "whale's sand", glslVersion: GLSL3, vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: { ...sand, ...uniforms }, side: 2, transparent: true, depthWrite: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor });
  const mesh = new Mesh(g, material); mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.renderOrder = 2.5; mesh.visible = false;
  let head = 0, next = 0, began = 0, until = 0, lumps = LUMPS[level0], base: { x: number; z: number } | null = null, thrown = 0, bird = 0; const held = new Float32Array(MANY), last = new Float64Array(MANY * 3).fill(NaN), p = { x: 0, y: 0, z: 0 }, speed = new Float64Array(MANY * 3), stray = new Float64Array(MANY * 3);
  /** (Numbers stay small: what falls is told from where the scene's middle was when it began.) */
  const from0 = (origin: { x: number; z: number }): { x: number; z: number } => base ??= { x: origin.x, z: origin.z };
  const clear = (): void => { goes.fill(0); aGoes.clearUpdateRanges(); aGoes.needsUpdate = true; held.fill(0); last.fill(NaN); base = null; until = 0; mesh.visible = false; };
  return {
    mesh, clear,
    step(b, t, dt, origin, ground) {
      if (began > t || !mesh.visible && !b.there) began = t; const z0 = from0(origin); uniforms.uNow.value = t - began; uniforms.uMoved.value[0] = z0.x - origin.x; uniforms.uMoved.value[1] = z0.z - origin.z; if (dt <= 0) return;
      // The row that hangs at its edges goes along with them; every so often it is let go, and the next one begins there.
      const now = t - began, lets = now >= next || next > now + EVERY; if (lets) { head = (head + 1) % ROWS; next = now + EVERY; } let any = false, k = 0;
      if (b.there) for (const l of LINES) for (const e of l) {
        where(b, e, p); const y = ground(p.x, p.z), i = head * MANY + k, q = k * 3; if (last[q] === last[q]) for (const [c, v] of [[0, p.x], [1, p.y], [2, p.z]] as const) { const u = (v - last[q + c]) / dt; speed[q + c] += (max(-45, min(45, u)) - speed[q + c]) * min(1, dt * 14); } else speed[q] = speed[q + 1] = speed[q + 2] = 0; last[q] = p.x; last[q + 1] = p.y; last[q + 2] = p.z;
        // (Under the sand it takes up as much as it can carry, and out of it that is gone within some seconds.)
        const over = p.y - y; if (over < 0.5) held[k] = min(1, held[k] + dt * 6); else held[k] *= exp(-dt / 2.4); /* (The faster an edge goes the thinner is what hangs behind it.) */ const thin = 1 + (hypot(speed[q], speed[q + 1], speed[q + 2]) * EVERY / 2.1) ** 1.6, much = over > 0 ? held[k] * e.much * b.sheds ** 0.25 / thin : 0; any ||= much > 0.02;
        from[i * 4] = p.x - z0.x; from[i * 4 + 1] = p.y; from[i * 4 + 2] = p.z - z0.z; from[i * 4 + 3] = now; if (lets) { stray[q] = 5 * (random() - 0.5); stray[q + 1] = 4 * (random() - 0.6); stray[q + 2] = 5 * (random() - 0.5); } goes[i * 4] = speed[q] * 0.36 + stray[q]; goes[i * 4 + 1] = speed[q + 1] * 0.36 + stray[q + 1]; goes[i * 4 + 2] = speed[q + 2] * 0.36 + stray[q + 2]; goes[i * 4 + 3] = b.sheds > 0.01 ? much : 0; floor[i] = y; k++;
      } else { for (let i = head * MANY; i < (head + 1) * MANY; i++) goes[i * 4 + 3] = 0; held.fill(0); last.fill(NaN); any = false; if (now < until || mesh.visible) aGoes.needsUpdate = true; }
      if (any) until = max(until, now + ROWS * EVERY); if (any || b.there && mesh.visible) { for (const a of [aFrom, aGoes, aFloor] as const) { a.clearUpdateRanges(); if (!thrown) a.addUpdateRange(head * MANY * a.itemSize, MANY * a.itemSize); a.needsUpdate = true; } thrown = 0; }
      mesh.visible = now < until; if (!mesh.visible && !b.there) { base = null; began = t; next = 0; until = 0; }
    },
    flock(x, z, way, t, origin, ground) {
      const z0 = from0(origin); if (!mesh.visible) began = min(began, t); const now = t - began, n = 11 + Math.floor(random() * 10);
      for (let k = 0; k < n; k++) {
        const at = at1 + (bird = (bird + 1) % BIRDS) * 4, px = x + (random() - 0.5) * 26, pz = z + (random() - 0.5) * 26, y = ground(px, pz) + 0.3, a = way + (random() - 0.5) * 0.7, v = 11 + 5 * random(), up = 16 + 15 * random(), late = random() ** 2 * 1.1, own = 0.05 + 0.95 * random();
        for (let i = at; i < at + 4; i++) { from[i * 4] = px - z0.x; from[i * 4 + 1] = y; from[i * 4 + 2] = pz - z0.z; from[i * 4 + 3] = now + late; goes[i * 4] = sin(a) * v; goes[i * 4 + 1] = up; goes[i * 4 + 2] = -cos(a) * v; goes[i * 4 + 3] = own; }
      }
      thrown = 1; for (const a of [aFrom, aGoes]) { a.clearUpdateRanges(); a.needsUpdate = true; } until = max(until, now + FLY + 1.2); mesh.visible = true;
    },
    bursts(x, y, z, way, fast, hard, t, origin) {
      const z0 = from0(origin), now = t - began, n = Math.round(lumps); for (let k = 0; k < n; k++) {
        const a = random() * PI * 2, r = 5 + 9 * random(), v = hard * (4 + 13 * random()), up = hard * (9 + 22 * random() ** 1.3), size = 0.22 + 1.25 * random() ** 3, px = x + sin(a) * r, pz = z - cos(a) * r;
        for (let c = 0; c < 4; c++) { const i = at0 + k * 4 + c; from[i * 4] = px - z0.x; from[i * 4 + 1] = y - 1 + 2 * random(); from[i * 4 + 1] = c ? from[(i - 1) * 4 + 1] : from[i * 4 + 1]; from[i * 4 + 2] = pz - z0.z; from[i * 4 + 3] = now; goes[i * 4] = sin(a) * v + sin(way) * fast * 0.6; goes[i * 4 + 1] = up; goes[i * 4 + 2] = -cos(a) * v - cos(way) * fast * 0.6; goes[i * 4 + 3] = 1; side[i * 3 + 2] = size; floor[i] = y - 4; }
      }
      aSide.needsUpdate = true; thrown = 1; for (const a of [aFrom, aGoes, aFloor]) { a.clearUpdateRanges(); a.needsUpdate = true; } until = max(until, now + 6); mesh.visible = true;
    },
    setLevel(level) { lumps = LUMPS[level]; }, dispose() { g.dispose(); material.dispose(); mesh.removeFromParent(); },
  };
}
