// When the trader's ship comes, and along which line: that follows from the journey's dice and the leg alone, so that all who fly together meet the same ship at the same place. It crosses their way somewhere in the middle, far from every haven and from high rock.
import { height } from "../world/dunes";
import { havensNear, lookAhead } from "../world/havens";
import { rand2 } from "../world/noise";
import { aloftAt, foresee, HIGH, PACE, type Passage } from "../world/ship-way";

/** On these legs it comes: on every third or fourth, never on the first. */
export function comesOn(seed: number, leg: number): boolean {
  let at = 2 + Math.floor(rand2(seed, 0, 631) * 3); for (let n = 1; at < leg; n++) at += rand2(seed, n, 631) < 0.5 ? 3 : 4; return at === leg;
}
/** So fast one flies towards it, all in all (m/s), and so long it takes to get off the table (s). */
const FLOWN = 40, SETS = 5;
/** How far it stays away from havens (m), over what way from where it crosses; how much higher than usual it may fly there; and how often it tries. */
const AWAY = 1500, ALONG = 3200, HIGHER = 75, TRIES = 9;
/** How bad a line would be: 0 is as it should be. The havens near it have to be known (`lookAhead`). `at`: when it is where it crosses (s, by its own clock). */
function* badness(p: Passage, at: number): Generator<undefined, number> {
  const s = Math.sin(p.way), c = Math.cos(p.way), x0 = p.x + s * PACE * at, z0 = p.z - c * PACE * at; let bad = 0;
  for (const h of havensNear(x0, z0, ALONG + AWAY)) { const dx = h.x - x0, dz = h.z - z0, along = Math.min(ALONG, Math.max(-ALONG, dx * s - dz * c)), off = Math.hypot(dx - s * along, dz + c * along); bad += Math.max(0, AWAY - off) / 300; }
  if (bad > 1.5) return bad; yield* foresee(p, at - 90, at + 150);
  for (const t of [-90, -45, 0, 45, 90, 150]) { const l = PACE * (at + t); bad += Math.max(0, aloftAt(p, at + t) - height(p.x + s * l, p.z - c * l) - HIGH - HIGHER) / 60; yield; }
  return bad;
}
/** The line on which it crosses the way from one place to another. Its clock begins with the leg. Null: nowhere on this way is there room for it. In small steps. */
export function* crossing(seed: number, leg: number, from: { x: number; z: number }, to: { x: number; z: number }): Generator<undefined, Passage | null> {
  const far = Math.hypot(to.x - from.x, to.z - from.z), heading = Math.atan2(to.x - from.x, -(to.z - from.z)), luck = (k: number, n: number): number => rand2(seed + 977 * leg, k * 7 + n, 632);
  while (!lookAhead((from.x + to.x) / 2, (from.z + to.z) / 2, Math.min(9000, far / 2 + 3500), 0.8)) yield;
  let best: Passage | null = null, least = 1.2;
  for (let k = 0; k < TRIES && least > 0; k++) {
    const share = 0.36 + 0.26 * luck(k, 0), way = heading + (luck(k, 1) < 0.5 ? -1 : 1) * (0.75 + 0.55 * luck(k, 2)), at = SETS + share * far / FLOWN, aside = 160 * (luck(k, 3) - 0.5), x = from.x + Math.sin(heading) * share * far + Math.cos(heading) * aside, z = from.z - Math.cos(heading) * share * far + Math.sin(heading) * aside;
    const p: Passage = { seed: (seed * 31 + leg) % 100000, x: Math.round(x - Math.sin(way) * PACE * at), z: Math.round(z + Math.cos(way) * PACE * at), way: Math.round(way * 1e4) / 1e4 }, bad = yield* badness(p, at); if (bad < least) { least = bad; best = p; }
  }
  return best;
}
/** In free flight it crosses now and then: so many seconds after the one before (or after one has set out) for the `n`-th time. The first time one waits less. */
export const waitsFor = (seed: number, n: number): number => (n ? 480 : 150) + (n ? 420 : 150) * rand2(seed, n, 633);
/** The line on which it comes to somebody who roams: it crosses some way before them, where they will be in a minute and a half, and begins far off in the haze. Its clock begins now. */
export function* roaming(seed: number, n: number, f: { x: number; z: number; heading: number }): Generator<undefined, Passage | null> {
  const luck = (k: number, q: number): number => rand2(seed + 977 * n, k * 7 + q, 634); let best: Passage | null = null, least = 1.2;
  while (!lookAhead(f.x + Math.sin(f.heading) * 3600, f.z - Math.cos(f.heading) * 3600, 7000, 0.8)) yield;
  for (let k = 0; k < TRIES && least > 0; k++) {
    const side = luck(k, 1) < 0.5 ? -1 : 1, off = 0.35 * (luck(k, 0) - 0.5), far = 3600 + 900 * luck(k, 2), at = far / FLOWN, way = f.heading + off + side * (0.8 + 0.5 * luck(k, 3)), x = f.x + Math.sin(f.heading + off) * far, z = f.z - Math.cos(f.heading + off) * far;
    const p: Passage = { seed: (seed * 31 + n) % 100000, x: Math.round(x - Math.sin(way) * PACE * at), z: Math.round(z + Math.cos(way) * PACE * at), way: Math.round(way * 1e4) / 1e4 }, bad = yield* badness(p, at); if (bad < least) { least = bad; best = p; }
  }
  return best;
}
