// The stranded carriers, a hundred years old. Every beam that can be hit is drawn as a beam along the
// same line: ribs of bleached timber in steel shoes, keel and spine of rusted steel, planking where it
// still holds. What hangs on them (splinters, torn plates, rags of cloth, cables) stays close to a
// beam or low over the sand, because one can fly through it.
import { BufferGeometry, DynamicDrawUsage, Float32BufferAttribute, GLSL3, InstancedBufferGeometry, InstancedInterleavedBuffer, InterleavedBufferAttribute, Mesh, ShaderMaterial, Vector4, type IUniform, type Texture } from "three";
import { height, WIND } from "../../world/dunes";
import { rand2 } from "../../world/noise";
import { moundAt, moundOf, moundWide, type Wreck } from "../../world/rocks";
import { LIT_GLSL } from "./lit.glsl";
import { RUST, TIMBER as WOOD } from "./skins";

/** Numbers per piece, pieces at once, wrecks at once. */
const SIZE = 20, MOST = 3000;
export const WRECKS = 6;
/** What a piece is made of. */
const TIMBER = 0, STEEL = 1, PLATE = 2, CABLE = 3, CLOTH = 4;

export interface Hulk { wreck: Wreck; data: Float32Array; main: number; count: number }

/** Turns the beams of a wreck into pieces to draw, relative to its middle. */
export function hulk(w: Wreck): Hulk {
  const out: number[] = [], extra: number[] = [], B = w.bones, sx = Math.sin(w.heading), cz = -Math.cos(w.heading), mound = moundOf(w);
  /** The sand with what has gathered in the wreck. */
  const sand = (x: number, z: number): number => { const dx = x - mound.x, dz = z - mound.z; return height(x, z) + moundAt(mound.high, Math.hypot(dx, dz) / moundWide(w, Math.atan2(dz, dx))) - w.y; };
  const ground = (x: number, z: number): number => sand(w.x + x, w.z + z);
  // The sand under both ends of every beam, measured once.
  const under = B.map((b) => [sand(b.ax, b.az), sand(b.bx, b.bz)]);
  const dice = (n: number, k: number): number => rand2(n, k, Math.floor(w.seed * 1000));
  /** One piece from a to b: half width along `side`, half thickness across it, bulging out by `bow`. `end`: broken off at b. */
  const piece = (to: number[], a: number[], b: number[], side: number[], half: number, thick: number, bow: number[], kind: number, end: number, seed: number, sand?: number[]): void => {
    to.push(a[0], a[1], a[2], half, b[0], b[1], b[2], thick, side[0], side[1], side[2], kind, bow[0], bow[1], bow[2], seed, sand ? sand[0] : ground(a[0], a[2]), sand ? sand[1] : ground(b[0], b[2]), end, 0);
  };
  const from = (k: number): number[] => [B[k].ax - w.x, B[k].ay - w.y, B[k].az - w.z], to = (k: number): number[] => [B[k].bx - w.x, B[k].by - w.y, B[k].bz - w.z];
  const linked = (k: number): boolean => k > 0 && k < B.length && B[k].part === "rib" && B[k - 1].part === "rib" && B[k].ax === B[k - 1].bx && B[k].ay === B[k - 1].by && B[k].az === B[k - 1].bz;
  /** How far the joint before beam k stands out from the straight line between its neighbours. */
  const bend = (k: number): number[] => { const p = from(k - 1), q = from(k), r = to(k); return [q[0] - (p[0] + r[0]) / 2, q[1] - (p[1] + r[1]) / 2, q[2] - (p[2] + r[2]) / 2]; };
  for (let k = 0; k < B.length; k++) {
    const a = from(k), b = to(k), d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], r = B[k].r, part = B[k].part;
    const up = (a[1] + b[1] - under[k][0] - under[k][1]) / 2, at = (t: number): number[] => [a[0] + d[0] * t, a[1] + d[1] * t, a[2] + d[2] * t];
    if (part === "keel" || part === "spine") {
      piece(out, a, b, [-cz, 0, sx], r * 0.95, r * 0.85, [0, part === "keel" ? 0 : -0.5, 0], STEEL, 0, dice(k, 1), under[k]);
      if (part === "keel") continue;
      // Cables hang from the spine, and rags of the old covering.
      for (let c = 0; c < 2; c++) { const p = 0.15 + 0.6 * dice(k, 20 + c), q = p + 0.16 + 0.1 * dice(k, 22 + c), e = at(p), f = at(q); e[1] -= r; f[1] -= r; piece(extra, e, f, [-cz, 0, sx], 0.09, 0.09, [0, -5 - 7 * dice(k, 24 + c), 0], CABLE, 0, dice(k, 25), under[k]); }
      if (dice(k, 26) < 0.6) { const p = 0.1 + 0.4 * dice(k, 27), long = 2.5 + 3.2 * dice(k, 28), e = at(p + 0.13), f = [e[0] + WIND.x * long * 0.35, e[1] - long, e[2] + WIND.z * long * 0.35]; e[1] -= r * 0.5; piece(extra, e, f, d, 2.6 + 2 * dice(k, 29), 0.03, [0, 0, 0], CLOTH, 1, dice(k, 33), under[k]); }
      continue;
    }
    if (part === "strake") {
      // Three planks side by side, not quite in line; the broken ones end in splinters.
      const broke = Math.hypot(d[0], d[1], d[2]) < 20 ? 1 : 0, cross = [0, 1, 0];
      for (let n = -1; n <= 1; n++) {
        const o = n * 0.58, j = (dice(k, 60 + n) - 0.5) * 0.18, p = [a[0], a[1] + o + j, a[2]], q = [b[0], b[1] + o - j * 1.5 - (broke ? 0.4 * dice(k, 64 + n) : 0), b[2]];
        if (n && dice(k, 67 + n) < 0.12) continue;
        piece(n ? extra : out, p, n && dice(k, 70 + n) < 0.35 ? [p[0] + (q[0] - p[0]) * 0.6, p[1] + (q[1] - p[1]) * 0.6 - 0.5, p[2] + (q[2] - p[2]) * 0.6] : q, cross, 0.27, 0.10, [0, -0.12, 0], TIMBER, broke || n ? 1 : 0, dice(k, 74 + n), under[k]);
      }
      continue;
    }
    // A rib is an arc: each piece bulges almost as far as the arc does.
    const before = linked(k), after = linked(k + 1), e = before ? bend(k) : after ? bend(k + 1) : [0, 0, 0], f = after ? bend(k + 1) : e;
    const bow = before || after ? [(e[0] + f[0]) / 10, (e[1] + f[1]) / 10, (e[2] + f[2]) / 10] : [0, 0, 0], side = [sx, 0, cz], broken = after || b[1] > w.width * 0.7 ? 0 : 1;
    piece(out, a, b, side, r * 0.72, r * 0.98, bow, TIMBER, broken, dice(k, 1), under[k]);
    // It was built of three layers: the outer ones have come apart here and there.
    for (const way of [-1, 1]) if (dice(k, 34 + way) < 0.62) {
      const t0 = 0.5 * dice(k, 36 + way) * dice(k, 38 + way), t1 = Math.min(1, t0 + 0.3 + 0.7 * dice(k, 40 + way)), o = way * (r * 0.72 + 0.12), p = at(t0), q = at(t1);
      piece(extra, [p[0] + side[0] * o, p[1], p[2] + side[2] * o], [q[0] + side[0] * o * 1.12, q[1], q[2] + side[2] * o * 1.12], side, 0.17, r * (0.62 + 0.25 * dice(k, 42 + way)), [bow[0] * (t1 - t0) ** 2, bow[1] * (t1 - t0) ** 2, bow[2] * (t1 - t0) ** 2], TIMBER, 1, dice(k, 44 + way), under[k]);
    }
    // Steel shoes where two pieces meet.
    const shoe = 0.06, low = at(before ? -shoe * 0.7 : 0);
    piece(extra, low, [a[0] + d[0] * shoe + bow[0] * 0.2, a[1] + d[1] * shoe + bow[1] * 0.2, a[2] + d[2] * shoe + bow[2] * 0.2], side, r * 0.92, r * 1.10, [0, 0, 0], STEEL, 0, dice(k, 2), [under[k][0], under[k][0]]);
    const nl = Math.hypot(bow[0], bow[1], bow[2]) || 1, n = [bow[0] / nl, bow[1] / nl, bow[2] / nl];
    for (const way of [-1, 1]) {
      // Torn plates of the hull still hang on the lowest beams, rags of them higher up.
      if (up > 12 || up < -8 || dice(k, 5 + way) > (up < 6 ? 0.42 : 0.25)) continue;
      const wide = (up < 6 ? 2.0 + 2.2 * dice(k, 8 + way) : 1.2 + 0.8 * dice(k, 8 + way)), o = r * 0.7 + wide * 0.9, t0 = 0.25 * dice(k, 11 + way), t1 = 0.6 + 0.4 * dice(k, 14 + way);
      const s = (t: number): number[] => [a[0] + d[0] * t + side[0] * way * o + n[0] * (r * 0.8 + 0.3), a[1] + d[1] * t + n[1] * (r * 0.8 + 0.3), a[2] + d[2] * t + side[2] * way * o + n[2] * (r * 0.8 + 0.3)];
      piece(extra, s(t0), s(t1), side, wide, 0.07, [bow[0], bow[1], bow[2]], PLATE, 1, dice(k, 17 + way), under[k]);
    }
    if (up > 14 && dice(k, 30) < 0.4) piece(extra, at(0.2), at(0.9), side, 0.08, 0.08, [-n[0] * 1.5, -3 - 4 * dice(k, 31), -n[2] * 1.5], CABLE, 0, dice(k, 32), under[k]);
    // Rags blow on some of the upper beams.
    if (up > 9 && dice(k, 50) < 0.35) {
      const p = at(0.3 + 0.4 * dice(k, 51)), long = 2.6 + 3.0 * dice(k, 52), l = Math.hypot(d[0], d[1], d[2]);
      piece(extra, p, [p[0] + WIND.x * long * 0.7, p[1] - long * 0.75, p[2] + WIND.z * long * 0.7], [d[0] / l, d[1] / l, d[2] / l], 1.6 + 1.5 * dice(k, 53), 0.03, [0, 0, 0], CLOTH, 1, dice(k, 54), under[k]);
    }
  }
  // Planks and girders that have fallen lie in the sand round about.
  for (let i = 0; i < 34; i++) {
    const along = (dice(i, 40) - 0.5) * w.length * 1.15, off = (dice(i, 41) - 0.5) * w.width * 1.9, x = sx * along - cz * off, z = cz * along + sx * off, a = dice(i, 42) * 6.28, l = 2.5 + 9 * dice(i, 43) ** 1.5, dx = Math.cos(a) * l, dz = Math.sin(a) * l;
    const y0 = ground(x, z), y1 = ground(x + dx, z + dz), steel = i % 4 === 0, thick = steel ? 0.3 + 0.3 * dice(i, 44) : 0.10 + 0.12 * dice(i, 44);
    piece(extra, [x, y0 - 0.35, z], [x + dx, y1 + 0.15 + 0.8 * dice(i, 45) ** 2, z + dz], [-dz / l, 0, dx / l], steel ? thick * 1.2 : 0.28 + 0.3 * dice(i, 47), thick, [0, 0.1, 0], steel ? STEEL : TIMBER, 1, dice(i, 46));
  }
  const data = new Float32Array(out.length + extra.length);
  data.set(out); data.set(extra, out.length);
  return { wreck: w, data, main: out.length / SIZE, count: data.length / SIZE };
}

