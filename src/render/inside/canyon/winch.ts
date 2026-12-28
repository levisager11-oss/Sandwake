// Draws the basket on its winch and what hangs on its ropes (inside/canyon/winch.ts).
import { Matrix4, Quaternion, Vector3 } from "three";
import { HATCH, HOLE, L3, CLEFT, WINCH } from "../../../inside/canyon/plan";
import { basket, DEEP, drum, HIGH, pulley, rope, rug, RUG, STONES, stones, WHEEL, type Winch } from "../../../inside/canyon/winch";
import type { Shown } from "../part";

export interface WinchShown { show(w: Winch): void }
export function* showWinch(hall: Shown): Generator<boolean, WinchShown> {
  const turns = hall.moving(drum()); yield false; const wheel = hall.moving(pulley()); yield false; const load = hall.moving(basket()); yield false; const weight = hall.moving(stones()); yield false; const ropes = hall.moving(rope(), 4); yield false; const cloth = hall.moving(rug(), 1); yield false;
  const m = new Matrix4(), q = new Quaternion(), one = new Vector3(1, 1, 1), at = new Vector3(), Z = new Vector3(0, 0, 1), Y = new Vector3(0, 1, 0), tilt = new Quaternion(), X = new Vector3(1, 0, 0), pole = L3 + RUG.high + 0.02;
  return {
    show(w) {
      turns.put(m.compose(at.set(WINCH.x, WINCH.y, WINCH.z), q.setFromAxisAngle(Z, -w.turn * 1.0), one), [WINCH.x + 0.4, 1.4, WINCH.z]); wheel.put(m.compose(at.set(WHEEL.x, WHEEL.y, WHEEL.z), q.setFromAxisAngle(Z, -w.turn * 1.1), one), [WHEEL.x, 11, WHEEL.z]);
      // (It turns slowly on its rope as it comes, and leans the way it swings.)
      const long = WHEEL.y - w.high - 1.9, x = HOLE.x + w.sway[0], z = HOLE.z + w.sway[1], y = Math.max(0.9, Math.min(11, w.high + 0.8)); q.setFromAxisAngle(Y, 0.5 + 0.55 * Math.sin((w.high - DEEP) * 0.16)); q.premultiply(tilt.setFromAxisAngle(Z, w.sway[0] / Math.max(long, 2) * -1.5)).premultiply(tilt.setFromAxisAngle(X, w.sway[1] / Math.max(long, 2) * 1.5)); load.put(m.compose(at.set(x, w.high, z), q, one), [HOLE.x, y, HOLE.z]);
      const sinks = (w.high - DEEP) / (HIGH - DEEP), down = STONES.from + (STONES.to - STONES.from) * sinks; weight.put(m.compose(at.set(STONES.x, down, STONES.z), q.setFromAxisAngle(Y, sinks * 2.2), one), [STONES.x, Math.min(11, down), STONES.z]);
      const each = ropes.each!; each.setXYZ(0, x, w.high + 2.08, z); each.setXYZ(1, STONES.x, down - 0.02, STONES.z); const low = L3 + w.drawn * (RUG.high - 0.34); each.setXYZ(2, HATCH.x - 0.62, low, CLEFT.north + 0.20); each.setXYZ(3, HATCH.x + 0.62, low, CLEFT.north + 0.20); each.needsUpdate = true; ropes.put(m.identity(), [HOLE.x, 3, HOLE.z]);
      cloth.each!.setXYZ(0, w.drawn, 0, 99); cloth.each!.needsUpdate = true; cloth.put(m.identity().setPosition(HATCH.x, L3 + 0.02, CLEFT.north + 0.15), [HATCH.x, L3 + 1.4, CLEFT.north + 0.7]); void pole;
    },
  };
}
