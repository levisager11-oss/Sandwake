// The rock of bridges, windows and pillars in the gorges, as plain sums: how far a place is from its surface, less than 0 inside it. The
// picture is cut from these sums and aircraft are stopped by them, so what looks like rock is rock.
//
// Each is put together from a few bare bodies (a span with a vault under it, a fin with a hole, columns that lean on one another), and then all are
// worn in the same way: hard layers stand out and soft ones lie back, at the same heights in the whole land; joints split them into blocks;
// shells have come down from their vaults; and where they touch the wall of the gorge they have grown out of it. Space as in bridge-lie.ts.
import type { Lie } from "./bridge-lie";
import type { Spot } from "./bridge-spots";
import { join, noise3 } from "./cave-form";
import { FLOOR, SHELF } from "./lands";
import { hash2, rand2 } from "./noise";

const { abs, cos, exp, floor, hypot, max, min, PI, sin, sqrt } = Math;
const clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v;
const smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const mix = (a: number, b: number, k: number): number => a + (b - a) * k;
/** The larger of two, its edge rounded over about k metres. */
const both = (a: number, b: number, k: number): number => -join(-a, -b, k);

type Body = (u: number, y: number, v: number) => number;
/** How far below its own top a place lies, told by the body that was asked last (m): a layer that ends in the air would lie on its back like a tongue. */
let below = 99;
/** A free way past it or through it: a place in its middle, and how much air there is to all sides (m); along the gorge one flies through it. */
export interface Way { u: number; y: number; v: number; wide: number; high: number }
export interface Form {
  /** Metres to the rock: what stands there, and as much of the wall as has grown together with it. */
  rock: Body;
  /** What stands there alone; and that without what has come down from it. */
  bare: Body; core: Body;
  /** What the last question to `rock` has found on the way: metres to what stands there alone, and to the wall (99: nobody has looked). */
  told: { bare: number; wall: number };
  /** All of it lies in this box. */
  u0: number; u1: number; y0: number; y1: number; v0: number; v1: number;
  ways: Way[];
}

// --- The layers of the land -------------------------------------------------------------------------
/** Every layer has its number, and stands out of a wall or lies back (m, more than 0: out). Looked up every half metre from the level of the sea. */
const EVERY = 0.5, outs = new Float32Array(640), layers = new Int16Array(640);
{
  const list: [number, number][] = [];
  for (let y = 0, n = 0; y < 320; n++) {
    // A massive one, and on it a thin hard one over a soft seam, or two of them.
    list.push([y += 9 + 17 * rand2(n, 1, 811), 0.5 * rand2(n, 2, 811)]);
    for (let more = rand2(n, 3, 811) < 0.45 ? 2 : 1; more > 0; more--) { list.push([y += 1.6 + 1.6 * rand2(n * 3 + more, 4, 811), -1.5 - 0.9 * rand2(n * 3 + more, 5, 811)]); list.push([y += 2.6 + 3.6 * rand2(n * 3 + more, 6, 811), 1.2 + 1.3 * rand2(n * 3 + more, 7, 811)]); }
  }
  for (let i = 0, n = 0; i < outs.length; i++) { while (list[n][0] < i * EVERY && n < list.length - 1) n++; layers[i] = n; outs[i] = list[n][1]; }
}
const layerAt = (y: number): number => { const t = clamp(y / EVERY, 0, outs.length - 2), i = floor(t); return outs[i] + (outs[i + 1] - outs[i]) * (t - i); };

