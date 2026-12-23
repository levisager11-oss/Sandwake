// What stands in the dune sea and throws its shadow on it: rock islands and landing tables.
//
// Seen from the side of the light a rock is an outline: so and so wide at so and so many heights.
// All rocks are a handful of forms, turned and stretched, so each form is measured once from all
// sides, and then the outline of any rock towards any light is only looked up. The outlines go to
// the graphics card as a small table, where `ground.ts` asks for each place of the sand how high
// the rock stands before the light, as it does with the dunes.
import { DataTexture, FloatType, NearestFilter, RGBAFormat } from "three";
import { CELL, form, formOf, islandIn, spinOf, type Island, type Rock, type RockKind } from "../world/rocks";

/** The shares of a rock's height at which its width is known: closer where the skirt meets the wall, and at the top. */
const LEVELS = [0, 0.05, 0.1, 0.16, 0.22, 0.28, 0.36, 0.45, 0.54, 0.63, 0.72, 0.8, 0.87, 0.93, 0.97, 1];
/** Directions in which a form is measured, and directions from which its width is known. */
const ROUND = 48, TURNS = 64;
/** Rows of the table: how many islands and how many rocks there can be. Both have room to spare. */
const WIDE = 64, MOST = 420;
/** How far off a cliff still counts, and a needle (m): farther away their shadows cannot be made out. */
const FAR = 14500, NEAR = 6500;
/** How far beside a rock its shadow's edge is still told (radians): more than the light moves from one look to the next. */
const SIDE = 0.07;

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
      for (int j = 0; j < ${LEVELS.length}; j++) {
        vec4 q = texelFetch(table, ivec2(1 + j, k), 0); // height, its two sides, how much nearer its near face is
        // The top hides the light with its near edge, which bends back towards the sides.
        float broad = max(0.5 * (q.z - q.y), 0.5), off = (at - 0.5 * (q.y + q.z)) / broad;
        vec2 now = vec2((q.x - h) / max(along - q.w * sqrt(max(1.0 - off * off, 0.0)), 1.0), slope + gain * min(at - q.y, q.z - at) / max(along, 1.0));
        best = max(best, min(now.x, now.y));
        // Between two heights the two may cross.
        float a = last.x - last.y, b = now.x - now.y;
        if (j > 0 && a * b < 0.0) best = max(best, mix(last.x, now.x, a / (a - b)));
        last = now;
      }
    }
  }
  return min(best, 60.0);
}

