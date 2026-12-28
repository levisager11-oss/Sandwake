// The great room of the houses in the sea: the round room under the lamp of a lighthouse, sixteen bays between the ribs of old hulls, which stand upright and meet overhead as in an upturned ship. A mast stands in the middle, round it winds a
// stair, and on its top, over everybody's heads, turns the great lens (lamp.ts). Towards the sea five tall windows, over them half a deck, on which one stands beside the lens; high up in every bay another window, through which its light goes out.
import { behind, CLOTH, CURTAIN, DOOR } from "../dunes/door";
import { arch, between, clamp, holed, mix, onFloor, round, smooth, TAU, through, type Lamp, type Opening, type P3, type Room, type Surface } from "../form";
import { maker, woven } from "../things";
import { bar, block, coil, DARK_STRAKES, DECK, FLOAT, GREY, knee, lantern, LIME, line, OAK, PALE, PANE, ROPE, BLACK_IRON, RUSTY, SEABLUE, SPAR, STRAKES, STRAW, strut, TARRED, TAR_ROPE, TEAK, WINE, BRASS, through3 } from "./kit";

const D = Math.PI / 180;
/** Its bays (their middles lie at multiples of `step`, the gate in the first), how far the wall is from the middle at the foot; the gate: half its width, its height, how deep its passage; the half deck; the timber that runs round (m). */
export const HALL = { bays: 16, step: 22.5 * D, r: 8.30, gate: 1.25, tall: 3.6, deep: 3.4, deck: 4.7, under: 4.62, wale: 2.52, shelf: 4.33, sill: 6.0, top: 13.6 } as const;
/** How far the skin stands from the middle (of a bay), at which height: like a ship's, upside down. */
const PROFILE = [[8.30, 0], [8.34, 1.5], [8.22, 3.0], [7.86, 4.2], [7.18, 5.4], [6.25, 6.6], [5.15, 7.8], [4.05, 9.0], [2.85, 10.4], [1.75, 11.8], [0.85, 13.0], [0.28, 13.9]] as const;
const SLOPES = PROFILE.map((_, i) => { const a = PROFILE[Math.max(0, i - 1)], b = PROFILE[Math.min(PROFILE.length - 1, i + 1)]; return (b[0] - a[0]) / (b[1] - a[1]); });
export function shell(y: number): number { let i = 0; while (i < PROFILE.length - 2 && y > PROFILE[i + 1][1]) i++; const [d0, y0] = PROFILE[i], [d1, y1] = PROFILE[i + 1], h = y1 - y0, t = clamp((y - y0) / h, 0, 1), g = t * t, c = g * t; return (2 * c - 3 * g + 1) * d0 + (c - 2 * g + t) * h * SLOPES[i] + (-2 * c + 3 * g) * d1 + (c - g) * h * SLOPES[i + 1]; }
/** How long the way up along the skin is to a height, and back: the planks are as broad at the top as at the foot. */
const WAY = [0]; for (let i = 1; i <= 278; i++) WAY.push(WAY[i - 1] + Math.hypot(0.05, shell(i * 0.05) - shell((i - 1) * 0.05)));
export const upTo = (y: number): number => { const k = clamp(y / 0.05, 0, 278), i = Math.min(277, Math.floor(k)); return mix(WAY[i], WAY[i + 1], k - i); };
export const heightAt = (s: number): number => { let a = 0, b = 278; while (b - a > 1) { const m = (a + b) >> 1; if (WAY[m] <= s) a = m; else b = m; } return (a + clamp((s - WAY[a]) / (WAY[b] - WAY[a]), 0, 1)) * 0.05; };
export const HALF = Math.tan(HALL.step / 2), CORNER = 1 / Math.cos(HALL.step / 2);
/** Into a bay's own space and out of it: to the right as one looks at its wall, up, and away from the middle. */
export const inBay = (k: number) => { const s = Math.sin(k * HALL.step), c = Math.cos(k * HALL.step); return (x: number, y: number, q: number): P3 => [s * q - c * x, y, c * q + s * x]; };
/** The stair round the mast: it begins to the left of the gate's line, goes round once and a half to the right, and ends on the half deck. Angles, radii; where the lens stands over it one keeps farther out. */
export const HELIX = { from: -30 * D, to: 540 * D, r0: 0.25, r1: 2.25, steps: 27, mast: 0.29 } as const;
export const climb = (a: number): number => HALL.deck * clamp((a - HELIX.from) / (HELIX.to - HELIX.from), 0, 1);
/** The half deck: from rib to rib; and how near to the middle it comes where the stair comes up. */
export const HIGH = { from: 123.75 * D, to: 236.25 * D, r: 2.34 } as const;
/** The doors with curtains; the three places where a plank door may lie; the bays of the great windows; the window towards one's aircraft: its bay, sill, half its width and its height. */
export const DOORS = [4, 12] as const, SECRET = [2, 14] as const, SEA = [6, 7, 8, 9, 10] as const, LOOKOUT = { bay: 1, sill: 1.02, half: 0.46, high: 1.34 } as const;
export const PLANK_DOOR = { half: 0.48, high: 1.92 } as const;
/** The great windows: sill, height, half their width, where the glass stands (m from the middle). */
export const LIGHTS = { sill: 0.62, high: 3.45, half: 0.95, glass: 8.62 } as const;
/** The upper windows: how long along the slope, half their width, how far out the glass lies. */
export const UPPER = { long: 3.05, half: 0.52, out: 0.17 } as const;
/** The space of a side room begins as far out as in the dunes: so much nearer to the middle is its own middle than that of the hall. */
export const SHIFT = HALL.r + 0.03 - 12.6;
/** The lens: where its light comes from, how far it reaches down and up, how wide it is; the wheel that turns it: where it stands, and where whoever turns it. */
export const LENS = { y: 7.3, low: 5.85, high: 8.95, r: 1.18 } as const, WHEEL = { a: 215 * D, r: 2.72, stand: 3.55, y: HALL.deck + 1.02 } as const;
/** She who once went before a ship, over the gate: where her breast is, on which the light of the lens has to fall. */
export const FIGURE = { y: 5.02, z: 6.75 } as const;

