// Where the still water of the salt has been stirred: rings run out from there, a few at a time. And the place where its crust has broken.
import { saltUniforms, WAKES } from "./salt.glsl";

/** Seconds until a ring has died away. */
const LASTS = 3.2;
export interface Stirs {
  /** Something touches the water at a world place, or presses the air down on it: 0 to 1, more for a splash. */
  stir(x: number, z: number, much: number): void;
  /** The crust has given way there, `wide` metres round; null: nowhere near. */
  breaks(at: { x: number; z: number; wide: number } | null): void;
  update(origin: { x: number; z: number }, dt: number): void;
}
export function createStirs(): Stirs {
  const all = Array.from({ length: WAKES }, () => ({ x: 0, z: 0, age: LASTS, much: 0 })), out = saltUniforms.uStirred.value;
  let next = 0, hole: { x: number; z: number; wide: number } | null = null;
  return {
    stir(x, z, much) { const o = all[next = (next + 1) % WAKES]; o.x = x; o.z = z; o.age = 0; o.much = much; },
    breaks(at) { hole = at; },
    update(origin, dt) {
      let any = 0;
      all.forEach((o, i) => {
        o.age = Math.min(LASTS, o.age + dt);
        const left = o.much * Math.max(0, 1 - o.age / LASTS); any = Math.max(any, left);
        out[i * 4] = o.x - origin.x; out[i * 4 + 1] = o.z - origin.z; out[i * 4 + 2] = o.age; out[i * 4 + 3] = left;
      });
      saltUniforms.uStirring.value = any;
      saltUniforms.uBroken.value = hole ? [hole.x - origin.x, hole.z - origin.z, hole.wide, 1] : [0, 0, 1, 0];
    },
  };
}
