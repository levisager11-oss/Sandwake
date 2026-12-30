// Friends on the trader's ship. Every game has the ship a little farther on or back than the others, and it flies on while a word is on its way: so whoever stands on it says where in the ship's own space, and the others put them there on the ship as they see it themselves.
import type { Flight } from "../flight/flight";
import type { Pilots } from "../render/pilot";
import type { Ship } from "../run/aboard";
import type { Pose } from "../world/ship-way";
import type { OnFoot, Stroller } from "./stroller";
import type { OnDeck } from "./told";

const fine = (v: number, by = 100): number => Math.round(v * by) / by, turned = (a: number): number => a - 2 * Math.PI * Math.round(a / (2 * Math.PI)), spot = { x: 0, y: 0, z: 0 };

/** Where an aircraft stands on it; null: it does not. */
export function standsOn(ship: Ship | null, f: Flight): OnDeck | null {
  if (!ship || !f.onSand || f.crashed || ship.under(f.x, f.z, f.y - f.spec.stand) === -Infinity) return null;
  ship.into(f.x, f.y, f.z, spot); return [fine(spot.x), fine(spot.z), fine(turned(f.heading - ship.at.way), 1000)];
}
/** Somebody on foot as they are told of, from the world into the ship's space. */
export function inShip(ship: Ship, w: OnFoot): OnFoot {
  const s = Math.sin(ship.at.way), c = Math.cos(ship.at.way), q = [...w] as OnFoot; ship.into(w[0], w[1], w[2], spot);
  q[0] = fine(spot.x); q[1] = fine(spot.y); q[2] = fine(spot.z); q[3] = fine(w[3] * c + w[4] * s); q[4] = fine(w[4] * c - w[3] * s); q[5] = fine(turned(w[5] - ship.at.way), 1000); return q;
}
/** And back into the world, on the ship as it is seen here. */
export function brings(ship: Ship, who: Pick<Stroller, "x" | "y" | "z" | "yaw">, at: { x: number; y: number; z: number; yaw: number }): void { ship.outof(at.x, at.y, at.z, spot); who.x = spot.x; who.y = spot.y; who.z = spot.z; who.yaw = turned(at.yaw + ship.at.way); }
/** Figures plant their feet and hang their coats in the world (render/pilot), and a deck flies out from under that. So as long as somebody walks there all of them are reckoned from the ship: they stand on the picture exactly where they stood before, but their feet stay where they were set on the deck. */
export function fromShip(pilots: Pilots, ship: () => Pose | null): void {
  const show = pilots.show.bind(pilots); let was = false;
  pilots.show = (all, origin, light, camera, ground, t, dt) => {
    // (From the one to the other they are set down anew: the way between is kilometres long.)
    const at = ship(); if (!!at !== was) { was = !!at; show([null, null, null, null], origin, light, camera, ground, t, 0); }
    if (!at) { show(all, origin, light, camera, ground, t, dt); return; } const { x, z, vx, vz } = at;
    show(all.map((q) => { if (!q) return q; const p = { ...q.pose, x: q.pose.x - x, z: q.pose.z - z, wind: { x: q.pose.wind.x - vx, z: q.pose.wind.z - vz } }; if (p.at) p.at = { ...p.at, x: p.at.x - x, z: p.at.z - z }; return { ...q, pose: p }; }), { x: origin.x - x, z: origin.z - z }, light, camera, (gx, gz) => ground(gx + x, gz + z), t, dt);
  };
  const flareOf = pilots.flareOf.bind(pilots); pilots.flareOf = (n, out) => { flareOf(n, out); const at = ship(); if (at) { out.x += at.x; out.z += at.z; } };
}