const rail = 0.98;
/** Where many feet have gone the deck is pale: from the gate round the mast to the doors and the windows, and, for no reason one can see, to two places before the wall. */
const PATHS: readonly (readonly (readonly [number, number])[])[] = [[[0, 11], [0, 4], [-1.6, 2.6], [-3.4, 0.4], [-7.9, 0]], [[0, 4], [2.6, 2.8], [3.7, 0.2], [7.9, 0]], [[-3.4, 0.4], [-3.2, -3.0], [0, -5.2], [3.2, -3.2], [3.7, 0.2]], [[-0.6, 3.4], [-0.9, 1.6]], [[2.6, 2.8], [4.4, 4.3], [5.7, 5.7]], [[-1.6, 2.6], [-4.2, 4.2], [-5.7, 5.7]]];
const trodden = (p: P3): number => { let d = 9; for (const way of PATHS) for (let i = 1; i < way.length; i++) { const [ax, az] = way[i - 1], [bx, bz] = way[i], dx = bx - ax, dz = bz - az, t = clamp(((p[0] - ax) * dx + (p[2] - az) * dz) / (dx * dx + dz * dz), 0, 1); d = Math.min(d, Math.hypot(p[0] - ax - dx * t, p[2] - az - dz * t)); } return mix(1.16, 0.80, smooth(0.2, 1.25, d + 0.12 * Math.sin(p[0] * 3.1) * Math.sin(p[2] * 2.3))); };

