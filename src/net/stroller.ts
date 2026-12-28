// A friend on foot as one sees them. What is said ten times a second is where they are, how they walk and look, and what their hands do. Whoever flies is
// flown on from the last word; but whoever walks stops and turns on the spot, and nobody knows beforehand: guessed, they slid back at every stop. So
// they are shown a little late, on the way between two words that are both there already. Nobody sees a third of a second in somebody who walks.
import type { Walker } from "../walk/walker";

/** What the hands do, as `render/pilot` calls it. */
export const DEEDS = ["none", "mend", "flare", "wave", "board", "sit", "lie", "rise", "turn", "hold"] as const;
export type Deed = (typeof DEEDS)[number];
/** Place, speed over the sand, look to the right and up, where in a step, how much they slide; the deed and how far on it is. */
export type OnFoot = [x: number, y: number, z: number, vx: number, vz: number, yaw: number, pitch: number, gait: number, slide: number, deed: number, done: number];
const MOST: readonly (readonly [number, number])[] = [[-250000, 250000], [-500, 20000], [-250000, 250000], [-40, 40], [-40, 40], [-7, 7], [-2, 2], [0, 1e7], [0, 1], [0, DEEDS.length - 1], [0, 1]];

const turned = (a: number): number => a - 2 * Math.PI * Math.round(a / (2 * Math.PI)), fine = (v: number, by: number): number => Math.round(v * by) / by;
export const sayAfoot = (w: Walker, deed: Deed, done: number): OnFoot => [fine(w.x, 100), fine(w.y, 100), fine(w.z, 100), fine(w.vx, 100), fine(w.vz, 100), fine(turned(w.yaw), 1000), fine(w.pitch, 1000), fine(w.gait, 1000), fine(w.slide, 100), DEEDS.indexOf(deed), fine(Math.min(1, Math.max(0, done)), 100)];
export function takeAfoot(told: unknown): OnFoot | null {
  return Array.isArray(told) && told.length === MOST.length && told.every((v, i) => typeof v === "number" && v >= MOST[i][0] && v <= MOST[i][1]) && Number.isInteger(told[9]) ? [...told] as OnFoot : null;
}

export interface Stroller {
  /** Anything has been heard. */
  there: boolean;
  x: number; y: number; z: number; yaw: number; pitch: number; pace: number; gait: number; slide: number; deed: Deed; done: number;
  hear(w: OnFoot, ago: number, now: number): void;
  /** On to the picture shown `now` (ms). `ground`: feet stand on it (not when sitting), if that is where they are: whoever stands on a deck or a stair above it stays up there. */
  step(now: number, ground: ((x: number, z: number) => number) | null): void;
}
/** So much later than the words arrive they are shown (ms): the next word is there by then, even if it is a little late or one is lost. More after a gap, and never more than this in all. */
const SPARE = 130, LATEST = 700;
/** Beyond the last word they go on for so long (s), slower and slower; farther off than this from one word to the next (m), or after such a gap (s), one is simply somewhere else; and what was guessed wrongly melts so fast (1/s). */
const COASTS = 0.35, ELSEWHERE = 9, GAP = 3, MELTS = 6;
/** What is kept: enough for the longest wait. */
const KEPT = 16, SIT = DEEDS.indexOf("sit");

