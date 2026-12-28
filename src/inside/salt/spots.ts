// Where one can do something in a haven in the salt: sit on a bench before the water, in the room with the glowing salt, turn the wheel of the sluices, look out of the window beside the gate.
import type { House } from "../house";
import { near, seatNear, type Seat, type Spots } from "../spots";
import { SALT, SLUICE, VIEW } from "./hall";
import { GLOW } from "./rest";

export function saltSpots(house: Pick<House, "parts" | "back">): Spots {
  const seats: Seat[] = [], o = { x: 0, z: 0 }, RE = house.parts.findIndex((p) => p.name === "salt-rest"), t = house.parts[RE].turn, put = (x: number, z: number): [number, number] => { house.back(RE, x, z, o); return [o.x, o.z]; };
  // On the benches under the panes one looks across the water.
  for (const s of house.parts[0].room.surfaces) { const m = /^bench bay (-?1) (\d)$/.exec(s.name); if (!m) continue; const e = +m[1], z = SALT.z0 + SALT.bay * (+m[2] + 0.5); for (const d of [-0.7, 0.7]) seats.push({ x: e * (SALT.w - 0.95), y: 0, z: z + d, near: 0.85, eye: [e * (SALT.w - 0.34), 1.20, z + d], yaw: -e * Math.PI / 2, pitch: -0.06 }); }
  const [tx, tz] = GLOW.table; { const [x, z] = put(tx + 0.1, tz + 1.15), [ex, ez] = put(tx, tz + 0.86); seats.push({ x, y: 0, z, near: 0.95, eye: [ex, 0.92, ez], yaw: -t, pitch: -0.42, plays: true }); } { const [x, z] = put(tx + 1.57, tz - 0.25), [ex, ez] = put(tx + 1.29, tz - 0.28); seats.push({ x, y: 0, z, near: 0.8, eye: [ex, 0.92, ez], yaw: -Math.PI / 2 - t, pitch: -0.18 }); }
  const out = Math.PI;
  return {
    seats, out, seat: seatNear(seats),
    works: (x, y, z, yaw) => y > -0.2 && Math.hypot(x - SLUICE.x - 0.85, z - SLUICE.z) < 0.80 && Math.abs(near(yaw + Math.PI / 2)) < 0.95,
    window: (x, y, z, yaw) => y > -0.2 && y < 1 && z > SALT.z1 - 0.72 && Math.abs(x - VIEW.x) < 0.62 && Math.abs(near(yaw - out)) < 0.75,
  };
}
