// Where one can do something in the hanging village.
import type { House } from "../house";
import { near, seatNear, type Seat, type Spots } from "../spots";
import { BENCH, CLEFT, front, FRONT, L2, L3, LOOKOUT, WINCH } from "./plan";
import { REST } from "./rest";

export function canyonSpots(house: Pick<House, "parts" | "back">): Spots {
  const seats: Seat[] = [], o = { x: 0, z: 0 }, RE = house.parts.findIndex((p) => p.name === "canyon-rest"), t = house.parts[RE].turn, put = (x: number, z: number): [number, number] => { house.back(RE, x, z, o); return [o.x, o.z]; };
  // Beside the gate, with the whole room before one; at the window; high up, with the canyon before one.
  { const x = BENCH.south[1] - 0.42, z = CLEFT.south - BENCH.deep; seats.push({ x, y: 0, z: z - 0.32, near: 0.85, eye: [x, BENCH.high + 0.76, z + 0.20], yaw: -0.18, pitch: 0.10 }); }
  seats.push({ x: LOOKOUT.x, y: L2, z: LOOKOUT.bench + 0.52, near: 0.85, eye: [LOOKOUT.x, L2 + 0.46 + 0.76, LOOKOUT.bench + 0.02], yaw: Math.PI, pitch: 0.02 });
  { const s = (BENCH.top[0] + BENCH.top[1]) / 2, a = front(s, L3, BENCH.o - 0.52), e = front(s, L3 + BENCH.high + 0.76, BENCH.o - 0.02); seats.push({ x: a[0], y: L3, z: a[2], near: 0.9, eye: e, yaw: Math.PI - FRONT.turn, pitch: 0.0 }); }
  // In the room to rest: before the board, on the cushion beside it, and on the sill of the window.
  const [tx, tz] = REST.table; { const [x, z] = put(tx + 0.1, tz + 1.15), [ex, ez] = put(tx, tz + 0.86); seats.push({ x, y: L2, z, near: 0.95, eye: [ex, L2 + 0.92, ez], yaw: -t, pitch: -0.42, plays: true }); } { const [x, z] = put(tx + 1.55, tz - 0.25), [ex, ez] = put(tx + 1.27, tz - 0.28); seats.push({ x, y: L2, z, near: 0.8, eye: [ex, L2 + 0.92, ez], yaw: -Math.PI / 2 - t, pitch: -0.18 }); }
  { const [x, z] = put(0.2, REST.z1 - 0.42), [ex, ez] = put(0.2, REST.z1 - 0.02); seats.push({ x, y: L2, z, near: 0.65, eye: [ex, L2 + 0.66 + 0.72, ez], yaw: -t, pitch: -0.12 }); }
  const out = Math.PI;
  return {
    seats, out, seat: seatNear(seats),
    works: (x, y, z, yaw) => y < 1 && Math.hypot(x - WINCH.stand, z - WINCH.z) < 1.35 && Math.abs(near(yaw + Math.PI / 2)) < 1.1,
    window: (x, y, z, yaw) => y > L2 - 0.5 && y < L2 + 1 && z > CLEFT.south - 0.66 && Math.abs(x - LOOKOUT.x) < 0.62 && Math.abs(near(yaw - out)) < 0.75,
  };
}
