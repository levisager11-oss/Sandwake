// Who lives in a house in the sea, where each of them is and what they do there, and the ways they take through the house. No picture in it.
import type { House } from "../house";
import type { Cast, Casting, Guest, Place, Spot, Stop } from "../life";
import { BOATS } from "./boats";
import { KEEPER, MENDER } from "./hall";
import { CABIN, tableAt } from "./hidden";
import { doorPlace } from "./lamp";
import { REST } from "./rest";
import { HALL, inBay, LENS, SECRET } from "./shape";

/** Round the stair, on the way everybody takes: places one can walk between in a straight line. */
const RING = [[0, 4.7], [3.1, 3.2], [4.1, 0.3], [2.75, -2.75], [0, -3.9], [-2.75, -2.75], [-4.1, 0.3], [-3.1, 3.2]] as const;
/** From the door of the forecastle past the table to the stove. */
const GALLEY = [[0, 14.7], [0.45, 15.45], [0.75, 16.3], [1.30, 17.2], [0.70, 18.35]] as const;

export function coastFolk(house: Pick<House, "parts" | "part" | "into" | "back">, { dice, night, add }: Casting): Cast {
  const at = (name: string): number => house.parts.findIndex((p) => p.name === name), RE = at("coast-rest"), BO = at("coast-boats"), HI = at("coast-hidden"), o = { x: 0, z: 0 }, put = (k: number, x: number, z: number): Spot => { house.back(k, x, z, o); return { x: o.x, z: o.z }; };
  /** A place in a bay of the hall: to the right as one looks at its wall, how far from the middle; `yaw`: 0 looks at the wall. */
  const bay = (k: number, x: number, q: number, yaw = 0): Pick<Place, "part" | "x" | "z" | "yaw"> => { const p = inBay(k)(x, 0, q); return { part: 0, x: p[0], z: p[2], yaw: Math.PI - k * HALL.step + yaw }; }, polar = (a: number, r: number, yaw = 0): Pick<Place, "part" | "x" | "z" | "yaw"> => ({ part: 0, x: Math.sin(a) * r, z: Math.cos(a) * r, yaw: Math.PI - a + yaw }), D = Math.PI / 180;
  // --- Who is there ---------------------------------------------------------------------------------------------------------
  // The keeper polishes the glass; the cook stirs; somebody waits at the board, and somebody drinks tea beside it; one has watched through the night and sleeps.
  { const a = 231 * D; add({ ...polar(a, LENS.r + 0.44, Math.PI), y: HALL.deck, does: "studies", at: [Math.sin(a) * (LENS.r + 0.01), HALL.deck + 1.72, Math.cos(a) * (LENS.r + 0.01)] }); }
  const [sx, sz] = REST.stove; add({ part: RE, x: sx + 0.62, z: sz - 0.42, yaw: -2.10, does: "stirs", at: [sx + 0.02, 0.98, sz - 0.12] }); const [tx, tz] = REST.table, player = add({ part: RE, x: tx, z: tz - 0.70, yaw: Math.PI, does: "squats", y: 0.15 }); add({ part: RE, x: tx - 1.22, z: tz + 0.28, yaw: Math.PI / 2, does: "squats", y: 0.14 }, { there: dice() < 0.7 }); add({ part: RE, x: REST.w + REST.bunk.deep / 2 + 0.02, z: 18.10, yaw: 0, does: "sleeps", y: REST.bunk.low + 0.15 });
  // In the boathouse one planes a new plank, one looks after the tar.
  const { boat, tar } = BOATS; add({ part: BO, x: boat.x - boat.half - 0.44, z: 17.55, yaw: Math.PI / 2, does: "kneads", at: [boat.x - boat.half + 0.03, 1.28, 17.55] }, { there: !night }); add({ part: BO, x: tar[0] + 0.70, z: tar[1] - 0.36, yaw: -2.05, does: "stirs", at: [tar[0] + 0.04, 0.78, tar[1]] }, { there: !night });
  // In the hall one mends a net; somebody carries water to the stove and comes back for more; two stand at a window and talk; one sits on a bench and looks up at the light.
  const mender = add({ ...bay(MENDER.bay, 0.05, 6.72, -0.25), does: "sews", seat: MENDER.high }), door = house.parts[RE].turn, butt: Stop = { ...bay(11, -0.62, 6.62), does: "stands", stays: 5 }; add({ ...butt, does: "carries" }, { round: [butt, { ...polar(door, 6.6), does: "carries", stays: 0.2 }, { part: RE, x: 0.05, z: 18.75, yaw: -Math.PI / 2 - 0.35, does: "carries", stays: 6 }, { ...polar(door, 6.6), does: "carries", stays: 0.2 }] });
  add({ ...bay(9, -0.52, 6.92, 1.15), does: "stands" }, { there: !night }); add({ ...bay(9, 0.46, 7.02, -1.25), does: "stands" }, { there: !night }); const free = [6, 7, 10], k = free[Math.floor(dice() * free.length)], sitter = add({ ...bay(k, 0.35, 7.98, Math.PI), does: "sits", seat: 0.445 });
  // The one with the mask of green glass is in one haven of three: before the chart, or up at the glass that looks out to sea, or at the open gate of the boathouse.
  if (Math.floor(dice() * 3) === 0) { const n = Math.floor(dice() * 3); add(n === 0 ? { part: HI, x: 0.55, z: tableAt(0.55) - 0.42, yaw: Math.PI + 0.12, does: "studies", at: [0.45, 0.42, tableAt(0.45) + 0.62] } : n === 1 ? { ...polar(Math.atan2(KEEPER.spy[0], KEEPER.spy[1]), Math.hypot(...KEEPER.spy) - 0.66), y: HALL.deck, does: "stands" } : { part: BO, x: 1.15, z: BOATS.z1 - 0.52, yaw: Math.PI, does: "stands" }, { mask: "green" }); } else add({ part: 0, x: 0, z: 0, yaw: 0, does: "stands" }, { there: false });

  // --- How they get from one place to another -------------------------------------------------------------------------------------
  const nearest = (x: number, z: number): number => RING.reduce((b, p, i) => Math.hypot(p[0] - x, p[1] - z) < Math.hypot(RING[b][0] - x, RING[b][1] - z) ? i : b, 0), along = (z: number): number => { let b = 0; GALLEY.forEach((p, i) => { if (p[1] <= z + 0.3) b = i; }); return b; };
  function path(from: Spot, to: Place): Spot[] {
    const a = house.part(from.x, from.z), end = put(to.part, to.x, to.z), out: Spot[] = []; let { x, z } = from; const go = (q: Spot): void => { out.push(q); x = q.x; z = q.z; };
    if (a === to.part && a !== 0) { go(end); return out; }
    if (a !== 0) { if (a === RE) { house.into(RE, x, z, o); for (let i = along(o.z); i >= 0; i--) go(put(RE, GALLEY[i][0], GALLEY[i][1])); } else go(put(a, 0, 14.7)); go(put(a, 0, 10.4)); }
    const goal = to.part === 0 ? end : put(to.part, 0, 10.4); if (Math.hypot(goal.x - x, goal.z - z) > 2.4 && Math.hypot(x, z) + Math.hypot(goal.x, goal.z) > 5) { const i0 = nearest(x, z), i1 = nearest(goal.x, goal.z), n = RING.length, way = (i1 - i0 + n) % n <= n / 2 ? 1 : -1; for (let i = i0, q = 0; q <= n; q++, i = (i + way + n) % n) { go({ x: RING[i][0], z: RING[i][1] }); if (i === i1) break; } }
    go(goal); if (to.part !== 0) { if (to.part === RE) { const n = along(to.z); for (let i = 0; i <= n; i++) go(put(RE, GALLEY[i][0], GALLEY[i][1])); } else go(put(to.part, 0, 14.7)); go(end); } return out;
  }
  const secret = Math.round(house.parts[HI].turn / HALL.step), side = secret === SECRET[0] ? 1 : -1, [dx, , dz] = doorPlace(secret), last: Place = { ...bay(secret, side * 0.98, 7.22, side * -0.62), does: "points", at: [dx, 1.32, dz] };
  return {
    player, guides: [mender, sitter], talkers: [9, 10], last, path,
    found(g: Guest) { if (house.part(g.x, g.z) !== HI) return false; house.into(HI, g.x, g.z, o); return o.z > CABIN.foot + 0.4; },
    near: (g: Guest) => house.part(g.x, g.z) === HI || Math.hypot(g.x - dx, g.z - dz) < 1.9 && g.y < 1,
    leaving: (g: Guest) => house.part(g.x, g.z) === 0 && Math.hypot(g.x, g.z - 8.4) < 2.8,
  };
}
