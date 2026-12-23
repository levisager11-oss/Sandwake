// The stranded carriers. Every beam that can be hit is drawn as a beam along the same line; ribs of
// bleached, laminated timber, keel and spine of dark steel. What hangs on them (torn plates, cables,
// planks in the sand) stays close to a beam or low over the sand, because one can fly through it.
import { BufferGeometry, DynamicDrawUsage, Float32BufferAttribute, GLSL3, InstancedBufferGeometry, InstancedInterleavedBuffer, InterleavedBufferAttribute, Mesh, ShaderMaterial, Vector4, type IUniform, type Texture } from "three";
import { height } from "../../world/dunes";
import { rand2 } from "../../world/noise";
import type { Wreck } from "../../world/rocks";
import { LIT_GLSL } from "./lit.glsl";

/** Numbers per piece, pieces at once, wrecks at once. */
const SIZE = 20, MOST = 2000;
export const WRECKS = 6;
/** What a piece is made of. */
const TIMBER = 0, STEEL = 1, PLATE = 2, CABLE = 3;

export interface Hulk { wreck: Wreck; data: Float32Array; main: number; count: number }

/** Turns the beams of a wreck into pieces to draw, relative to its middle. */
export function hulk(w: Wreck): Hulk {
  const out: number[] = [], extra: number[] = [], B = w.bones, sx = Math.sin(w.heading), cz = -Math.cos(w.heading);
  const ground = (x: number, z: number): number => height(w.x + x, w.z + z) - w.y;
  // The sand under both ends of every beam, measured once.
  const under = B.map((b) => [height(b.ax, b.az) - w.y, height(b.bx, b.bz) - w.y]);
  const dice = (n: number, k: number): number => rand2(n, k, Math.floor(w.seed * 1000));
  /** One piece from a to b: half width along `side`, half thickness across it, bulging out by `bow`. */
  const piece = (to: number[], a: number[], b: number[], side: number[], half: number, thick: number, bow: number[], kind: number, end: number, seed: number, sand?: number[]): void => {
    to.push(a[0], a[1], a[2], half, b[0], b[1], b[2], thick, side[0], side[1], side[2], kind, bow[0], bow[1], bow[2], seed, sand ? sand[0] : ground(a[0], a[2]), sand ? sand[1] : ground(b[0], b[2]), end, 0);
  };
  const from = (k: number): number[] => [B[k].ax - w.x, B[k].ay - w.y, B[k].az - w.z], to = (k: number): number[] => [B[k].bx - w.x, B[k].by - w.y, B[k].bz - w.z];
  const linked = (k: number): boolean => k > 0 && k < B.length && B[k].ax === B[k - 1].bx && B[k].ay === B[k - 1].by && B[k].az === B[k - 1].bz;
  /** How far the joint before beam k stands out from the straight line between its neighbours. */
  const bend = (k: number): number[] => { const p = from(k - 1), q = from(k), r = to(k); return [q[0] - (p[0] + r[0]) / 2, q[1] - (p[1] + r[1]) / 2, q[2] - (p[2] + r[2]) / 2]; };
  for (let k = 0; k < B.length; k++) {
    const a = from(k), b = to(k), d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(d[0], d[1], d[2]), r = B[k].r, along = Math.abs(d[0] * sx + d[2] * cz) / l;
    if (along > 0.75) {
      // Keel and spine: box girders of steel.
      piece(out, a, b, [-cz, 0, sx], r * 0.95, r * 0.85, [0, r > 2 ? 0 : -0.5, 0], STEEL, 0, dice(k, 1), under[k]);
      if (r < 2) for (let c = 0; c < 2; c++) { const p = 0.15 + 0.6 * dice(k, 20 + c), q = p + 0.16 + 0.1 * dice(k, 22 + c); piece(extra, [a[0] + d[0] * p, a[1] + d[1] * p - r, a[2] + d[2] * p], [a[0] + d[0] * q, a[1] + d[1] * q - r, a[2] + d[2] * q], [-cz, 0, sx], 0.09, 0.09, [0, -5 - 7 * dice(k, 24 + c), 0], CABLE, 0, dice(k, 25), under[k]); }
      continue;
    }
    // A rib is an arc: each piece bulges almost as far as the arc does.
    const before = linked(k), after = linked(k + 1), e = before ? bend(k) : bend(k + 1), f = after ? bend(k + 1) : e;
    const bow = before || after ? [(e[0] + f[0]) / 10, (e[1] + f[1]) / 10, (e[2] + f[2]) / 10] : [0, 0, 0], side = [sx, 0, cz];
    piece(out, a, b, side, r * 0.8, r * 1.02, bow, TIMBER, after || b[1] > w.width * 0.7 ? 0 : 1, dice(k, 1), under[k]);
    // Steel shoes where two pieces meet.
    const shoe = 0.055, low = [a[0] - d[0] * shoe * (before ? 0.6 : 0), a[1] - d[1] * shoe * (before ? 0.6 : 0), a[2] - d[2] * shoe * (before ? 0.6 : 0)];
    piece(extra, low, [a[0] + d[0] * shoe + bow[0] * 0.2, a[1] + d[1] * shoe + bow[1] * 0.2, a[2] + d[2] * shoe + bow[2] * 0.2], side, r * 0.9, r * 1.12, [0, 0, 0], STEEL, 0, dice(k, 2), [under[k][0], under[k][0]]);
    const up = (a[1] + b[1] - under[k][0] - under[k][1]) / 2;
    const nl = Math.hypot(bow[0], bow[1], bow[2]) || 1, n = [bow[0] / nl, bow[1] / nl, bow[2] / nl];
    for (const way of [-1, 1]) {
      // Torn plates of the hull still hang on the lowest beams, rags of them higher up.
      if (up > 12 || up < -8 || dice(k, 5 + way) > (up < 6 ? 0.5 : 0.3)) continue;
      const wide = (up < 6 ? 2.2 + 2.6 * dice(k, 8 + way) : 1.2 + 0.8 * dice(k, 8 + way)), o = r * 0.7 + wide * 0.9, t0 = 0.25 * dice(k, 11 + way), t1 = 0.6 + 0.4 * dice(k, 14 + way);
      const s = (t: number): number[] => [a[0] + d[0] * t + side[0] * way * o + n[0] * (r * 0.8 + 0.3), a[1] + d[1] * t + n[1] * (r * 0.8 + 0.3), a[2] + d[2] * t + side[2] * way * o + n[2] * (r * 0.8 + 0.3)];
      piece(extra, s(t0), s(t1), side, wide, 0.07, [bow[0], bow[1], bow[2]], PLATE, 1, dice(k, 17 + way), under[k]);
    }
    if (up > 14 && dice(k, 30) < 0.4) piece(extra, [a[0] + d[0] * 0.2, a[1] + d[1] * 0.2, a[2] + d[2] * 0.2], [a[0] + d[0] * 0.9, a[1] + d[1] * 0.9, a[2] + d[2] * 0.9], side, 0.08, 0.08, [-n[0] * 1.5, -3 - 4 * dice(k, 31), -n[2] * 1.5], CABLE, 0, dice(k, 32), under[k]);
  }
  // Low over the sand some strakes of the hull still run from rib to rib.
  const ribs: number[][] = [];
  for (let k = 0; k < B.length; k++) { const a = from(k), b = to(k); if (!linked(k) && Math.abs((b[0] - a[0]) * sx + (b[2] - a[2]) * cz) < 5) ribs.push([k]); else if (linked(k)) ribs[ribs.length - 1]?.push(k); }
  /** Where a rib has a height over the sand. */
  const over = (rib: number[], want: number): number[] | null => {
    for (const k of rib) { const a = from(k), b = to(k), ha = a[1] - under[k][0], hb = b[1] - under[k][1]; if (ha <= want && hb > want) { const t = (want - ha) / (hb - ha); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; } }
    return null;
  };
  for (let n = 0; n + 2 < ribs.length; n++) for (let q = 0; q < 3; q++) {
    if (dice(n, 50 + q) < 0.3) continue;
    const a = over(ribs[n], 0.2 + q * 1.9), b = over(ribs[n + 2], 0.2 + q * 1.9);
    if (!a || !b) continue;
    // Many have come off at one end and hang down into the sand.
    const loose = dice(n, 54 + q), reach = loose < 0.35 ? 1 : 0.35 + 0.5 * dice(n, 57 + q), end = [a[0] + (b[0] - a[0]) * reach, a[1] + (b[1] - a[1]) * reach - (reach < 1 ? 1.5 * reach : 0), a[2] + (b[2] - a[2]) * reach];
    piece(extra, a, end, [0, 1, 0], 0.85, 0.14, [0, -0.5, 0], loose > 0.6 ? PLATE : TIMBER, 1, dice(n, 60 + q));
  }
  // Planks and girders that have fallen lie in the sand round about.
  for (let i = 0; i < 26; i++) {
    const along = (dice(i, 40) - 0.5) * w.length * 1.15, off = (dice(i, 41) - 0.5) * w.width * 1.9, x = sx * along - cz * off, z = cz * along + sx * off, a = dice(i, 42) * 6.28, l = 3 + 9 * dice(i, 43), dx = Math.cos(a) * l, dz = Math.sin(a) * l;
    const y0 = ground(x, z), y1 = ground(x + dx, z + dz), thick = 0.25 + 0.4 * dice(i, 44);
    piece(extra, [x, y0 - 0.5, z], [x + dx, y1 + 0.2 + 0.7 * dice(i, 45), z + dz], [-dz / l, 0, dx / l], thick * 1.3, thick, [0, 0, 0], i % 3 ? TIMBER : STEEL, 1, dice(i, 46));
  }
  const data = new Float32Array(out.length + extra.length);
  data.set(out); data.set(extra, out.length);
  return { wreck: w, data, main: out.length / SIZE, count: data.length / SIZE };
}

