// Whom raiders are after when several fly together. The keeper's game goes through this a few times a second, and what comes out is told to
// all: the game of whoever is hunted moves the raider from then on.
import type { Flight } from "../flight/flight";
import type { Near } from "../world/rocks";
import { noticed, type Hunter } from "./hunt";
import type { Mood } from "./raiders";

/** Somebody a raider could be after. */
export interface Quarry {
  who: string;
  /** How well it sees them, 0 (not at all) to 1 (right before its eyes); and how far off they are (m). */
  sees: number; far: number;
  /** Has come down somewhere, whole: whoever is after them still looks for them for a while, but nobody comes for them. */
  low?: boolean;
  /** The other raider is after them already. */
  taken?: boolean;
}

/** So near a haven nobody is hunted any more (m). */
export const HOME = 960;
/** It is only drawn off by somebody whom it sees so much better, and for so long (s): longer if it still sees the one it has. And whoever it has just turned to it stays with for a while, as long as it sees them (s). */
const BETTER = 1.4, DRAWN = 1.3, BLIND = 0.9, STAYS = 7;
/** Two of them rather hunt two friends than one. */
const SHARED = 0.65;
/** A raider that has not noticed anybody is moved by the game of whoever is nearest: only somebody so much nearer takes it over (m). */
const NEARER = 300;

/** How well a raider sees somebody. High over open sand from far off, but above all whoever is close; low between the dunes or beside a wall hardly anybody. `inside`: how deep they are in the storm. */
export function sight(h: Hunter, f: Flight, inside: number): number {
  const e = h.f, far = Math.hypot(f.x - e.x, f.y - e.y, f.z - e.z);
  if (far > 2800 || inside > 0.12 && far > 90) return 0;
  h.eyes.follow(e.x, e.z);
  const range = noticed(f, h.eyes.nearest(f.x, f.y, f.z, near).d);
  if (far >= range || !h.eyes.free(e.x, e.y, e.z, f.x, f.y + 1, f.z)) return 0;
  return Math.max(0.01, (1 - far / range) * (0.35 + 0.65 / (1 + (far / 220) ** 2)));
}
const near: Near = { d: 0, nx: 0, ny: 0, nz: 0, rock: null };

/**
 * Whom it is after from now on; "": nobody, and it turns away (or goes on circling, if it has not noticed anybody yet). `was`: whom it has been
 * after, `all`: whom it could be after, `pull`: for how long already each of them has drawn it more than that one, and at "" for how long it still stays (s, kept from one time to the next).
 */
export function whom(was: string, mood: Mood, all: readonly Quarry[], pull: Map<string, number>, dt: number): string {
  const mine = all.find((q) => q.who === was);
  // Whoever has shaken it off, or brought it down, has it until it is gone.
  if (mood === "leaves" || mood === "falls") return mine ? was : "";
  const worth = (q: Quarry): number => q.sees * (q.taken ? SHARED : 1);
  let best: Quarry | null = null;
  for (const q of all) if (q !== mine && !q.low && q.sees > 0 && (!best || worth(q) > worth(best))) best = q;
  if (mood === "circles") {
    if (best && (!mine || mine.low || worth(best) > BETTER * worth(mine))) return best.who;
    if (mine && !mine.low && (mine.sees > 0 || !all.some((q) => !q.low && q.far < mine.far - NEARER))) return was;
    return all.reduce<Quarry | null>((a, q) => q.low || a && a.far <= q.far ? a : q, null)?.who ?? "";
  }
  const turn = (who: string): string => { pull.clear(); pull.set("", STAYS); return who; };
  if (!mine) return turn(best?.who ?? "");
  // A shot is not broken off for somebody else.
  if (mood === "aims") return was;
  const stays = Math.max(0, (pull.get("") ?? 0) - dt); pull.set("", stays);
  for (const q of all) pull.set(q.who, q === best && worth(q) > BETTER * worth(mine) + 0.02 ? (pull.get(q.who) ?? 0) + dt : 0);
  return best && (mine.sees > 0 ? stays <= 0 && pull.get(best.who)! >= DRAWN : pull.get(best.who)! >= BLIND) ? turn(best.who) : was;
}
