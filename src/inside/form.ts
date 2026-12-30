// Rooms, described once for everybody who has to know them: whoever draws them, whoever walks in them, and the program that works out their
// light beforehand (tools/bake). A room is made of surfaces; each is a function of two numbers, and has a piece of its own of the one light map.
// Metres, y up; the gate lies in the direction of +z, and angles (`a`, radians) go from there towards +x.

export type P3 = readonly [number, number, number];
/** What a surface is made of: which skin of the rocks (render/rocks/skins.ts), how large it lies there (m), its colour, and how much it shines. From 10 on it is the stone of the rooms (tools/stone), as large as it was made: squared blocks, small courses, plaster, worn slabs. PAINTED: a picture (tools/paint), `size` is its number, and `lay` tells where in it one is (0 to 1). WOVEN: cloth, `size` is how wide its stripes are (m, 0: none). */
export const ASHLAR = 10, COURSES = 11, LIMED = 12, WORN = 13, PAINTED = 14, WOVEN = 15;
export interface Stuff { skin: 1 | 2 | 3 | 10 | 11 | 12 | 13 | 14 | 15; size: number; tint: P3; shine: number; /** How strong its relief is. */ rough: number }
export interface Surface {
  name: string; stuff: Stuff;
  /** So many pieces along u and v. */
  nu: number; nv: number;
  /** u and v from 0 to 1. Seen from the side one looks at it from, u goes to the right and v up: so its normal points at whoever looks. */
  at(u: number, v: number): P3;
  /** Where its stuff lies on it (m, to the right and up), so that courses run on from one piece to the next. Without it: from its own corner. */
  lay?(p: P3, u: number, v: number): [number, number];
  /** Cloth that hangs down from its upper edge: how freely it moves (1: as a curtain does). It gives way to whoever walks through it. 2, 3, 4: the curtain of one of the three doors, which is drawn aside. */
  hangs?: number;
  /** The other side of a cloth, told from its right to its left: it is cut into the same triangles as its front, or the two would come through each other where it bends. */
  behind?: boolean;
  /** It glows by itself: glowing iron, a block of salt with a lamp behind it. Light of the same kind as that of the lamps, as white as 1 looks a white wall in the light 1. */
  gives?: P3;
  /** What glows stands so near a wall that its light has to be looked for from all over it, and not as if it came from a lamp in its middle. */
  broad?: boolean;
  /** It is thin, and daylight shines through it: so much of what falls on its other side comes in here, in all directions. */
  lets?: P3;
  /** Many small things that hang free (crystals on a bough, leaves): they have no piece of the light map and take the light of the place they are at. */
  loose?: boolean;
  /** How long it is along u and along v (m), where that cannot be measured: many small things in one surface. */
  spans?: readonly [number, number];
  /** How large it lies on the light map (m, along u and v), if that shall be another size than its own: finer where light changes quickly, coarser far up in the dark. */
  spread?: readonly [number, number];
  /** Darker or brighter from place to place: soot, damp, sand. 1 leaves it as it is. */
  soiled?(p: P3): number;
}
/** A flame: where, how large it is (m), and its light (as white as 1 at one metre). `fire`: no lamp but burning wood, so large (m). */
export interface Lamp { at: P3; size: number; light: P3; fire?: number }
/** Where daylight comes in: a hole in a surface whose name begins with `vault` (it is no hole in the mesh: whoever follows light or draws it knows of it), `n` pointing out; or an upright window with its sill, `turn` towards the outside, `near` and
 * `far` its two ends in the rock: whatever comes through has to pass both. */
export type Opening = { kind: "hole"; at: P3; n: P3; r: number }
  | { kind: "window"; turn: number; near: number; far: number; wide: number; low: number; high: number; /** How far it lies to the right of the line out of the middle, seen from inside (m). */ aside: number };
export interface Room {
  name: string;
  /** What stands behind its open doors, for whoever works out its light (tools/bake) and for nobody else: a dark sheet between four corners (without it the sky would shine in), and the light that falls through from there. */
  beyond?: { sheet: readonly [P3, P3, P3, P3]; glow: Lamp }[];
  surfaces: Surface[]; lamps: Lamp[]; openings: Opening[];
  /** The floor under somebody whose feet are at height y; -Infinity where there is none. */
  floor(x: number, z: number, y: number): number;
  /** Keeps a walker out of what is solid. */
  solid(at: { x: number; z: number }, y: number): void;
  /** Where one stands who has just come in, and where one looks. */
  gate: { x: number; z: number; yaw: number; /** How high one stands there, if there are several floors one over the other. */ y?: number };
  /** So many texels to a side has its light map. */
  side: number;
  /** How bright one sees in it (for the eyes), and how much of its lamps' light there is: by day and at night. */
  eyes: readonly [number, number]; burn: readonly [number, number];
  /** Steam that rises from a pot or a pan: from where, and how wide (m). */
  steam?: { at: P3; wide: number }[];
  /** No sun ever stands in it by itself: whatever comes in is told as the light of the sky, and its picture of the sun is empty. */
  sunless?: boolean;
  /** So many reflections are followed when its light is worked out (4): in a white room light goes to and fro for a long time. */
  bounces?: number;
  /** Eyes get used to the colour of lamps where there is nothing else: how much of their red, green and blue is seen. */
  white?: P3;
  /** Where the light is worked out for whatever moves about: from one corner to the other, and how far apart the places are (m; upwards and to the sides). */
  probes: { from: P3; to: P3; step: number; up: number };
}

