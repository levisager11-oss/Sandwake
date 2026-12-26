// The places in a house where one can do something: sit down, turn the wheel, step up to the window, play. No picture in it.
import { BENCH, GALLERY, HALL, LOOKOUT, WHEEL } from "./dunes/hall";
import { REST } from "./dunes/rest";
import type { P3 } from "./form";
import type { House } from "./house";

/** A seat: where one has to stand to sit down there, where the eyes are then, and where they look at first. */
export interface Seat { x: number; y: number; z: number; near: number; eye: P3; yaw: number; pitch: number; /** The one at the board: one plays there. */ plays?: boolean }
export interface Spots {
  readonly seats: readonly Seat[];
  /** The nearest seat within reach of somebody who stands there and does not look the other way, or null. */
  seat(x: number, y: number, z: number, yaw: number): Seat | null;
  /** One stands at the wheel with the handles, and looks at it. */
  wheel(x: number, y: number, z: number, yaw: number): boolean;
  /** One stands at the window and looks out. */
  window(x: number, y: number, z: number, yaw: number): boolean;
  /** The way out of the window (as a yaw). */
  readonly out: number;
}
const near = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
export function dunesSpots(house: House): Spots {
  const seats: Seat[] = [], o = { x: 0, z: 0 }, BAY = (GALLERY.to - GALLERY.from) / GALLERY.bays, RE = house.parts.findIndex((p) => p.name === "rest"), polar = (a: number, r: number): [number, number] => [Math.sin(a) * r, Math.cos(a) * r];
  // On the benches under the gallery one looks across the hall.
  for (const k of [0, 1, 3, 4, 6, 7, 9, 10]) { const a = GALLERY.from + BAY * (k + 0.5) - 0.045, [x, z] = polar(a, HALL.r - BENCH.deep - 0.3), [ex, ez] = polar(a, HALL.r - 0.24); seats.push({ x, y: 0, z, near: 1.0, eye: [ex, BENCH.high + 0.74, ez], yaw: -a, pitch: 0.06 }); }
  { const a = LOOKOUT.turn, [x, z] = polar(a, LOOKOUT.seat + 0.55), [ex, ez] = polar(a, LOOKOUT.seat - 0.02); seats.push({ x, y: HALL.floor, z, near: 0.95, eye: [ex, HALL.floor + 0.45 + 0.76, ez], yaw: Math.PI - a, pitch: 0.02 }); }
  // In the room to rest: before the board, and on the cushion beside it.
  const [tx, tz] = REST.table, t = house.parts[RE].turn, put = (x: number, z: number): [number, number] => { house.back(RE, x, z, o); return [o.x, o.z]; };
  { const [x, z] = put(tx + 0.1, tz + 1.15), [ex, ez] = put(tx, tz + 0.86); seats.push({ x, y: 0, z, near: 0.95, eye: [ex, 0.92, ez], yaw: -t, pitch: -0.42, plays: true }); } { const [x, z] = put(tx + 1.55, tz - 0.25), [ex, ez] = put(tx + 1.27, tz - 0.28); seats.push({ x, y: 0, z, near: 0.8, eye: [ex, 0.92, ez], yaw: -Math.PI / 2 - t, pitch: -0.18 }); }
  const out = Math.PI - LOOKOUT.turn;
  return {
    seats, out,
    seat(x, y, z, yaw) { let best: Seat | null = null, least = 9; for (const s of seats) { const d = Math.hypot(s.x - x, s.z - z); if (d > s.near || d > least || Math.abs(s.y - y) > 1) continue; const dx = s.eye[0] - x, dz = s.eye[2] - z; if (d > 0.35 && Math.abs(near(Math.atan2(dx, -dz) - yaw)) > 1.25) continue; best = s; least = d; } return best; },
    wheel: (x, y, z, yaw) => y < 1 && Math.hypot(x - WHEEL.hand - 1.1, z) < 1.05 && Math.abs(near(yaw + Math.PI / 2)) < 1.0,
    window(x, y, z, yaw) { const a = Math.atan2(x, z), r = Math.hypot(x, z); return y > 4 && r > HALL.r - 0.62 && Math.abs(near(a - LOOKOUT.turn)) * r < 0.62 && Math.abs(near(yaw - out)) < 0.75; },
  };
}