export function coastHall(): Room {
  const surfaces: Surface[] = [], lamps: Lamp[] = [], openings: Opening[] = [], beyond: NonNullable<Room["beyond"]> = [], m = maker(surfaces, lamps), { add } = m, { bays, step, deck, under, wale, shelf, sill } = HALL, last = (): Surface => surfaces[surfaces.length - 1];
  /** A place on the skin of bay k: x to the right (at its edge it is the edge, however narrow the bay is there), y up, and `out` behind it. */
  const wide = (y: number): number => shell(y) * HALF, on = (k: number, x: number, y: number, out = 0): P3 => { const e = 0.02, dy = shell(y + e) - shell(y - e), l = Math.hypot(dy, 2 * e); return inBay(k)(x, y - dy / l * out, shell(y) + 2 * e / l * out); };
  const lay = (k: number) => (p: P3): [number, number] => { const s = Math.sin(k * step), c = Math.cos(k * step); return [-c * p[0] + s * p[2] + k * 3.37 + 20, upTo(p[1])]; };
  const face = (name: string, stuff: typeof LIME, k: number, y0: number, y1: number, nu = 3): void => { const s0 = upTo(y0), s1 = upTo(y1), nv = Math.max(1, Math.round((s1 - s0) / 0.85)); add(`${name} ${k}`, stuff, nu, nv, (u, v) => { const y = heightAt(mix(s0, s1, v)); return on(k, mix(-1, 1, u) * wide(y), y); }, lay(k)); };
  /** The same with an opening that stands on y0. */
  const open = (name: string, stuff: typeof LIME, k: number, y0: number, y1: number, half: number, high: number, tip: number, nu = 24): ((t: number) => [number, number]) => {
    const s0 = upTo(y0), s1 = upTo(y1), shape = arch(half, high, tip), w0 = wide(y0); add(`${name} ${k}`, stuff, nu, 4, holed((x, s) => { const y = heightAt(s0 + s), a = Math.abs(x); return on(k, a <= half ? x : Math.sign(x) * (half + (a - half) * (wide(y) - half) / (w0 - half)), y); }, -w0, w0, s1 - s0, shape, nu), lay(k)); return shape;
  };
  /** Boards round an opening, that stand out a little. `y0`: where its foot is. */
  const casing = (name: string, k: number, shape: (t: number) => [number, number], y0: number, w: number, proud: number, stuff = GREY, nu = 24): void => {
    const s0 = upTo(y0), l2 = (t: number): [number, number, number, number] => { const e = 0.004, [x, y] = shape(t), p = shape(Math.max(0, t - e)), q = shape(Math.min(1, t + e)), l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [x, y, -(q[1] - p[1]) / l, (q[0] - p[0]) / l]; }, put = (t: number, q: number, out: number): P3 => { const [x, y, nx, ny] = l2(t); return on(k, x + nx * q, heightAt(Math.max(0, s0 + y + ny * q)), -out); }; let long = 0; for (let i = 0; i < 40; i++) { const a = shape(i / 40), b = shape((i + 1) / 40); long += Math.hypot(b[0] - a[0], b[1] - a[1]); }
    add(`${name} casing ${k}`, stuff, nu, 1, (u, v) => put(u, w * v, proud), (_, u, v) => [u * long + k, v * w + k * 0.31]); add(`${name} casing edge ${k}`, stuff, nu, 1, (u, v) => put(u, w, proud * (1 - v)), (_, u, v) => [u * long, v * 0.05]); add(`${name} casing lip ${k}`, stuff, nu, 1, (u, v) => put(u, 0, proud * v), (_, u, v) => [u * long, v * 0.05]);
  };
  /** Bars across a window, all that run one way in one piece: from one to the next it runs on behind the glass, where nobody sees it. */
  const bars = (name: string, at: (x: number, y: number, out: number) => P3, x0: number, x1: number, y0: number, y1: number, cols: number, rows: number, thick: number, proud: number): void => {
    const fold = (n: number, u: number): [number, number, number] => { const k = clamp(u, 0, 1) * (n * 4 - 1), i = Math.min(n * 4 - 2, Math.floor(k)), f = k - i, P = (j: number): [number, number, number] => [(Math.floor(j / 4) + 1) / (n + 1), (j % 4 < 2 ? -1 : 1) * thick / 2, j % 4 === 0 || j % 4 === 3 ? -1 : 1], a = P(i), b = P(i + 1); return [mix(a[0], b[0], f), mix(a[1], b[1], f), mix(a[2], b[2], f)]; };
    add(name + " upright", GREY, (cols - 1) * 4 - 1, rows > 7 ? 1 : 3, (u, v) => { const [t, w, o] = fold(cols - 1, u); return at(mix(x0, x1, t) + w, mix(y0, y1, v), o * proud); }, (_, u, v) => [v * (y1 - y0), u * 0.6]); add(name + " across", GREY, 1, (rows - 1) * 4 - 1, (u, v) => { const [t, w, o] = fold(rows - 1, v); return at(mix(x0, x1, u), mix(y0, y1, t) + w, o * proud * 0.9); }, (_, u, v) => [u * (x1 - x0), v * 0.8]);
  };

  // --- The floor ------------------------------------------------------------------------------------------------------------------
  for (let k = 0; k < 6; k++) { const a0 = TAU * k / 6, a1 = TAU * (k + 1) / 6; add("floor " + k, DECK, 10, 9, (u, v) => round(mix(a0, a1, u), mix(8.62, 0.05, v), 0), (p) => [p[2], p[0]]); last().soiled = trodden; }
  // (Let into it, right before whoever comes in: the rose of a compass, of dark wood and pale, half worn away.)
  { const cz = 4.75, tip = (i: number): number => i % 2 ? 0.62 : i % 4 ? 0.98 : 1.32; for (let i = 0; i < 8; i++) for (const e of [1, -1]) { const a = i * TAU / 8, b = a + e * TAU / 16, R = tip(i), q = 0.30; add(`rose ${i} ${e}`, e > 0 ? { ...PALE, tint: [0.56, 0.44, 0.29], shine: 0.16 } : { ...TARRED, tint: [0.12, 0.078, 0.05], shine: 0.16 }, 1, 3, (u, v) => { const x = e > 0 ? u : 1 - u, w = mix(0, 1, v), r1 = mix(q, R, w), ax = Math.sin(a) * r1, az = Math.cos(a) * r1, bx = mix(Math.sin(b) * q, Math.sin(a) * R, w), bz = mix(Math.cos(b) * q, Math.cos(a) * R, w); return [mix(ax, bx, 1 - x), 0.005, cz + mix(az, bz, 1 - x)]; }, (p) => [p[2] * 1.3, p[0] * 1.3 + i * 0.3]); } add("rose ring", { ...TARRED, tint: [0.12, 0.078, 0.05], shine: 0.16 }, 40, 1, (u, v) => [Math.sin(TAU * u) * mix(1.50, 1.44, v), 0.004, cz + Math.cos(TAU * u) * mix(1.50, 1.44, v)], (_, u, v) => [u * 9, v * 0.06]); add("rose heart", { ...BRASS, tint: [0.25, 0.165, 0.075] }, 18, 1, (u, v) => [Math.sin(TAU * u) * 0.30 * (1 - v), 0.006, cz + Math.cos(TAU * u) * 0.30 * (1 - v)], onFloor); }

  // --- The skin, bay by bay ----------------------------------------------------------------------------------------------------------
  for (let k = 0; k < bays; k++) {
    const B = inBay(k), sea = (SEA as readonly number[]).includes(k), door = (DOORS as readonly number[]).indexOf(k as 4), secret = (SECRET as readonly number[]).includes(k), w0 = wide(0.5);
    if (k === 0) {
      const g = open("gate", STRAKES, k, 0, 4.9, HALL.gate, HALL.tall, 0.42, 26), end = HALL.r + HALL.deep; casing("gate", k, g, 0, 0.24, 0.09, OAK, 26); face("over the gate", STRAKES, k, 4.9, sill);
      add("gate way", STRAKES, 26, 4, through((x, y, q) => q <= 0 ? on(0, x, y) : B(x, y, HALL.r + 0.15 + q), g, HALL.deep - 0.15), (_, u, v) => [v * HALL.deep + 1.1, u * (2 * HALL.tall + 2.2)]); m.level("gate floor", DECK, -1.3, 1.3, 8.2, end, 0, true); last().lay = (p) => [p[2], p[0]]; last().soiled = trodden;
      // Two leaves of heavy planks at its end, with bands of iron; between them stands the day.
      for (const e of [-1, 1]) { add("gate leaf " + e, DARK_STRAKES, 2, 4, (u, v) => { const x = e < 0 ? mix(-1.32, -0.012, u) : mix(0.012, 1.32, u); return B(x, 3.62 * v, end - 0.03); }, (_, u, v) => [v * 3.62 + e, u * 1.3]); for (const y of [0.55, 1.75, 2.95]) strut(m, `gate band ${e} ${y}`, BLACK_IRON, B(e * 0.10, y, end - 0.045), B(e * 1.24, y, end - 0.045), 0.10, 0.02, [0, 0, -1], { ends: [true, false] }); }
      add("gate crack", { ...LIME, tint: [0.9, 0.9, 0.9] }, 1, 2, (u, v) => B(mix(-0.02, 0.02, u), 3.6 * v, end + 0.02)); last().gives = [1.6, 1.75, 1.9];
      for (const q of [9.35, 10.55]) { bar(m, "gate frame " + q, OAK, { way: (t) => { const [x, y] = arch(HALL.gate - 0.02, HALL.tall - 0.01, 0.42)(t); return B(x, y, q); }, face: (t) => { const [x, y] = arch(HALL.gate, HALL.tall, 0.42)(t), l = Math.hypot(x, Math.max(0, y - 2.4) + 1e-6); return y < 3.0 ? B(-Math.sign(x), 0, 0) : (B(-x / l, -(y - 2.4) / l, 0)); }, wide: 0.20, deep: 0.13, flat: true, n: 30, worn: 0.02 }); }
      continue;
    }
    if (sea) {
      const { sill: y0, high, half, glass } = LIGHTS; face("under the window", LIME, k, 0, y0); const g = open("great window", LIME, k, y0, under + 0.06, half, high, 0.35, 26); casing("great window", k, g, y0, 0.15, 0.05, GREY, 26); face("over the deck", DARK_STRAKES, k, under, sill);
      add("great window side " + k, LIME, 26, 2, through((x, y, q) => q <= 0 ? on(k, x, heightAt(upTo(y0) + y)) : B(x, y0 + y, glass), g, 1), (_, u, v) => [u * 8.4 + k, 0.03 + v * 0.44]);
      add("glass sea " + k, PANE, 1, 1, (u, v) => B(mix(-half - 0.03, half + 0.03, u), mix(y0 - 0.03, y0 + high + 0.03, v), glass - 0.02), (_, u, v) => [mix(-half, half, u), high * v]); bars("glass bars " + k, (x, y, o) => B(x, y, glass - 0.02 - o * 0.045), -half, half, y0, y0 + high, 5, 9, 0.026, 1);
      strut(m, "sill " + k, OAK, B(-1.12, y0 - 0.005, 8.30), B(1.12, y0 - 0.005, 8.30), 0.30, 0.06, [0, 1, 0]); openings.push({ kind: "window", turn: k * step, near: 8.3, far: glass + 0.02, wide: 2 * half, low: y0, high: y0 + high - 0.12, aside: 0 });
      // (A seat before each.)
      strut(m, "seat " + k, GREY, B(-1.43, 0.42, 8.03), B(1.43, 0.42, 8.03), 0.44, 0.05, [0, 1, 0]); strut(m, "seat board " + k, GREY, B(-1.38, 0.29, 7.93), B(1.38, 0.29, 7.93), 0.20, 0.03, B(0, 0, -1)); for (const e of [-1, 1]) strut(m, `seat leg ${k} ${e}`, GREY, B(e * 1.05, 0, 8.02), B(e * 1.05, 0.40, 8.02), 0.36, 0.05, B(e, 0, 0));
    } else {
      const top = wale + 0.02;
      if (door >= 0) {
        const at = (x: number, y: number, q: number): P3 => B(-x, y, q + SHIFT), { x: cx, half: ch, z: cz } = CURTAIN, y1 = 2.60, g = open("door", LIME, k, 0, top, DOOR.half + 0.005, DOOR.high + 0.008, DOOR.tip); casing("door", k, g, 0, 0.15, 0.06, OAK);
        add("door way " + k, GREY, 24, 2, through((x, y, q) => q <= 0 ? on(k, x, y) : B(x, y, HALL.r + 0.69), g, 1), (_, u, v) => [u * 5.6, v * 0.62]); m.log("curtain pole " + k, SPAR, at(cx + ch + 0.16, y1, cz), at(-1.12, y1, cz), 0.022, 0.022); for (const x of [cx + ch + 0.08, -1.06]) strut(m, `curtain hook ${k} ${x}`, BLACK_IRON, at(x, y1 - 0.02, cz - 0.03), at(x, y1 - 0.02, 12.62), 0.03, 0.02);
        add("door cloth " + k, woven(door ? [0.105, 0.165, 0.215] : [0.52, 0.44, 0.33], door ? 0 : 0.36), 42, 6, (u, v) => { const w = u * TAU * 5.5, x = mix(cx + ch, cx - ch, u) + 0.05 * (1 - v) * (0.5 - u) + 0.012 * Math.sin(u * 23 + v * 3), q = cz + (0.074 * Math.sin(w) + 0.018 * Math.sin(w * 0.37 + v * 2.5)) * (0.72 + 0.36 * (1 - v)); return at(x, mix(0.05, y1 - 0.035, v), q); }, (_, u, v) => [u * CLOTH, v * 2.7], 2 + door);
        beyond.push(behind(at, 13.30, -1, 0.42)); add("door floor " + k, DECK, 2, 2, (u, v) => at(mix(-0.95, 0.95, u), 0.002, mix(13.2, 12.5, v)), (p) => [p[2], p[0]]);
      } else if (secret) {
        // Planks like all others. But eight of them end above one another, and there is light in the crack.
        const { half, high } = PLANK_DOOR, g = open("secret", LIME, k, 0, top, half, high, 0, 16); add("secret way " + k, GREY, 16, 1, through((x, y, q) => q <= 0 ? on(k, x, y) : B(x, y, HALL.r + 0.40), g, 1), (_, u, v) => [u * 4.8, v * 0.3]);
        const e = 0.007, j = 5 + SECRET.indexOf(k as 2), leaf = (x: number, y: number, o: number): P3 => on(k, x, y, o); add("leaf " + k, LIME, 2, 4, (u, v) => leaf(mix(-half + e, half - e, u), mix(e, high - e, v), 0), lay(k), j); add("leaf back " + k, GREY, 2, 3, (u, v) => leaf(mix(half - e, -half + e, u), mix(e, high - e, v), 0.05), (_, u, v) => [v * 1.9, u], j); for (const s of [-1, 1]) add(`leaf side ${k} ${s}`, GREY, 1, 3, (u, v) => leaf(s * (half - e), mix(e, high - e, v), s < 0 ? 0.05 * (1 - u) : 0.05 * u), (_, u, v) => [v * 1.9, u * 0.05], j);
        add("leaf hole " + k, { ...BRASS, tint: [0.9, 0.7, 0.4] }, 8, 1, (u, v) => { const a = -TAU * u, q = 0.011 * (1 - v); return leaf(-half * 0.42 + Math.cos(a) * q * 1.3, 1.335 + Math.sin(a) * q, -0.0025); }, undefined, j); last().gives = [6, 3.4, 1.3];
        beyond.push({ sheet: [B(-0.9, -0.1, 9.05), B(0.9, -0.1, 9.05), B(-0.9, 2.4, 9.05), B(0.9, 2.4, 9.05)], glow: { at: B(0, 1.3, 8.85), size: 0.2, light: [0.20, 0.13, 0.07] } });
      } else if (k === LOOKOUT.bay) {
        const { sill: y0, half, high } = LOOKOUT; face("under the lookout", LIME, k, 0, y0); const g = open("lookout", LIME, k, y0, top, half, high, 0.35, 20); casing("lookout", k, g, y0, 0.12, 0.05, OAK, 20); add("lookout side", LIME, 20, 2, through((x, y, q) => q <= 0 ? on(k, x, y0 + y) : B(x, y0 + y, LIGHTS.glass), g, 1), (_, u, v) => [u * 3.4, v * 0.4]);
        add("glass land", { ...PANE, shine: 0.954 }, 1, 1, (u, v) => B(mix(-half - 0.03, half + 0.03, u), mix(y0 - 0.03, y0 + high + 0.03, v), LIGHTS.glass - 0.02), (_, u, v) => [mix(-half, half, u), high * v]); bars("glass bars land", (x, y, o) => B(x, y, LIGHTS.glass - 0.02 - o * 0.045), -half, half, y0, y0 + high, 3, 4, 0.026, 1); openings.push({ kind: "window", turn: k * step, near: 8.3, far: LIGHTS.glass + 0.02, wide: 2 * half, low: y0, high: y0 + high - 0.1, aside: 0 });
        strut(m, "lookout sill", OAK, B(-0.64, y0 - 0.005, 8.32), B(0.64, y0 - 0.005, 8.32), 0.30, 0.06, [0, 1, 0]); strut(m, "lookout seat", GREY, B(-1.30, 0.42, 8.03), B(1.30, 0.42, 8.03), 0.42, 0.05, [0, 1, 0]); for (const e of [-1, 1]) strut(m, "lookout seat leg " + e, GREY, B(e * 0.95, 0, 8.02), B(e * 0.95, 0.40, 8.02), 0.34, 0.05, B(e, 0, 0));
      } else face("wall", LIME, k, 0, top);
      face("upper wall", STRAKES, k, top, shelf + 0.1); face("under the lights", DARK_STRAKES, k, shelf + 0.1, sill);
      bar(m, "wale " + k, OAK, { way: (t) => on(k, mix(-1, 1, t) * wide(wale + 0.13), wale + 0.13, 0.02), face: B(0, 0, -1), wide: 0.25, deep: 0.095, flat: true, n: 3, worn: 0.022, off: k * 3.2 });
      if (door < 0 && !secret) bar(m, "waterway " + k, OAK, { way: (t) => on(k, mix(-1, 1, t) * w0, 0.05, 0.02), face: B(0, 0.55, -1), wide: 0.13, deep: 0.10, flat: true, n: 2, worn: 0.03, off: k * 2.1 });
    }
    // What the deck rests on runs all round; and over it, in every bay, a window that lies in the slope.
    bar(m, "shelf " + k, OAK, { way: (t) => on(k, mix(-1, 1, t) * wide(shelf + 0.14), shelf + 0.14, 0.02), face: B(0, -0.12, -1), wide: 0.28, deep: 0.13, flat: true, n: 3, worn: 0.022, off: k * 3.2 + 7 });
  }
  for (let k = 0; k < bays; k++) {
    const { long, half, out } = UPPER, s0 = upTo(sill), P = (x: number, s: number, o: number): P3 => on(k, x, heightAt(s0 + s), o), g = open("light", DARK_STRAKES, k, sill, 8.62, half, long, 0.5, 14); casing("light", k, g, sill, 0.11, 0.045, GREY, 14);
    add("light side " + k, GREY, 14, 1, through((x, y, q) => P(x, y, q), g, out + 0.02), (_, u, v) => [u * 7, v * 0.2]); add("glass light " + k, PANE, 1, 4, (u, v) => P(mix(-half - 0.02, half + 0.02, u), mix(-0.02, long + 0.02, v), out), (_, u, v) => [mix(-half, half, u), long * v]); bars("glass bars high " + k, (x, y, o) => P(x, y, out - o * 0.03), -half, half, 0, long, 3, 7, 0.024, 1);
    for (const s of [0.78, 2.10]) { const p = P(0, s, 0.05), q = P(0, s, 0.15); openings.push({ kind: "hole", at: p, n: [(q[0] - p[0]) / 0.1, (q[1] - p[1]) / 0.1, (q[2] - p[2]) / 0.1], r: 0.56 }); }
    face("crown", DARK_STRAKES, k, 8.62, 13.7, 2); bar(m, "hoop " + k, OAK, { way: (t) => on(k, mix(-1, 1, t) * wide(8.78), 8.78, 0.02), face: (() => { const a = on(k, 0, 8.78), b = on(k, 0, 8.78, -1); return [b[0] - a[0], b[1] - a[1], b[2] - a[2]] as P3; })(), wide: 0.22, deep: 0.10, flat: true, n: 2, worn: 0.02, off: k * 1.7 });
  }

  // --- The ribs: from the floor to where they all meet -----------------------------------------------------------------------------------
  for (let k = 0; k < bays; k++) {
    const a = (k + 0.5) * step, long = upTo(13.55), P = (y: number, inw: number): P3 => round(a, shell(y) * CORNER + 0.03 - inw, y), at = (t: number): number => heightAt(t * long);
    bar(m, "rib " + k, OAK, { way: (t) => P(at(t), 0), face: [-Math.sin(a), 0, -Math.cos(a)], wide: (t) => mix(0.30, 0.125, t ** 1.2), deep: (t) => mix(0.36, 0.17, t), flat: true, n: 19, worn: 0.032, off: k * 1.83 }); last().stuff = { ...OAK, size: 3.7 };
    bar(m, "heel " + k, OAK, { way: (t) => round(a, shell(0) * CORNER + 0.02 - 0.0 * t, 0.30 * t), face: [-Math.sin(a), 0, -Math.cos(a)], wide: (t) => 0.52 - 0.05 * t, deep: (t) => 0.50 - 0.05 * t, flat: true, worn: 0.035, off: k * 0.9, ends: [false, true] });
    if (k !== 0 && k !== 15) bar(m, "strap " + k, RUSTY, { way: (t) => P(1.92 + 0.07 * t, 0.0), face: [-Math.sin(a), 0, -Math.cos(a)], wide: 0.312, deep: 0.352, flat: true, worn: 0.03 });
  }
  m.turned("king", OAK, 0, 12.70, 0, [[0.004, 0], [0.09, 0.03], [0.14, 0.14], [0.10, 0.26], [0.17, 0.33], [0.36, 0.42], [0.42, 0.55], [0.42, 0.70], [0.34, 0.80], [0.40, 0.95]], { round: 20, fine: 1 });

  // --- The mast, and the stair round it -----------------------------------------------------------------------------------------------------
  add("mast", GREY, 18, 7, (u, v) => { const y = 5.42 * v, r = HELIX.mast - 0.05 * v; return round(TAU * u, r, y); }, (p, u) => [p[1] + 3, u * 1.75]); last().stuff = { ...GREY, tint: [0.36, 0.275, 0.185], shine: 0.16 };
  for (const [i, y] of [0.0, 2.35, 3.95].entries()) m.turned("mast hoop " + i, BLACK_IRON, 0, y, 0, i ? [[0.285, 0], [0.306, 0.004], [0.306, 0.076], [0.285, 0.08]] : [[0.40, 0], [0.40, 0.10], [0.35, 0.16], [0.295, 0.20]], { round: 18, fine: 1 });
  for (const [i, y, n] of [[0, 1.15, 9], [1, 3.05, 7], [2, 4.95, 6]] as const) add("mast rope " + i, ROPE, 14, n * 2, (u, v) => { const b = v * n, f = b % 1, w = Math.PI * f; return round(TAU * u, 0.272 + 0.026 * Math.sin(v >= 1 ? 0 : w) ** 0.6, y + b * 0.036); }, (_, u, v) => [u * 1.8, v * n * 0.05]);
  const { from, to, r0, r1, steps } = HELIX, da = (to - from) / steps, rise = deck / steps, helix = (t: number, r: number, up: number): P3 => { const a = mix(from, to, t); return round(a, r, climb(a) + up); }, radial = (t: number): P3 => { const a = mix(from, to, t); return [Math.sin(a), 0, Math.cos(a)]; };
  for (let k = 0; k < steps; k++) { const a = from + da * (k + 0.5), y = rise * (k + 1), wear = 0.014; bar(m, "tread " + k, { ...DECK, skin: 13, tint: [0.45, 0.36, 0.255] }, { way: (t) => round(a, mix(r0, r1 - 0.02, t), y - 0.028 - wear * Math.sin(Math.PI * clamp(t * 1.15, 0, 1)) ** 2), face: [0, 1, 0], wide: (t) => mix(r0, r1, t) * da * 1.10, deep: 0.056, n: 2, worn: 0.014, off: k * 1.37 }); }
  bar(m, "string", OAK, { way: (t) => helix(t, r1 + 0.01, 0.05), face: radial, wide: 0.36, deep: 0.075, n: 44, worn: 0.018, ends: [true, true] });
  { const t0 = 46 * D / (to - from), at = (t: number): number => mix(t0, 1, t); bar(m, "hand rail", TEAK, { way: (t) => helix(at(t), r1 + 0.01, rail + 0.08), face: (t) => radial(at(t)), wide: 0.062, deep: 0.082, n: 42, worn: 0.022, ends: [true, true] }); { const w = (v: number): P3 => { const q = at(v), e = (q - t0) / (1 - t0) * 9; return helix(q, r1 + 0.01, 0.62 - 0.055 * Math.sin(Math.PI * (e % 1))); }; add("stair rope", ROPE, 5, 54, (u, v) => { const p = w(v), a = TAU * u, r = radial(at(v)), q = 0.017 * Math.cos(a); return [p[0] + r[0] * q, p[1] + 0.017 * Math.sin(a), p[2] + r[2] * q]; }, (_, u, v) => [v * 16, u * 0.11]); }
    const posts = 9; for (let k = 0; k <= posts; k++) { const p = helix(at(k / posts), r1 + 0.01, 0.16); m.turned("stair post " + k, TEAK, p[0], p[1], p[2], [[0.042, 0], [0.042, 0.16], [0.026, 0.20], [0.036, 0.34], [0.027, 0.52], [0.038, 0.60], [0.038, 0.82], [0.030, 0.90]], { round: 8, fine: 1 }); } }

  // --- The half deck: its planks run out to sea; five beams, two girders on the ribs with their knees, a railing like that of a ship's stern -------------------------
  const { from: h0, to: h1, r: hr } = HIGH, hullAt = (a: number, y: number): number => { const k = Math.round(a / step), q = a - k * step; return shell(y) / Math.cos(q); };
  const half = (name: string, stuff: typeof DECK, a0: number, a1: number, q0: number, q1: ((a: number) => number), y: number, up: boolean, nu: number, nv: number): void => { add(name, stuff, nu, nv, (u, v) => { const a = up ? mix(a0, a1, u) : mix(a1, a0, u); return round(a, mix(q1(a), q0, v), y); }, (p) => [p[2] + (up ? 0 : 0.7), p[0]]); };
  for (let k = 0; k < 5; k++) { const a0 = mix(h0, h1, k / 5), a1 = mix(h0, h1, (k + 1) / 5); half("high deck " + k, DECK, a0, a1, hr, (a) => hullAt(a, deck) + 0.06, deck, true, 4, 7); half("under the deck " + k, LIME, a0, a1, hr, (a) => hullAt(a, under) + 0.05, under, false, 6, 9); }
  half("landing", DECK, Math.PI, h1, HELIX.mast - 0.04, () => hr, deck, true, 7, 3); half("under the landing", LIME, Math.PI, h1, HELIX.mast - 0.04, () => hr, under, false, 6, 3);
  add("landing lip", OAK, 1, 3, (u, v) => round(Math.PI, mix(HELIX.mast - 0.04, r1, 1 - v), mix(under, deck, 1 - u)), (_, u, v) => [v * 2, u * 0.1]);
  for (const [i, z] of [-1.75, -2.95, -4.15, -5.35, -6.55].entries()) { const y = under - 0.13, x1 = Math.min(1.4966 * -z - 0.05, Math.sqrt(Math.max(0, (shell(y) + 0.06) ** 2 - z * z))); if (i === 0) { strut(m, "beam 0 right", OAK, [2.62, y, z], [1.72, y, z], 0.17, 0.26, [0, -1, 0]); strut(m, "beam 0 left", OAK, [-2.62, y, z], [-1.72, y, z], 0.17, 0.26, [0, -1, 0]); } else bar(m, "beam " + i, OAK, { way: (t) => [mix(x1, -x1, t), y, z], face: [0, -1, 0], wide: 0.19, deep: 0.27, n: 8, worn: 0.022, off: i * 2.7 }); }
  for (const [i, a] of [h0, h1].entries()) {
    const n: P3 = [Math.cos(a), 0, -Math.sin(a)], A = round(a, i ? HELIX.mast - 0.06 : hr - 0.1, 0), Z = round(a, shell(4.5) * CORNER - 0.02, 0), s = i ? -1 : 1, y = deck - 0.17; bar(m, "girder " + i, OAK, { way: (t) => [mix(A[0], Z[0], t) + s * n[0] * 0.02, y, mix(A[2], Z[2], t) + s * n[2] * 0.02], face: [0, -1, 0], wide: 0.24, deep: 0.36, n: 9, worn: 0.03, off: i * 4.1, ends: [true, false] });
    // Under it a post, that was once a yard, with a knee on either side; and a great knee where it meets its rib.
    const q = 4.55, p = round(a, q, 0), d: P3 = [Math.sin(a), 0, Math.cos(a)]; add("deck post " + i, GREY, 12, 4, (u, v) => { const r = mix(0.125, 0.105, v), w = TAU * u; return [p[0] + Math.sin(w) * r, mix(0.10, y - 0.17, v), p[2] + Math.cos(w) * r]; }, (pp, u) => [pp[1] + i * 5, u * 0.7]); m.turned("deck post foot " + i, OAK, p[0], 0, p[2], [[0.20, 0], [0.20, 0.07], [0.16, 0.12]], { round: 12, fine: 1 }); for (const e of [-1, 1]) knee(m, `post knee ${i} ${e}`, OAK, [p[0] + d[0] * e * 0.10, y - 0.17, p[2] + d[2] * e * 0.10], [d[0] * e, 0, d[2] * e], [0, -1, 0], 0.62, 0.62, 0.11); m.turned("deck post rope " + i, ROPE, p[0], 1.05, p[2], Array.from({ length: 13 }, (_, j) => [0.116 + (j % 2 ? 0.024 : 0), j * 0.018] as const), { round: 12, fine: 1 });
    { const c = round(a, shell(4.0) * CORNER - 0.31, 0); knee(m, "great knee " + i, OAK, [c[0], y - 0.17, c[2]], [-d[0], 0, -d[2]], [0.0 * d[0], -1, 0.0 * d[2]], 1.15, 1.25, 0.17); }
    // The railing: a sill, turned posts, a broad rail one leans on.
    const b0 = i ? 0.42 : hr, b1 = shell(5.6) * CORNER - 0.36, R = (t: number, up: number): P3 => { const r = mix(b0, b1, t); return round(a, r, deck + up); }; bar(m, "rail " + i, TEAK, { way: (t) => R(t, rail), face: [0, 1, 0], wide: 0.15, deep: 0.06, n: 5, worn: 0.02, ends: [true, true] }); bar(m, "rail foot " + i, OAK, { way: (t) => R(t, 0.035), face: [0, 1, 0], wide: 0.12, deep: 0.07, n: 5, worn: 0.012, ends: [true, true] });
    const many = Math.round((b1 - b0) / 0.34); for (let j = 0; j <= many; j++) { const c = R((j + 0.12) / (many + 0.24), 0); m.turned(`rail post ${i} ${j}`, TEAK, c[0], deck + 0.065, c[2], [[0.036, 0], [0.036, 0.07], [0.020, 0.10], [0.044, 0.30], [0.034, 0.44], [0.018, 0.60], [0.032, 0.70], [0.034, rail - 0.095]], { round: 7, fine: 1 }); }
  }
  // (And one that goes round the opening in which the stair comes up.)
  { const a1 = 171 * D, R = (t: number, up: number): P3 => round(mix(h0, a1, t), hr + 0.05, deck + up); bar(m, "round rail", TEAK, { way: (t) => R(t, rail), face: [0, 1, 0], wide: 0.13, deep: 0.055, n: 10, worn: 0.02, ends: [true, true] }); bar(m, "round rail foot", OAK, { way: (t) => R(t, 0.035), face: [0, 1, 0], wide: 0.11, deep: 0.07, n: 10, worn: 0.012, ends: [true, true] }); for (let j = 0; j < 6; j++) { const c = R((j + 0.5) / 5.6, 0); m.turned(`round rail post ${j}`, TEAK, c[0], deck + 0.065, c[2], [[0.036, 0], [0.036, 0.07], [0.020, 0.10], [0.044, 0.30], [0.034, 0.44], [0.018, 0.60], [0.032, 0.70], [0.034, rail - 0.095]], { round: 7, fine: 1 }); } }
  // What the lens turns on.
  m.turned("lamp table", BLACK_IRON, 0, 5.36, 0, [[0.25, 0], [0.31, 0.02], [0.33, 0.10], [0.56, 0.20], [0.66, 0.23], [0.66, 0.30], [0.60, 0.31], [0.30, 0.32]], { round: 28, fine: 1 });

  furnish(m, surfaces, lamps);
  lamps.push({ at: [0, LENS.y, 0], size: 0.22, light: [3.6, 2.5, 1.35] });

  // --- For whoever walks ---------------------------------------------------------------------------------------------------------------
  const B = 0.32, inner = r0 + 0.34, outer = r1 - 0.27, nearLens = LENS.r + 0.32;
  /** On which turn of the stair somebody is who stands there with the feet at y; NaN: on none. */
  const turnAt = (x: number, z: number, y: number): number => { const a = Math.atan2(x, z); let best = NaN, least = 9; for (let n = -1; n <= 2; n++) { const q = a + n * TAU; if (q < from - 0.02 || q > to + 1e-6) continue; const d = Math.abs(climb(q) - y); if (d < 0.75 && d < least) { least = d; best = q; } } return best; };
  const inSector = (a: number): boolean => { const q = ((a % TAU) + TAU) % TAU; return q > h0 && q < h1; };
  return {
    name: "coast-hall", beyond, surfaces, lamps, openings, gate: { x: 0, z: HALL.r + 1.75, yaw: 0 }, side: 1024, eyes: [7.0, 5.2], burn: [0.10, 0.36], white: [0.95, 1.0, 1.10], probes: { from: [-7.5, 0.6, -7.5], to: [7.5, 8.1, 11.25], step: 1.25, up: 1.5 },
    floor(x, z, y) {
      const r = Math.hypot(x, z), a = Math.atan2(x, z); if (r < r1 + 0.05 && !(y > deck - 0.35 && inSector(a) && a < 0)) { const q = turnAt(x, z, y); if (!Number.isNaN(q)) return climb(q); }
      return y > deck - 1.2 && inSector(a) ? deck : 0;
    },
    solid(at, y) {
      let r = Math.hypot(at.x, at.z) || 1e-6, a = Math.atan2(at.x, at.z); const to_ = (a2: number, r2: number): void => { a = a2; r = r2; at.x = Math.sin(a) * r; at.z = Math.cos(a) * r; }, high = y > deck - 0.3, turn = turnAt(at.x, at.z, y);
      /** Keeps one within the straight walls between the ribs, `keep` metres from them. */
      const walls = (dist: number, keep: number): void => { const k = Math.round(a / step), s = Math.sin(k * step), c = Math.cos(k * step), q = at.x * s + at.z * c, most = dist - keep; if (q > most) { at.x -= s * (q - most); at.z -= c * (q - most); r = Math.hypot(at.x, at.z); a = Math.atan2(at.x, at.z); } };
      if (r < r1 + 0.05 && !Number.isNaN(turn) && !(high && inSector(a) && a < 0)) {
        // On the stair: between the mast and its rail, up there out of the lens's way. At its foot one steps off it to all sides, at its head onto the deck.
        const h = climb(turn), least = mix(inner, nearLens, smooth(3.1, 4.2, h)); if (h < 0.40 && r > outer) { /* (nothing there) */ } else if (turn > to - 0.34 && r > outer) { if (r < hr + 0.4) return; } else to_(a, clamp(r, least, outer)); return;
      }
      if (high) {
        const q = ((a % TAU) + TAU) % TAU, stairs = q < Math.PI - 0.17, least = stairs ? hr + 0.05 + B : nearLens; if (r < least) to_(a, least);
        // The two railings, the wheel, the wall.
        for (const [e, side] of [[h0, 1], [h1, -1]] as const) { const nx = Math.cos(e) * side, nz = -Math.sin(e) * side, d = at.x * nx + at.z * nz; if (d < B + 0.02) { at.x += nx * (B + 0.02 - d); at.z += nz * (B + 0.02 - d); r = Math.hypot(at.x, at.z); a = Math.atan2(at.x, at.z); } }
        { const wx = Math.sin(WHEEL.a) * WHEEL.r, wz = Math.cos(WHEEL.a) * WHEEL.r, dx = at.x - wx, dz = at.z - wz, d = Math.hypot(dx, dz) || 1e-6, R = 0.30 + B; if (d < R) { at.x = wx + dx / d * R; at.z = wz + dz / d * R; r = Math.hypot(at.x, at.z); a = Math.atan2(at.x, at.z); } }
        walls(shell(deck + 1.5) + 0.05, B); return;
      }
      /** Something that stands on the floor: round, or four-cornered and turned. */
      const post = (x: number, z: number, w: number): void => { const dx = at.x - x, dz = at.z - z, d = Math.hypot(dx, dz) || 1e-6, R = w + B; if (d < R) { at.x = x + dx / d * R; at.z = z + dz / d * R; } };
      const box = (x: number, z: number, hx: number, hz: number, t: number): void => { const c = Math.cos(t), s = Math.sin(t), dx = at.x - x, dz = at.z - z; let p = c * dx - s * dz, q = s * dx + c * dz; const w = hx + B, d = hz + B; if (Math.abs(p) < w && Math.abs(q) < d) { if (w - Math.abs(p) < d - Math.abs(q)) p = Math.sign(p || 1) * w; else q = Math.sign(q || 1) * d; at.x = x + c * p + s * q; at.z = z - s * p + c * q; } };
      for (let n = 0; n < 3; n++) {
        // The foot of the stair, but where one steps onto it: before its first steps the way is free.
        r = Math.hypot(at.x, at.z); a = Math.atan2(at.x, at.z); const free = a > from - 0.55 && a < from + 0.42; if (r < r1 + B && !free) { const l = Math.abs(a - (from - 0.55)) * r, q = Math.abs(a - (from + 0.42)) * r, o = r1 + B - r; if (Math.min(l, q) < o && r > inner) to_(l < q ? from - 0.55 : from + 0.42, r); else to_(a, r1 + B); } if (r < inner) to_(a, inner);
        for (const [x, z, w] of ROUND_THINGS) post(x, z, w); for (const [x, z, hx, hz, t] of BOX_THINGS) box(x, z, hx, hz, t);
        for (const k of SEA) { const s = Math.sin(k * step), c = Math.cos(k * step), q = at.x * s + at.z * c, p = Math.abs(-c * at.x + s * at.z); if (p < 1.8 && q > 7.78 - B) { at.x -= s * (q - 7.78 + B); at.z -= c * (q - 7.78 + B); } } { const k = LOOKOUT.bay, s = Math.sin(k * step), c = Math.cos(k * step), q = at.x * s + at.z * c, p = Math.abs(-c * at.x + s * at.z); if (p < 1.32 + B && q > 7.80 - B) { at.x -= s * (q - 7.80 + B); at.z -= c * (q - 7.80 + B); } }
        // Out through the gate one goes straight.
        if (at.z > 7 && Math.abs(at.x) < HALL.gate + 0.2) { const lim = HALL.gate - B * 0.9; if (at.z > HALL.r - B) { if (Math.abs(at.x) > lim) { const dx = Math.abs(at.x) - lim, dz = at.z - (HALL.r - B); if (dz <= dx) at.z -= dz; else at.x = Math.sign(at.x) * lim; } at.z = Math.min(at.z, HALL.r + HALL.deep - 0.45); } if (Math.abs(at.x) <= lim + 1e-6) return; }
        r = Math.hypot(at.x, at.z); a = Math.atan2(at.x, at.z); walls(shell(1), B); { const k = Math.floor(a / step) + 0.5, x = Math.sin(k * step) * (HALL.r * CORNER - 0.22), z = Math.cos(k * step) * (HALL.r * CORNER - 0.22); post(x, z, 0.26); }
      }
    },
  };
}
/** What stands on its floor: round (x, z, how wide), four-cornered (x, z, half its width and depth, how it is turned). */
export const ROUND_THINGS: [number, number, number][] = [], BOX_THINGS: [number, number, number, number, number][] = [];
{ for (const a of [HIGH.from, HIGH.to]) ROUND_THINGS.push([Math.sin(a) * 4.55, Math.cos(a) * 4.55, 0.20]); }

/** Small things for whoever goes near. */
function furnish(m: ReturnType<typeof maker>, surfaces: Surface[], lamps: Lamp[]): void {
  void surfaces; void block; void coil; void line; void FLOAT; void SEABLUE; void STRAW; void WINE; void TAR_ROPE; void through3; void between;
  for (const k of [2, 6, 10, 14]) { const a = (k - 0.5) * HALL.step, p = round(a, HALL.r - 0.52, 2.30); lantern(m, lamps, p, 0.75); strut(m, "lantern arm " + k, BLACK_IRON, round(a, HALL.r + 0.0, 2.62), round(a, HALL.r - 0.56, 2.60), 0.02, 0.03); }
}
