// What stops somebody on foot out there: the edge of a cliff, and the open sea.
import { floorAt, landAt } from "../world/lands";
import type { World } from "../core/types";
import type { Solid } from "./walker";

/** So far from an edge one stays (m); and it is one where the land falls by more than this within that. */
const AWAY = 1, DROP = 2, ROUND = Array.from({ length: 12 }, (_, k) => [Math.cos(k * Math.PI / 6), Math.sin(k * Math.PI / 6)] as const);
/** Nobody walks off a cliff: one stops at its edge, or goes on along it. `ground`: the land alone. (Whoever stands on something that is built on it or lies under it goes by what that says.) */
export const brink = (ground: World["ground"]): Solid => (at, y) => {
  const { land } = landAt(at.x, at.z);
  if (land !== "canyon" && land !== "coast") return;
  const here = ground(at.x, at.z);
  if (Math.abs(here - y) > DROP) return;
  let nx = 0, nz = 0;
  for (const [c, s] of ROUND) if (ground(at.x + c * AWAY, at.z + s * AWAY) < here - DROP) { nx += c; nz += s; }
  const l = Math.hypot(nx, nz);
  if (l < 0.3) return;
  nx /= l; nz /= l;
  let near = 0, far = AWAY;
  for (let i = 0; i < 6; i++) { const d = (near + far) / 2; if (ground(at.x + nx * d, at.z + nz * d) < here - DROP) far = d; else near = d; }
  at.x -= nx * (AWAY - near); at.z -= nz * (AWAY - near);
};

/** Where somebody has gone into the open sea. Its bed falls away from there, this much with every metre, down to where nobody stands any more. */
export interface Shore { in: boolean; x: number; z: number }
const FALLS = 0.1, DEEPEST = 1.6;
export const newShore = (): Shore => ({ in: false, x: 0, z: 0 });
/** How deep the sea is at a place for whoever went in there (m). `y`: how high land or water lie there. */
export const deepIn = (s: Shore, x: number, y: number, z: number): number => s.in && floorAt(x, z, y) === "sea" ? Math.min(DEEPEST, FALLS * Math.hypot(x - s.x, z - s.z)) : 0;
/** Tells it where somebody is now. */
export function goesIn(s: Shore, x: number, y: number, z: number): void {
  if (floorAt(x, z, y) !== "sea") s.in = false;
  else if (!s.in) { s.in = true; s.x = x; s.z = z; }
}
