// What stands in the dune sea and throws its shadow on it: rock islands and landing tables.
//
// Seen from the side of the light a rock is an outline: so and so wide at so and so many heights.
// All rocks are a handful of forms, turned and stretched, so each form is measured once from all
// sides, and then the outline of any rock towards any light is only looked up. The outlines go to
// the graphics card as a small table, where `ground.ts` asks for each place of the sand how high
// the rock stands before the light, as it does with the dunes.
import { TURN_GLSL } from "./sure.glsl";
import { DataTexture, FloatType, NearestFilter, RGBAFormat } from "three";
import { CELL, formOf, islandIn, moundOf, rampsKnown, rampsOf, ROUND as ROUNDS, spinOf, widest, type Island, type Rock, type Wreck } from "../world/rocks";
import { placesNear, type Heap, type Place } from "../world/places";
import { reachIn, shapeOf, type RockKind } from "../world/rockforms";
import { hung, type Hung } from "./bridges/shade";

/** The shares of a rock's height at which its width is known: closer towards the top, which is round. */
export const LEVELS = [0, 0.06, 0.15, 0.27, 0.40, 0.52, 0.62, 0.70, 0.77, 0.83, 0.88, 0.92, 0.95, 0.975, 0.99, 1];
/** Directions in which a form is measured, and directions from which its width is known. */
const ROUND = 96, TURNS = 64;
/** Rows of the table: how many islands and how many rocks there can be. Both have room to spare. */
const WIDE = 64, MOST = 420;
/** Bridges of rock and pillars in the gorges of the canyon that throw shadows at once: light goes under them. Each has two rows more, of balls that fill its rock (bridges/beads.ts), and a row before all of these says where each is. */
const HUNG = 10, HANGS = 5200, ROWS = MOST + 3 + HUNG * 2;
/** How far off a cliff still counts, and a needle (m): farther away their shadows cannot be made out. */
const FAR = 14500, NEAR = 6500;
/** How far beside a rock its shadow's edge is still told (radians): more than the light moves from one look to the next. */
const SIDE = 0.07;
/** From here on the sand that lies against a crashed courier is there (m): long before one can make it out. */
const BLOWN = 3600, SCRAPED = 900;

