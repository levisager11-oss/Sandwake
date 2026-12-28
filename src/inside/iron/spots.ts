// Where one can do something in the ironworks: sit on the bench before the window, on the warm bench and before the board; turn the wheel of the bellows; look out.
import type { House } from "../house";
import { near, seatNear, type Seat, type Spots } from "../spots";
import { HALL, LAND, LOOKOUT, THINGS, WHEEL } from "./hall";
import { REST } from "./rest";

export function ironSpots(house: Pick<House, "parts" | "back">): Spots {
  const seats: Seat[] = [], o = { x: 0, z: 0 }, RE = house.parts.findIndex((p) => p.name === "iron-rest"), t = house.parts[RE].turn, put = (x: number, z: number): [number, number] => { house.back(RE, x, z, o); return [o.x, o.z]; };
  { const [x, z] = THINGS.bench; seats.push({ x, y: LAND.y, z: z + 0.55, near: 0.95, eye: [x, LAND.y + 1.21, z], yaw: Math.PI, pitch: 0.02 }); seats.push({ x, y: LAND.y, z: z - 0.60, near: 0.70, eye: [x + 0.5, LAND.y + 1.21, z - 0.05], yaw: 0.10, pitch: -0.10 }); }
  // In the room to rest: before the board, on the cushion beside it, on the bench along the warm wall.
  const [tx, tz] = REST.table; for (const [x, z, near_, ex, ey, ez, yaw, pitch, plays] of [[tx + 0.1, tz + 1.15, 0.95, tx, 0.92, tz + 0.86, 0, -0.42, true], [tx + 1.55, tz - 0.25, 0.8, tx + 1.27, 0.92, tz - 0.28, -Math.PI / 2, -0.18, false], [1.85, REST.z1 - 0.85, 0.8, 1.85, 1.20, REST.z1 - 0.32, 0, -0.10, false]] as const) { const [px, pz] = put(x, z), [qx, qz] = put(ex, ez); seats.push({ x: px, y: 0, z: pz, near: near_, eye: [qx, ey, qz], yaw: yaw - t, pitch, ...(plays ? { plays: true } : {}) }); }
  return {
    seats, out: Math.PI, seat: seatNear(seats),
    works: (x, y, z, yaw) => y < 1 && Math.abs(x - WHEEL.x) < 0.95 && z > WHEEL.z && z < WHEEL.z + 1.85 && Math.abs(near(yaw)) < 1.0,
    window: (x, y, z, yaw) => y > 2 && z > HALL.front - 0.66 && Math.abs(x - LOOKOUT.x) < 0.62 && Math.abs(near(yaw - Math.PI)) < 0.75,
  };
}
