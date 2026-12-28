// What works in the hanging village: the winch with the great basket. Turned, it brings the basket up out of the canyon, past the galleries, up to the roof; and what hangs against it first pulls loose a long cloth, that falls open where one looks, and then draws up the old hanging before the cave, high over everything. Round the house lies the canyon itself, and on the loom stand its threads: both are drawn from here, too. While a storm passes over, sand trickles through the crack in the roof.
import { BANNER, CLEFT, front, HATCH, HOLE, L3, WINCH } from "../../../inside/canyon/plan";
import { DEEP, HIGH, newWinch, turnWinch } from "../../../inside/canyon/winch";
import { showOutside } from "../canyon/outside";
import { showWarp } from "../canyon/warp";
import { showWinch } from "../canyon/winch";
import { showTrickles } from "../trickle";
import type { Raises } from "../works";

/** Where sand comes down through the crack in the roof while a storm passes over it: before the loom, not on whoever sits there. */
const SAND = [[-2.7, 15.7, -3.05], [-0.4, 15.9, -2.85], [0.9, 15.9, -3.10], [2.5, 15.6, -2.95]] as const;

const BANNER_AT = front(BANNER.s, 0, BANNER.o);

export const canyonWorks: Raises = function* (inside, house) {
  const hall = inside.part(0)!; showOutside(hall); yield false; const warp = showWarp(hall); yield false; const making = showWinch(hall); let shown; for (;;) { const s = making.next(); if (s.done) { shown = s.value; break; } yield s.value; } const trickle = showTrickles(hall, SAND), winch = newWinch(); let drawn = 0;
  return {
    says: "turnIt", get much() { return Math.min(1, (winch.high - DEEP) / (HIGH - 0.03 - DEEP)); }, get runs() { return Math.min(1, winch.speed / 1.4); },
    step(held, dt, hears) {
      const what = turnWinch(winch, held, dt); house.opened = winch.drawn;
      if (what === "click") hears("wood", WINCH.x, WINCH.y, WINCH.z, 0.22); else if (what === "passes") hears("wood", HOLE.x, 0.3, HOLE.z, 0.7); else if (what === "loose") hears("pour", BANNER_AT[0], BANNER.top, BANNER_AT[2], 0.5); else if (what === "open") { hears("wood", BANNER_AT[0], BANNER.foot, BANNER_AT[2], 1); hears("wood", BANNER_AT[0], BANNER.top, BANNER_AT[2], 0.5); } else if (what === "up") hears("stone", HOLE.x, HIGH, HOLE.z, 0.9);
      if (drawn < 0.5 && winch.drawn >= 0.5) hears("wood", HATCH.x, L3 + 2.4, CLEFT.north, 0.9); drawn = winch.drawn;
    },
    show(_, over) { warp.show(); shown.show(winch); trickle.show(over); },
  };
};