export const BLOCKERS_GLSL = /* glsl */`
uniform sampler2D uRocksA, uRocksB, uRocksNow; // one for each direction of the light, and the newest of them
int groupsIn(sampler2D table) { return int(texelFetch(table, ivec2(0, 1), 0).z); }

// How steeply one has to look up from p towards the light (d) to see over the rocks, if that is
// more than "best". Sideways a rock ends at once, and such an edge would come out in steps on a
// coarse grid. So beside and just inside an outline this is not a height but tells how far it is to
// the edge, measured so that the light stands just as high right on it (slope: where it stands).
// Distances can be read between two points without a loss: the edge stays sharp, and it glides
// along with the light instead of jumping.
float rocks(sampler2D table, vec2 p, float h, vec2 d, float slope, float best) {
  vec2 e = vec2(-d.y, d.x);
  float gain = 1.32 * sqrt(1.0 + slope * slope);
  int groups = groupsIn(table);
  for (int g = 0; g < groups; g++) {
    vec4 group = texelFetch(table, ivec2(g, 0), 0);
    vec2 to = group.xy - p;
    float along = dot(to, d);
    if (along < -group.z || abs(dot(to, e)) > group.z + ${SIDE} * (along + group.z) || group.w - h < best * max(along - group.z, 1.0)) continue;
    ivec2 span = ivec2(texelFetch(table, ivec2(g, 1), 0).xy);
    for (int k = span.x; k < span.y; k++) {
      vec4 rock = texelFetch(table, ivec2(0, k), 0);
      to = rock.xy - p; along = dot(to, d);
      float at = -dot(to, e);
      if (along <= 0.0 || abs(at) > rock.z + ${SIDE} * along) continue;
      vec2 last = vec2(0.0);
      float skew = texelFetch(table, ivec2(${LEVELS.length + 1}, k), 0).y;
      for (int j = 0; j < ${LEVELS.length}; j++) {
        vec4 q = texelFetch(table, ivec2(1 + j, k), 0); // height, its two sides, how much nearer its near face is
        // The top hides the light with its near edge, which bends back towards the sides.
        float broad = max(0.5 * (q.z - q.y), 0.5), off = (at - 0.5 * (q.y + q.z)) / broad;
        // (That of a long rock standing aslant is nearer on one side.)
        float aside = skew * broad, face = aside * clamp(off, -1.0, 1.0) - sqrt(max(q.w * q.w - aside * aside, 0.0) * max(1.0 - off * off, 0.0));
        vec2 now = vec2((q.x - h) / max(along + face, 1.0), slope + gain * min(at - q.y, q.z - at) / max(along, 1.0));
        best = max(best, min(now.x, now.y));
        // Between two heights the two may cross.
        float a = last.x - last.y, b = now.x - now.y;
        if (j > 0 && a * b < 0.0) best = max(best, mix(last.x, now.x, a / (a - b)));
        last = now;
      }
    }
  }
  // What hangs over the ground, as balls. The light goes over them, beside them and under them: so here it is always told how far it is to the edge of their shadow.
  int many = int(texelFetch(table, ivec2(0, 1), 0).w);
  for (int g = 0; g < many; g++) {
    vec4 all = texelFetch(table, ivec2(g, ${MOST + 2}), 0);
    vec2 to = all.xy - p; float along = dot(to, d);
    if (along < -all.z || abs(dot(to, e)) > all.z + ${SIDE} * (along + all.z) || h + (slope - ${SIDE}) * max(along - all.z, 0.0) > all.w) continue;
    vec2 more = texelFetch(table, ivec2(${WIDE / 2} + g, ${MOST + 2}), 0).xy; // how low it comes down, and how many balls it has
    if (h + (slope + ${SIDE}) * max(along + all.z, 0.0) < more.x) continue;
    float in_ = -1e3, flat_ = 1.0 / sqrt(1.0 + slope * slope);
    int balls = int(more.y);
    for (int k = 0; k < balls; k++) {
      vec4 ball = texelFetch(table, ivec2(k & ${WIDE - 1}, ${MOST + 3} + g * 2 + (k >> 6)), 0);
      to = ball.xz - p; along = dot(to, d);
      if (along <= 0.0) continue;
      vec2 off = vec2(dot(to, e), (h + slope * along - ball.y) * flat_);
      in_ = max(in_, (ball.w - length(off)) / max(along, 1.0));
    }
    best = max(best, slope + gain * in_);
  }
  return min(best, 60.0);
}

// How much of the sky the rocks leave to a place.
float under(sampler2D table, vec2 p, float h) {
  float left = 1.0;
  int many = int(texelFetch(table, ivec2(0, 1), 0).w);
  for (int g = 0; g < many; g++) {
    vec4 all = texelFetch(table, ivec2(g, ${MOST + 2}), 0);
    if (distance(all.xy, p) > all.z + 130.0) continue;
    // (Every third ball: they lie half in one another.)
    float shut = 0.0;
    int balls = int(texelFetch(table, ivec2(${WIDE / 2} + g, ${MOST + 2}), 0).y);
    for (int k = 0; k < balls; k += 3) {
      vec4 ball = texelFetch(table, ivec2(k & ${WIDE - 1}, ${MOST + 3} + g * 2 + (k >> 6)), 0);
      vec3 to = ball.xyz - vec3(p.x, h, p.y); float far = max(length(to), ball.w);
      shut += ball.w * ball.w / (far * far) * max(to.y / far, 0.0);
    }
    left *= 1.0 - min(shut * 1.1, 0.75);
  }
  int groups = groupsIn(table);
  for (int g = 0; g < groups; g++) {
    vec4 group = texelFetch(table, ivec2(g, 0), 0);
    if (distance(group.xy, p) > group.z + 3.0 * (group.w - h)) continue;
    ivec2 span = ivec2(texelFetch(table, ivec2(g, 1), 0).xy);
    for (int k = span.x; k < span.y; k++) {
      vec4 rock = texelFetch(table, ivec2(0, k), 0), body = texelFetch(table, ivec2(${LEVELS.length + 1}, k), 0);
      float off = distance(rock.xy, p), r = body.x, s = max(rock.w - h, 0.0) / max(off - r, 0.15 * r);
      left *= 1.0 - asin(min(r / max(off, r), 1.0)) / 3.1415927 * s * s / (1.0 + s * s);
    }
  }
  return left;
}
`;

