// How a shepherd carries a kid: taken out of its basket with both hands under it, lifted before the breast, up over the head, and laid across the shoulders behind the neck; its four legs are brought together
// on the breast, and there the hands hold them. Its head hangs beside the ear of whoever carries it. Numbers only. Whoever carries it stands at `root` (x to their right, y up, z behind them), and `breast`
// is where their breast is now, told for places as they were while they stood straight.
import { frame, type Frame } from "../craft/frame";
import { clamp, mix, smooth } from "./form";
import { along, melt, spotOn, type Held, type P3 } from "./pose";

export interface Carried { readonly middle: Frame; size: number; hangs: number; across: number; readonly by: Held; /** Where the right and the left hand are, in the scene. */ readonly hands: readonly [number[], number[]] }
export interface Way {
  /** How far it is out of the basket, 0 to 1 on their shoulders. */ u: number;
  /** Its head hangs on this side of them: 1 the right one. The hand of the other side is free. */ side: 1 | -1;
  /** Where it lies in the basket, and how large it is there. */ from: Frame; size: number;
  /** How far it sleeps; what it looks at (aside from straight ahead, and up). */ sleeps: number; looks: readonly [number, number];
  /** The free hand strokes its neck, or is lifted: how much, and how far on. The other one then holds all four legs. */ strokes: number; on: number; waves: number; neck: P3; t: number;
}
/** Where they have it on the way up: how far on, the height of its middle, how far behind them, and how far its back leans to theirs. */
const KEYS = [[0.32, 1.16, -0.43, 0], [0.60, 1.99, -0.13, 0.10], [0.80, 1.86, 0.25, 0.75], [1, 1.550, 0.212, 0.90]] as const;
/** On their breast, where the legs are held: how high, and how far before them. */
const FEET = [1.240, -0.262] as const;
/** On somebody's shoulders it is so large, whatever aircraft has brought it. */
const LARGE = 1.12;
/** Along the neck, as it is sewn, and before it. */
const NECKS: readonly [P3, P3] = [[0, 0.9161, 0.4008], [0, -0.4008, 0.9161]];

export function newCarried(): Carried { return { middle: frame(), size: 1, hangs: 0, across: 0, by: { feet: [[0, 0, 0], [0, 0, 0]], knees: [0, 0, 0], tight: 0, neck: frame(), head: frame(), much: 0 }, hands: [[0, 0, 0], [0, 0, 0]] }; }

const key: Frame[] = [frame(), frame(), frame(), frame(), frame()], turned = frame(), p = [0, 0, 0], q = [0, 0, 0];
/** What is told for them, in the scene. */
const out = (f: Frame, v: P3): P3 => [f[0] * v[0] + f[3] * v[1] + f[6] * v[2], f[1] * v[0] + f[4] * v[1] + f[7] * v[2], f[2] * v[0] + f[5] * v[1] + f[8] * v[2]];

export function carry(o: Carried, w: Way, root: Frame, breast: Frame): Carried {
  const { side: h, u } = w; key[0].set(w.from);
  KEYS.forEach(([, y, z, lean], k) => { const f = k < 2 ? root : breast; along(key[k + 1], [0, 0, 1], [0, 1, 0], out(f, [h, 0, 0]), out(f, [0, Math.cos(lean), Math.sin(lean)])); spotOn(f, 0, y, z, 1, p); key[k + 1].set(p, 9); });
  let i = 0; while (i < KEYS.length - 1 && u > KEYS[i][0]) i++; const a = i ? KEYS[i - 1][0] : 0, s = clamp((u - a) / (KEYS[i][0] - a), 0, 1), e = mix(s, smooth(0, 1, s), 0.75); melt(o.middle, key[i], key[i + 1], e);
  // (Straight up out of the basket first, over its rim, and only then to them.)
  if (!i) { const up = Math.sin(Math.PI * Math.min(1, e * 1.1)) * 0.16; o.middle[10] += up; }
  o.size = mix(w.size, LARGE, smooth(0, KEYS[0][0], u)); o.hangs = smooth(0.06, KEYS[0][0], u); o.across = smooth(0.80, 0.99, u);
  const one = Math.max(w.strokes, w.waves), apart = mix(0.062, 0.030, one), by = o.by as { feet: [number[], number[]]; knees: number[]; tight: number; neck: Frame; head: Frame; much: number }; by.tight = smooth(0.74, 0.98, u); by.much = smooth(0.78, 1, u); by.knees = [...out(breast, [0, 0.6, -0.8])];
  spotOn(breast, h * apart, FEET[0], FEET[1], 1, by.feet[0]); spotOn(breast, -h * apart, FEET[0] - 0.012, FEET[1], 1, by.feet[1]);
  // Awake it looks past their cheek, the neck a little up; asleep it hangs down before the shoulder.
  const z = w.sleeps, [yaw, up] = w.looks, n: P3 = [h * mix(0.42, 0.30, z), mix(0.42, -0.42, z), -mix(0.80, 0.86, z)], under: P3 = [0, -1, mix(-0.4, 0.5, z)], c = Math.cos(yaw), t = Math.sin(yaw), ahead: P3 = [mix(h * 0.42 * c + t, h * 0.10, z), mix(-0.12 + up, -0.92, z), -mix(c - h * 0.42 * t, 0.42, z)], crown: P3 = [mix(0, h * 0.35, z), 1, mix(0, -1.2, z)];
  along(by.neck, NECKS[0], NECKS[1], out(breast, n), out(breast, under)); along(by.head, [0, 0, 1], [0, 1, 0], out(breast, ahead), out(breast, crown));
  // --- The hands ---
  const gathers = smooth(0.74, 0.98, u);
  for (const k of [0, 1] as const) {
    const way = k ? -1 : 1, fore = way === h, hand = o.hands[k]; spotOn(o.middle, 0, -0.085, fore ? 0.115 : -0.10, o.size, p); const [ox, oy, oz] = out(root, [way * 0.035, -0.015, 0.05]); p[0] += ox; p[1] += oy; p[2] += oz;
    spotOn(breast, way * (apart + 0.012) * (fore ? 1 - 0.8 * one : 1), FEET[0] - 0.012, FEET[1] - 0.004, 1, q); for (let j = 0; j < 3; j++) hand[j] = mix(p[j], q[j], gathers);
    if (fore || !one) continue;
    // Along its neck from the breast to the ears; and high, to and fro.
    const [nx, ny, nz] = by.neck.subarray(3, 6), along0 = 0.10 - 0.17 * smooth(0, 1, w.on), [ax, ay, az] = out(breast, [-h * 0.045, 0.055, -0.050]); p[0] = w.neck[0] - nx * along0 + ax; p[1] = w.neck[1] - ny * along0 + ay; p[2] = w.neck[2] - nz * along0 + az;
    const swing = 0.30 * Math.sin(w.t * 5.6); spotOn(breast, -h * (0.40 + 0.40 * Math.sin(swing)), 1.90 - 0.10 * Math.abs(swing), -0.14, 1, q); for (let j = 0; j < 3; j++) hand[j] = mix(mix(hand[j], p[j], w.strokes), q[j], w.waves);
  }
  return o;
}
