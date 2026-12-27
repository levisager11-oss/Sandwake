// The doors from the hall into the rooms round it: all of one shape, so that both walls fit together, and open. The curtain of each is drawn aside.
import type { P3, Room } from "../form";

/** Half as wide, how high at its tip, how pointed (as in `arch`, form.ts). */
export const DOOR = { half: 0.85, high: 2.2, tip: 1.05 } as const;
/** Where the curtain hangs once it is drawn aside: its middle to the right of the door as one comes from the hall, half its width, how far from the middle of the hall; and how wide the cloth is when it is spread (m). */
export const CURTAIN = { x: 1.62, half: 0.30, z: 12.33 } as const, CLOTH = 2.3;
/** What the light finds behind such a door (`Room.beyond`): `at` a place across, up, and along the way out of the hall; the sheet stands at `z`, the light comes from just before it. */
export function behind(at: (x: number, y: number, z: number) => P3, z: number, toward: number, much: number): NonNullable<Room["beyond"]>[number] {
  return { sheet: [at(-1.1, -0.1, z), at(1.1, -0.1, z), at(-1.1, 2.6, z), at(1.1, 2.6, z)], glow: { at: at(0, 1.35, z + toward * 0.22), size: 0.35, light: [much, 0.63 * much, 0.33 * much] } };
}