/** Cosines of the angles between the two sets of directions. */
const TURNED = Float32Array.from({ length: 192 }, (_, i) => Math.cos(i / 96 * Math.PI));
/** Sand that the wind has blown up against rock and into wrecks: part of the ground itself. */
export const HEAPS_GLSL = /* glsl */`${TURN_GLSL}
uniform sampler2D uHeaps;
// How high it lies over the open sand.
float heaped(vec2 p) {
  float up = 0.0;
  int groups = int(texelFetch(uHeaps, ivec2(0, 1), 0).z);
  for (int g = 0; g < groups; g++) {
    vec4 group = texelFetch(uHeaps, ivec2(g, 0), 0);
    if (distance(group.xy, p) > group.z) continue;
    ivec2 span = ivec2(texelFetch(uHeaps, ivec2(g, 1), 0).xy);
    for (int k = span.x; k < span.y; k++) {
      vec2 d = p - vec2(texelFetch(uHeaps, ivec2(0, k), 0).w, texelFetch(uHeaps, ivec2(1, k), 0).w);
      float far = length(d);
      if (far > texelFetch(uHeaps, ivec2(2, k), 0).w) continue;
      float a = (turnOf(d) / 6.283185307 + 1.0) * ${ROUNDS}.0; int i = int(a);
      // The foot of the wall, how high the sand lies there, how far it runs out (the same as world/rocks.ts).
      vec3 r = mix(texelFetch(uHeaps, ivec2(i % ${ROUNDS}, k), 0).xyz, texelFetch(uHeaps, ivec2((i + 1) % ${ROUNDS}, k), 0).xyz, a - float(i));
      float t = max(1.0 - (far - r.x) / r.z, 0.0), x = 1.0 - min(far * far / (r.z * r.z), 1.0);
      up = max(up, r.y < 0.0 ? -r.y * x * x : r.y * min(1.7, t * t));
    }
  }
  return up;
}
`;

const outlines = new Map<string, Float32Array>();
/** How wide a form is at each of the levels, seen from all sides: the farthest it reaches in a direction. */
function outline(kind: RockKind, i: number): Float32Array {
  const key = kind + i;
  let out = outlines.get(key);
  if (!out) {
    out = new Float32Array(LEVELS.length * TURNS);
    for (let l = 0; l < LEVELS.length; l++) {
      const shape = shapeOf(kind, i), reach = Array.from({ length: ROUND }, (_, a) => reachIn(shape, a / ROUND, LEVELS[l]));
      for (let t = 0; t < TURNS; t++) {
        let far = 0;
        for (let a = 0; a < ROUND; a++) far = Math.max(far, reach[a] * TURNED[((a * 2 - t * 3) % 192 + 192) % 192]);
        out[l * TURNS + t] = far;
      }
    }
    outlines.set(key, out);
  }
  return out;
}

interface Placed { rock: Rock; shape: Float32Array; spin: number; wide: number }
interface Group { x: number; z: number; r: number; top: number; rocks: Placed[] }

/** How far a rock reaches in the world direction `a` at a level (its lean left out). */
function extent(p: Placed, level: number, a: number): number {
  const k = p.rock, c = Math.cos(a - k.turn) * k.long, s = Math.sin(a - k.turn);
  let t = (Math.atan2(s, c) - p.spin) / (2 * Math.PI) * TURNS;
  t -= Math.floor(t / TURNS) * TURNS;
  const i = Math.floor(t), f = t - i, o = level * TURNS;
  return k.r * Math.hypot(c, s) * (p.shape[o + i % TURNS] * (1 - f) + p.shape[o + (i + 1) % TURNS] * f);
}

