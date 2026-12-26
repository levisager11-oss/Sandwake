// The walls of the canyon and of the coast as the net draws them, worked out on the processor: the ground pass (`other` in src/render/ground.ts) and the vertex stage (src/render/sand.ts) once more, with the triangles between.
// (Whoever changes one of the two changes it here as well. Which squares a ring draws is not copied: it is taken from the shader's own text, see `movedOf`. Left out are the falls, the bays, the stacks and the benches on the plateau.)
import { ASKS, BEHIND, BEYOND, LEVEL, MARGIN, REACH, ROOM, SHORT, SPAN, STRIP, THICK } from "../src/render/onto";
import { BED, browAt, cutAt, depthOf, FALL, FLOOR, footAt, GORGES, ledges, ofWide, rimAt, SEA, seaward, throughBoth, UNDERCLIFF, type Shelf } from "../src/world/lands";
import { noise } from "../src/world/noise";
import { fanAt, freeOf, profileAt } from "../src/world/shelves";

const { abs, floor, hypot, max, min } = Math, RINGS = 9, NOT = 1e9;
export type Walled = "canyon" | "coast";
/** Which cell a point of a ring stands on: the i-th of `end`, where the hole lies `off` cells beside the middle. */
export type Moved = (i: number, off: number, end: number) => number;
/** The rule of the shader itself, from the text of sand.ts. (GLSL and this language write so short a thing alike.) */
export function movedOf(text: string): Moved {
  const body = /int moved\(int i, int off, int end\) \{([^}]*)\}/.exec(text)?.[1]; if (!body) throw new Error("no rule for the points of a ring in sand.ts");
  return new Function("i", "off", "end", `const clamp = (v, a, b) => Math.min(b, Math.max(a, v)); ${body}`) as Moved;
}
const smooth = (a: number, b: number, x: number): number => { const t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// What is asked of a place, and what it answers besides its height: see ASKED_GLSL in lands.glsl.ts.
let gPoint = 1, gPick = -1, gAt = NOT, gThrough = 0, gThick = 0, gLines: readonly number[] = [];
const NONE = [NOT, NOT, NOT, NOT];
interface In { u: number; side: number; wide: number }
/** How far into a gorge of one kind a place lies, in half widths of its floor and walls, 0 at the foot; on which side of it, and how wide that floor is (m). */
const inGorge = (x: number, z: number, k: 0 | 1): In => { const c = cutAt(x, z, k); return { u: c.off < c.wide ? c.off / c.wide - 1 : (c.off - c.wide) / GORGES[k].wall, side: c.side, wide: c.wide }; };
/** How the wall of the canyon is shaped at a place, and how thick such a one is on the whole. (Here nothing is asked for that lies near a waterfall.) */
function shapeOf(x: number, z: number, one: In, two: In): { shape: Shelf; wide: number; thick: number } {
  const free = freeOf(x, z), wide = ofWide(one.u, two.u), thick = GORGES[1].wall + (GORGES[0].wall - GORGES[1].wall) * wide; return { shape: profileAt(x, z, one.side, two.side, thick, free), wide, thick };
}
function canyon(x: number, z: number): number {
  const top = rimAt(x, z), one = inGorge(x, z, 0), two = inGorge(x, z, 1), away = min(one.u, two.u) + 1, foot = footAt(x, z, 0), foot2 = footAt(x, z, 1);
  const through = throughBoth(one.u, two.u), { shape, wide, thick } = shapeOf(x, z, one, two), [a1, b1, low1, , f1 = 0, r1 = 1] = shape; let at = through, p = smooth(BED, 1, one.u + 1), q = min(1, two.u + 1);
  if (gAt < 9 && gPick === 0) { at = [f1, a1, b1, r1][gAt]; if (at > 0) p = q = 1; }
  const a = FLOOR + 1.5 * p + (foot - FLOOR - 1.5) * p ** 5, b = FLOOR + 14 + (foot2 - FLOOR - 14) * q ** 4, low = b + (a - b) * wide;
  if (gPick < 0) gPick = away > max(BEHIND, 1 + r1 + ASKS * gPoint / thick) ? 2 : 0;
  gThrough = gPick === 0 ? through : 0; gLines = gPick === 2 ? NONE : [f1, a1, b1, r1]; gThick = gPick === 2 ? 0 : thick * (r1 - f1);
  return low + max((top - low) * ledges(at, shape), at < a1 ? fanAt(at, two.wide + (one.wide - two.wide) * wide, thick, (top - low) * low1) : 0);
}
function coast(x: number, z: number): number {
  const out = seaward(x, z, depthOf("coast", x, z)), top = browAt(x, z), heap = 11 * (0.35 + noise(x / 260, z / 260, 446)) * (1 - smooth(FALL, FALL + 85, out)); gPick = 0; gThrough = out / FALL;
  gLines = [0, UNDERCLIFF[0], UNDERCLIFF[1], 1 - max(heap, 0) / top * (1 - UNDERCLIFF[1]) / (1 - UNDERCLIFF[3])];
  gThick = FALL * gLines[3];
  return out <= 0 && gAt > 9 ? top + 5 * smooth(0, 45, -out) : max(SEA, top * (1 - ledges(gAt < 9 ? gLines[gAt] : out / FALL, UNDERCLIFF)), heap);
}
const LAND = { canyon, coast };

/** What the ground pass keeps for a point of the net: where it is drawn, and which edge it has moved onto (0 to 3 from one side of the wall to the other, NaN: none). */
export interface Kept { x: number; z: number; h: number; line: number; pick: number }
const kept = { canyon: new Map<string, Kept>(), coast: new Map<string, Kept>() };
/** One data point: the i-th and j-th of a ring whose points lie `P` metres apart. */
export function pass(land: Walled, P: number, i: number, j: number): Kept {
  const key = P + "," + i + "," + j; let v = kept[land].get(key); if (v) return v;
  const other = LAND[land], x = i * P, z = j * P, wide = 2 * P, e = max(0.5, P); gPoint = P; gPick = -1; gAt = NOT;
  const h = other(x, z), here = gThrough, lines = gLines, thick = gThick, pick = gPick; v = { x, z, h, line: NaN, pick };
  // (Only the corners and the middles of squares are points of the net.)
  if (((i ^ j) & 1) === 0 && thick > 0) {
    other(x + e, z); let tx = gThrough; other(x - e, z); tx -= gThrough; other(x, z + e); let tz = gThrough; other(x, z - e); tz -= gThrough; tx /= 2 * e; tz /= 2 * e;
    let rate = 0, ax = 0, az = 0; for (let n = 0; n < 16; n++) { const a = n * Math.PI / 16, r = tx * Math.cos(a) + tz * Math.sin(a); if (abs(r) > abs(rate)) { rate = r; ax = Math.cos(a); az = Math.sin(a); } }
    const [l0, l1, l2, l3] = lines, half = 0.5 * (l1 + l2), strip = STRIP * wide * abs(rate) * max(abs(ax), abs(az));
    const [low, high] = thick >= THICK * wide && min(half - l0, l3 - half) / (l3 - l0) * thick >= ROOM * wide ? [min(0.5 * (l0 + l1), max(half - strip, l0 - BEYOND * thick)), max(0.5 * (l2 + l3), min(half + strip, l3 + BEYOND * thick))] : [0.5 * (l0 + l3), 0.5 * (l0 + l3)];
    const is = here < low ? 0 : here >= high ? 3 : here < half ? 1 : 2; let line = lines[is];
    const most = min(REACH, max(SHORT, MARGIN * (strip + max(l0 - low, high - l3)) / max(1e-6, abs(rate) * wide)));
    if (abs(line - here) <= abs(rate) * wide * (most + 0.25) && abs(rate) >= 1e-6) {
      let go = (line - here) / rate, was = here - line, from = 0;
      for (let k = 0; k < 2; k++) { other(x + ax * go, z + az * go); const d = go - from; line = gLines[is]; let r = (gThrough - line - was) / (abs(d) < 1e-3 ? 1e-3 : d); if (r * rate < 0.35 * rate * rate) r = rate; was = gThrough - line; from = go; go = max(-(most + 0.35) * wide, min((most + 0.35) * wide, go + (line - gThrough) / r)); }
      gAt = is; const there = other(x + ax * go, z + az * go); gAt = NOT;
      if (abs(go) < wide * most) { const far = (floor((go / (wide * SPAN) + 1) * 63.5 + 0.5) / 63.5 - 1) * SPAN * wide; v = { x: x + ax * far, z: z + az * far, h: there, line: is, pick }; }
    }
  }
  kept[land].set(key, v); return v;
}
/** How far (m) a point that has moved lies beside its edge, more than 0 on one side and less on the other. */
export function beside(land: Walled, v: Kept): number {
  const f = (x: number, z: number): number => { gPick = v.pick; gAt = NOT; LAND[land](x, z); return gThrough - gLines[v.line]; }, gx = f(v.x + 0.25, v.z) - f(v.x - 0.25, v.z), gz = f(v.x, v.z + 0.25) - f(v.x, v.z - 0.25);
  return f(v.x, v.z) / max(1e-6, hypot(gx, gz) * 2);
}

const firstOf = (eye: number, ring: number, side: number): number => 2 * Math.round((eye / 2 ** ring - side / 2) / 2);
/** The squares a ring draws, seen from a place: for each of its rows of points which cell it stands on. (As they go across; the same holds for the other way.) */
export const rowsOf = (eye: number, ring: number, side: number, moved: Moved): { first: number; off: number; cells: number[] } => {
  const first = firstOf(eye, ring, side), off = ring ? firstOf(eye, ring - 1, side) / 2 - first - side / 4 : 0;
  return { first, off, cells: Array.from({ length: side + 1 }, (_, i) => first + moved(i, off, side)) };
};

/** The whole net of a crossed land seen from a place: how high it is drawn anywhere. */
export function netAt(land: Walled, ex: number, ez: number, side: number, moved: Moved): { height(x: number, z: number): number; ring(x: number, z: number): number } {
  const q = side / 4, m0 = side / 2 * 0.66, m1 = side / 2 - 3, X = Array.from({ length: RINGS }, (_, r) => rowsOf(ex, r, side, moved)), Z = Array.from({ length: RINGS }, (_, r) => rowsOf(ez, r, side, moved));
  type P3 = [number, number, number]; const points = new Map<number, P3>();
  /** A corner of a square, or its middle: `a` and `b` say on which data point it lies. */
  function vertex(ring: number, cx: number, cz: number, a: number, b: number, middle: boolean): P3 {
    const key = ((a + 1048576) * 2097152 + b + 1048576) * 18 + ring * 2 + (middle ? 1 : 0); let p = points.get(key); if (p) return p;
    const P = 2 ** ring / 2, own = pass(land, P, a, b); p = [own.x, own.h, own.z];
    const k = min(1, max(0, (max(abs(a * P - ex), abs(b * P - ez)) / (2 * P) - m0) / (m1 - m0)));
    if (k > 0 && ring < RINGS - 1) {
      const ox = cx & 1, oz = cz & 1, fx = cx - ox, fz = cz - oz; let n = [fx, fz], o = [fx + 2 * ox, fz + 2 * oz];
      if (middle) n = [fx + 1, fz + 1]; else if (ox + oz === 2) n = o = [cx, cz];
      let to = pass(land, 2 * P, n[0], n[1]); const or = pass(land, 2 * P, o[0], o[1]); if (abs(or.h - own.h) + 1.5 < abs(to.h - own.h)) to = or;
      const go = min(1, max(0, 2 * k - smooth(LEVEL[0], LEVEL[1], abs(to.h - own.h)))); // (first those that keep their height)
      p = [p[0] + (to.x - p[0]) * go, p[1] + (to.h - p[1]) * go, p[2] + (to.z - p[2]) * go];
    }
    points.set(key, p); return p;
  }
  const within = (r: number, x: number, z: number, by: number): boolean => { const c = 2 ** r; return x > (X[r].first + by) * c && x < (X[r].first + side - by) * c && z > (Z[r].first + by) * c && z < (Z[r].first + side - by) * c; };
  const ring = (x: number, z: number): number => { let r = 0; while (r < RINGS - 1 && !within(r, x, z, 0)) r++; return r; };
  return {
    ring,
    height(x, z) {
      const r0 = ring(x, z); let best = -NOT;
      for (let r = max(0, r0 - 1); r <= min(RINGS - 1, r0 + 1); r++) {
        const c = 2 ** r, A = X[r], B = Z[r], i0 = floor(x / c) - A.first - A.off, j0 = floor(z / c) - B.first - B.off; if (!within(r, x, z, -4)) continue;
        // (A point that also slides to the next ring may end up four cells away.)
        const by = max(abs(x - ex), abs(z - ez)) / c > m0 - 4 ? 4 : 2;
        for (let i = max(0, i0 - by - 1); i <= min(side - 1, i0 + by + 1); i++) for (let j = max(0, j0 - by - 1); j <= min(side - 1, j0 + by + 1); j++) {
          if (r > 0 && i >= q && i < 3 * q && j >= q && j < 3 * q) continue;
          const x0 = A.cells[i], x1 = A.cells[i + 1], z0 = B.cells[j], z1 = B.cells[j + 1]; if (x0 === x1 || z0 === z1 || (x0 - by) * c > x || (x1 + by) * c < x || (z0 - by) * c > z || (z1 + by) * c < z) continue;
          const m = vertex(r, x0, z0, x0 + x1, z0 + z1, true), k = [vertex(r, x0, z0, 2 * x0, 2 * z0, false), vertex(r, x1, z0, 2 * x1, 2 * z0, false), vertex(r, x1, z1, 2 * x1, 2 * z1, false), vertex(r, x0, z1, 2 * x0, 2 * z1, false)];
          for (let n = 0; n < 4; n++) {
            const a = k[n], b = k[(n + 1) & 3], d = (b[0] - a[0]) * (m[2] - a[2]) - (m[0] - a[0]) * (b[2] - a[2]); if (abs(d) < 1e-3) continue;
            const u = ((x - a[0]) * (m[2] - a[2]) - (m[0] - a[0]) * (z - a[2])) / d, w = ((b[0] - a[0]) * (z - a[2]) - (x - a[0]) * (b[2] - a[2])) / d;
            if (u >= -1e-6 && w >= -1e-6 && u + w <= 1 + 1e-6) best = max(best, a[1] + (b[1] - a[1]) * u + (m[1] - a[1]) * w);
          }
        }
      }
      return best;
    },
  };
}

/** A place on a rim, and which way it goes straight away from the plateau. */
export type OnRim = [x: number, z: number, ox: number, oz: number];
/** How far beyond its rim a place lies, away from the plateau: more than 0 there, 1 at the foot. */
const beyond = (land: Walled, x: number, z: number, k: 0 | 1 = 0): number => { if (land === "coast") return seaward(x, z, depthOf("coast", x, z)) / FALL; const one = inGorge(x, z, 0), two = inGorge(x, z, 1), { shape } = shapeOf(x, z, one, two); return shape[5]! - (k ? two.u : one.u); };
/** Follows a rim from the nearest place on it, ten metres a step. (Nothing where another gorge is too close or the land ends.) */
export function rimFrom(land: Walled, x: number, z: number, steps: number, kind: 0 | 1 = 0): OnRim[] {
  const way: OnRim[] = [], f = (x: number, z: number): number => beyond(land, x, z, kind);
  for (let k = 0; k < steps; k++) {
    let gx = 0, gz = 0, l = 1;
    for (let r = 0; r < (k ? 3 : 30); r++) { gx = (f(x + 1, z) - f(x - 1, z)) / 2; gz = (f(x, z + 1) - f(x, z - 1)) / 2; l = hypot(gx, gz) || 1e-9; const s = max(-60, min(60, -f(x, z) / l)); x += gx / l * s; z += gz / l * s; }
    if (abs(f(x, z)) > 0.05 || depthOf(land, x, z) < 1500 || land === "canyon" && inGorge(x, z, kind ? 0 : 1).u < 1.6) break;
    const e = 40, sx = f(x + e, z) - f(x - e, z), sz = f(x, z + e) - f(x, z - e), sl = hypot(sx, sz); way.push([x, z, sx / sl, sz / sl]);
    x += -gz / l * 10; z += gx / l * 10;
  }
  return way;
}
/** The two walls between which the shelf lies, each from its upper edge to its lower: shares of the height of the whole. */
const wallsAt = (land: Walled, x: number, z: number): readonly (readonly [number, number])[] => {
  if (land === "coast") return [[1, 1 - UNDERCLIFF[2]], [1 - UNDERCLIFF[3], 0]];
  const { shape: [, , low, high] } = shapeOf(x, z, inGorge(x, z, 0), inGorge(x, z, 1)); return [[1, high], [low, 0]];
};
/** How far (m, in the plan, away from the plateau) the four edges are drawn beside where they are: the rim, the foot of the upper wall, the edge of the shelf, the foot. Measured a sixth of a wall's height within it. NaN: not found. */
export function edgesBeside(land: Walled, height: (x: number, z: number) => number, [x, z, ox, oz]: OnRim, cell: number, kind: 0 | 1 = 0): number[] {
  const top = land === "canyon" ? rimAt(x, z) : browAt(x, z), deep = land === "canyon" ? GORGES[kind].wall : FALL, base = land === "canyon" ? footAt(x, z, kind) : 11 * (0.35 + noise(x / 260, z / 260, 446));
  const from = -deep * 0.3 - cell, to = deep * 2.2 + cell, STEP = 1.5, drawn: number[] = [], real: number[] = [];
  for (let d = from; d < to; d += STEP) { const px = x + ox * d, pz = z + oz * d; gPick = -1; gAt = NOT; drawn.push(height(px, pz)); gPick = -1; real.push(land === "canyon" ? canyon(px, pz) : max(base, top * (1 - ledges(beyond(land, px, pz), UNDERCLIFF)))); }
  const down = (h: number[], y: number): number => { for (let k = 1; k < h.length; k++) if (h[k] < y) return from + (k - (y - h[k]) / max(1e-6, h[k - 1] - h[k])) * STEP; return NaN; };
  return wallsAt(land, x + ox * deep * 0.5, z + oz * deep * 0.5).flatMap(([high, low]) => [high - (high - low) / 6, low + (high - low) / 6].map((s) => { const y = base + (top - base) * (land === "canyon" ? s : max(0, (s * top - base) / (top - base)) || 0.04); return down(drawn, y) - down(real, y); }));
}