// --- Bare bodies ------------------------------------------------------------------------------------
interface Span {
  /** Its middle, along and across the gorge; so far it reaches to both sides (into the walls). */
  u: number; v: number; ends: readonly [number, number];
  /** Heights of its back and of its vault in the middle; how much its back rises per metre across, and towards both ends (m). */
  top: number; low: number; tilt: number; lift: number; /** Higher than this it never is (the rim). */ cap?: number;
  /** The vault: half its width at its foot on both sides, how far down that is, and how round it is (2: a parabola, more: flatter above and steeper at its foot). */
  half: readonly [number, number]; drop: readonly [number, number]; round: number;
  /** Half its width along the gorge, how much wider it is at the walls, and how far it bends. */
  thick: number; flare: number; bow: number;
  /** Shells that have come down from its vault (m), and how deep it is cut into both faces round the vault. */
  worn: number; niche: number;
}
/** A bridge: a slab with a vault cut out of it from below. */
function span(s: Span, seed: number): Body {
  return (u, y, v) => {
    const t = v - s.v, k = t < 0 ? 0 : 1, a = abs(t), h = a / s.half[k], hp = h ** s.round, end = a / s.ends[k];
    const shells = s.worn * smooth(-0.15, 0.55, noise3(u / 21 + seed, t / 27, y / 60 + seed)) * (0.5 + 0.5 * floor(2.5 + 2.4 * noise3(u / 11, t / 15 + seed, 3.1)) / 2);
    const low = s.low - s.drop[k] * hp + shells + s.tilt * t * 0.5, slope = s.drop[k] * s.round * hp / max(h, 0.05) / s.half[k];
    const vault = (low - y) / sqrt(1 + slope * slope), line = y - s.top - s.tilt * t - s.lift * end * end, back = s.cap ? both(line, y - s.cap, 5) : line;
    // (Wider towards the walls, and as it comes down there.)
    const side = abs(u - s.u - s.bow * (1 - end * end)) - s.thick - s.flare * min(1.3, end) ** 2.4 - 0.10 * max(0, s.low - y) + s.niche * smooth(-15, -4, vault + 3.5 * noise3(t / 19, y / 19, seed));
    below = -back;
    return max(both(both(vault, side, 7), back, 4.5), a - s.ends[k]);
  };
}
interface Fin {
  u: number; bow: number; /** Its nose, and how far it reaches into the wall (v). */ nose: number; end: number;
  /** Half its thickness at its foot and at its top; its top at the wall and at its nose. */
  foot: number; crest: number; high: number; low: number;
  /** The hole: its middle, half its width and height, and how square it is. */
  v: number; y: number; wide: number; tall: number; square: number; lean: number; worn: number;
  /** How round its shoulder is over the nose (m), and how many steps its top has. */
  shoulder: number; steps: number;
}
/** How far back a rock that stands free lies at a share of its height, as the walls do: a cliff, a slope, a cliff again. */
const profile = (h: number): number => 0.16 * clamp(h / SHELF[2], 0, 1) + 0.62 * smooth(SHELF[2] - 0.02, SHELF[3] + 0.03, h) + 0.22 * clamp((h - SHELF[3]) / (1 - SHELF[3]), 0, 1);
/** A wall of rock that stands out into the gorge, with a hole in it. */
function fin(f: Fin, lie: Lie, seed: number): Body {
  const tall = lie.top - lie.foot;
  return (u, y, v) => {
    const h = (y - lie.foot) / tall, back = profile(h), run = clamp((v - f.nose) / (f.end - 40 - f.nose), 0, 1);
    const half = mix(f.foot, f.crest, back) + 6 * exp(-max(0, y - lie.foot + 8) / 13), front = f.nose + 15 * back - v - 7 * exp(-max(0, y - lie.foot + 8) / 13);
    // Its top comes down towards the nose in steps.
    const s = run + 0.12 * noise3(v / 23, seed, 1.7), stairs = (floor(s * f.steps) + smooth(0.45, 1, s * f.steps - floor(s * f.steps))) / f.steps, crown = y - mix(f.low, f.high, clamp(stairs, 0, 1));
    const p = v - f.v - f.lean * (y - f.y), q = y - f.y, a = q > 0 ? 0.6 * noise3(u / 13 + seed, p / 17, q / 17) : 0, shells = f.worn * floor(1.5 + 1.5 * noise3(p / 19 + seed, q / 19, u / 24)) / 2;
    const e = (abs(p) / f.wide) ** f.square + (abs(q) / f.tall) ** (q > 0 ? 2 : f.square), hole = (e ** (1 / (q > 0 ? 2.2 : f.square)) - 1) * min(f.wide, f.tall) * 0.92 - shells - a - 3.5 * min(1.5, ((u - f.u) / half) ** 2);
    below = -crown;
    return max(both(both(both(front, crown, f.shoulder), abs(u - f.u - f.bow * run * run) - half, 7), -hole, 5), v - f.end);
  };
}
interface Column { u: number; v: number; ru: number; rv: number; turn: number; top: number; /** How much its top slopes. */ tip: number }
/** What is left of a massif: columns that lean on one another, split by joints from top to bottom, and end at different heights. */
function columns(list: readonly Column[], lie: Lie, lean: readonly [number, number], seed: number): Body {
  const tall = lie.top - lie.foot, bent = list.map((c) => [cos(c.turn), sin(c.turn)] as const);
  return (u, y, v) => {
    let d = 1e9, next = 1e9; const h = clamp((y - lie.foot) / tall, 0, 1), wide = 1.30 - 0.26 * h - 0.13 * smooth(SHELF[2] - 0.02, SHELF[3] + 0.06, h + 0.05 * noise3(u / 17, seed, v / 17)) + 0.45 * exp(-max(0, y - lie.foot + 12) / 15), sway = 0.15 * noise3(u / 60 + seed, y / 36, v / 60);
    for (let i = 0; i < list.length; i++) {
      const c = list[i], [cs, sn] = bent[i], up = (y - lie.foot) / (c.top - lie.foot), x = u - c.u - lean[0] * up * up, z = v - c.v - lean[1] * up * up, m = cs * x + sn * z, n = -sn * x + cs * z, p = abs(m) - c.ru * (wide + sway), q = abs(n) - c.rv * (wide - sway);
      // (A corner is gone here and there.)
      const cut = (abs(m + n * 0.8) - (c.ru + c.rv * 0.8) * wide * (0.70 + 0.1 * (i % 3))) * 0.78, e = both(both(both(p, q, 1.5), cut, 1.5), y - c.top - c.tip * m, 3);
      if (e < d) { next = d; d = e; below = c.top + c.tip * m - y; } else if (e < next) next = e;
    }
    return d + 1.4 * exp(-abs(next - d) / 1.1);
  };
}
/** What has come down from it lies round its foot, as steep as rubble lies. */
interface Heap { u: number; v: number; ru: number; rv: number; high: number }
const heapAt = (list: readonly Heap[], u: number, v: number): number => {
  let most = -30;
  for (const h of list) { const a = u - h.u, b = v - h.v; if (abs(a) > h.ru * 1.9 || abs(b) > h.rv * 1.9) continue; const far = hypot(a / h.ru, b / h.rv) * (1 + 0.20 * noise3(u / 21, v / 21, 7.7) + 0.07 * noise3(u / 7, v / 7, 1.3)); most = max(most, h.high * (1 - far)); }
  return most;
};
interface Boulder { u: number; y: number; v: number; a: number; b: number; c: number; turn: number; tip: number }
function boulders(list: readonly Boulder[]): Body {
  const bent = list.map((o) => [cos(o.turn), sin(o.turn), cos(o.tip), sin(o.tip), hypot(o.a, o.b, o.c)] as const);
  return (u, y, v) => {
    let d = 1e9;
    for (let i = 0; i < list.length; i++) {
      const o = list[i], [c, s, ct, st, r] = bent[i], x = u - o.u, z = v - o.v, h = y - o.y, far = sqrt(x * x + z * z + h * h) - r; if (far > d || far > 14) { d = min(d, max(far, 4)); continue; }
      const p = c * x + s * z, q0 = -s * x + c * z, q = ct * q0 - st * h, w = st * q0 + ct * h;
      d = min(d, both(both(abs(p) - o.a, abs(q) - o.b, 1.2), abs(w) - o.c, 1.2) + 0.8 * noise3(p / 5 + o.turn, q / 5, w / 5));
    }
    return d;
  };
}

