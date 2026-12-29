// The light that falls through the smoke holes of the casting hall: how far each of its four shafts comes before it meets something, and how much of it goes on beside that. No picture in it (render/inside/iron.glsl.ts draws it in the smoke).
import { clamp, smooth } from "../form";
import { FURNACE, HALL, HOLES, LAND, LUNGS, PILLARS, roofAt } from "./hall";

/** From where on a shaft some of it is lost on what stands in the hall by itself, where that ends, and how much is left of it then (0 to 1); how far the rest of it goes, to the floor or a wall (m from its hole, along the light). */
export interface Shaft { from: number; to: number; rest: number; end: number }
/** What is at a place: 0 nothing, 1 something light goes on beside (a pillar, the furnace, a lung), 2 the floor, a wall, the roof. */
export function stands(x: number, y: number, z: number): 0 | 1 | 2 {
  if (y < 0 || z > LAND.z && y < LAND.y || Math.abs(x) > HALL.w || z < HALL.back || z > HALL.front || y > HALL.wall && y > roofAt(x) + 0.05) return 2;
  if (y < PILLARS.high && Math.abs(x) > PILLARS.x - PILLARS.half && PILLARS.z.some((p) => Math.abs(z - p) < PILLARS.half && Math.abs(Math.abs(x) - PILLARS.x) < PILLARS.half || Math.abs(z - p) < 0.34 && Math.abs(x) > PILLARS.x && y > 5.6 && y < 6.9)) return 1;
  if (z < FURNACE.z + FURNACE.w && Math.hypot(x - FURNACE.x, z - FURNACE.z) < FURNACE.w - 0.95 * smooth(0.5, 8.5, y) - 0.72 * smooth(6.5, 11.8, y)) return 1;
  return y < 4.6 && z < LUNGS.z + LUNGS.r && LUNGS.x.some((l) => Math.hypot(x - l, z - LUNGS.z) < LUNGS.r) ? 1 : 0;
}
/** Which way out of the roof is where hole `i` is. */
export function outOf(i: number): [x: number, y: number] { const x = HOLES[i][0], e = 0.02, s = (roofAt(x + e) - roofAt(x - e)) / (2 * e), l = Math.hypot(1, s); return [-s / l, 1 / l]; }
/** The shaft under hole `i` when the sun stands there (`x`, `y`, `z`: towards it). A dozen rays tell. */
export function shaftOf(i: number, sun: { x: number; y: number; z: number }): Shaft {
  const [hx, hz, r] = HOLES[i], hy = roofAt(hx), [nx, ny] = outOf(i), lost: number[] = []; let end = 0; const N = 12; if (sun.x * nx + sun.y * ny < 0.02 || sun.y <= 0.01) return { from: 0, to: 0.1, rest: 0, end: 0 };
  for (let k = 0; k < N; k++) {
    const a = k * 2.399963, q = r * Math.sqrt((k + 0.3) / N), u = Math.cos(a) * q, x0 = hx + ny * u, y0 = hy - nx * u, z0 = hz + Math.sin(a) * q;
    for (let t = 0.4; ; t += 0.25) { const w = t > 60 ? 2 : stands(x0 - sun.x * t, y0 - sun.y * t, z0 - sun.z * t); if (!w) continue; if (w === 1) lost.push(t); end = Math.max(end, t); break; }
  }
  if (!lost.length) return { from: end, to: end + 1, rest: 1, end }; lost.sort((a, b) => a - b); const rest = 1 - lost.length / N; return { from: Math.max(0, lost[0] - 0.4), to: lost[lost.length - 1] + 0.4, rest: clamp(rest, 0, 1), end };
}
/** What is the same of shaft `i` for a whole picture, seen from `eye` while the sun stands at `sun`: the eye, moved along the light into the plane of the hole (seen from its middle), and how far that was; the way across that plane; how much of the light comes through at all, 0 if none. */
export function seenFrom(i: number, eye: { x: number; y: number; z: number }, sun: { x: number; y: number; z: number }): { from: [number, number, number, number]; flat: [number, number, number, number] } {
  const [hx, hz] = HOLES[i], [ox, oy] = outOf(i), high = sun.x * ox + sun.y * oy; if (high < 0.02 || sun.y <= 0.01) return { from: [0, 0, 0, 0], flat: [0, 1, 0, 0] };
  // (A low sun slants through it, and lights the smoke that stands in the hole itself: the shaft is never as flat as a blade.)
  let nx = ox + 0.8 * sun.x, ny = oy + 0.8 * sun.y, nz = 0.8 * sun.z; const l = Math.hypot(nx, ny, nz), up = (sun.x * nx + sun.y * ny + sun.z * nz) / l; nx /= l * up; ny /= l * up; nz /= l * up; const x = eye.x - hx, y = eye.y - roofAt(hx), z = eye.z - hz, far = x * nx + y * ny + z * nz;
  return { from: [x - sun.x * far, y - sun.y * far, z - sun.z * far, far], flat: [nx, ny, nz, smooth(0.02, 0.13, high)] };
}