export const TAU = Math.PI * 2;
export const clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v;
export const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
export const smooth = (a: number, b: number, v: number): number => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** Round the middle: angle, distance, height. */
export const round = (a: number, r: number, y: number): P3 => [Math.sin(a) * r, y, Math.cos(a) * r];

/** Courses that run round the middle, as wide as they are at the distance `r`; `am`: an angle on the piece. */
export const alongWall = (r: number, am: number) => (p: P3): [number, number] => { let d = Math.atan2(p[0], p[2]) - am; d -= TAU * Math.round(d / TAU); return [-(am + d) * r, p[1]]; };
/** On what leads outwards, and on floors. */
export const alongSide = (p: P3): [number, number] => [Math.hypot(p[0], p[2]), p[1]];
export const onFloor = (p: P3): [number, number] => [p[0], p[2]];

/** The normal of a surface: across both of its directions. */
export function normalOf(s: Surface, u: number, v: number): P3 {
  const e = 0.004, h = s.spans ? Math.min(e, 0.3 / s.nv) : e, a = s.at(Math.min(1, u + e), v), b = s.at(Math.max(0, u - e), v), c = s.at(u, Math.min(1, v + h)), d = s.at(u, Math.max(0, v - h));
  const ux = a[0] - b[0], uy = a[1] - b[1], uz = a[2] - b[2], vx = c[0] - d[0], vy = c[1] - d[1], vz = c[2] - d[2];
  let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; const l = Math.hypot(x, y, z);
  // (At a tip one of the two directions has no length: a little farther in it has.)
  if (l < 1e-9) return u > 0.02 && u < 0.98 && v > 0.02 && v < 0.98 ? [0, 1, 0] : normalOf(s, clamp(u, 0.03, 0.97), clamp(v, 0.03, 0.97));
  x /= l; y /= l; z /= l; return [x, y, z];
}
/** How long it is along u and along v (m), where it is longest. */
export function sizeOf(s: Surface): [number, number] {
  if (s.spans) return [...s.spans]; const n = 12; let wide = 0, high = 0;
  for (let k = 0; k <= 4; k++) {
    let a = 0, b = 0, p = s.at(0, k / 4), q = s.at(k / 4, 0);
    for (let i = 1; i <= n; i++) { const r = s.at(i / n, k / 4), t = s.at(k / 4, i / n); a += Math.hypot(r[0] - p[0], r[1] - p[1], r[2] - p[2]); b += Math.hypot(t[0] - q[0], t[1] - q[1], t[2] - q[2]); p = r; q = t; }
    wide = Math.max(wide, a); high = Math.max(high, b);
  }
  return [wide, high];
}