// --- Put together -----------------------------------------------------------------------------------
/** So wide is the fillet where it has grown together with the wall, and so far behind the face of the wall its skin ends (m). */
const GROWN = 17, UNDER = 2.1;
export function formOf(s: Spot, lie: Lie): Form {
  const d = (n: number): number => rand2(s.i * 13 + n, s.j * 17 - n, 821), seed = 3 + 50 * d(0), pick = (n: number, a: number, b: number): number => a + (b - a) * d(n);
  const bodies: Body[] = [], ways: Way[] = [], { top } = lie, tall = top - lie.foot, shelf = lie.foot + SHELF[2] * tall, ledge = lie.foot + SHELF[3] * tall, L = (u: number, y: number): number => -lie.face(-1, u, y), R = (u: number, y: number): number => lie.face(1, u, y);
  let u0 = -52, u1 = 52, y0 = 0, y1 = top + 6, v0 = -(s.k ? L(0, top - 8) : 90) - 42, v1 = (s.k ? R(0, top - 8) : 90) + 42;
  const heaps: Heap[] = [], fallen: Boulder[] = [], strew = (many: number, u: number, v: number, ru: number, rv: number, from: number): void => {
    for (let k = 0; k < many; k++) { const e = from + k * 7, a = d(e) * 6.283, r = sqrt(d(e + 1)), x = u + cos(a) * r * ru, z = v + sin(a) * r * rv, size = 2.9 + 5.6 * d(e + 2) ** 2.4, y = lie.ground(x, z) + max(0, heapAt(heaps, x, z)); if (y > shelf - 20 || y < FLOOR + 1) continue; fallen.push({ u: x, v: z, y: y + size * 0.12, a: size * (0.8 + 0.6 * d(e + 3)), b: size * (0.65 + 0.4 * d(e + 4)), c: size * (0.6 + 0.4 * d(e + 5)), turn: a * 3, tip: (d(e + 6) - 0.5) * 1.1 }); }
  };
  /** A thin one under the rim. */
  const high = (u: number, n: number): void => {
    const under = pick(n, 7, 18), up = top - under, deep = pick(n + 1, 10, 14.5), low = up - deep, drop = low - (ledge + pick(n + 2, 2, 16)), v = pick(n + 3, -9, 9), l = L(u, ledge + 14), r = R(u, ledge + 14);
    bodies.push(span({ u, v, ends: [L(u, top - 8) + 26 + v, R(u, top - 8) + 26 - v], top: up, low, tilt: pick(n + 4, -0.035, 0.035), lift: under * 0.62, half: [l + v, r - v], drop: [drop, drop * pick(n + 5, 0.75, 1)], round: pick(n + 6, 2.1, 2.7), thick: pick(n + 7, 6.5, 9.5), flare: 10, bow: pick(n + 8, -9, 9), worn: 3, niche: 0 }, seed + n));
    ways.push({ u, y: lie.foot + tall * 0.42, v: 0, wide: 45, high: 60 }); y0 = min(y0 || 999, ledge - 26);
    strew(9, u, 0, 24, 40, 100 + n * 90);
  };
  /** A thick one from shelf to shelf. */
  const low = (u: number, n: number): void => {
    const up = shelf + pick(n, 2, 11), deep = pick(n + 1, 17, 25), under = up - deep, foot = lie.foot + tall * 0.07, l = L(u, shelf - 30), r = R(u, shelf - 30), v = pick(n + 2, -6, 6);
    bodies.push(span({ u, v, ends: [L(u, ledge) + 16 + v, R(u, ledge) + 16 - v], top: up, low: under, tilt: pick(n + 3, -0.05, 0.05), lift: 9, half: [l + v, r - v], drop: [under - foot, (under - foot) * pick(n + 4, 0.7, 1)], round: pick(n + 5, 2.0, 2.6), thick: pick(n + 6, 11, 17), flare: 9, bow: pick(n + 7, -7, 7), worn: 4, niche: 2.5 }, seed + n));
    ways.push({ u, y: (under + lie.foot) / 2 - 2, v: 0, wide: 34, high: (under - lie.foot) / 2 - 4 }); y0 = min(y0 || 999, 24);
    strew(14, u, 0, 34, 34, 400 + n * 90);
  };
  switch (s.kind) {
    case "high": high(0, 1); break;
    case "low": low(0, 1); break;
    case "twin": { const by = pick(1, 50, 62) * (d(2) < 0.5 ? 1 : -1); high(-by, 20); low(by, 40); ways[0].y = ways[1].y; /* (Under both of them; or over the one and under the other.) */ ways.push({ u: by, y: shelf + 46, v: 0, wide: 50, high: 26 }); u0 = -114; u1 = 114; break; }
    case "gate": {
      const up = top - pick(1, 22, 48), under = lie.foot + tall * pick(2, 0.50, 0.60), l = L(0, 80), r = R(0, 80), v = pick(3, -7, 7), foot = lie.foot - 8;
      bodies.push(span({ u: 0, v, ends: [L(0, top - 8) + 26 + v, R(0, top - 8) + 26 - v], top: up, low: under, tilt: pick(4, -0.12, 0.12), lift: 26, half: [l + v + 1, r - v + 1], drop: [under - foot, under - foot], round: pick(5, 2.2, 2.9), thick: pick(6, 11, 15), flare: 12, bow: pick(7, 12, 22) * (d(8) < 0.5 ? 1 : -1), worn: 7, niche: 5 }, seed));
      ways.push({ u: 0, y: (under + lie.foot) / 2 - 4, v: 0, wide: 34, high: (under - lie.foot) / 2 - 6 }); y0 = 24; u0 = -72; u1 = 72; strew(16, 0, 0, 40, 36, 100); break;
    }
    case "slant": {
      // From the rim on one side down to the shelf on the other.
      const way = d(1) < 0.5 ? 1 : -1, upper = top - pick(2, 6, 14), lower = ledge + pick(3, -4, 10), l = L(0, way < 0 ? top - 20 : ledge), r = R(0, way < 0 ? ledge : top - 20), tilt = way * (upper - lower) / (l + r), mid = (upper + lower) / 2 + 9, deep = pick(4, 12, 16), steep = [mid - deep - (way < 0 ? ledge + 12 : shelf - 26), mid - deep - (way < 0 ? shelf - 26 : ledge + 12)] as const;
      bodies.push(span({ u: 0, v: 0, ends: [l + 28, r + 28], top: mid, low: mid - deep, tilt, lift: -7, cap: top - 4, half: [l - 3, r - 3], drop: [max(26, steep[0]), max(26, steep[1])], round: 2.3, thick: pick(5, 7.5, 10.5), flare: 10, bow: pick(6, -9, 9), worn: 3, niche: 0 }, seed));
      ways.push({ u: 0, y: lie.foot + tall * 0.24, v: 0, wide: 36, high: 34 }); y0 = 40; strew(12, 0, -way * 30, 26, 30, 100); break;
    }
    case "window": case "arch": {
      // A fin with a hole in it; or hardly more than the frame of one, its foot out on the floor of the gorge.
      const thin = s.kind === "arch", w = R(0, lie.foot + 10), wide = thin ? pick(2, 34, 38) : pick(2, 32, 36), leg = thin ? pick(3, 12, 15) : pick(3, 20, 26), v = w - wide - pick(13, 2, 7), nose = v - wide - leg, tl = thin ? pick(10, 58, 74) : pick(10, 31, 38), y = lie.foot + (thin ? 26 : pick(4, 42, 54)), frame = y + tl + (thin ? pick(9, 14, 19) : pick(9, 20, 34)), hi = min(top - 12, frame + (thin ? pick(5, 12, 34) : pick(5, 45, 80)));
      heaps.push({ u: 0, v: nose + leg * 0.6, ru: thin ? 30 : 38, rv: thin ? 28 : 34, high: thin ? 15 : 18 }, { u: 0, v: w - 4, ru: 40, rv: 26, high: 15 });
      bodies.push(fin({ u: 0, bow: pick(6, -16, 16), nose, end: R(0, top - 30) + 22, foot: thin ? pick(7, 11, 13) : pick(7, 15, 19), crest: thin ? pick(8, 7.5, 9) : pick(8, 7.5, 10), high: hi, low: frame, v, y, wide, tall: tl, square: pick(11, 2.3, 3.2), lean: pick(12, -0.10, 0.10), worn: thin ? 2 : 5, shoulder: thin ? pick(14, 34, 52) : pick(14, 9, 22), steps: thin ? 2.2 : 3.6 }, lie, seed));
      ways.push({ u: 0, y: thin ? y + 14 : y + 2, v, wide: wide - 5, high: thin ? 36 : 28 }, { u: 0, y: y + 30, v: (nose - L(0, shelf)) / 2, wide: 50, high: 50 });
      v0 = nose - 34; v1 = R(0, top - 30) + 26; y0 = 14; u0 = -62; u1 = 62; strew(18, 0, v, 44, 40, 100); break;
    }
    case "pier": {
      const v = pick(1, -14, 14), up = shelf + pick(2, 0, 10), deep = pick(3, 17, 22), thick = pick(4, 11, 15), rv = pick(5, 13, 16), foot = lie.foot + 12, turn = pick(6, -0.2, 0.2);
      for (const way of [-1, 1] as const) {
        // (Each half is a span of its own, from the pier to the shelf.)
        const far = (way < 0 ? L(0, shelf - 25) : R(0, shelf - 25)), mid = (v + way * rv + way * far) / 2, half = abs(way * far - v - way * rv) / 2, end = (way < 0 ? L(0, ledge) : R(0, ledge)) + 18, e = [way < 0 ? end + mid : mid - v, way < 0 ? v - mid : end - mid] as const;
        bodies.push(span({ u: 0, v: mid, ends: e, top: up, low: up - deep - (way < 0 ? 0 : 5), tilt: 0, lift: 6, half: [half, half], drop: [up - deep - foot, up - deep - foot], round: pick(8 + way, 2.1, 2.7), thick, flare: 7, bow: 0, worn: 4, niche: 2.5 }, seed + way * 9));
        ways.push({ u: 0, y: (up - deep + lie.foot) / 2, v: mid, wide: half - 12, high: 30 });
      }
      heaps.push({ u: 0, v, ru: 40, rv: 36, high: 17 });
      bodies.push(columns([{ u: pick(17, -5, 5), v, ru: thick * 1.1, rv: rv * 0.72, turn, top: up + pick(14, 2, 9), tip: 0.05 }, { u: pick(15, -9, 9), v: v + rv * 0.5, ru: thick * 0.8, rv: rv * 0.6, turn: turn + 0.4, top: up + pick(16, -3, 5), tip: -0.1 }], lie, [0, 0], seed));
      v0 = -L(0, ledge) - 22; v1 = R(0, ledge) + 22; y0 = 12; u0 = -48; u1 = 48; strew(12, 0, v, 46, 46, 100); break;
    }
    default: {
      // Pillars: beside the river, on the side where the floor is wider.
      const way = d(1) < 0.5 ? 1 : -1, v = way * s.wide * pick(2, 0.44, 0.56), turn = d(3) * PI, list: Column[] = [], two = s.kind === "pair", hi = top - pick(5, 2, two ? 40 : 50);
      /** A blade of rock, its slabs side by side. */
      const tower = (u: number, w: number, r: number, hi: number, turn: number, n: number): void => {
        const cs = cos(turn), sn = sin(turn), slabs = 3 + floor(d(n) * 2), thin = pick(n + 1, 0.42, 0.62), best = floor(d(n + 2) * slabs * 0.999);
        for (let k = 0; k < slabs; k++) {
          const at = ((k + 0.5) / slabs - 0.5) * 2 * r, off = (d(n + 10 + k) - 0.5) * r * 0.5, far = abs(k - best);
          list.push({ u: u + cs * at - sn * off, v: w + sn * at + cs * off, ru: r / slabs * pick(n + 20 + k, 1.3, 1.75), rv: r * thin * pick(n + 30 + k, 0.85, 1.15), turn: turn + pick(n + 40 + k, -0.16, 0.16), top: far ? lie.foot + (hi - lie.foot) * max(0.3, 1 - far * (d(n + 50 + k) < 0.5 ? pick(n + 80 + k, 0.07, 0.17) : pick(n + 80 + k, 0.28, 0.5))) : hi, tip: pick(n + 60 + k, -0.45, 0.45) });
        }
      };
      const a = turn + pick(6, -0.5, 0.5), by = two ? pick(7, 27, 32) : 0, cu = cos(a) * by, cv = sin(a) * by * 0.6, r = two ? pick(4, 15, 18) : pick(4, 18, 23);
      tower(-cu, v - cv, r, hi, turn + PI / 2, 100); if (two) { tower(cu, v + cv, r * pick(8, 0.75, 0.95), lie.foot + (hi - lie.foot) * pick(9, 0.58, 0.82), turn + PI / 2 + pick(10, -0.3, 0.3), 200); list.push({ u: 0, v, ru: hypot(cu, cv) + 8, rv: 13, turn: Math.atan2(cv, cu), top: lie.foot + pick(13, 14, 34), tip: 0.1 }); }
      heaps.push({ u: 0, v, ru: abs(cu) + 44, rv: abs(cv) + 42, high: two ? 26 : 30 });
      bodies.push(columns(list, lie, [pick(11, -6, 6), pick(12, -4, 4)], seed));
      const wide = abs(cv) + r; u0 = -(abs(cu) + 58); u1 = -u0; v0 = v - abs(cv) - 56; v1 = v + abs(cv) + 56; y0 = 12; y1 = hi + 12;
      ways.push({ u: 0, y: lie.foot + 75, v: v - way * (wide + 42), wide: 38, high: 40 });
      strew(20, 0, v, abs(cu) + 50, abs(cv) + 48, 300);
    }
  }
  // (All of it lies in the box, what has fallen farthest as well.)
  for (const h of heaps) { u0 = min(u0, h.u - h.ru * 1.35); u1 = max(u1, h.u + h.ru * 1.35); v0 = min(v0, h.v - h.rv * 1.35); v1 = max(v1, h.v + h.rv * 1.35); }
  for (const o of fallen) { const r = hypot(o.a, o.b, o.c) + 2; u0 = min(u0, o.u - r); u1 = max(u1, o.u + r); v0 = min(v0, o.v - r); v1 = max(v1, o.v + r); y0 = min(y0, o.y - r); }
  if (fallen.length) bodies.push(boulders(fallen));

  const cs = cos(d(90) * PI), sn = sin(d(90) * PI), across = 11 + 5 * d(91), beside = 9 + 5 * d(92), rough = fallen.length ? bodies.length - 1 : bodies.length, stones = max(-1, ...fallen.map((o) => o.y + hypot(o.a, o.b, o.c) + 5));
  // (Pillars stand by their joints: there the layers matter less, a block is as high as several of them, and lines are straighter. What is slim is worn less than what is massive.)
  const upright = s.kind === "pillar" || s.kind === "pair", LAYER = upright ? 0.55 : s.kind === "arch" ? 0.50 : 1, BLOCK = upright ? 3.0 : 2.6, BENDS = upright ? 2.4 : 4.2, ROUGH = upright ? 0.9 : 1;
  const core: Body = (u0_, y, v0_) => {
    // Nothing is straight: all lines wander a few metres.
    const wander = BENDS * noise3(u0_ / 47 + seed, y / 53, v0_ / 47), aside = BENDS * noise3(u0_ / 51, y / 57 + seed, v0_ / 43 + 9.1), u = u0_ + wander, v = v0_ + aside;
    let d = 1e9, deep = 99; for (let i = 0; i < rough; i++) { const e = bodies[i](u, y, v); if (e < d) deep = below; d = join(d, e, 5); }
    // (What the weather has done to it matters only near its skin.)
    if (d < 9 && d > -9) {
      const lies = y + 0.9 * wander + 1.2 * noise3(u0_ / 23, seed, v0_ / 23), n = upright ? floor(lies / 31) : layers[clamp(floor(lies / EVERY), 0, layers.length - 1)], whole = smooth(-0.22, 0.30, noise3(u0_ / 34 + seed, y / 47, v0_ / 34));
      const a = floor((u0_ * cs + v0_ * sn) / across + rand2(n, 1, 812) * 9), b = floor((v0_ * cs - u0_ * sn) / beside + rand2(n, 2, 812) * 9), block = (hash2(a, b * 131 + n, 813) & 255) / 255 - 0.5;
      d -= layerAt(lies) * LAYER * smooth(0, 7, deep) * (0.55 + 0.45 * (1 - whole)) + block * BLOCK * (1 - 0.8 * whole) - ROUGH * (1.5 * noise3(u0_ / 13, y / 60 + seed, v0_ / 13) + 0.8 * noise3(u0_ / 6.5, y / 8 + seed, v0_ / 6.5));
    }
    return d;
  };
  const bare: Body = (u0_, y, v0_) => {
    let d = core(u0_, y, v0_);
    if (heaps.length && y < shelf) { const t = heapAt(heaps, u0_, v0_); if (t > -6) d = join(d, (y - lie.ground(u0_, v0_) - t) * 0.76 - 0.8 * smooth(1, 7, t) * noise3(u0_ / 5, y / 5, v0_ / 5), 3); }
    if (y < stones) d = min(d, bodies[rough](u0_, y, v0_));
    return d;
  };
  const told = { bare: 0, wall: 0 };
  return {
    told, bare, core, ways, u0, u1, y0, y1, v0, v1,
    // (Where it is far from the wall, or the wall far from it, neither knows of the other.)
    rock(u, y, v) { const d = told.bare = bare(u, y, v); told.wall = 99; if (d > GROWN + 4) return d; const w = (told.wall = lie.wall(u, y, v)) + UNDER; return w > d + GROWN ? d : max(join(d, w, GROWN), d - GROWN); },
  };
}
