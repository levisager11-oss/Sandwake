import type { Raises } from "../works";
import { showOutside } from "../canyon/outside";
import { showWarp } from "../canyon/warp";
export const canyonWorks: Raises = function* (inside) {
  const hall = inside.part(0)!; showOutside(hall); yield false; const warp = showWarp(hall); yield false;
  return { says: "turnIt", much: 0, runs: 0, step() {}, show() { warp.show(); } };
};
