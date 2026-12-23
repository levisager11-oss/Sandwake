// Lightning inside the wall: no bolt, only sand that lights up from within, softly, and goes dark
// again. Never more often than every three seconds, never sudden, never bright: some people cannot
// bear flashing light.
import { rand2 } from "../../world/noise";

/** Time is cut into pieces of this length (s); each holds one flash at most, always in its first part. */
export const PIECE = 7;
/** A flash begins this late in its piece at the latest, so that two are always more than three seconds apart. */
export const LATEST = 3.4;
const RISE = 0.22, FALL = 0.55;

export interface Flash { /** 0 to 1. */ strong: number; /** Place: share of the wall's width near the eye (-1 to 1), and of its height. */ aside: number; high: number }

export function lightning(t: number, out: Flash): Flash {
  const i = Math.floor(t / PIECE), u = t - i * PIECE - LATEST * rand2(i, 1, 401);
  out.aside = rand2(i, 2, 402) * 2 - 1; out.high = 0.18 + 0.5 * rand2(i, 3, 403);
  const rise = Math.min(1, Math.max(0, u / RISE)), most = rand2(i, 4, 404) < 0.8 ? 0.55 + 0.45 * rand2(i, 5, 405) : 0;
  out.strong = u <= 0 ? 0 : most * rise * rise * (3 - 2 * rise) * Math.exp(-Math.max(0, u - RISE) / FALL);
  if (out.strong < 0.004) out.strong = 0;
  return out;
}