const VERTEX = /* glsl */`
uniform vec4 uWreck[${WRECKS}]; // place in the scene, and how far it is still sunk
uniform vec3 uEye; uniform float uTime, uWhole;
in vec4 aA, aB, aSide, aBow, aEnds;
out vec3 vPos, vNormal, vWay;
out vec2 vOn;            // metres along and round
out float vAbove;
flat out vec4 vKind;     // kind, dice, length, broken at its end
out vec3 vEdge;          // 0 to 1 along, -1 to 1 across and through
float lump(vec3 p) { return sin(p.x * 1.7 + sin(p.y * 2.3)) * sin(p.y * 1.9 + p.z) * sin(p.z * 2.1 + p.x * 0.6); }
void main() {
  // position: along (0 to 1), across (-1 to 1), thick (-1 to 1). normal: the same axes.
  vec3 d = aB.xyz - aA.xyz;
  float l = length(d), t = position.x, kind = aSide.w;
  vec3 p = aA.xyz + d * t + aBow.xyz * 4.0 * t * (1.0 - t), way = normalize(d + aBow.xyz * 4.0 * (1.0 - 2.0 * t));
  vec3 side = normalize(aSide.xyz - way * dot(aSide.xyz, way)), out_ = cross(way, side);
  int which = int(aEnds.w + 0.5); bool small = which >= 100;
  float half_ = aA.w, thick = aB.w;
  vec4 at = uWreck[small ? which - 100 : which];
  if (kind < 1.5) {
    // Worn: it has lost more in some places than in others, and most where it broke.
    float w = 1.0 - (kind < 0.5 ? 0.11 : 0.03) * (0.5 + 0.5 * lump(vec3(t * l * 0.55, position.y * 2.0 + aBow.w * 9.0, position.z * 2.0))) - 0.30 * aEnds.z * t * t;
    half_ *= w; thick *= w;
  }
  // Small parts have wasted away before they are left out altogether.
  float there = small ? 1.0 - smoothstep(0.6 * uWhole, 0.97 * uWhole, distance(at.xyz, uEye)) : 1.0;
  half_ *= there; thick *= there;
  // A cable is never thinner than a hair in the picture.
  if (kind > 2.5 && kind < 3.5) { float far = distance(at.xyz + p, uEye); half_ = thick = max(half_, far * 0.00055 * there * (1.0 - smoothstep(600.0, 900.0, far))); }
  if (kind > 1.5 && kind < 2.5) p += out_ * (0.35 * sin(t * 5.0 + aBow.w * 40.0) * position.y + 0.25 * sin(position.y * 2.5 + aBow.w * 17.0));
  vec3 n = way * normal.x + side * normal.y + out_ * normal.z;
  if (kind > 3.5) {
    // Cloth: it hangs from its upper edge in folds and stirs in the wind.
    float free = t * t, beat = uTime * 2.6 + aBow.w * 40.0, fold = sin(position.y * 6.0 + aBow.w * 20.0 + beat * 0.35), stir = sin(beat - t * 3.0 + position.y * 1.5);
    p += out_ * (0.22 * fold * (0.4 + t) + 0.55 * free * stir) + side * 0.18 * free * sin(beat * 0.7);
    half_ *= 1.0 - 0.25 * t;
    n = normalize(out_ - side * (0.7 * cos(position.y * 6.0 + aBow.w * 20.0 + beat * 0.35)) / max(half_, 0.5) - way * 0.5 * t * cos(beat - t * 3.0)) * sign(normal.z + 0.001);
  }
  p += side * position.y * half_ + out_ * position.z * thick;
  vNormal = n; vWay = way;
  vPos = at.xyz + p - vec3(0.0, at.w, 0.0);
  vOn = vec2(t * l + aBow.w * 90.0, abs(normal.y) > abs(normal.z) ? position.z * thick + 7.0 : position.y * half_ + (normal.z > 0.0 ? 0.0 : 3.0));
  vAbove = p.y - mix(aEnds.x, aEnds.y, t);
  vKind = vec4(kind, aBow.w, l, aEnds.z);
  vEdge = vec3(t, position.y, position.z);
  gl_Position = projectionMatrix * viewMatrix * vec4(vPos, 1.0);
}
`;
const FRAGMENT = LIT_GLSL + /* glsl */`
precision highp sampler2DArray;
uniform sampler2DArray uSkins;
uniform int uLevel;
in vec3 vPos, vNormal, vWay;
in vec2 vOn;
in float vAbove;
flat in vec4 vKind;
in vec3 vEdge;
out vec4 oColour;
void main() {
  vec3 to = uEye - vPos; float dist = length(to); vec3 V = to / dist, G = normalize(vNormal);
  bool inner = !gl_FrontFacing;
  if (inner) G = -G;
  bool timber = vKind.x < 0.5, plate = vKind.x > 1.5 && vKind.x < 2.5, cloth = vKind.x > 3.5;
  vec4 g = timber ? texture(uSkins, vec3(vOn.x / 13.0, vOn.y / 3.4 + vKind.y, ${WOOD}.0)) : cloth ? texture(uSkins, vec3(vOn * vec2(0.9, 0.31) + vKind.y, ${WOOD}.0)) : texture(uSkins, vec3(vOn.x / 9.0, vOn.y / 9.0 + vKind.y, ${RUST}.0));
  float tone = g.a - 0.5;
  if (vKind.w > 0.5 && dist < 1500.0) {
    // Broken off: splinters along the grain, or a torn rim.
    float end = (1.0 - vEdge.x) * vKind.z;
    if (timber) { if (end < 2.6 * fract(sin(floor((vOn.y + 9.0) * 5.5 + vKind.y * 50.0) * 12.99) * 437.5) + tone * 2.0) discard; }
    else if (plate || cloth) {
      float rim = min(plate ? min(vEdge.x * vKind.z, end) : end, (1.0 - abs(vEdge.y)) * (plate ? 2.0 : 1.4));
      float torn = (texture(uSkins, vec3(vEdge.xy * vec2(vKind.z * 0.07, 0.16) + vKind.y * 7.0, ${RUST}.0)).a - 0.32) * 4.2;
      if (rim < torn) discard;
    }
  }
  // Its relief: x runs along the piece, y round it.
  vec3 way = normalize(vWay), round = cross(G, way); round = dot(round, round) > 0.01 ? normalize(round) : normalize(cross(vec3(0.31, 0.9, 0.3), way));
  vec3 N = normalize(G - (way * (g.x - 0.5) + round * (g.y - 0.5)) * (cloth ? 0.35 : timber ? 1.5 : 1.0));
  // Old timber is silver-grey, dark in its cracks and where the damp of the sand sits; steel is brown and dull.
  vec3 colour = timber ? mix(vec3(0.120, 0.103, 0.088), vec3(0.440, 0.402, 0.350), smoothstep(0.10, 0.92, g.a + 0.18 * (vKind.y - 0.5))) * mix(0.35, 1.0, clamp(g.b * 1.35, 0.0, 1.0))
    : cloth ? mix(vec3(0.235, 0.195, 0.160), vec3(0.375, 0.325, 0.270), g.a)
    : mix(vec3(0.052, 0.044, 0.041), vec3(0.190, 0.118, 0.080), smoothstep(0.25, 0.80, g.a)) * mix(0.55, 1.0, clamp(g.b * 1.35, 0.0, 1.0));
  if (timber) colour *= mix(0.62, 1.0, smoothstep(0.0, 5.0, vAbove + tone * 4.0));
  if (plate) colour = mix(colour, SAND * 0.40, 0.25);
  if (!timber && !cloth && dist < 160.0) {
    // Seams and rivets.
    vec2 q = vec2(fract(vOn.x / 2.6), fract(vOn.x / 0.43));
    float seam = smoothstep(0.012, 0.004, abs(q.x - 0.5)), rivet = smoothstep(0.16, 0.10, length(vec2(q.y - 0.5, (abs(abs(vEdge.y) - 0.84)) * 2.0 / 0.43)));
    colour *= 1.0 - 0.6 * seam; colour += 0.03 * rivet * (1.0 - smoothstep(60.0, 160.0, dist));
  }
  // Blown sand on everything that lies flat, in the cracks, and round what goes into the ground.
  float sandy = cloth ? 0.15 : max(smoothstep(0.62, 0.92, N.y + tone * 0.5 + (0.74 - g.b) * 0.6) * 0.85, 1.0 - smoothstep(0.0, 1.0, vAbove + tone * 2.5));
  colour = mix(colour, SAND * (0.95 + tone * 0.2), sandy);
  float open = (0.42 + 0.58 * smoothstep(-0.5, 6.0, vAbove)) * mix(0.45, 1.0, clamp(g.b * 1.3, 0.0, 1.0)) * (inner && !cloth && !plate ? 0.45 : 1.0);
  float sunny = reaches(vPos) * (uLevel > 0 ? shaded(vPos) : 1.0) * (inner && timber ? 0.4 : 1.0);
  float shine = timber || cloth ? 0.0 : pow(max(dot(N, normalize(uLamp + V)), 0.0), 18.0) * 0.05 * (1.0 - sandy);
  // Thin cloth lets some light through.
  float back = cloth ? max(-dot(N, uLamp), 0.0) * 0.45 : 0.0;
  colour = colour * (uSunLight * sunny * (rough(N, V) + back) + around(N, open)) + uSunLight * sunny * shine;
  oColour = vec4(through(colour, vPos, V, dist), 1.0);
}
`;

