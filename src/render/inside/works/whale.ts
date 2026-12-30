// What works in the belly of the whale: its heart, its breath, the daylight that goes when it dives; the lamp in one's hand; and one's own aircraft, which is wedged in until somebody has held on to it for a while.
import type { Material, PerspectiveCamera } from "three";
import { mix } from "../../../inside/form";
import { ajar, beatAt, BREATHS, dayAt, lampAt, opens, push } from "../../../inside/whale/clock";
import { createLantern } from "../lantern";
import { belly, bellyUniforms } from "../whale.glsl";
import type { Raises } from "../works";

/** So long one holds on until it is free (s); whoever lets go loses some of it again. */
const FREES = 4;
/** How bright one sees in there when it has dived. */
const DARK = 4.6;
export const whaleWorks: Raises = function* (inside, house) {
  // (The dust that belongs to that lamp knows of the shaft of daylight in the other place, and stays there.)
  const hall = inside.part(0)!, lantern = yield* createLantern(hall, house, (k) => inside.part(k), (m, order) => { if ((m.material as Material).name !== "dust") hall.hang(m, order); });
  let freed = 0, since = 0; const eyes = hall.room.eyes as [number, number], bright = eyes[0]; const own = hall.probe; hall.probe = (x, y, z, out, here) => { own(x, y, z, out, here); lantern.shine(x, y, z, out); }; const still = { x: 0, z: -1 };
  return {
    says: "pullIt", get much() { return freed; }, runs: 0,
    step(held, dt) { since += dt; freed = Math.max(0, Math.min(1, freed + (held ? dt : -0.4 * dt) / FREES)); },
    show(t, _over, eye?: PerspectiveCamera) {
      const { breath, since: s } = beatAt(since), { uBeat, uBelly, uOut } = bellyUniforms, open = Math.max(ajar(since), ...BREATHS.map((b) => opens(since - b))), day = dayAt(since, open); uBeat.value.x = breath; uBeat.value.y = s; belly.day = day * (1 + 0.13 * push(s) + 0.05 * breath); /* (Eyes get used to the dark.) */ eyes[0] = mix(DARK, bright, Math.min(1, day * 1.6)); uBelly.value.set(belly.day, since * 0.42, open, 0);
      uOut.value.set(mix(1.0, 0.10, belly.night), mix(0.92, 0.13, belly.night), mix(0.76, 0.19, belly.night)); if (eye) lantern.show(t, eye, lampAt(since), still, 0);
    },
  };
};