const VERTEX = /* glsl */`
uniform vec4 uWreck[${WRECKS}]; // place in the scene, and which
uniform vec3 uEye;
in vec4 aA, aB, aSide, aBow, aEnds;
out vec3 vPos;
out vec3 vNormal;
out vec3 vOn;            // metres along, across, and round to which face
out float vAbove;
flat out vec4 vKind;     // kind, dice, length, half width
out vec2 vEdge;          // 0 to 1 along, -1 to 1 across
void main() {
  // position: along (0 to 1), across (-1 to 1), thick (-1 to 1). normal: the same axes.
  vec3 d = aB.xyz - aA.xyz;
  float l = length(d), t = position.x, kind = aSide.w;
  vec3 p = aA.xyz + d * t + aBow.xyz * 4.0 * t * (1.0 - t), way = normalize(d + aBow.xyz * 4.0 * (1.0 - 2.0 * t));
  vec3 side = normalize(aSide.xyz - way * dot(aSide.xyz, way)), out_ = cross(way, side);
  float half_ = aA.w, thick = aB.w;
  // A broken end is thinner; a cable is never thinner than a hair in the picture.
  if (kind < 1.5) { half_ *= 1.0 - 0.45 * aEnds.z * t; thick *= 1.0 - 0.45 * aEnds.z * t; }
  vec4 at = uWreck[int(aEnds.w + 0.5)];
  if (kind > 2.5) { float far = distance(at.xyz + p, uEye); half_ = thick = far > 900.0 ? 0.0 : max(half_, far * 0.00055); }
  if (kind > 1.5 && kind < 2.5) p += out_ * (0.35 * sin(t * 5.0 + aBow.w * 40.0) * position.y + 0.25 * sin(position.y * 2.5 + aBow.w * 17.0));
  p += side * position.y * half_ + out_ * position.z * thick;
  vNormal = way * normal.x + side * normal.y + out_ * normal.z;
  vPos = at.xyz + p - vec3(0.0, at.w, 0.0);
  vOn = vec3(t * l + aBow.w * 90.0, abs(normal.y) > 0.5 ? position.z * thick + 7.0 : position.y * half_, normal.z);
  vAbove = p.y - mix(aEnds.x, aEnds.y, t);
  vKind = vec4(kind, aBow.w, l, half_);
  vEdge = vec2(t, position.y);
  gl_Position = projectionMatrix * viewMatrix * vec4(vPos, 1.0);
}
`;
const FRAGMENT = LIT_GLSL + /* glsl */`
uniform sampler2D uGrain;
uniform int uLevel;
in vec3 vPos, vNormal, vOn;
in float vAbove;
flat in vec4 vKind;
in vec2 vEdge;
out vec4 oColour;
void main() {
  vec3 to = uEye - vPos; float dist = length(to); vec3 V = to / dist, G = normalize(vNormal);
  if (!gl_FrontFacing) G = -G;
  bool timber = vKind.x < 0.5, plate = vKind.x > 1.5 && vKind.x < 2.5;
  // Along the grain of the wood the beds of the stone's skin make fine boards.
  vec4 g = timber ? texture(uGrain, vec2(vOn.x / 31.0, vOn.y / 5.2 + vKind.y)) : texture(uGrain, vec2(vOn.x / 13.0, vOn.y / 9.0 + vKind.y));
  if (plate) {
    // The rim of a plate is torn.
    float rim = min(min(vEdge.x, 1.0 - vEdge.x) * vKind.z, (1.0 - abs(vEdge.y)) * vKind.w);
    if (rim < (g.a - 0.30) * 3.4 && dist < 1500.0) discard;
  }
  vec3 N = normalize(G + vec3(0.0, (g.y - 0.5) * 0.7, 0.0) + (g.x - 0.5) * 0.5 * normalize(cross(G, vec3(0.0, 1.0, 0.01))));
  float tone = g.a - 0.5;
  vec3 colour = timber ? mix(vec3(0.270, 0.240, 0.212), vec3(0.610, 0.550, 0.475), clamp(0.62 + tone * 1.9, 0.0, 1.0)) * mix(0.45, 1.0, clamp(g.b * 1.4, 0.0, 1.0))
    : mix(vec3(0.085, 0.076, 0.071), vec3(0.265, 0.215, 0.178), clamp(0.40 + tone * 2.2, 0.0, 1.0));
  if (plate) colour = mix(colour * 1.7, SAND * 0.62, 0.30 + 0.25 * smoothstep(0.4, 0.7, g.a));
  if (!timber && dist < 160.0) {
    // Seams and rivets.
    vec2 q = vec2(fract(vOn.x / 2.6), fract(vOn.x / 0.43));
    float seam = smoothstep(0.012, 0.004, abs(q.x - 0.5)), rivet = smoothstep(0.16, 0.10, length(vec2(q.y - 0.5, (abs(abs(vEdge.y) - 0.84)) * vKind.w / 0.43)));
    colour *= 1.0 - 0.6 * seam; colour += 0.05 * rivet * (1.0 - smoothstep(60.0, 160.0, dist));
  }
  // Blown sand on everything that lies flat, and round what goes into the ground.
  float sandy = max(smoothstep(0.55, 0.85, N.y + tone * 0.5) * 0.85, 1.0 - smoothstep(0.0, 1.3, vAbove + tone * 2.5));
  colour = mix(colour, SAND * (0.95 + tone * 0.2), sandy);
  float open = (0.42 + 0.58 * smoothstep(-0.5, 6.0, vAbove)) * (plate ? 1.25 : 1.0);
  float sunny = smoothstep(-0.02, 0.01, uLamp.y) * (uLevel > 0 ? shaded(vPos) : 1.0);
  float shine = timber ? 0.0 : pow(max(dot(N, normalize(uLamp + V)), 0.0), 18.0) * 0.10 * (1.0 - sandy);
  colour = colour * (uSunLight * sunny * rough(N, V) + around(N, open)) + uSunLight * sunny * shine;
  oColour = vec4(through(colour, vPos, V, dist), 1.0);
}
`;