/** A beam from 0 to 1 along x and -1 to 1 across, its long edges worn off, some pieces long. */
function beamShape(LONG: number): BufferGeometry {
  const g = new BufferGeometry(), at: number[] = [], n: number[] = [], index: number[] = [], C = 0.80;
  const ring = [[-C, 1], [C, 1], [1, C], [1, -C], [C, -1], [-C, -1], [-1, -C], [-1, C]];
  for (let k = 0; k < 8; k++) {
    const [y0, z0] = ring[k], [y1, z1] = ring[(k + 1) % 8], o = at.length / 3;
    // The broad faces are flat, the narrow ones between them bend from one to the other.
    const broad = k % 2 === 0, ny = z0 - z1, nz = y1 - y0, l = Math.hypot(ny, nz);
    const a = broad ? [ny / l, nz / l] : [Math.abs(z0) > Math.abs(y0) ? 0 : Math.sign(y0), Math.abs(z0) > Math.abs(y0) ? Math.sign(z0) : 0], b = broad ? a : [Math.abs(z1) > Math.abs(y1) ? 0 : Math.sign(y1), Math.abs(z1) > Math.abs(y1) ? Math.sign(z1) : 0];
    for (let i = 0; i <= LONG; i++) { at.push(i / LONG, y0, z0, i / LONG, y1, z1); n.push(0, a[0], a[1], 0, b[0], b[1]); if (i < LONG) { const q = o + i * 2; index.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); } }
  }
  for (const x of [0, 1]) { const o = at.length / 3; for (const [y, z] of ring) { at.push(x, y, z); n.push(x ? 1 : -1, 0, 0); } for (let k = 1; k < 7; k++) x ? index.push(o, o + k + 1, o + k) : index.push(o, o + k, o + k + 1); }
  g.setAttribute("position", new Float32BufferAttribute(at, 3)); g.setAttribute("normal", new Float32BufferAttribute(n, 3)); g.setIndex(index);
  return g;
}

