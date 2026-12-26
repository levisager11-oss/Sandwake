// Who is in the air together: says ten times a second where one's own aircraft is, hears the others, and keeps a friend for each.
import type { World } from "../core/types";
import { createClock, type Clock } from "./clock";
import { createFriend, type Friend } from "./friend";
import type { Line } from "./line";
import { foreign, take, type Word } from "./word";

/** Seats beside one's own; a word every so often (ms), and while nobody is there (ms); and whoever has been silent for longer than this (s) is gone. */
export const SEATS = 3, EVERY = 100, ALONE = 2000, SILENT = 60;
/** After so long a silence one's seat goes to somebody who wants it (ms). */
const GIVES = 8000;

export interface Numbers {
  /** How old words are when they arrive, and there and back (ms). */
  delay: number; loop: number;
  /** By how much their age varies (ms), the share that never came, how many come in a second, and how far off the guesses are (m). */
  sway: number; lost: number; heard: number; off: number;
}
export interface Group {
  readonly friends: ReadonlyMap<string, Friend>;
  /** Once a picture, at `now` by one's own clock (ms). */
  step(now: number): void;
  readonly numbers: Numbers;
  /** Says goodbye: the others need not wait for one. */
  bye(): void;
  /** Somebody is there whose game has another version. */
  readonly strange: boolean;
  close(): void;
}

interface Known { friend: Friend; clock: Clock; /** Their clock in their last word, and when that came. */ said: number; came: number; n: number }

/** `mine`: one's own word. `clock`: one's own time (ms), the same that `step` is called with. */
export function createGroup(line: Line, o: { mine(n: number, now: number): Word; world: World; clock?(): number; /** Every word that counts, and how old it is (ms). */ heard?(from: string, w: Word, ago: number, now: number): void }): Group {
  const known = new Map<string, Known>(), friends = new Map<string, Friend>(), left = new Map<string, number>(), clock = o.clock ?? (() => performance.now()), numbers: Numbers = { delay: 0, loop: 0, sway: 0, lost: 0, heard: 0, off: 0 };
  // (Whoever comes back with the same name counts on from where they were at least: what is lower is taken for old.)
  let n = Math.floor(Date.now() / 50), next = -Infinity, closed = false, strange = false, count = 0, since = clock();
  const drop = (who: string): void => { known.delete(who); friends.delete(who); };
  // (A line that is cut is often there again in a moment: that is only silence. Whoever really goes says goodbye.)
  line.gone((who, sure) => { if (sure) drop(who); });
  line.hear((from, what) => {
    const w = closed || from === line.me ? null : take(what), now = clock();
    if (!w) { if (!closed && from !== line.me && foreign(what)) strange = true; return; }
    // (A word that was said before somebody left may arrive after it.)
    if (w.b) { left.set(from, Math.max(w.n, left.get(from) ?? 0)); drop(from); return; }
    if (w.n <= (left.get(from) ?? -1)) return;
    let k = known.get(from);
    if (!k) {
      // (Whoever comes back with a new page takes the place of whoever has been silent the longest.)
      if (known.size >= SEATS) { const [quiet, q] = [...known].reduce((a, b) => b[1].came < a[1].came ? b : a); if (now - q.came < GIVES) return; drop(quiet); }
      known.set(from, k = { friend: createFriend(o.world), clock: createClock(), said: w.c, came: now, n: w.n - 1 }); friends.set(from, k.friend);
      next = Math.min(next, now); // (they are answered at once)
    }
    if (w.n <= k.n) return;
    const echo = w.e && Object.hasOwn(w.e, line.me) ? w.e[line.me] : undefined;
    k.clock.heard(w.c, echo, now);
    const ago = k.clock.ago(w.c, now), more = numbers.delay ? 0.05 : 1;
    numbers.delay += (ago - numbers.delay) * more; numbers.sway += (Math.abs(ago - numbers.delay) - numbers.sway) * 0.05; numbers.loop = k.clock.loop;
    // (Whoever was away for a while has not lost what was said meanwhile.)
    const gap = Math.min(20, w.n - k.n - 1); for (let i = 0; i < gap; i++) numbers.lost += (1 - numbers.lost) * 0.01; numbers.lost *= 0.99;
    Object.assign(k, { said: w.c, came: now, n: w.n }); count++;
    k.friend.hear(w, ago, now); o.heard?.(from, w, ago, now);
    if (!k.friend.jumped) numbers.off += (Math.min(9, k.friend.off) - numbers.off) * 0.05;
  });
  const it: Group = {
    bye() { if (!closed && line.me && known.size) for (let i = 0; i < 2; i++) line.say({ ...o.mine(++n, clock()), b: 1 }); },
    friends, numbers, get strange() { return strange; },
    step(now) {
      if (closed) return;
      if (now >= next) {
        // (On time also when pictures do not come at just the right moments, but nothing is made up for.)
        next = !known.size ? now + ALONE : now - next < EVERY ? next + EVERY : now + EVERY;
        const w = o.mine(++n, now);
        if (known.size) w.e = Object.fromEntries([...known].map(([who, k]) => [who, [k.said, Math.max(0, Math.round(now - k.came))]]));
        line.say(w);
      }
      if (now - since > 1000) { numbers.heard += (count * 1000 / (now - since) - numbers.heard) * (numbers.heard ? 0.3 : 1); count = 0; since = now; }
      for (const [who, { friend }] of known) { friend.step(now); if (friend.silent > SILENT) drop(who); }
    },
    close() { if (closed) return; it.bye(); closed = true; known.clear(); friends.clear(); line.close(); },
  };
  return it;
}
