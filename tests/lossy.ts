// A net inside the computer that behaves like a bad one: words come late, some never, some twice, and some overtake each other.
import { rand2 } from "../src/world/noise";

export interface Lossy<T> { send(now: number, what: T): void; /** All that arrives until `now`, in the order it comes. */ due(now: number): T[] }
/** `delay` and `jitter` in ms (evenly from less to more), `loss` and `twice` as shares. */
export function createLossy<T>({ delay = 90, jitter = 40, loss = 0.05, twice = 0.02, seed = 1 } = {}): Lossy<T> {
  const post: { at: number; what: string }[] = []; let n = 0;
  return {
    send(now, what) {
      n++; if (rand2(n, 1, seed) < loss) return;
      const text = JSON.stringify(what);
      post.push({ at: now + delay + jitter * (2 * rand2(n, 2, seed) - 1), what: text });
      if (rand2(n, 3, seed) < twice) post.push({ at: now + delay + jitter * (1 + 2 * rand2(n, 4, seed)), what: text });
    },
    due(now) { const out = post.filter((p) => p.at <= now).sort((a, b) => a.at - b.at); for (const p of out) post.splice(post.indexOf(p), 1); return out.map((p) => JSON.parse(p.what) as T); },
  };
}