// How much of the sky the rocks leave to a place.
float under(sampler2D table, vec2 p, float h) {
  float left = 1.0;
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

const outlines = new Map<string, Float32Array>();
/** How wide a form is at each of the levels, seen from all sides: the farthest it reaches in a direction. */
function outline(kind: RockKind, i: number): Float32Array {
  const key = kind + i;
  let out = outlines.get(key);
  if (!out) {
    out = new Float32Array(LEVELS.length * TURNS);
    for (let l = 0; l < LEVELS.length; l++) {
      const reach = Array.from({ length: ROUND }, (_, a) => form(kind, i, Math.cos(a / ROUND * 2 * Math.PI), Math.sin(a / ROUND * 2 * Math.PI), LEVELS[l]));
      for (let t = 0; t < TURNS; t++) {
        let far = 0;
        for (let a = 0; a < ROUND; a++) far = Math.max(far, reach[a] * Math.cos((a / ROUND - t / TURNS) * 2 * Math.PI));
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

export interface Blockers {
  /** One table for each of the two directions the ground keeps. */
  readonly tables: readonly [DataTexture, DataTexture];
  readonly groups: { value: number };
  /** The table written last. */
  readonly newest: { value: DataTexture };
  /** Round places (x, z, radius) whose open sky has changed since this was last asked. */
  changed(): readonly [number, number, number][];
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
    const t = new DataTexture(new Float32Array(WIDE * (MOST + 2) * 4), WIDE, MOST + 2, RGBAFormat, FloatType);
    t.minFilter = t.magFilter = NearestFilter; t.generateMipmaps = false; t.needsUpdate = true;
    return t;
  };
  const tables = [make(), make()] as const, count = { value: 0 };
  const near = new Map<string, Island>(), none = new Set<string>(), wanted: [number, number, number][] = [];
  let groups: Group[] = [], goals: readonly Rock[] = [], atI = NaN, atJ = NaN, dirty = false, px = 0, pz = 0;

  const put = (rock: Rock): Placed => ({ rock, shape: outline(rock.kind, formOf(rock)), spin: spinOf(rock), wide: rock.r * rock.long * 1.75 + Math.hypot(rock.leanX, rock.leanZ) });
  const far = (x: number, z: number): number => Math.hypot(x - px, z - pz);
  const known = (k: Rock): boolean => outlines.has(k.kind + formOf(k));

  /** Sorts what is near into groups. A form not met before takes most of a millisecond: one at a time. */
  function gather(all: boolean): boolean {
    const next: Group[] = [], add = (rocks: readonly Rock[]): boolean => {
      if (!rocks.length || next.length >= WIDE) return true;
      for (const k of rocks) if (!known(k)) { outline(k.kind, formOf(k)); if (!all) return false; }
      const x = rocks.reduce((a, k) => a + k.x, 0) / rocks.length, z = rocks.reduce((a, k) => a + k.z, 0) / rocks.length, placed = rocks.map(put);
      next.push({ x, z, rocks: placed, top: Math.max(...rocks.map((k) => k.top)), r: Math.max(...placed.map((p) => Math.hypot(p.rock.x - x, p.rock.z - z) + p.wide)) });
      return true;
    };
    if (!add(goals)) return false;
    for (const is of near.values()) if (!add(far(is.x, is.z) < NEAR ? is.rocks : is.rocks.filter((k) => k.kind === "cliff"))) return false;
    // Where a rock has come or gone the sky over the sand round it changes, out to three times its height.
    const old = new Set(groups.flatMap((g) => g.rocks.map((p) => p.rock))), fresh = new Set(next.flatMap((g) => g.rocks.map((p) => p.rock)));
    for (const g of [...groups, ...next]) if (g.rocks.some((p) => old.has(p.rock) !== fresh.has(p.rock))) places.push([g.x, g.z, g.r + 3 * Math.max(...g.rocks.map((p) => p.rock.top - p.rock.foot))]);
    groups = next; count.value = next.length;
    return true;
  }

  const places: [number, number, number][] = [], newest = { value: tables[0] };
  const blockers: Blockers = {
    tables, groups: count, newest,
    changed: () => places.splice(0),
    follow(x, z, now, all) {
      px = x; pz = z;
      if (now.length !== goals.length || now.some((k, i) => k !== goals[i])) { goals = [...now]; dirty = true; }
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
      const until = performance.now() + 0.7;
      while (wanted.length && (performance.now() < until || (all && wanted[wanted.length - 1][0] < NEAR))) {
        const [, a, b] = wanted.pop()!, is = islandIn(a, b), key = a + "," + b;
        if (is?.rocks.length) near.set(key, is); else none.add(key);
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
      out[WIDE * 4 + 2] = groups.length;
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
          out[o + 4 + LEVELS.length * 4] = k.r * Math.sqrt(k.long) * (k.kind === "cliff" ? 0.86 : 0.9);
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
          for (let l = 0; l < LEVELS.length; l++) {
            const u = LEVELS[l], lean = (dx * k.leanZ - dz * k.leanX) * u * u, lo = lean - extent(p, l, side + Math.PI), hi = lean + extent(p, l, side);
            const off = (at - (lo + hi) / 2) / Math.max((hi - lo) / 2, 0.5), deep = extent(p, l, angle + Math.PI) - (dx * k.leanX + dz * k.leanZ) * u * u;
            const top = (k.foot + (k.top - k.foot) * u - y) / Math.max(along - deep * Math.sqrt(Math.max(0, 1 - off * off)), 1), edge = slope + gain * Math.min(at - lo, hi - at) / Math.max(along, 1);
            best = Math.max(best, Math.min(top, edge));
            const c = lastTop - lastSide, e = top - edge;
            if (l > 0 && c * e < 0) best = Math.max(best, lastTop + (top - lastTop) * c / (c - e));
            lastTop = top; lastSide = edge;
          }
          least = Math.min(least, Math.max(0, Math.min(1, 0.5 + (slope - best) / (2 * blur))));
        }
      }
      return least;
    },
    dispose() { tables.forEach((t) => t.dispose()); },
  };
  return blockers;
}