/** The piece of the light map that belongs to a surface (texels; without its border). */
export interface Chart { x: number; y: number; w: number; h: number }
/** Lays all pieces out on a square map, as large as they fit (texels to a metre are the same for all). The border round each is `edge` texels. */
export function layOut(surfaces: readonly Surface[], side: number, edge = 2): { charts: Chart[]; dense: number } { const w = laying(surfaces, side, edge); for (;;) { const s = w.next(); if (s.done) return s.value; } }
/** The same in small steps: for hundreds of pieces it takes a while. */
function* laying(surfaces: readonly Surface[], side: number, edge = 2): Generator<undefined, { charts: Chart[]; dense: number }> {
  const sizes: [number, number][] = []; for (const s of surfaces) { sizes.push(s.loose ? [0.01, 0.01] : s.spread ? [...s.spread] : sizeOf(s)); if (sizes.length % 8 === 0) yield; }
  const fits = (dense: number): Chart[] | null => {
    const charts: Chart[] = new Array(surfaces.length);
    const list = sizes.map(([w, h], k) => ({ k, w: Math.max(2, Math.ceil(w * dense)) + 2 * edge, h: Math.max(2, Math.ceil(h * dense)) + 2 * edge })).sort((a, b) => b.h - a.h || b.w - a.w || a.k - b.k);
    // In shelves; what is left over at the end of a shelf is filled with lower ones.
    const shelves: { y: number; h: number; x: number }[] = []; let top = 0;
    for (const { k, w, h } of list) {
      if (w > side) return null;
      let on = shelves.filter((s) => s.h >= h && side - s.x >= w).sort((a, b) => a.h - b.h)[0];
      if (!on) { if (top + h > side) return null; shelves.push(on = { y: top, h, x: 0 }); top += h; }
      charts[k] = { x: on.x + edge, y: on.y + edge, w: w - 2 * edge, h: h - 2 * edge }; on.x += w;
    }
    return charts;
  };
  let low = 0.5, high = 60; for (let i = 0; i < 24; i++) { const mid = (low + high) / 2; if (fits(mid)) low = mid; else high = mid; yield; }
  return { charts: fits(low)!, dense: low };
}
/** Where u and v lie on the map (0 to 1): from the middle of a piece's first texel to the middle of its last. */
export const onMap = (c: Chart, u: number, v: number, side: number): [number, number] => [(c.x + 0.5 + u * (c.w - 1)) / side, (c.y + 0.5 + v * (c.h - 1)) / side];

/** Two points lie in the same place. */
const same = (P: Float32Array, a: number, b: number): boolean => Math.abs(P[a * 3] - P[b * 3]) + Math.abs(P[a * 3 + 1] - P[b * 3 + 1]) + Math.abs(P[a * 3 + 2] - P[b * 3 + 2]) < 1e-6;
/** All of a room in one mesh. */
export interface Built { position: Float32Array; normal: Float32Array; light: Float32Array; lay: Float32Array; hang: Float32Array; tint: Float32Array; how: Float32Array; /** What glows by itself (w 1), lets daylight through (w 2) or hangs free (w 3: whoever draws it fills in its light); null if nothing in the room does. */ glow: Float32Array | null; index: Uint32Array; sum: number }
export function* raise(room: Pick<Room, "surfaces">, side: number): Generator<undefined, Built> {
  const { charts } = yield* laying(room.surfaces, side); yield;
  let n = 0, m = 0; for (const s of room.surfaces) { n += (s.nu + 1) * (s.nv + 1); m += s.nu * s.nv * 6; }
  const out: Built = { position: new Float32Array(n * 3), normal: new Float32Array(n * 3), light: new Float32Array(n * 2), lay: new Float32Array(n * 2), hang: new Float32Array(n), tint: new Float32Array(n * 3), how: new Float32Array(n * 4), glow: room.surfaces.some((s) => s.gives || s.lets || s.loose) ? new Float32Array(n * 4) : null, index: new Uint32Array(m), sum: 0 };
  const { position: P, index } = out; let p = 0, q = 0;
  for (const [k, s] of room.surfaces.entries()) {
    const from = p, { tint, skin, size, shine, rough } = s.stuff, own = s.lay ? null : sizeOf(s);
    for (let j = 0; j <= s.nv; j++) for (let i = 0; i <= s.nu; i++) {
      const u = i / s.nu, v = j / s.nv;
      const at = s.at(u, v); out.position.set(at, p * 3); out.lay.set(s.lay ? s.lay(at, u, v) : [u * own![0], v * own![1]], p * 2); out.normal.set(normalOf(s, u, v), p * 3); out.light.set(onMap(charts[k], u, v, side), p * 2); { const k = s.soiled ? s.soiled(at) : 1; out.tint.set([tint[0] * k, tint[1] * k, tint[2] * k], p * 3); } out.hang[p] = (s.hangs ?? 0) >= 2 ? s.hangs! + 0.9 * (1 - v) : (s.hangs ?? 0) * (1 - v); out.how.set([skin, size, shine, rough], p * 4); if (out.glow && (s.gives || s.lets)) out.glow.set([...(s.gives ?? s.lets)!, s.gives ? 1 : 2], p * 4); else if (s.loose) out.glow!.set([0, 0, 0, 3], p * 4); p++;
    }
    // (Where a surface runs together in one point, or many small things hang on one thread, there are triangles without any width: nobody has to draw them.)
    for (let j = 0; j < s.nv; j++) for (let i = 0; i < s.nu; i++) { const o = from + j * (s.nu + 1) + i, r = o + s.nu + 1; if (s.behind) { index.set([o, o + 1, r, o + 1, r + 1, r], q); q += 6; continue; } if (!same(P, o, o + 1) && !same(P, o + 1, r + 1) && !same(P, o, r + 1)) { index.set([o, o + 1, r + 1], q); q += 3; } if (!same(P, o, r + 1) && !same(P, r + 1, r) && !same(P, o, r)) { index.set([o, r + 1, r], q); q += 3; } }
    yield;
  }
  out.index = index.slice(0, q); out.sum = sumOf(room.surfaces); return out;
}
/** A number that changes with any surface: what has been worked out for one form is of no use for another. */
export function sumOf(surfaces: readonly Surface[]): number {
  let h = surfaces.length;
  for (const s of surfaces) h = (Math.imul(h, 31) + s.nu * 64 + s.nv) | 0;
  for (const s of surfaces) for (const [u, v] of [[0.13, 0.21], [0.5, 0.5], [0.83, 0.71]]) for (const c of s.at(u, v)) h = (Math.imul(h, 31) + Math.round(c * 200)) | 0;
  for (const s of surfaces) for (const g of [s.gives, s.lets]) if (g) for (const c of g) h = (Math.imul(h, 31) + Math.round(c * 1000)) | 0;
  return h;
}

