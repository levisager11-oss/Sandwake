// What all rooms of a haven in the dunes take from the form of rooms, and from the kit of things.
export { between, clamp, mix, smooth, TAU, round, onFloor, through, arch, holed, type Lamp, type Opening, type P3, type Room, type Surface } from "../form";
export { picture } from "../things";
import { LINEN, woven, type maker } from "../things";
/** The back of the cloth in the door to the hall (its front hangs in the hall: hall.ts): a lining of linen, seen from the room behind it. */
export function lining(m: Pick<ReturnType<typeof maker>, "add">): void {
  m.add("door lining", woven(LINEN), 26, 6, (u, v) => { const w = 1 - u; return [-0.95 + 1.9 * u, 0.04 + 2.58 * v, 13.175 + 0.05 * Math.sin(w * 31) * (1 - 0.4 * v) + 0.03 * Math.sin(w * 13 + 2)]; }, (_, u, v) => [1.9 * u, v * 2.6], 1);
}
