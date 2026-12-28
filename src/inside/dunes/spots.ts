// Where one can do something in a haven in the dunes.
import type { House } from "../house";
import { near, seatNear, type Seat, type Spots } from "../spots";
import { BENCH, GALLERY, HALL, LOOKOUT, WHEEL } from "./hall";
import { REST } from "./rest";

export function dunesSpots(house: Pick<House, "parts" | "back">): Spots {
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
    seat: seatNear(seats),
    works: (x, y, z, yaw) => y < 1 && Math.hypot(x - WHEEL.hand - 1.1, z) < 1.05 && Math.abs(near(yaw + Math.PI / 2)) < 1.0,
    window(x, y, z, yaw) { const a = Math.atan2(x, z), r = Math.hypot(x, z); return y > 4 && r > HALL.r - 0.62 && Math.abs(near(a - LOOKOUT.turn)) * r < 0.62 && Math.abs(near(yaw - out)) < 0.75; },
  };
}
