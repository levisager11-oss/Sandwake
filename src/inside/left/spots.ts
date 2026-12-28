// Where one can do something in an abandoned haven: pull at the rope of the bell, and sit down: on the benches under the gallery that the sand has left free, where others have eaten and played, and before the end of the picture.
import type { House } from "../house";
import { near, seatNear, type Seat, type Spots } from "../spots";
import { BENCH } from "../dunes/hall";
import { REST } from "../dunes/rest";
import { inPassage } from "./hidden";
import { BAY, BELL, D, GALLERY, HALL } from "./shape";

export function leftSpots(house: Pick<House, "parts" | "back">): Spots {
  const seats: Seat[] = [], o = { x: 0, z: 0 }, at = (name: string): number => house.parts.findIndex((p) => p.name === name), RE = at("left-rest"), HI = at("left-hidden"), put = (k: number, x: number, z: number): [number, number] => { house.back(k, x, z, o); return [o.x, o.z]; }, polar = (a: number, r: number): [number, number] => [Math.sin(a) * r, Math.cos(a) * r];
  for (const k of [0, 1, 3, 4, 9, 10]) { const a = GALLERY.from + BAY * (k + 0.5) - 0.045, [x, z] = polar(a, HALL.r - BENCH.deep - 0.3), [ex, ez] = polar(a, HALL.r - 0.24); seats.push({ x, y: 0, z, near: 1.0, eye: [ex, BENCH.high + 0.74, ez], yaw: -a, pitch: 0.08 }); }
  // On the cushion before the board, on the side of whoever has got up last.
  { const [tx, tz] = REST.table, t = house.parts[RE].turn, [x, z] = put(RE, tx + 0.1, tz + 1.15), [ex, ez] = put(RE, tx, tz + 0.84); seats.push({ x, y: 0, z, near: 0.95, eye: [ex, 0.86, ez], yaw: -t, pitch: -0.55 }); }
  { const t = house.parts[HI].turn, a = 46.4 * D, [px, , pz] = inPassage(a, 8.36), [qx, , qz] = inPassage(a, 7.80), [x, z] = put(HI, px, pz), [ex, ez] = put(HI, qx, qz); seats.push({ x, y: 0, z, near: 0.85, eye: [ex, 1.20, ez], yaw: Math.PI / 2 + a - t, pitch: 0.03 }); }
  const rx = BELL.rope + 0.62, rz = BELL.wheel;
  return {
    seats, out: 0, seat: seatNear(seats), window: () => false,
    works: (x, y, z, yaw) => y < 1 && Math.hypot(x - rx, z - rz) < 1.35 && Math.abs(near(Math.atan2(BELL.rope - 0.7 - x, -(rz * 0.5 - z)) - yaw)) < 1.05,
  };
}