const rings = new Map<string, Float32Array>(), RING = 64;
/** The bare outline of a form at each of the levels: x and z of points all round. */
function ringOf(kind: RockKind, i: number): Float32Array {
  const key = kind + i;
  let out = rings.get(key);
  if (!out) {
    const shape = shapeOf(kind, i);
    out = new Float32Array(LEVELS.length * RING * 2);
    for (let l = 0; l < LEVELS.length; l++) for (let a = 0; a < RING; a++) { const r = reachIn(shape, a / RING, LEVELS[l]), t = a / RING * 2 * Math.PI; out[(l * RING + a) * 2] = Math.cos(t) * r; out[(l * RING + a) * 2 + 1] = Math.sin(t) * r; }
    rings.set(key, out);
  }
  return out;
}
/** What stands before the light, in even steps across it: how high it is there and where (towards the
 * light) its near face lies. The highest, as one looks up along the light, and the second highest. */
export interface Skyline { top: Float32Array; ridge: Float32Array; high: Float32Array; top2: Float32Array; ridge2: Float32Array; high2: Float32Array }
export const LOW = -9000;
export const newSkyline = (n: number): Skyline => ({ top: new Float32Array(n), ridge: new Float32Array(n), high: new Float32Array(n), top2: new Float32Array(n), ridge2: new Float32Array(n), high2: new Float32Array(n) });
let face = new Float32Array(0), whole = face, tall = face, where = face, edge = face;
/**
 * Lays a rock over a skyline that reaches `R` to both sides. m: from its bare form into the world;
 * along, off: where its axis stands, towards the light (dx, dz) and across it.
 */
export function overlay(line: Skyline, rock: Rock, m: readonly number[], along: number, off: number, R: number, dx: number, dz: number, slope: number): void {
  const N = line.top.length, ring = ringOf(rock.kind, formOf(rock)), step = 2 * R / (N - 1);
  if (face.length !== N) { face = new Float32Array(N); whole = new Float32Array(N); tall = new Float32Array(N); where = new Float32Array(N); edge = new Float32Array(N); }
  whole.fill(LOW); tall.fill(LOW); where.fill(along); edge.fill(0);
  // Across and along the light, straight from the bare form.
  const ax = -dz * m[0] + dx * m[2], az = -dz * m[1] + dx * m[3], bx = dx * m[0] + dz * m[2], bz = dx * m[1] + dz * m[3];
  const leanA = -dz * rock.leanX + dx * rock.leanZ, leanB = dx * rock.leanX + dz * rock.leanZ;
  let before = rock.foot, lo0 = 0, hi0 = 0;
  for (let l = 0; l < LEVELS.length; l += l < 13 ? 2 : 1) {
    const u = LEVELS[l], y = rock.foot + (rock.top - rock.foot) * u, o = l * RING * 2, sa = off + leanA * u * u, sb = along + leanB * u * u;
    face.fill(1e6);
    let x0 = ring[o + RING * 2 - 2], z0 = ring[o + RING * 2 - 1], p0 = x0 * ax + z0 * az + sa, a0 = x0 * bx + z0 * bz + sb, lo = 1e6, hi = -1e6;
    for (let k = 0; k < RING; k++) {
      const x = ring[o + k * 2], z = ring[o + k * 2 + 1], p = x * ax + z * az + sa, a = x * bx + z * bz + sb;
      if (p < lo) lo = p;
      if (p > hi) hi = p;
      const from = Math.max(0, Math.ceil((Math.min(p0, p) + R) / step)), to = Math.min(N - 1, Math.floor((Math.max(p0, p) + R) / step));
      for (let q = from; q <= to; q++) { const t = p === p0 ? 0 : (q * step - R - p0) / (p - p0), v = a0 + (a - a0) * t; if (v < face[q]) face[q] = v; }
      p0 = p; a0 = a;
    }
    for (let q = 0; q < N; q++) {
      const p = q * step - R;
      let h: number, at: number;
      if (p >= lo && p <= hi) { h = y; at = face[q] < 1e6 ? face[q] : sb; edge[q] = l; }
      else if (l === 0) { h = y - (p < lo ? lo - p : p - hi) * 6; at = sb; edge[q] = -1; }
      else if (edge[q] >= 0 && edge[q] < 100) {
        // Between two heights the edge runs aslant. Above that there is nothing left here.
        const t = p < lo ? (p - lo0) / (lo - lo0 || 1) : (hi0 - p) / (hi0 - hi || 1);
        h = before + (y - before) * Math.min(1, Math.max(0, t)); at = where[q]; edge[q] = 100;
      } else continue;
      const t = h - slope * at;
      if (t > whole[q]) { whole[q] = t; tall[q] = h; where[q] = at; }
    }
    before = y; lo0 = lo; hi0 = hi;
  }
  const { top, ridge, high, top2, ridge2, high2 } = line;
  for (let q = 0; q < N; q++) {
    if (whole[q] > high[q]) { high2[q] = high[q]; top2[q] = top[q]; ridge2[q] = ridge[q]; high[q] = whole[q]; top[q] = tall[q]; ridge[q] = where[q]; }
    else if (whole[q] > high2[q]) { high2[q] = whole[q]; top2[q] = tall[q]; ridge2[q] = where[q]; }
  }
}
const placed = (rock: Rock): Placed => ({ rock, shape: outline(rock.kind, formOf(rock)), spin: spinOf(rock), wide: widest(rock) + Math.hypot(rock.leanX, rock.leanZ) });

