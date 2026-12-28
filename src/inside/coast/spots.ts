// Where one can do something in a house in the sea.
import type { House } from "../house";
import { near, seatNear, type Seat, type Spots } from "../spots";
import { KEEPER } from "./hall";
import { CABIN } from "./hidden";
import { REST } from "./rest";
import { HALL, inBay, LOOKOUT, shell, WHEEL } from "./shape";

export function coastSpots(house: Pick<House, "parts" | "back">): Spots {
  const seats: Seat[] = [], o = { x: 0, z: 0 }, at = (name: string): number => house.parts.findIndex((p) => p.name === name), RE = at("coast-rest"), HI = at("coast-hidden"), put = (k: number, x: number, z: number): [number, number] => { house.back(k, x, z, o); return [o.x, o.z]; };
  // On the benches before the great windows: from some one looks out over the sea, from the others back into the room and up to the lens.
  for (const [k, out] of [[6, false], [7, true], [8, true], [10, false]] as const) { const B = inBay(k), [x, , z] = B(0, 0, 7.38), [ex, , ez] = B(0, 0, out ? 7.86 : 8.0); seats.push({ x, y: 0, z, near: 0.95, eye: [ex, 1.17, ez], yaw: out ? Math.PI - k * HALL.step : -k * HALL.step, pitch: out ? 0.02 : 0.20 }); }
  // On the keeper's chest, beside the lens.
  { const [cx, cz] = KEEPER.chest, a = Math.atan2(cx, cz), r = Math.hypot(cx, cz); seats.push({ x: Math.sin(a) * (r - 0.80), y: HALL.deck, z: Math.cos(a) * (r - 0.80), near: 0.8, eye: [Math.sin(a) * (r - 0.06), HALL.deck + 1.26, Math.cos(a) * (r - 0.06)], yaw: -a, pitch: 0.12 }); }
  // Before the board, and on the cushion beside it; on the locker in the cabin, before the chart.
  const [tx, tz] = REST.table, t = house.parts[RE].turn; { const [x, z] = put(RE, tx + 0.1, tz + 1.15), [ex, ez] = put(RE, tx, tz + 0.86); seats.push({ x, y: 0, z, near: 0.95, eye: [ex, 0.92, ez], yaw: -t, pitch: -0.42, plays: true }); } { const [x, z] = put(RE, tx + 1.55, tz - 0.25), [ex, ez] = put(RE, tx + 1.27, tz - 0.28); seats.push({ x, y: 0, z, near: 0.8, eye: [ex, 0.92, ez], yaw: -Math.PI / 2 - t, pitch: -0.18 }); }
  { const [x, z] = put(HI, -CABIN.w + 0.95, 17.75), [ex, ez] = put(HI, -CABIN.w + 0.34, 17.85); seats.push({ x, y: CABIN.low, z, near: 0.8, eye: [ex, CABIN.low + 1.26, ez], yaw: 2.35 - house.parts[HI].turn, pitch: -0.08 }); }
  const a = LOOKOUT.bay * HALL.step, out = Math.PI - a, s = Math.sin(a), c = Math.cos(a), wx = Math.sin(WHEEL.a) * WHEEL.stand, wz = Math.cos(WHEEL.a) * WHEEL.stand;
  return {
    seats, out, seat: seatNear(seats),
    works: (x, y, z, yaw) => y > HALL.deck - 0.6 && Math.hypot(x - wx, z - wz) < 0.85 && Math.abs(near(yaw + WHEEL.a)) < 1.15,
    window: (x, y, z, yaw) => y < 1 && x * s + z * c > shell(1.4) - 0.66 && Math.abs(-c * x + s * z) < 0.55 && Math.abs(near(yaw - out)) < 0.75,
  };
}