/** A box from 0 to 1 along x and -1 to 1 across, four pieces long, with its own corners for each face. */
function box(): BufferGeometry {
  const g = new BufferGeometry(), at: number[] = [], n: number[] = [], index: number[] = [], LONG = 4;
  const face = (corner: (i: number, j: number) => number[], normal: number[], I: number): void => {
    const o = at.length / 3;
    for (let i = 0; i <= I; i++) for (let j = 0; j < 2; j++) { at.push(...corner(i, j)); n.push(...normal); }
    for (let i = 0; i < I; i++) { const a = o + i * 2; index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  };
  face((i, j) => [i / LONG, 1 - j * 2, 1], [0, 0, 1], LONG); face((i, j) => [i / LONG, j * 2 - 1, -1], [0, 0, -1], LONG);
  face((i, j) => [i / LONG, 1, j * 2 - 1], [0, 1, 0], LONG); face((i, j) => [i / LONG, -1, 1 - j * 2], [0, -1, 0], LONG);
  face((i, j) => [1, i * 2 - 1, 1 - j * 2], [1, 0, 0], 1); face((i, j) => [0, i * 2 - 1, j * 2 - 1], [-1, 0, 0], 1);
  g.setAttribute("position", new Float32BufferAttribute(at, 3)); g.setAttribute("normal", new Float32BufferAttribute(n, 3)); g.setIndex(index);
  return g;
}

export interface Hulks {
  mesh: Mesh; triangles: number;
  /** Shows these wrecks: `sunk` is how far each still lies under the sand (m), `whole` whether small things are drawn. */
  show(list: readonly { hulk: Hulk | null; sunk: number; whole: boolean }[], origin: { x: number; z: number }): void;
  dispose(): void;
}

export function createHulks(grain: Texture, shared: Record<string, IUniform>): Hulks {
  const base = box(), geometry = new InstancedBufferGeometry(), data = new Float32Array(MOST * SIZE), buffer = new InstancedInterleavedBuffer(data, SIZE);
  buffer.setUsage(DynamicDrawUsage);
  geometry.index = base.index; geometry.setAttribute("position", base.getAttribute("position")); geometry.setAttribute("normal", base.getAttribute("normal"));
  ["aA", "aB", "aSide", "aBow", "aEnds"].forEach((name, i) => geometry.setAttribute(name, new InterleavedBufferAttribute(buffer, 4, i * 4)));
  geometry.instanceCount = 0;
  const places = Array.from({ length: WRECKS }, () => new Vector4());
  const material = new ShaderMaterial({ glslVersion: GLSL3, vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: { ...shared, uGrain: { value: grain }, uWreck: { value: places } }, side: 2 });
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.renderOrder = -1; mesh.visible = false;
  // What is in the buffer now, so that it is filled again only when something else is shown.
  const now: (Hulk | null)[] = Array.from({ length: WRECKS }, () => null), counts = new Int32Array(WRECKS);
  const self: Hulks = {
    mesh, triangles: 0,
    show(list, origin) {
      let same = true, n = 0;
      for (let i = 0; i < WRECKS; i++) {
        const l = list[i], h = l.hulk, count = h ? l.whole ? h.count : h.main : 0;
        if (h) places[i].set(h.wreck.x - origin.x, h.wreck.y, h.wreck.z - origin.z, l.sunk);
        if (now[i] !== h || counts[i] !== count) { same = false; now[i] = h; counts[i] = count; }
      }
      if (same) return;
      for (let i = 0; i < WRECKS; i++) {
        const h = now[i];
        if (!h) continue;
        const count = Math.min(counts[i], MOST - n);
        data.set(count === h.count ? h.data : h.data.subarray(0, count * SIZE), n * SIZE);
        for (let k = 0; k < count; k++) data[(n + k) * SIZE + 19] = i;
        n += count;
      }
      buffer.clearUpdateRanges(); buffer.addUpdateRange(0, n * SIZE); buffer.needsUpdate = true;
      geometry.instanceCount = n; mesh.visible = n > 0; self.triangles = n * base.index!.count / 3;
    },
    dispose() { base.dispose(); geometry.dispose(); material.dispose(); },
  };
  return self;
}
