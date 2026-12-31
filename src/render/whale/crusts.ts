// Barnacles that have grown on the whale as long as there was a sea, and never let go: low cones with ribs and a dark opening, large ones in the middle of a patch and small ones crowded between them, fewer and fewer towards its
// edge; and here and there one that has grown long. They sit where the sand rubs least: on its head, along its back, on its chin and on the edges it cuts the sand with. The skin round each foot is darker (skin.ts).
import { FIN, FLUKE, HINGE, lower, MOUTH, trunk, upper, wideAt } from "../../world/whale-form";
import { arc, dice, goes, LEFT, LOWER, point, RIGHT, SHELL, TAIL, TRUNK, UPPER, type List } from "./parts";
import type { PerLevel } from "../stage";

/** So many large ones; of the small ones there are more than twice as many. */
export const SHELLS: PerLevel = [36, 60, 98, 146, 184]; const SMALL = 2.5;
const { abs, cos, hypot, max, min, PI, sign, sin, sqrt } = Math, bell = (x: number): number => Math.exp(-x * x);

/** One of them: what it hangs on, where, which way it looks there, how large and how tall it is (m); and where that is on the painted skin. */
export interface Shell { joint: number; much: number; s: number; b: number; h: number; n: [number, number, number]; size: number; tall: number; round: number; painted: boolean }
type Place = (s: number, a: number) => Omit<Shell, "size" | "tall">;
const r = { b: 0, h: 0 }, q = { b: 0, h: 0 };
/** On the trunk and on both jaws: `a` round it, 0 its ridge. */
const onHide: Place = (s, a) => {
  const jaw = s < HINGE - 0.5, below = abs(a) > MOUTH, at = (w: number, o: { b: number; h: number }): void => { if (!jaw) trunk(s, w, o); else if (below) lower(s, sign(w) * (1 - (abs(w) - MOUTH) / (PI - MOUTH)), o); else upper(s, w / MOUTH, o); };
  at(a - 0.02, r); at(a + 0.02, q); const tb = q.b - r.b, th = q.h - r.h, l = hypot(tb, th) || 1; at(a, r); let nb = -th / l, nh = tb / l; if (nb * r.b + nh * r.h < 0) { nb = -nb; nh = -nh; } return { joint: !jaw ? TRUNK : below ? LOWER : UPPER, much: jaw ? goes(s) : 0, s, b: r.b, h: r.h, n: [0, nb, nh], round: arc(s, a), painted: true };
};
/** On the edge of a fin, `s` along it; on the edge of its fluke, `s` from -1 to 1. `a`: how far above or below that edge (m). */
const onFin = (joint: number): Place => (s, a) => { const t = s / FIN.long, wide = 7.4 * (0.55 + 0.45 * min(1, t / 0.16)) * (1 - 0.62 * t ** 1.5) * sqrt(max(0, 1 - t ** 9)), back = abs(a) * 0.9; return { joint, much: t, s, b: 0.42 * wide - 3.6 * t * t + 0.10 - back, h: a * 0.75, n: [0, 0.80, a > 0 ? 0.6 : -0.6], round: 0, painted: false }; };
const onFluke: Place = (s, a) => { const m = abs(s); return { joint: TAIL, much: m, s: FLUKE.s + 1.25 + 9.6 * m ** 1.25 + 1.1 * bell((m - 1) / 0.12) - 2.2 * bell(m / 0.16) + abs(a), b: FLUKE.wide * s, h: a * 0.8, n: [-0.75, 0, a > 0 ? 0.66 : -0.66], round: 0, painted: false }; };

