// Draws the bucket wheel over the well (inside/dunes/wheel.ts): the wheel, the one with the handles, the chain of buckets, the water that runs down the trough, over the edge of the basin and round the well in its gutter, past whoever turns the wheel; and what lies in the basin afterwards.
import { BufferAttribute, BufferGeometry, Color, CustomBlending, GLSL3, Matrix4, Mesh, OneFactor, OneMinusSrcAlphaFactor, RawShaderMaterial, type IUniform } from "three";
import { HALL, RILL, WHEEL } from "../../inside/dunes/hall";
import { BUCKETS, bucket, greatWheel, handWheel, MEETS, ROUND, shell, type Wheel } from "../../inside/dunes/wheel";
import type { Shown } from "./part";
import { f, ROOM_HEAD } from "./room.glsl";

/** The way of the water: over the lip of a tipping bucket into the trough, down it, and into the basin. */
const WAY: readonly (readonly [number, number])[] = [[2.72, -1.42], [2.42, -1.66], [1.97, -1.74], [1.90, -1.90], [1.62, -2.95], [1.335, -4.02], [1.22, -4.20], [0.90, -4.32], [0.37, -4.38]];
/** All water there is of it, in one piece. What a point of it is, says `aKind`: 0 threads that fall or run down (`aFlow`: how far down, 0 to 1 across; its last number: how much of it runs, against that in the trough); 1 the gutter (how far from the basin, across); 2 the light that this water throws on the wall of the well. */
const VERTEX = "precision highp float; uniform mat4 viewMatrix, projectionMatrix, uRoom; in vec3 position; in vec2 aFlow, aKind; out vec2 vFlow; flat out vec2 vKind; out vec3 vAt;\nvoid main() { vFlow = aFlow; vKind = aKind; vAt = position; gl_Position = projectionMatrix * viewMatrix * uRoom * vec4(position, 1.0); }\n";
const FRAGMENT = ROOM_HEAD + /* glsl */`
in vec2 vFlow; flat in vec2 vKind; in vec3 vAt; out vec4 oColour; uniform float uRuns, uCame, uFills, uPulse; uniform vec3 uLit; // uCame: so far the water has come (m); uPulse: where the swell is that the last bucket has made
float dice(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float grain(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(dice(i), dice(i + vec2(1.0, 0.0)), f.x), mix(dice(i + vec2(0.0, 1.0)), dice(i + vec2(1.0, 1.0)), f.x), f.y); }
void main() {
  float t = uSeconds, x = vFlow.y, y = vFlow.x;
  if (vKind.x < 0.5) {
    float n = grain(vec2(x * 13.0, y * 3.1 - t * 6.5)) * 0.6 + grain(vec2(x * 29.0 + 3.0, y * 6.3 - t * 9.0)) * 0.4, edge = smoothstep(0.0, 0.22, x) * smoothstep(1.0, 0.78, x), runs = uRuns * vKind.y, much = clamp((n - 0.72 + 0.62 * runs) * 2.4, 0.0, 1.0) * edge * smoothstep(0.02, 0.25, runs);
    oColour = vec4(uLit * (0.35 + 0.9 * smoothstep(0.55, 0.95, n)) * much, much * 0.62); return;
  }
  float s = abs(y), there = smoothstep(uCame + 0.03, uCame - 0.16, s + 0.16 * (grain(vec2(x * 5.0, s * 3.0)) - 0.5)), swell = 0.55 * exp(-pow((s - uPulse) / 0.45, 2.0));
  if (vKind.x < 1.5) {
    // It runs away from the basin in small waves that cross each other; what glitters in them is the open eye of the dome.
    vec3 v = normalize(uEyeAt - vAt); float px = fwidth(s) + fwidth(x) * ${f(RILL.wide)}, fine = clamp(1.45 - px * 9.0, 0.0, 1.0), k = s * 21.0 - t * 8.0 + 1.7 * sin(x * 4.0 + s * 2.3), a = 0.5 + 0.5 * sin(k);
    vec2 lean = vec2(0.105 * cos(k) + 0.075 * cos(s * 37.0 - t * 11.0 + x * 6.0) + 0.050 * cos(s * 11.0 + x * 9.0 - t * 5.0), 0.090 * cos(x * 9.0 + 1.5 * sin(s * 7.0 - t * 4.0)) + 0.070 * cos(x * 15.0 - s * 13.0 + t * 6.0)) * (0.10 + 0.90 * uFills) * fine;
    float turn = y * ${f(1 / RILL.r)}; vec3 on = vec3(-cos(turn) * sign(y), 0.0, sin(turn) * sign(y)), out_ = vec3(-sin(turn), 0.0, -cos(turn)), w = normalize(vec3(0.0, 1.0, 0.0) + on * lean.x + out_ * lean.y), r = reflect(-v, w); float film = 0.04 + 0.96 * pow(1.0 - max(dot(w, v), 0.0), 4.0), glint = 0.0;
    vec3 eye = normalize(vec3(0.0, 17.0, 0.0) - vAt); glint += smoothstep(0.982, 0.9975, dot(r, eye)) * 2.2;
    // (The many small holes of the dome and the lamps under it: wherever a wave leans, it finds one of them.)
    vec2 up = r.xz / max(r.y, 0.25) * 2.7; glint += smoothstep(0.24, 0.10, length(fract(up) - 0.5)) * smoothstep(0.30, 0.60, r.y) * 1.25;
    glint = mix(0.34 * uFills, glint, fine); float side = smoothstep(0.0, 0.10, x) * smoothstep(1.0, 0.90, x), fore = exp(-max(uCame - s, 0.0) * 7.0) * step(uCame, ${f(MEETS - 0.05)});
    vec3 seen = uLit * (film * (0.7 + 0.8 * max(r.y, 0.0)) + glint * (0.25 + 0.75 * uFills) + (0.34 * fore + swell * (0.4 + a)) * (0.5 + 0.5 * a)); oColour = vec4(seen * there * side, there * mix(0.52, 0.66, uFills) * mix(0.55, 1.0, side)); return;
  }
  // Bent and thrown back by the waves it dances on the stone: thin bright lines that part and meet.
  vec2 q = vec2(y * 7.0, vAt.y * 10.0); float a = sin(q.x + 1.4 * sin(q.y * 0.8 + t * 1.7) - t * 1.1) + sin(q.y * 1.1 + 1.3 * sin(q.x * 0.7 - t * 1.3)), b = sin(q.x * 1.7 - 1.2 * sin(q.y * 1.3 - t * 1.1) + 2.0) + sin(q.y * 1.6 + 1.1 * sin(q.x * 0.9 + t * 1.5)), web = pow(max(1.0 - 0.55 * abs(a), 0.0), 5.0) + 0.6 * pow(max(1.0 - 0.55 * abs(b), 0.0), 6.0);
  oColour = vec4(uLit * web * (0.42 + swell) * (uFills + swell) * there * smoothstep(0.95, 0.10, vAt.y) * smoothstep(0.0, 0.25, vAt.y), 0.0);
}`;
export interface WheelShown { show(w: Wheel, t: number): void }
export function* showWheel(hall: Shown): Generator<boolean, WheelShown> {
  const great = hall.moving(greatWheel()); yield false; const hand = hall.moving(handWheel()); yield false; const chain = hall.moving(bucket(), BUCKETS); yield false; const found = hall.moving(shell()); yield false; const m = new Matrix4(), axle = new Matrix4().makeTranslation(0, WHEEL.y, 0), at: number[] = [], flow: number[] = [], kinds: number[] = [], index: number[] = [];
  /** A strip of it: `many` pieces long, `across` wide, one row of points after the other. */
  const strip = (many: number, across: number, kind: readonly [number, number], place: (i: number, k: number) => readonly [number, number, number, number, number]): void => { for (let i = 0; i <= many; i++) for (let k = 0; k <= across; k++) { const [x, y, z, a, b] = place(i, k), o = at.length / 3; at.push(x, y, z); flow.push(a, b); kinds.push(...kind); if (i && k) index.push(o - 1, o, o - across - 2, o, o - across - 1, o - across - 2); } };
  // A ribbon a little narrower than the trough, a hand's breadth over its floor.
  const far = [0]; WAY.forEach(([y, z], i) => { if (i) far.push(far[i - 1] + Math.hypot(y - WAY[i - 1][0], z - WAY[i - 1][1])); }); strip(WAY.length - 1, 2, [0, 1], (i, k) => { const [y, z] = WAY[i], wide = i < 3 ? 0.17 : i > 6 ? 0.10 : 0.14; return [(k - 1) * wide, y + (i > 2 && i < 7 ? 0.035 : 0), z, far[i], k / 2]; });
  // What full buckets lose on their way up falls back into the well; and on both sides the basin runs over.
  for (const [x, z, wide, top, much] of [[-0.10, 1.66, 0.035, 2.35, 0.72], [0.09, 1.71, 0.050, 2.10, 0.80], [0.01, 1.60, 0.028, 1.75, 0.66]] as const) strip(5, 2, [0, much], (i, k) => [x + (k - 1) * wide, top - i * 0.95, z + 0.02 * i, i * 0.95 + x * 9, k / 2]);
  for (const e of [-1, 1]) strip(5, 2, [0, 0.95], (i, k) => { const [q, y] = ([[0.40, 0.375], [0.505, 0.452], [0.588, 0.400], [0.604, 0.22], [0.612, 0.05], [0.66, -0.018]] as const)[i], a = 0.24 * (k - 1); return [e * Math.cos(a) * q, y, -4.42 + Math.sin(a) * q + 0.045, i * 0.13, k / 2]; });
  // The gutter, from the basin round to both sides; and the wall beside it.
  strip(60, 1, [1, 0], (i, k) => { const a = (i / 30 - 1) * Math.PI, r = RILL.r + (2 * k - 1) * (RILL.wide / 2 - 0.012); return [Math.sin(a) * -r, -0.020, Math.cos(a) * -r, a * RILL.r, k]; });
  strip(48, 2, [2, 0], (i, k) => { const a = (i / 24 - 1) * Math.PI, r = HALL.rim + (k === 0 ? 0.245 : 0.012); return [Math.sin(a) * -r, [0.02, 0.18, 0.80][k], Math.cos(a) * -r, a * RILL.r, k / 2]; }); yield false;
  const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array(at), 3)); g.setAttribute("aFlow", new BufferAttribute(new Float32Array(flow), 2)); g.setAttribute("aKind", new BufferAttribute(new Float32Array(kinds), 2)); g.setIndex(index); const runs: IUniform = { value: 0 }, came: IUniform = { value: 0 }, fills: IUniform = { value: 0 }, pulse: IUniform = { value: -9 }, lit: IUniform = { value: new Color() }, probe = new Float32Array(12);
  const water = new Mesh(g, new RawShaderMaterial({ name: "flow", glslVersion: GLSL3, uniforms: { ...hall.uniforms, uRuns: runs, uCame: came, uFills: fills, uPulse: pulse, uLit: lit }, vertexShader: VERTEX, fragmentShader: FRAGMENT, side: 2, transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor })); hall.hang(water, 1.5); let since = -1, last = 0;
  found.put(m.makeRotationY(0.7).setPosition(0.12, 0.30, -4.30), [0.12, 0.6, -4.3]);
  return {
    show(w, t) {
      m.makeRotationX(-w.turn).premultiply(axle); great.put(m, [0, 1.6, 2.0]); hand.put(m, [WHEEL.hand + 0.9, WHEEL.y, 0]);
      const list = chain.each!, step = ROUND / BUCKETS; for (let k = 0; k < BUCKETS; k++) list.setX(k, k * step + w.turn * WHEEL.r); list.needsUpdate = true; m.identity(); chain.put(m, [0, 1.2, 2.2]);
      runs.value = w.runs; came.value = w.came; fills.value = w.fills; if (w.brought && since < 0) since = 0; else if (since >= 0) since += Math.min(0.1, Math.max(0, t - last)); last = t; pulse.value = since < 0 ? -9 : 1.9 * since; water.visible = w.runs > 0.02 || w.came > 0; if (water.visible) { hall.probe(0, 1.4, -3, probe); (lit.value as Color).setRGB(probe[0] + probe[6], probe[1] + probe[7], probe[2] + probe[8]).multiplyScalar(1.5); } /* (From farther off the edge of the basin hides it.) */ { const e = hall.uniforms.uEyeAt.value as { x: number; z: number }; found.mesh.visible = w.brought > 0 && Math.hypot(e.x, e.z + 4.4) < 9; }
    },
  };
}