/** How far towards the light the outermost point on one side of a rock lies, in half widths: a long rock
 * that stands aslant to the light has one side nearer than the other. */
function skewOf(k: Rock, dx: number, dz: number): number {
  const c = Math.cos(k.turn), s = Math.sin(k.turn), l2 = k.long * k.long;
  // Along and across the rock: the light, and the direction across the light.
  const a = dx * c + dz * s, b = -dx * s + dz * c, p = -dz * c + dx * s, q = dz * s + dx * c;
  return (a * p * l2 + b * q) / (p * p * l2 + q * q);
}

export interface Blockers {
  /** One table for each of the two directions the ground keeps. */
  readonly tables: readonly [DataTexture, DataTexture];
  readonly groups: { value: number };
  /** The table written last. */
  readonly newest: { value: DataTexture };
  /** The blown sand. */
  readonly heaps: DataTexture;
  /** Round places (x, z, radius) whose open sky has changed since this was last asked. */
  changed(): readonly [number, number, number][];
  /** The same for places where blown sand has come or gone. */
  heaped(): readonly [number, number, number][];
  /**
   * Takes up what has come near and lets go of what is far behind, a little at a time (`all`: at
   * once). True if something changed and is complete now: time to write the tables anew.
   */
  follow(x: number, z: number, goals: readonly Rock[], all: boolean): boolean;
  /** Writes the outlines as seen from the light into one of the tables (angle in the ground's plane). */
  turn(slot: number, angle: number): void;
  /** Share of the light (0 to 1) that the rocks leave to a point. `soft`: half the light's own width (radians). */
  light(x: number, y: number, z: number, angle: number, slope: number, soft: number): number;
  dispose(): void;
}

