// What a guess had wrong is not corrected at once, one would see that as a jerk: it stays as a difference that melts away. For everything that
// flies and that another game moves: friends, and the raiders that are after them.
import type { Flight } from "../flight/flight";

const PLACE = ["x", "y", "z"] as const, SPEED = ["vx", "vy", "vz"] as const, LEANS = ["heading", "pitch", "roll"] as const, RATES = ["headingRate", "pitchRate", "rollRate"] as const;
const turned = (a: number): number => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));

export interface Melt {
  /** One saw `was`, and `real` is right. `none`: it is simply somewhere else, and nothing is to melt. */
  from(was: Flight, real: Flight, none?: boolean): void;
  /** On by `dt` (s), `melts` (1/s) as fast. */
  on(dt: number, melts: number): void;
  /** What one sees: what is right, and what is left of the difference. */
  show(real: Flight, f: Flight): void;
}

export function createMelt(): Melt {
  /** The difference with its speed: place, then how it leans. */
  const d = new Float64Array(6), v = new Float64Array(6);
  return {
    from(was, real, none = false) {
      for (let k = 0; k < 3; k++) {
        d[k] = none ? 0 : was[PLACE[k]] - real[PLACE[k]]; v[k] = none ? 0 : was[SPEED[k]] - real[SPEED[k]];
        d[k + 3] = none ? 0 : turned(was[LEANS[k]] - real[LEANS[k]]); v[k + 3] = none ? 0 : was[RATES[k]] - real[RATES[k]];
      }
    },
    on(dt, melts) {
      // (Like a door that closes by itself without swinging through: exactly, whatever the step.)
      const e = Math.exp(-melts * dt);
      for (let k = 0; k < 6; k++) { const q = v[k] + melts * d[k]; d[k] = (d[k] + q * dt) * e; v[k] = (v[k] - melts * q * dt) * e; }
    },
    show(real, f) {
      Object.assign(f, real);
      for (let k = 0; k < 3; k++) { f[PLACE[k]] += d[k]; f[SPEED[k]] += v[k]; f[LEANS[k]] += d[k + 3]; f[RATES[k]] += v[k + 3]; }
    },
  };
}
