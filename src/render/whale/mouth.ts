// The lips of the whale. The lower one lies outside and is as thick as a man; its line sinks behind its chin, where it does not quite close and one sees the baleen, rises along its cheek and falls into the corner; and there the
// cheek goes on in a fold. From the upper one the baleen hangs.
import { HINGE, jawAt, lipAt, MOUTH, rimAt, trunk, wideAt } from "../../world/whale-form";
import { arc, blown, goes, LIP, LOWER, mix, smooth, TRUNK, UPPER, type List } from "./parts";
import type { PerLevel } from "../stage";

/** Points along a lip from corner to corner, and round it. */
export const LIPS: PerLevel = [36, 48, 64, 84, 100], THICK: PerLevel = [4, 5, 6, 7, 8];
const { abs, cos, hypot, max, min, PI, sign, sin } = Math;

export function* lips(l: List, level: number): Generator<undefined, void> {
  const N = LIPS[level], M = THICK[level], r = { b: 0, h: 0 };
  for (const low of [true, false]) {
    const tip = low ? -1.5 : -0.3, line = (t: number): { s: number; b: number; h: number } => { const m = min(1, abs(t)), s = tip + (HINGE + 0.25 - tip) * m ** 1.4, wide = (low ? wideAt(s) : jawAt(max(0, s))) * min(1, m / 0.07) ** 0.6; return { s, b: sign(t) * wide, h: low ? lipAt(s) : rimAt(max(0, s)) }; };
    yield* l.net(N, M, LIP, low ? LOWER : UPPER, (i, j, p) => {
      const t = 2 * i / N - 1, q = line(t), a = line(t - 0.004), c = line(t + 0.004), l0 = hypot(c.s - a.s, c.b - a.b) || 1, os = (c.b - a.b) / l0 * -1, ob = (c.s - a.s) / l0; // (Away from its mouth, level.)
      const s = q.s, ends = smooth(HINGE + 0.3, HINGE - 2.4, s), knots = 0.13 * sin(s * 0.83 + 2.1 * sign(t)) + 0.08 * sin(s * 1.9 + 3 * sign(t)) + 0.05 * sin(s * 4.3 + sign(t)), big = (low ? 0.40 + 0.20 * smooth(3, 14, s) : 0.17 + 0.07 * smooth(3, 14, s)) * (1 + knots) * (0.25 + 0.75 * ends), k = j / M;
      // Round it: from its outside, a little below, over the top to the inside. (The upper one is turned the other way up.)
      // (The lower one is flat outside, and runs down into the skin of its jaw.)
      const w = mix(-1.35, PI * 1.12, k), aside = big * (cos(w) * (low && cos(w) > 0 ? 0.72 : 1) - (low ? 0.60 : 0.72)) - (low && w < 0 ? 0.10 * big * w * w : 0), up = (low ? 1 : -1) * (big * (low ? w < 0 ? 1.75 : 0.74 : 0.92) * sin(w) - big * (low ? 0.30 : 0.1)); p.s = s + os * aside; p.b = q.b + ob * aside; p.h = q.h + up; p.u = arc(max(0, s), sign(t) * MOUTH) + sign(t) * (k - 0.3) * big * 3; p.v = k; p.much = goes(s); p.more = low ? blown(s, MOUTH) : 0; p.open = low ? 1 - 0.55 * smooth(0.62, 1, k) : 0.85 - 0.5 * smooth(0.5, 1, k);
    }, low); yield;
  }
  // The fold of its cheek: from the corner of its mouth backwards and down, until the skin has swallowed it.
  const F = level < 2 ? 10 : 18, K = level < 2 ? 4 : 6;
  for (const side of [1, -1]) yield* l.net(F, K, LIP, TRUNK, (i, j, p) => {
    const t = i / F, k = j / K, s = HINGE - 0.9 + 7.4 * t, a = MOUTH - 0.030 + 0.20 * t ** 1.5 - 0.02 * sin(t * 5), big = 0.50 * smooth(0, 0.14, t) * (1 - t) ** 0.8 + 0.02; trunk(s, a - 0.03, r); const b0 = r.b, h0 = r.h; trunk(s, a + 0.03, r); const tb = r.b - b0, th = r.h - h0, m = hypot(tb, th) || 1; trunk(s, a, r);
    const w = mix(-0.35, PI * 1.05, k), out = big * (0.62 * sin(w) - 0.12), along = big * cos(w), nb = -th / m, nh = tb / m, turn = nb * r.b + nh * r.h < 0 ? -1 : 1; p.s = s; p.b = side * (r.b + turn * nb * out - tb / m * along); p.h = r.h + turn * nh * out - th / m * along; p.u = side * (arc(s, a) - along); p.v = 0.2; p.much = 0; p.more = 0; p.open = 0.95 - 0.4 * (cos(w) < -0.5 ? 1 : 0);
  }, side < 0);
}