export function createBlockers(): Blockers {
  const make = (): DataTexture => {
    const t = new DataTexture(new Float32Array(WIDE * ROWS * 4), WIDE, ROWS, RGBAFormat, FloatType);
    t.minFilter = t.magFilter = NearestFilter; t.generateMipmaps = false; t.needsUpdate = true;
    return t;
  };
  const tables = [make(), make()] as const, heaps = make(), count = { value: 0 };
  let lie = new Set<Rock | Wreck | Heap>(), sites: Place[] = [], beat = 0;
  const moved: [number, number, number][] = [];
  const near = new Map<string, Island>(), none = new Set<string>(), wanted: [number, number, number][] = [];
  let spans: Hung[] = [], counted = 0;
  let groups: Group[] = [], goals: readonly Rock[] = [], atI = NaN, atJ = NaN, dirty = false, px = 0, pz = 0;

  const far = (x: number, z: number): number => Math.hypot(x - px, z - pz);
  const known = (k: Rock): boolean => outlines.has(k.kind + formOf(k));

  /** Sorts what is near into groups. A form not met before takes most of a millisecond: one at a time. */
  function gather(all: boolean): boolean {
    const next: Group[] = [], add = (rocks: readonly Rock[]): boolean => {
      if (!rocks.length || next.length >= WIDE) return true;
      for (const k of rocks) if (!known(k)) { outline(k.kind, formOf(k)); if (!all) return false; }
      const x = rocks.reduce((a, k) => a + k.x, 0) / rocks.length, z = rocks.reduce((a, k) => a + k.z, 0) / rocks.length, put = rocks.map(placed);
      next.push({ x, z, rocks: put, top: Math.max(...rocks.map((k) => k.top)), r: Math.max(...put.map((p) => Math.hypot(p.rock.x - x, p.rock.z - z) + p.wide)) });
      return true;
    };
    // The ramps of a rock take a fifth of a millisecond.
    for (const list of [goals, ...[...near.values()].map((is) => far(is.x, is.z) < NEAR || is.kind === "cliff" ? is.wreck ? [is.wreck] : is.rocks : [])]) for (const k of list) if (!rampsKnown(k)) { rampsOf(k); if (!all && performance.now() > until) return false; }
    if (!add(goals)) return false;
    for (const is of near.values()) if (!add(far(is.x, is.z) < NEAR ? is.rocks : is.rocks.filter((k) => k.kind === "cliff"))) return false;
    // Where a rock has come or gone the sky over the sand round it changes, out to three times its height.
    const old = new Set(groups.flatMap((g) => g.rocks.map((p) => p.rock))), fresh = new Set(next.flatMap((g) => g.rocks.map((p) => p.rock)));
    for (const g of [...groups, ...next]) if (g.rocks.some((p) => old.has(p.rock) !== fresh.has(p.rock))) places.push([g.x, g.z, g.r + 3 * Math.max(...g.rocks.map((p) => p.rock.top - p.rock.foot))]);
    groups = next; count.value = next.length;
    heap();
    return true;
  }
  /** Writes the table of blown sand, and notes where some has come or gone. */
  function heap(): void {
    const out = heaps.image.data as Float32Array, now = new Set<Rock | Wreck | Heap>();
    let row = 2, g = 0;
    const put = (list: readonly (Rock | Wreck | Heap)[]): void => {
      if (!list.length || g >= WIDE) return;
      const at = list.map((k) => "bones" in k ? moundOf(k) : k), x = at.reduce((a, k) => a + k.x, 0) / at.length, z = at.reduce((a, k) => a + k.z, 0) / at.length, first = row;
      let r = 0;
      list.forEach((k, n) => {
        if (row >= MOST + 2) return;
        const { at: ramp, swept } = "swept" in k ? k : rampsOf(k), o = row++ * WIDE * 4;
        for (let i = 0; i < ROUNDS; i++) { out[o + i * 4] = ramp[i * 3]; out[o + i * 4 + 1] = ramp[i * 3 + 1]; out[o + i * 4 + 2] = ramp[i * 3 + 2]; }
        out[o + 3] = at[n].x; out[o + 7] = at[n].z; out[o + 11] = swept;
        r = Math.max(r, Math.hypot(at[n].x - x, at[n].z - z) + swept);
        now.add(k);
        if (!lie.has(k)) moved.push([at[n].x, at[n].z, swept]);
      });
      out.set([x, z, r, 0], g * 4); out.set([first, row, 0], (WIDE + g++) * 4);
    };
    put(goals);
    for (const p of sites) if (p.kind !== "fallen") put(p.heaps);
    // (All of today's wrecks share one group: there are not many to spare.)
    put(sites.flatMap((p) => p.kind === "fallen" ? p.heaps : []));
    for (const is of near.values()) if (is.wreck) { if (far(is.x, is.z) < NEAR) put([is.wreck]); } else put(far(is.x, is.z) < NEAR ? is.rocks : is.rocks.filter((k) => k.kind === "cliff"));
    for (const k of lie) if (!now.has(k)) { const m = "bones" in k ? moundOf(k) : k; moved.push([m.x, m.z, "swept" in k ? k.swept : rampsOf(k).swept]); }
    lie = now;
    out[WIDE * 4 + 2] = g;
    heaps.needsUpdate = true;
  }
  let until = 0;

  const places: [number, number, number][] = [], newest = { value: tables[0] };
  const blockers: Blockers = {
    tables, heaps, groups: count, newest,
    heaped: () => moved.splice(0),
    changed: () => places.splice(0),
    follow(x, z, tables_, all) {
      // (A table on stilts blows no sand together, and its village throws its shadow itself.)
      const now = tables_.some((k) => k.timber) ? tables_.filter((k) => !k.timber) : tables_;
      px = x; pz = z;
      if (now.length !== goals.length || now.some((k, i) => k !== goals[i])) { goals = [...now]; dirty = true; }
      // Places are worked out by whoever shows them; what is known of them is asked for a few times a second.
      if (all || beat++ % 12 === 0) { const known = placesNear(x, z, BLOWN, true).filter((p) => p.kind !== "fallen" || Math.hypot(p.x - x, p.z - z) < SCRAPED); if (known.length !== sites.length || known.some((p) => !sites.includes(p))) { sites = known; dirty = true; } }
      if (counted !== hung.version || (spans.length && beat % 60 === 0)) {
        counted = hung.version;
        const now = [...hung.list].filter((o) => far(o.x, o.z) < HANGS).sort((a, b) => far(a.x, a.z) - far(b.x, b.z)).slice(0, HUNG);
        const changed = [...now.filter((o) => !spans.includes(o)), ...spans.filter((o) => !now.includes(o))];
        for (const o of changed) places.push([o.x, o.z, o.r + 130]);
        if (changed.length) { spans = now; dirty = true; }
      }
      const i = Math.floor(x / CELL), j = Math.floor(z / CELL);
      if (i !== atI || j !== atJ) {
        atI = i; atJ = j; dirty = true;
        const n = Math.ceil(FAR / CELL);
        wanted.length = 0;
        for (const [key, is] of near) if (far(is.x, is.z) > FAR + CELL) near.delete(key);
        if (none.size > 1500) none.clear();
        for (let a = i - n; a <= i + n; a++) for (let b = j - n; b <= j + n; b++) {
          const d = far((a + 0.5) * CELL, (b + 0.5) * CELL), key = a + "," + b;
          if (d < FAR && !near.has(key) && !none.has(key)) wanted.push([d, a, b]);
        }
        wanted.sort((a, b) => b[0] - a[0]);
      }
      // An island takes up to a millisecond, unless somebody has asked for it before.
      until = performance.now() + 0.7;
      while (wanted.length && (performance.now() < until || (all && wanted[wanted.length - 1][0] < NEAR))) {
        const [, a, b] = wanted.pop()!, is = islandIn(a, b), key = a + "," + b;
        if (is) near.set(key, is); else none.add(key);
      }
      // After a jump what is close by counts at once, and the rest as soon as it is there.
      if (!dirty || (wanted.length && !all) || !gather(all)) return false;
      dirty = wanted.length > 0;
      return true;
    },
    turn(slot, angle) {
      const t = tables[slot], out = t.image.data as Float32Array, dx = Math.cos(angle), dz = Math.sin(angle), side = angle + Math.PI / 2;
      let row = 2;
      newest.value = t;
      out[WIDE * 4 + 2] = groups.length; out[WIDE * 4 + 3] = spans.length;
      spans.forEach((o, i) => { out.set([o.x, o.z, o.r, o.top], ((MOST + 2) * WIDE + i) * 4); out.set([o.low, o.balls.length / 4], ((MOST + 2) * WIDE + WIDE / 2 + i) * 4); out.set(o.balls, (MOST + 3 + i * 2) * WIDE * 4); });
      groups.forEach((g, i) => {
        out.set([g.x, g.z, g.r, g.top], i * 4);
        out.set([row, Math.min(row + g.rocks.length, MOST + 2), groups.length], (WIDE + i) * 4);
        for (const p of g.rocks) {
          if (row >= MOST + 2) break;
          const k = p.rock, o = row++ * WIDE * 4;
          out[o] = k.x; out[o + 1] = k.z; out[o + 2] = p.wide; out[o + 3] = k.top;
          LEVELS.forEach((u, l) => {
            // (Across the light, x and z turned by a quarter: the same as in the shader.)
            const lean = (-dz * k.leanX + dx * k.leanZ) * u * u, q = o + 4 + l * 4;
            out[q] = k.foot + (k.top - k.foot) * u;
            out[q + 1] = lean - extent(p, l, side + Math.PI); out[q + 2] = lean + extent(p, l, side);
            out[q + 3] = extent(p, l, angle + Math.PI) - (dx * k.leanX + dz * k.leanZ) * u * u;
          });
          // For the open sky a rock counts as round.
          out[o + 4 + LEVELS.length * 4] = k.r * Math.sqrt(k.long) * 0.92;
          out[o + 5 + LEVELS.length * 4] = skewOf(k, dx, dz);
        }
      });
      t.needsUpdate = true;
    },
    light(x, y, z, angle, slope, soft) {
      const dx = Math.cos(angle), dz = Math.sin(angle), side = angle + Math.PI / 2;
      let least = 1;
      for (const g of groups) {
        const gx = g.x - x, gz = g.z - z, way = gx * dx + gz * dz;
        if (way < -g.r || Math.abs(gz * dx - gx * dz) > g.r + SIDE * (way + g.r) || g.top < y + slope * (way - g.r)) continue;
        for (const p of g.rocks) {
          const k = p.rock, rx = k.x - x, rz = k.z - z, along = rx * dx + rz * dz, at = rx * dz - rz * dx;
          if (along <= 0 || Math.abs(at) > p.wide + SIDE * along) continue;
          // The same sum as on the graphics card.
          const gain = 1.32 * Math.sqrt(1 + slope * slope), blur = (soft + 3 / Math.max(along, 1)) * gain;
          if ((k.top - y) / Math.max(along - p.wide, 1) < slope - blur) continue;
          let best = -Infinity, lastTop = 0, lastSide = 0;
          const skew = skewOf(k, dx, dz);
          for (let l = 0; l < LEVELS.length; l++) {
            const u = LEVELS[l], lean = (dx * k.leanZ - dz * k.leanX) * u * u, lo = lean - extent(p, l, side + Math.PI), hi = lean + extent(p, l, side);
            const off = (at - (lo + hi) / 2) / Math.max((hi - lo) / 2, 0.5), deep = extent(p, l, angle + Math.PI) - (dx * k.leanX + dz * k.leanZ) * u * u;
            const aside = skew * Math.max((hi - lo) / 2, 0.5), face = aside * Math.max(-1, Math.min(1, off)) - Math.sqrt(Math.max(0, deep * deep - aside * aside) * Math.max(0, 1 - off * off));
            const top = (k.foot + (k.top - k.foot) * u - y) / Math.max(along + face, 1), edge = slope + gain * Math.min(at - lo, hi - at) / Math.max(along, 1);
            best = Math.max(best, Math.min(top, edge));
            const c = lastTop - lastSide, e = top - edge;
            if (l > 0 && c * e < 0) best = Math.max(best, lastTop + (top - lastTop) * c / (c - e));
            lastTop = top; lastSide = edge;
          }
          least = Math.min(least, Math.max(0, Math.min(1, 0.5 + (slope - best) / (2 * blur))));
        }
      }
      for (const o of spans) {
        const gx = o.x - x, gz = o.z - z, way = gx * dx + gz * dz; if (way < -o.r || Math.abs(gz * dx - gx * dz) > o.r + SIDE * (way + o.r)) continue;
        for (let i = 0; i < o.balls.length; i += 4) {
          const rx = o.balls[i] - x, rz = o.balls[i + 2] - z, along = rx * dx + rz * dz; if (along <= 0) continue;
          const off = Math.hypot(rx * dz - rz * dx, (y + slope * along - o.balls[i + 1]) / Math.sqrt(1 + slope * slope));
          least = Math.min(least, Math.max(0, Math.min(1, 0.5 + (off - o.balls[i + 3]) / (2 * (soft * along + 2)))));
        }
      }
      return least;
    },
    dispose() { tables.forEach((t) => t.dispose()); heaps.dispose(); },
  };
  return blockers;
}