// --- Pieces that rooms are made of ------------------------------------------------------------------------------------------

/** A flat or bent four-sided piece between four corners: low left, low right, high left, high right. */
export const between = (a: P3, b: P3, c: P3, d: P3) => (u: number, v: number): P3 => [0, 1, 2].map((k) => mix(mix(a[k], b[k], u), mix(c[k], d[k], u), v)) as unknown as P3;
/** The outline of an opening in a wall, from its foot on the left over its top to its foot on the right: x from -1 to 1 times half its width, y from its foot. `tip` 1 is half a circle, more is pointed, 0 is flat. */
export function arch(half: number, high: number, tip: number): (t: number) => [number, number] {
  const spring = tip > 0 ? Math.max(0.05, high - half * Math.max(tip, 0.02)) : high, side = spring, bow = tip > 0 ? half * 3.1416 * (0.5 + 0.5 * tip) : 2 * half, all = 2 * side + bow;
  return (t) => {
    const s = clamp(t, 0, 1) * all;
    if (s <= side) return [-half, s];
    if (s >= all - side) return [half, all - s];
    const w = (s - side) / bow;
    if (tip <= 0) return [mix(-half, half, w), high];
    const a = Math.PI * (1 - w), x = Math.cos(a), y = Math.sin(a);
    return [half * x, spring + (high - spring) * Math.pow(y, tip > 1.05 ? 0.82 : 1)];
  };
}
/** A four-sided piece of wall with an opening that stands on its foot. `place` tells where a point of the wall is: x to the right as one looks at it, y up. u runs along the opening from its left
 * foot over the top to its right one, v from the opening out to the edge of the piece. The corners get points of their own, or they would be cut off: so `nu` has to be the surface's own. */
export function holed(place: (x: number, y: number) => P3, x0: number, x1: number, high: number, open: (t: number) => [number, number], nu: number): (u: number, v: number) => P3 {
  const top = open(0.5)[1], mid = Math.min(top * 0.72, high * 0.7);
  const out = ([x, y]: readonly [number, number]): [number, number] => {
    const dy = y - mid; if (dy <= 1e-9) return [x < 0 ? x0 : x1, y];
    const k = Math.min(x < 0 ? x0 / x : x > 0 ? x1 / x : Infinity, (high - mid) / dy); return [x * k, mid + dy * k];
  };
  // Where along the opening the two upper corners are met.
  const meets = (side: -1 | 1): number => { let a = side < 0 ? 0 : 0.5, b = side < 0 ? 0.5 : 1; for (let i = 0; i < 40; i++) { const t = (a + b) / 2, [, y] = out(open(t)), up = y >= high - 1e-7; if (side < 0 ? up : !up) b = t; else a = t; } return (a + b) / 2; };
  const l = meets(-1), r = meets(1), kl = clamp(Math.round(l * nu), 1, nu / 2 - 1), kr = nu - kl;
  return (u, v) => {
    const k = u * nu, t = k <= kl ? l * k / kl : k >= kr ? mix(r, 1, (k - kr) / (nu - kr)) : mix(l, r, (k - kl) / (kr - kl)), p = open(t);
    const q: [number, number] = Math.abs(k - kl) < 1e-6 ? [x0, high] : Math.abs(k - kr) < 1e-6 ? [x1, high] : out(p);
    return place(mix(p[0], q[0], v), mix(p[1], q[1], v));
  };
}
/** The inside of an opening, from its far end (v 0) to the near one. */
export const through = (place: (x: number, y: number, deep: number) => P3, open: (t: number) => [number, number], deep: number) => (u: number, v: number): P3 => { const [x, y] = open(u); return place(x, y, deep * (1 - v)); };