export function createStroller(): Stroller {
  const told: { at: number; w: OnFoot }[] = [];
  let ago0 = 0, sway = 0, lag = 0, shown = 0, dx = 0, dz = 0, dyaw = 0, dgait = 0;
  const at = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, pace: 0, gait: 0, slide: 0 };
  const s: Stroller = {
    there: false, x: 0, y: 0, z: 0, yaw: 0, pitch: 0, pace: 0, gait: 0, slide: 0, deed: "none", done: 0,
    hear(w, ago, now) {
      const then = now - ago, last = told.at(-1); if (last && then <= last.at) return;
      if (!last) { ago0 = ago; sway = 0; } else { ago0 += (ago - ago0) * 0.1; sway = Math.max(sway * 0.97, Math.abs(ago - ago0)); }
      const far = last && (Math.hypot(w[0] - last.w[0], w[2] - last.w[2]) > ELSEWHERE || then - last.at > GAP * 1000);
      // (What is seen now goes on without a jump, also where it was guessed.)
      const had = told.length > 0 && !far; if (had) way(shown - lag); const x = at.x + dx, z = at.z + dz, yaw = at.yaw + dyaw, gait = at.gait + dgait;
      if (far) told.length = 0; told.push({ at: then, w }); if (told.length > KEPT) told.shift();
      if (!had) { dx = dz = dyaw = dgait = 0; if (far || !s.there) lag = wish(); }
      else { way(shown - lag); dx = x - at.x; dz = z - at.z; dyaw = turned(yaw - at.yaw); dgait = gait - at.gait; if (Math.abs(dgait) > 1.5) dgait = 0; }
      if (!s.there || far) { shown = now; way(now - lag); put(null); }
      s.there = true;
    },
    step(now, ground) {
      if (!told.length) return;
      const dt = Math.min(0.2, Math.max(0, now - shown) / 1000), e = Math.exp(-MELTS * dt); shown = now; dx *= e; dz *= e; dyaw *= e; dgait *= e;
      // (Their time runs a twentieth faster or slower until they are as late as they should be.)
      lag += Math.max(-50 * dt, Math.min(50 * dt, wish() - lag));
      way(now - lag); put(ground);
    },
  };
  const wish = (): number => Math.min(LATEST, ago0 + SPARE + sway);
  function put(ground: ((x: number, z: number) => number) | null): void {
    s.x = at.x + dx; s.z = at.z + dz; s.yaw = turned(at.yaw + dyaw); s.gait = at.gait + dgait; s.pitch = at.pitch; s.pace = at.pace; s.slide = at.slide;
    s.y = ground && Math.abs(ground(at.x, at.z) - at.y) < 0.5 ? ground(s.x, s.z) : at.y;
  }
  /** Where they were at that moment: writes `at`, the deed and how far on it was. */
  function way(t: number): void {
    let k = told.length - 1; while (k > 0 && told[k].at > t) k--;
    const a = told[k], b = told[k + 1], w = a.w; s.deed = DEEDS[w[9]]; s.done = w[10];
    if (!b || t <= a.at) {
      // Nothing more is known: on for a moment, and to a stand.
      const past = Math.max(0, (t - a.at) / 1000), on = Math.min(past, COASTS), go = on - on * on / (2 * COASTS), left = 1 - on / COASTS, was = told[k - 1];
      const beat = was && w[7] >= was.w[7] ? Math.min(9, (w[7] - was.w[7]) * 1000 / Math.max(20, a.at - was.at)) : 0;
      at.x = w[0] + w[3] * go; at.y = w[1]; at.z = w[2] + w[4] * go; at.yaw = w[5]; at.pitch = w[6]; at.pace = Math.hypot(w[3], w[4]) * left; at.gait = w[7] + beat * go; at.slide = w[8]; return;
    }
    // (Whoever sits down or gets up is on their feet until then, and at once on the seat: nobody slides there. How the body gets from the one to the other render/pilot knows.)
    if ((w[9] === SIT) !== (b.w[9] === SIT)) { at.x = w[0]; at.y = w[1]; at.z = w[2]; at.yaw = w[5]; at.pitch = w[6]; at.pace = 0; at.gait = w[7]; at.slide = 0; return; }
    const v = b.w, long = (b.at - a.at) / 1000, u = (t - a.at) / (b.at - a.at), q = u * u * (3 - 2 * u);
    // A curve that leaves the one word and reaches the other as fast as they went there.
    const h1 = (u * u * u - 2 * u * u + u) * long, h2 = (u * u * u - u * u) * long;
    at.x = w[0] + (v[0] - w[0]) * q + w[3] * h1 + v[3] * h2; at.z = w[2] + (v[2] - w[2]) * q + w[4] * h1 + v[4] * h2; at.y = w[1] + (v[1] - w[1]) * u;
    // (How fast they were turning at either word is seen from the words before and after.)
    const rate = (n: number): number => { const p = told[Math.max(0, n - 1)], r = told[Math.min(told.length - 1, n + 1)]; return r.at > p.at ? turned(r.w[5] - p.w[5]) * 1000 / (r.at - p.at) : 0; };
    at.yaw = turned(w[5] + turned(v[5] - w[5]) * q + rate(k) * h1 + rate(k + 1) * h2);
    at.pitch = w[6] + (v[6] - w[6]) * u; at.slide = w[8] + (v[8] - w[8]) * u; at.gait = v[7] < w[7] || v[7] - w[7] > 9 ? v[7] : w[7] + (v[7] - w[7]) * u;
    const pa = Math.hypot(w[3], w[4]), pb = Math.hypot(v[3], v[4]); at.pace = pa + (pb - pa) * u; if (v[9] === w[9]) s.done = w[10] + (v[10] - w[10]) * u;
  }
  return s;
}