export interface Hulks {
  mesh: Mesh; triangles: number;
  /** Shows these wrecks: `sunk` is how far each still lies under the sand (m), `whole` whether small things are
   * drawn; they end at `end` metres. */
  show(list: readonly { hulk: Hulk | null; sunk: number; whole: boolean }[], origin: { x: number; z: number }, t: number, end: number): void;
  dispose(): void;
}

export function createHulks(skins: Texture, shared: Record<string, IUniform>): Hulks {
  const base = beamShape(4), geometry = new InstancedBufferGeometry(), data = new Float32Array(MOST * SIZE), buffer = new InstancedInterleavedBuffer(data, SIZE);
  buffer.setUsage(DynamicDrawUsage);
  geometry.index = base.index; geometry.setAttribute("position", base.getAttribute("position")); geometry.setAttribute("normal", base.getAttribute("normal"));
  ["aA", "aB", "aSide", "aBow", "aEnds"].forEach((name, i) => geometry.setAttribute(name, new InterleavedBufferAttribute(buffer, 4, i * 4)));
  geometry.instanceCount = 0;
  const places = Array.from({ length: WRECKS }, () => new Vector4()), uTime = { value: 0 }, uWhole = { value: 1000 };
  const material = new ShaderMaterial({ glslVersion: GLSL3, vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: { ...shared, uSkins: { value: skins }, uWreck: { value: places }, uTime, uWhole }, side: 2 });
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.renderOrder = -1; mesh.visible = false;
  // What is in the buffer now, so that it is filled again only when something else is shown.
  const now: (Hulk | null)[] = Array.from({ length: WRECKS }, () => null), counts = new Int32Array(WRECKS);
  const self: Hulks = {
    mesh, triangles: 0,
    show(list, origin, t, end) {
      uWhole.value = end;
      let same = true, n = 0;
      uTime.value = t % 3600;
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
        for (let k = 0; k < count; k++) data[(n + k) * SIZE + 19] = k < h.main ? i : 100 + i;
        n += count;
      }
      buffer.clearUpdateRanges(); buffer.addUpdateRange(0, n * SIZE); buffer.needsUpdate = true;
      geometry.instanceCount = n; mesh.visible = n > 0; self.triangles = n * base.index!.count / 3;
    },
    dispose() { base.dispose(); geometry.dispose(); material.dispose(); },
  };
  return self;
}