/** Patches: where, how wide, and how much of all there is grows there. On fins and fluke `long` is how far it reaches along the edge. */
const PATCHES: readonly { on: Place; s: number; a: number; wide: number; long?: number; share: number }[] = [
  { on: onHide, s: 7, a: 0.55, wide: 0.99, share: 0.8 }, { on: onHide, s: 12.5, a: -0.62, wide: 1.25, share: 1.1 }, { on: onHide, s: 18.5, a: 0.80, wide: 1.32, share: 1.0 }, { on: onHide, s: 23.4, a: -0.35, wide: 1.12, share: 0.9 }, { on: onHide, s: 25.6, a: 0.45, wide: 0.99, share: 0.7 },
  { on: onHide, s: 4.5, a: 2.5, wide: 1.12, share: 0.8 }, { on: onHide, s: 9, a: -2.35, wide: 1.19, share: 0.8 },
  { on: onHide, s: 32.6, a: 1.35, wide: 1.25, share: 0.9 }, { on: onHide, s: 31.5, a: -1.05, wide: 1.06, share: 0.8 }, { on: onHide, s: 46, a: 0.5, wide: 1.85, share: 1.4 }, { on: onHide, s: 40, a: -0.7, wide: 1.32, share: 0.8 }, { on: onHide, s: 58, a: -0.32, wide: 1.98, share: 1.4 }, { on: onHide, s: 66, a: 0.1, wide: 1.12, share: 0.9 }, { on: onHide, s: 73, a: 0.75, wide: 1.39, share: 0.7 }, { on: onHide, s: 84, a: -0.4, wide: 1.25, share: 0.6 }, { on: onHide, s: 96, a: 0.3, wide: 0.99, share: 0.5 }, { on: onHide, s: 52, a: 1.6, wide: 1.45, share: 0.6 },
  { on: onFin(RIGHT), s: 9, a: 0, wide: 0.50, long: 4, share: 0.9 }, { on: onFin(RIGHT), s: 20, a: 0, wide: 0.45, long: 5, share: 1.0 }, { on: onFin(RIGHT), s: 28, a: 0, wide: 0.35, long: 2.4, share: 0.6 }, { on: onFin(LEFT), s: 7, a: 0, wide: 0.50, long: 3, share: 0.7 }, { on: onFin(LEFT), s: 16, a: 0, wide: 0.45, long: 5, share: 1.0 }, { on: onFin(LEFT), s: 26, a: 0, wide: 0.35, long: 3.4, share: 0.8 },
  { on: onFluke, s: 0.8, a: 0, wide: 0.35, long: 0.17, share: 0.5 }, { on: onFluke, s: -0.72, a: 0, wide: 0.35, long: 0.2, share: 0.6 },
];
const SUM = PATCHES.reduce((n, e) => n + e.share, 0), known = new Map<number, Shell[]>();
/** All of them for a level, always the same ones: a lower level has the first of each patch. */
export function crusts(level: number): readonly Shell[] {
  const had = known.get(level); if (had) return had; const all: Shell[] = [];
  PATCHES.forEach((e, k) => {
    const some = dice(1311 + 77 * k), mine: { x: number; y: number; size: number }[] = [], aside = e.long ? 1 : 1 / max(1.5, wideAt(max(0, e.s)));
    for (const small of [false, true]) { const many = Math.round(SHELLS[level] * e.share / SUM * (small ? SMALL : 1)); for (let n = 0, tries = 0; n < many && tries < many * 9; tries++) {
      // (Metres from the middle of its patch: crowded there, and thinning out.)
      const d = small ? some() ** 0.62 : some() ** 0.85, w = some() * PI * 2, x = cos(w) * d * (e.long ?? e.wide * 1.25) * (small ? 1.15 : 0.95), y = sin(w) * d * e.wide * (small ? 1.15 : 0.95), size = small ? 0.055 + 0.085 * some() ** 1.4 : (0.135 + 0.36 * some() ** 2.6) * (1.2 - 0.55 * d) * (e.long ? 0.72 : 1), tone = some(), high = some(), lean = some() * PI * 2;
      const near = e.on === onFluke ? 17 : 1; if (mine.some((o) => hypot((o.x - x) * near, o.y - y) < 0.86 * (o.size + size))) continue; mine.push({ x, y, size }); n++;
      const at = e.on(e.s + x, e.a + y * aside), long = !small && tone > 0.93, tall = size * (long ? 1.7 + 1.1 * high : 0.44 + 0.34 * high), tilt = long ? 0.34 : 0.14, v: [number, number, number] = [at.n[0] + tilt * cos(lean), at.n[1] + tilt * 0.6 * sin(lean), at.n[2]], l = hypot(...v); all.push({ ...at, n: [v[0] / l, v[1] / l, v[2] / l], size: long ? size * 0.8 : size, tall });
    } }
  });
  known.set(level, all); return all;
}

