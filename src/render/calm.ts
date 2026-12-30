// A computer's graphics card finishes a shader only when something is drawn with it for the first time, and stands still meanwhile: half a second for a large one, two for the largest. A phone takes a tenth of that. It cannot be avoided, but it can be done while the picture stands still anyway: nobody sees it then.
import type { Quaternion, Vector3 } from "three";

/** So long nothing has to move (ms); so slowly it still counts as standing: metres and radians in a second. */
const STANDS = 180, CREEPS = 0.12, TURNS = 0.05;
/** Whoever never stands still has to put up with it: after so long, and then once in so long (ms). */
export const PATIENCE = 6000, AGAIN = 1800;

export interface Calm {
  /** With every picture: where one's eyes are. */ step(at: Vector3, way: Quaternion): void;
  /** Whether something that may hold up the picture can be done now. Whoever asks has been waiting since `since`. */ may(since: number): boolean;
  /** It has been done, and took so long (ms): whoever wants to move again gets the time to. */ did(took: number): void;
}
export function createCalm(clock: () => number = () => performance.now()): Calm {
  let x = 0, y = 0, z = 0, qx = 0, qy = 0, qz = 0, qw = 1, moved = clock(), last = moved, late = -Infinity;
  return {
    step(at, way) {
      const now = clock(), dt = Math.max(0.004, Math.min(0.1, (now - last) / 1000)), far = Math.hypot(at.x - x, at.y - y, at.z - z), same = Math.min(1, Math.abs(way.x * qx + way.y * qy + way.z * qz + way.w * qw)); last = now;
      if (far > CREEPS * dt || 2 * Math.acos(same) > TURNS * dt + 0.0004) moved = now; x = at.x; y = at.y; z = at.z; qx = way.x; qy = way.y; qz = way.z; qw = way.w;
    },
    may(since) { const now = clock(); return now - moved >= STANDS || now - since > PATIENCE && now - late > AGAIN; },
    did(took) { if (took > 25) { const now = clock(); moved = Math.max(moved, now); late = now; } },
  };
}
