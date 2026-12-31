// The eye of the whale: small for what it sits in, dark as a well, and wet. The ball turns after whoever stands before it; heavy lids lie on it, slide over it when it blinks, and cover a third of it even when it is awake;
// and round them the skin has fallen into folds that all run together at the two corners. Metres: `x` from its middle towards the tail, `y` up, and out of the head.
import { deepAt, EYE, topAt, trunk } from "../../world/whale-form";
import { arc, clamp, EYES, LID, mix, smooth, TRUNK, type List, type Point } from "./parts";
import type { PerLevel } from "../stage";

/** The ball: how large it is, and how far it stands out of the skin. The opening between the lids: half as long as this, so far up and down from the line between its corners, and that line climbs towards the tail. Shut, the lids meet that far below it: the upper one does most of the way. */
export const BALL = { r: 0.92, out: 0.40 }, LIDS = { half: 0.84, up: 0.335, down: 0.285, climbs: 0.09, meet: 0.17 };
/** Rows of the folds outwards, and points round the eye. */
export const FOLDS: PerLevel = [12, 16, 20, 26, 30], ROUND_EYE: PerLevel = [28, 36, 44, 56, 64];
const { abs, cos, exp, hypot, log, max, PI, sin, sqrt } = Math, bell = (x: number): number => exp(-x * x);

const bow = (x: number, k: number): number => max(0, 1 - (x / LIDS.half) ** 2) ** k;
const upperLid = (x: number): number => LIDS.up * bow(x, 0.8) + LIDS.climbs * x, lowerLid = (x: number): number => -LIDS.down * bow(x, 0.9) + LIDS.climbs * x, shut = (x: number): number => -LIDS.meet * bow(x, 1) + LIDS.climbs * x;