/** Their mesh. `u`: which one it is, and how far round it one is, counted in ribs; `v`: how far up its wall, and beyond 1 inside of it. */
export function* shells(l: List, level: number): Generator<undefined, void> {
  const p = point(); let n = 0;
  for (const c of crusts(level)) {
    const { size, tall, n: [ns, nb, nh] } = c, some = dice(9001 + 37 * n), large = size > 0.13, sides = size > 0.21 ? 13 : large ? 9 : 6, ribs = large ? 9 + Math.floor(some() * 5) : 7, who = n * 32; n++;
    let ts = 1, tb = 0, th = 0; if (abs(ns) > 0.8) { ts = 0; tb = 1; } const d = ts * ns + tb * nb + th * nh; ts -= ns * d; tb -= nb * d; th -= nh * d; const m = hypot(ts, tb, th); ts /= m; tb /= m; th /= m; const us = nb * th - nh * tb, ub = nh * ts - ns * th, uh = ns * tb - nb * ts, wry = some() * 6;
    const ring = (radius: number, up: number, tilt: number, v: number, open: number): number => { const first = l.many; for (let k = 0; k <= sides; k++) { const a = k / sides * PI * 2, w = size * radius * (1 + 0.13 * sin(a * 2 + wry) + 0.07 * sin(a * 3 + 2 * wry)), x = cos(a), y = sin(a), xs = ts * x + us * y, xb = tb * x + ub * y, xh = th * x + uh * y, on = up * (1 + (v > 0.9 ? 0.14 * sin(a * 3 + wry) : 0)); p.s = c.s + xs * w + ns * on; p.b = c.b + xb * w + nb * on; p.h = c.h + xh * w + nh * on; p.u = who + 1 + a / (PI * 2) * ribs; p.v = v; p.much = c.much; p.more = 0; p.open = open; const x0 = ns * (1 - abs(tilt)) + xs * tilt, y0 = nb * (1 - abs(tilt)) + xb * tilt, z0 = nh * (1 - abs(tilt)) + xh * tilt, q0 = hypot(x0, y0, z0); l.add(p, x0 / q0, y0 / q0, z0 / q0, SHELL, c.joint); } return first; };
    const join = (a: number, b: number): void => { for (let k = 0; k < sides; k++) l.two(a + k, a + k + 1, b + k, b + k, a + k + 1, b + k + 1); }, cap = (a: number, up: number, v: number, open: number): void => { p.s = c.s + ns * up; p.b = c.b + nb * up; p.h = c.h + nh * up; p.u = who + 1; p.v = v; p.much = c.much; p.more = 0; p.open = open; const o = l.add(p, ns, nb, nh, SHELL, c.joint); for (let k = 0; k < sides; k++) l.tri(a + k, a + k + 1, o); };
    if (large) { const a = ring(1.06, -0.10 * size, 0.86, 0, 0.55), b = ring(tall > size ? 0.72 : 0.88, tall * 0.42, 0.72, 0.5, 0.9), e = ring(tall > size ? 0.50 : 0.52, tall, 0.30, 1, 1), f = ring(tall > size ? 0.36 : 0.38, tall * 0.80, -0.75, 1.35, 0.35); join(a, b); join(b, e); join(e, f); cap(f, tall * 0.30, 1.9, 0.03); }
    else { const a = ring(1, -0.10 * size, 0.8, 0, 0.6), b = ring(0.45, tall, 0.35, 1, 1); join(a, b); cap(b, tall * 0.7, 1.9, 0.1); }
    if (n % 6 === 0) yield;
  }
}
