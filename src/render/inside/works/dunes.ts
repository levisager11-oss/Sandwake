// What works in the haven in the dunes: the bucket wheel over the well, turned by a wheel with handles. It brings up water, and after a while something else. While a storm passes over the roof sand trickles through the holes of the dome.
import { newWheel, turnWheel } from "../../../inside/dunes/wheel";
import { showTrickles } from "../trickle";
import { showWheel } from "../wheel";
import type { Raises } from "../works";

export const dunesWorks: Raises = function* (inside) {
  const hall = inside.part(0)!, making = showWheel(hall); let shown; for (;;) { const s = making.next(); if (s.done) { shown = s.value; break; } yield s.value; } const trickle = showTrickles(hall, undefined, [0.72, 0.62, 0.49], undefined, true), wheel = newWheel();
  return {
    says: "turnIt", get much() { return wheel.brought ? 1 : Math.min(1, wheel.poured / 11); }, get runs() { return wheel.speed / 0.62; },
    step(held, dt, hears) { const what = turnWheel(wheel, held, dt); if (what) hears(what === "brings" ? "tile" : "pour", 0, 1.2, -3.6, what === "brings" ? 1 : 0.7); },
    show(t, over) { trickle.show(over); shown.show(wheel, t); },
  };
};
