// Where the still water of the salt has been stirred: rings run out from there, a few at a time. And the place where its crust has broken.
//
// There are two kinds. What presses the air down on the water, or falls into it with an aircraft's weight, sends out a slow round swell, metres wide. A foot makes small ones, a hand
// wide, and they go no faster than water goes that is a finger deep: by that one sees how shallow it is.
import { saltUniforms, WAKES } from "./salt.glsl";

/** Seconds until a ring has died away, a wide one and a small one. */
const LASTS = 3.2, FADES = 3.6;
/** How fast they run (m/s), and how large they are to begin with (m). */
const SWIFT = 2.6, SLOW = 0.56, FROM = 0.8, FOOT = 0.09;
export interface Stirs {
  /** Something touches the water at a world place, or presses the air down on it: 0 to 1, more for a splash. */
  stir(x: number, z: number, much: number): void;
  /** Something small touches it, a foot or what a foot has thrown up: 0 to 1, and only in `later` seconds. `times`: so many times as wide as from a foot (1 to 4). */
  tread(x: number, z: number, much: number, later?: number, times?: number): void;
  /** The crust has given way there, `wide` metres round; null: nowhere near. */
  breaks(at: { x: number; z: number; wide: number } | null): void;
  update(origin: { x: number; z: number }, dt: number): void;
}
export function createStirs(): Stirs {
  const all = Array.from({ length: WAKES }, () => ({ x: 0, z: 0, age: 9, much: 0, small: 0 })), out = saltUniforms.uStirred.value;
  let hole: { x: number; z: number; wide: number } | null = null;
  type Ring = (typeof all)[number];
  /** What is left of one. */
  const left = (o: Ring): number => o.much * Math.max(0, 1 - Math.max(0, o.age) / (o.small ? FADES : LASTS));
  const begin = (x: number, z: number, much: number, small: number, later: number): void => {
    // (The one takes its place of which there is least left: nobody sees that one go.)
    let o = all[0]; for (const q of all) if (left(q) * (q.small ? 1 : 2) < left(o) * (o.small ? 1 : 2)) o = q;
    o.x = x; o.z = z; o.age = -later; o.much = much; o.small = small;
  };
  return {
    stir(x, z, much) { begin(x, z, much, 0, 0); },
    tread(x, z, much, later = 0, times = 1) { begin(x, z, Math.min(3.9, much), times, later); },
    breaks(at) { hole = at; },
    update(origin, dt) {
      // Those that are still there lie in front, so that the water need not ask for more of them than there are; and beyond a circle round them all it asks for none.
      let n = 0, mx = 0, mz = 0, far = 0;
      for (const o of all) {
        o.age += dt;
        const much = left(o); if (much <= 0) o.much = 0;
        if (much <= 0 || o.age < 0) continue;
        const r = o.small ? FOOT * o.small + SLOW * o.age : FROM + SWIFT * o.age;
        out[n * 4] = o.x - origin.x; out[n * 4 + 1] = o.z - origin.z; out[n * 4 + 2] = r; out[n * 4 + 3] = o.small ? 4 - 4 * o.small - much : much / (1 + 0.8 * o.age);
        mx += out[n * 4]; mz += out[n * 4 + 1]; n++;
      }
      if (n) { mx /= n; mz /= n; }
      for (let i = 0; i < n; i++) far = Math.max(far, Math.hypot(out[i * 4] - mx, out[i * 4 + 1] - mz) + out[i * 4 + 2] + (out[i * 4 + 3] < 0 ? 1 : 9));
      saltUniforms.uStirring.value = [mx, mz, far, n];
      saltUniforms.uBroken.value = hole ? [hole.x - origin.x, hole.z - origin.z, hole.wide, 1] : [0, 0, 1, 0];
    },
  };
}