/** Both of them. */
export function* eyes(l: List, level: number): Generator<undefined, void> {
  const M = FOLDS[level], N = ROUND_EYE[level], r = { b: 0, h: 0 }, { r: R, out } = BALL;
  // How far aside the skin of the head lies there, and how far round it: looked up in a little table, for that takes some searching.
  const W = 5.6, H = 4.4, across = 18, down = 14, lies = new Float64Array((across + 1) * (down + 1) * 2);
  for (let j = 0; j <= down; j++) for (let i = 0; i <= across; i++) { const s = EYE.s + W * (i / across - 0.5), h = clamp(EYE.h + H * (j / down - 0.5), -deepAt(s) * 0.98, topAt(s) * 0.98); let lo = 0, hi = PI; for (let n = 0; n < 22; n++) { const mid = (lo + hi) / 2; trunk(s, mid, r); if (r.h > h) lo = mid; else hi = mid; } trunk(s, lo, r); const k = (j * (across + 1) + i) * 2; lies[k] = r.b; lies[k + 1] = lo; } yield;
  const look = (x: number, y: number, what: 0 | 1): number => { const u = clamp((x / W + 0.5) * across, 0, across - 1e-6), v = clamp((y / H + 0.5) * down, 0, down - 1e-6), i = Math.floor(u), j = Math.floor(v), at = (a: number, b: number): number => lies[((j + b) * (across + 1) + i + a) * 2 + what]; return mix(mix(at(0, 0), at(1, 0), u - i), mix(at(0, 1), at(1, 1), u - i), v - j); };
  const middle = look(0, 0, 0), before = (x: number, y: number): number => { const q = R * R - x * x - y * y; return q > 0 ? sqrt(q) - R + out : out - R - 1; };
  for (const side of [1, -1]) {
    const put = (p: Point, x: number, y: number, z: number, onSkin: number): void => { p.s = EYE.s + x; p.h = EYE.h + y; p.b = side * (mix(middle, look(x, y, 0), onSkin) + z); };
    yield* l.net(level < 2 ? 7 : 10, level < 2 ? 20 : 30, EYES, TRUNK, (i, j, p) => { const t = i / (level < 2 ? 7 : 10) * 1.28, a = j / (level < 2 ? 20 : 30) * PI * 2, q = R * sin(t); put(p, q * cos(a), q * sin(a), R * cos(t) - R + out, 0); p.u = sin(t) * cos(a); p.v = sin(t) * sin(a); p.much = 0; p.more = side > 0 ? 1 : 0; p.open = 0.95; }, side > 0);
    yield* l.net(M, N, LID, TRUNK, (i, j, p) => {
      const a = j / N * PI * 2, c = cos(a), e = sin(a), mx = LIDS.half * c, my = e >= 0 ? upperLid(mx) : lowerLid(mx), ox = 2.55 * c - 0.1, oy = (e > 0 ? 1.95 : 1.5) * e + 0.12, l0 = hypot(ox - mx, oy - my);
      // First the wall of the lid, that lies on the ball; then its edge, as thick as an arm; then the folds.
      const t = i < 1 ? -0.022 * (1 - i) : i < 2 ? 0.02 * (i - 1) : 0.02 + 0.98 * ((i - 2) / (M - 2)) ** 1.5, x = mx + (ox - mx) * t, y = my + (oy - my) * t, d = l0 * max(0, t), ball = before(x, y);
      const mound = 0.40 * exp(-(((x - 0.05) / 1.6) ** 2) - ((y - 0.08) / 1.15) ** 2) + 0.12 * exp(-((x / 2.3) ** 2) - ((y - 0.6) / 1.2) ** 2), thick = 0.085, z0 = 0.07 * log(exp((ball + thick) / 0.07) + exp(mound / 0.07));
      const upper = smooth(-0.12, 0.30, e), under = smooth(0.12, -0.30, e), near = 0.34 + 0.66 * abs(e) ** 0.75, wave = 0.045 * sin(3 * a + 0.7) + 0.03 * sin(7 * a + 2) + 0.018 * sin(13 * a + 1); let z = 0, deep = 0;
      const crease = (at: number, much: number, wide: number, share: number): void => { const q = (d - (at + wave * (0.5 + at)) * near) / wide, g = bell(q) * share * smooth(0.02, 0.10, d); z -= much * g; z += much * 0.42 * bell((abs(q) - 1.9) / 0.8) * share; deep += g * min_(1, much / 0.08); };
      crease(0.20, 0.110, 0.062, upper); crease(0.52, 0.105, 0.080, upper); crease(0.92, 0.075, 0.100, upper); crease(1.36, 0.050, 0.110, upper * (0.6 + 0.4 * sin(2.3 * a)));
      crease(0.18, 0.072, 0.058, under); crease(0.45, 0.084, 0.078, under); crease(0.82, 0.050, 0.100, under * (0.65 + 0.35 * cos(1.7 * a)));
      // (The first fold above hangs over the lid, and below there is a bag.)
      z += 0.085 * upper * bell((d - 0.35 * near) / 0.11) + 0.070 * under * bell((d - 0.30 * near) / 0.10);
      // At both corners small ones run out like the feet of a crow.
      const rear = a > PI ? a - 2 * PI : a, front = a - PI, feet = bell(rear / 0.62) * max(0, cos(rear * 19 + 2.2 * sin(d * 2.6))) ** 5 + 0.8 * bell(front / 0.5) * max(0, cos(front * 21 + 1.8 * sin(d * 3.1))) ** 5, f = feet * smooth(0.08, 0.35, d) * smooth(1.9, 0.9, d); z -= 0.062 * f; deep += 0.8 * f;
      /* (No fold is so deep that the skull shows in it.) */ { const deepest = 0.60 * max(z0, 0.02); if (z < 0) z = -deepest * (1 - exp(z / deepest)); } z = (z + z0) * smooth(1.0, 0.45, t) - 0.07 * smooth(0.80, 1, t); if (i < 1) z = mix(ball - 0.05, z, i); const w = d > 0 ? bell(d / 0.36) : 1;
      put(p, x, y, z, smooth(0.05, 0.6, t)); /* (Never lower than the skin of the head, or that would look through.) */ const least = look(x, y, 0) + 0.045 * (1 - smooth(0.78, 1, t)) - 0.09 * smooth(0.86, 1, t); if (i >= 2 && side * p.b < least) p.b = side * least; p.u = arc(p.s, side * look(x, y, 1)); /* (How far it slides when the lids shut.) */ p.v = (my - shut(mx)) * w; p.much = i < 1 ? 0 : smooth(0.0, 0.16, d); p.more = clamp(deep, 0, 1); p.open = clamp((i < 1 ? 0.25 + 0.4 * i : 0.95) - 0.5 * clamp(deep, 0, 1), 0, 1);
    }, side > 0); yield;
  }
}
const min_ = Math.min;

const f = (v: number): string => v.toFixed(4);
/** For the points: a lid slides along its ball. */
export const LID_GLSL = /* glsl */`
void slides(inout vec3 p, float far, float open) { float y = p.z - ${f(EYE.h)}, to = y - (1.0 - open) * far; p.y += sign(p.y) * ((y * y - to * to) / ${f(2 * BALL.r)} + 0.07 * (1.0 - open)) * smoothstep(0.02, 0.30, abs(far)); p.z += to - y; }
`;
/** For the look: where the two lids are at x (in the ball's own size), and how the ball looks there. */
export const EYE_GLSL = /* glsl */`
vec2 lidsAt(float x, float open) { float q = max(1.0 - x * x * ${f((BALL.r / LIDS.half) ** 2)}, 0.0), c = ${f(LIDS.climbs)} * x, m = -${f(LIDS.meet / BALL.r)} * q + c; return vec2(mix(m, ${f(LIDS.up / BALL.r)} * pow(q, 0.8) + c, open), mix(m, -${f(LIDS.down / BALL.r)} * pow(q, 0.9) + c, open)); }
`;
