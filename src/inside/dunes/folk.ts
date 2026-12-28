// Who lives in a haven in the dunes, where each of them is and what they do there, and the ways they take through the house. No picture in it.
import { clamp } from "../form";
import type { House } from "../house";
import type { Cast, Casting, Guest, Place, Spot, Stop } from "../life";
import { BENCH, HALL } from "./hall";
import { HEARTH } from "./hearth";
import { HIDDEN } from "./hidden";
import { LOFT } from "./loft";
import { REST } from "./rest";

/** Round the well, on the way everybody takes: places one can walk between in a straight line. */
const RING = [[0, 11.0], [4.8, 8.2], [8.2, 1.7], [6.4, -5.6], [1.2, -8.0], [-6.8, -4.9], [-8.6, 0.6], [-5.6, 6.9]] as const;
/** Through the loft: round the ends of the sails, to the last one. */
export const WEAVE = [[0, 13.0], [0, 14.9], [1.35, 16.05], [-1.65, 17.55], [1.75, 19.05], [-1.15, 20.45], [1.35, 21.15]] as const;

export function dunesFolk(house: Pick<House, "parts" | "part" | "into" | "back">, { dice, night, add }: Casting): Cast {
  const at = (name: string): number => house.parts.findIndex((p) => p.name === name), LO = at("loft"), HE = at("hearth"), RE = at("rest"), HI = at("hidden"), o = { x: 0, z: 0 }, put = (k: number, x: number, z: number): Spot => { house.back(k, x, z, o); return { x: o.x, z: o.z }; };
  const polar = (a: number, r: number, yaw = 0): Pick<Place, "part" | "x" | "z" | "yaw"> => ({ part: 0, x: Math.sin(a) * r, z: Math.cos(a) * r, yaw: Math.PI - a + yaw }), D = Math.PI / 180;
  // --- Who is there ---------------------------------------------------------------------------------------------------------
  const zf = HEARTH.z1 - 0.98; add({ part: HE, x: -0.42, z: zf - 0.42, yaw: Math.PI - 0.16, does: "stirs", at: [0, 1.16, HEARTH.z1 - 0.50] });
  add({ part: HE, x: 0.98, z: 16.60, yaw: Math.PI / 2, does: "kneads", at: [1.60, 0.86, 16.55] }, { there: !night }); add({ part: HE, x: -1.75, z: 18.25, yaw: Math.PI - 0.95, does: "tends", seat: 0.42, at: [-0.95, 0.45, HEARTH.z1 - 0.85] });
  const mender = add({ part: LO, x: -2.35, z: 15.15, yaw: Math.PI / 2 - 0.25, does: "sews", seat: 0.34 });
  add({ part: LO, x: 2.35, z: 15.32, yaw: 0, does: "stands", at: [2.35, 0.8, 14.6] }, { there: !night });
  const [tx, tz] = REST.table, player = add({ part: RE, x: tx, z: tz - 0.70, yaw: Math.PI, does: "squats", y: 0.15 }); add({ part: RE, x: tx - 1.22, z: tz + 0.28, yaw: Math.PI / 2, does: "squats", y: 0.14 }, { there: dice() < 0.7 }); add({ part: RE, x: REST.w + 0.66, z: 17.18, yaw: 0, does: "sleeps", y: 0.60 });
  // In the hall: somebody carries water from the basin to the hearth and comes back for more; two stand and talk; one sits under the arcade; one leans on the gallery's rail.
  const door = house.parts[HE].turn, basin: Stop = { part: 0, x: 0.95, z: -5.05, yaw: 0, does: "stands", stays: 5 };
  add({ part: 0, x: 0.95, z: -5.05, yaw: 0, does: "carries" }, { round: [basin, { ...polar(door, 11.0), does: "carries", stays: 0.2 }, { part: HE, x: -1.95, z: 15.9, yaw: -Math.PI / 2, does: "carries", stays: 6 }, { ...polar(door, 11.0), does: "carries", stays: 0.2 }] });
  /* (By the well, off the way that everybody takes.) */ const talk = 121 * D; add({ ...polar(talk, 5.35), yaw: Math.PI - talk + 1.35, does: "stands" }, { there: !night }); add({ ...polar(talk + 0.185, 5.2), yaw: Math.PI - talk - 1.55, does: "stands" }, { there: !night });
  const free = [1, 3, 4, 6, 7, 9], bay = free[Math.floor(dice() * free.length)], ab = (57 + 24.818 * (bay + 0.5)) * D, sitter = add({ ...polar(ab + 0.035, HALL.r - BENCH.deep * 0.55), yaw: -ab - 0.035, does: "sits", seat: BENCH.high });
  add({ ...polar(210 * D, HALL.inner + 0.42), y: HALL.floor, yaw: -210 * D, does: "stands" });
  // The one with the mask of green glass is in one haven of three, and never where one would look for them.
  if (Math.floor(dice() * 3) === 0) { const k = Math.floor(dice() * 3); add(k === 0 ? { part: HI, x: HIDDEN.x - 1.9, z: HIDDEN.z + 1.35, yaw: Math.PI + 0.9, does: "studies", at: [HIDDEN.x - 2.45, 1.5, HIDDEN.z + 1.75] } : k === 1 ? { ...polar(-14.5 * D, 11.9), y: HALL.floor, yaw: Math.PI + 14.5 * D, does: "stands" } : { part: HE, x: -2.35, z: 17.25, yaw: Math.PI - 1.0, does: "stands" }, { mask: "green" }); } else add({ part: 0, x: 0, z: 0, yaw: 0, does: "stands" }, { there: false });

  // --- How they get from one place to another -------------------------------------------------------------------------------------
  const nearest = (x: number, z: number): number => RING.reduce((b, p, i) => Math.hypot(p[0] - x, p[1] - z) < Math.hypot(RING[b][0] - x, RING[b][1] - z) ? i : b, 0);
  function pathTo(m: { x: number; z: number }, to: Place): { x: number; z: number }[] {
    const from = house.part(m.x, m.z), end = put(to.part, to.x, to.z), out: { x: number; z: number }[] = []; let x = m.x, z = m.z;
    const go = (q: { x: number; z: number }): void => { out.push(q); x = q.x; z = q.z; };
    if (from === to.part && from !== 0) { if (from === LO) { house.into(LO, x, z, o); const a = weaveAt(o.z), b = weaveAt(to.z); for (let i = a; i !== b; i += Math.sign(b - a)) go(put(LO, WEAVE[i][0], WEAVE[i][1])); } go(end); return out; }
    if (from !== 0) { if (from === LO) { house.into(LO, x, z, o); for (let i = weaveAt(o.z); i >= 1; i--) go(put(LO, WEAVE[i][0], WEAVE[i][1])); } else if (from === RE) go(put(RE, 0.75, 15.3)); go(put(from, 0, 14.7)); go(put(from, 0, 8.3)); } else if (Math.hypot(x, z) > 8.9) { const k = 8.3 / Math.hypot(x, z); go({ x: x * k, z: z * k }); }
    // (Between the pillars one goes straight in and out.)
    const goal = to.part === 0 ? end : put(to.part, 0, 11.0), far = Math.hypot(goal.x, goal.z), entry = far > 8.9 ? { x: goal.x * 8.3 / far, z: goal.z * 8.3 / far } : goal; { const a = nearest(x, z), b = nearest(entry.x, entry.z), n = RING.length, way = (b - a + n) % n <= n / 2 ? 1 : -1; if (Math.hypot(entry.x - x, entry.z - z) > 2.6) for (let i = a, k = 0; k <= n; k++, i = (i + way + n) % n) { go({ x: RING[i][0], z: RING[i][1] }); if (i === b) break; } }
    go(entry); if (entry !== goal) go(goal); if (to.part !== 0) { go(put(to.part, 0, 14.7)); if (to.part === LO) for (let i = 2; i <= weaveAt(to.z); i++) go(put(LO, WEAVE[i][0], WEAVE[i][1])); go(end); } return out;
  }
  const weaveAt = (z: number): number => { let b = 1; for (let i = 1; i < WEAVE.length; i++) if (WEAVE[i][1] <= z + 0.35) b = i; return b; };
  return {
    player, guides: [mender, sitter], talkers: [9, 10],
    last: { part: LO, x: 1.35, z: 21.10, yaw: Math.PI - 1.1, does: "points", at: [HIDDEN.x, 1.45, LOFT.z1 - 0.25] },
    found(g: Guest) { if (house.part(g.x, g.z) !== HI) return false; house.into(HI, g.x, g.z, o); return o.z > HIDDEN.z - HIDDEN.r; },
    near(g: Guest) { const k = house.part(g.x, g.z); house.into(LO, g.x, g.z, o); return k === HI || k === LO && o.z > 20.6; },
    leaving: (g: Guest) => house.part(g.x, g.z) === 0 && Math.hypot(g.x, g.z - 11) < 3.5, path: pathTo,
  };
}
