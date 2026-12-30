// Who works in the ironworks: casters with masks of leather and glass and aprons of hide, a smith and his helper, somebody who makes patterns; where each of them is, and the ways they take through the house. No picture in it.
import type { P3 } from "../form";
import type { House } from "../house";
import type { Cast, Casting, Guest, Place, Spot, Stop } from "../life";
import { ANCHOR } from "./anchor";
import { FORGE } from "./forge";
import { FORMS } from "./forms";
import { BED, HALL, LAND, LOOKOUT, RIVER, riverAt, SLAB, STAIR, THINGS, WHEEL } from "./hall";
import { REST } from "./rest";

/** Places on the ways that everybody takes, and between which of them one can walk in a straight line: on the landing, down the stair, along both sides of the river, over the bridge, to the doors, to the bellows and between them to the far wall. */
export const NODES: readonly (readonly [number, number])[] = [
  [0, 15.7], [7.2, 15.5], [-4.1, 15.0], /* on the landing: 0 to 2 */ [7.2, 7.2], [4.2, 7.5], /* the foot of the stair */ [4.2, 12.7], [0, 12.7], [-3.95, 12.7], /* before the landing: 5 to 7 */ [-3.95, 9.7], [-4.1, 3.5], [-4.2, -1.5], [-4.2, -6.5], /* down the left side: 8 to 11 */
  [4.2, 3.5], [4.2, -1.5], [4.2, -6.5], /* and the right: 12 to 14 */ [-7.1, 3.5], [7.1, -1.5], [-7.1, -6.5], /* before the doors: 15 to 17 */ [-4.75, -8.6], [-4.65, -12.6], [-4.65, -17.2], /* between the lungs: 18 to 20 */ [6.75, -8.4],
  /* (Whoever finds a guest standing on one of these leaves it out: from each to the next but one there must be nothing in the way, or next to nothing.) */ [-3.98, 7.2], [1.6, -1.5], [-1.4, -1.5], [7.2, 13.4], [5.9, 7.15],
];
export const WAYS: readonly (readonly [number, number])[] = [[0, 1], [0, 2], [1, 25], [25, 3], [3, 26], [26, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 22], [22, 9], [9, 10], [10, 11], [4, 12], [12, 13], [13, 14], [10, 24], [24, 23], [23, 13], [9, 15], [13, 16], [11, 17], [11, 18], [18, 19], [19, 20], [14, 21]];
/** On which of three grounds a place lies: 0 the landing and its stair, 1 left of the river, 2 right of it (before the landing both meet). */
const ground = (x: number, z: number): number => z > LAND.z || x > STAIR.x - 0.1 && z > STAIR.z + 0.1 ? 0 : z > BED.z1 ? (x < 0 ? 1 : 2) : x < (z > RIVER.end ? 0 : z < RIVER.fall ? riverAt(RIVER.fall) : riverAt(z)) ? 1 : 2;
/** The shortest way between two of these places. */
export function between(a: number, b: number): number[] {
  const far = NODES.map(() => Infinity), from = NODES.map(() => -1), open = new Set(NODES.keys()); far[a] = 0;
  while (open.size) { let n = -1; for (const k of open) if (n < 0 || far[k] < far[n]) n = k; open.delete(n); if (n === b || far[n] === Infinity) break; for (const [p, q] of WAYS) { const m = p === n ? q : q === n ? p : -1; if (m < 0) continue; const d = far[n] + Math.hypot(NODES[m][0] - NODES[n][0], NODES[m][1] - NODES[n][1]); if (d < far[m]) { far[m] = d; from[m] = n; } } }
  const out = [b]; while (out[0] !== a && from[out[0]] >= 0) out.unshift(from[out[0]]); return out;
}

export function ironFolk(house: Pick<House, "parts" | "part" | "into" | "back" | "opened">, { dice, night, add }: Casting): Cast {
  const at = (name: string): number => house.parts.findIndex((p) => p.name === name), RE = at("iron-rest"), FM = at("iron-forms"), FO = at("iron-forge"), HI = at("iron-anchor"), o = { x: 0, z: 0 }, put = (k: number, x: number, z: number): Spot => { house.back(k, x, z, o); return { x: o.x, z: o.z }; };
  const mask = (): "leather" | "glass" => dice() < 0.6 ? "leather" : "glass", caster = (home: Place, more: Parameters<typeof add>[1] = {}): number => add(home, { mask: mask(), apron: true, ...more }), into = (z: number): P3 => [riverAt(z), RIVER.low + 0.02, z];
  // --- In the hall: one draws the slag from the river; one sees to the wheel now and then, and goes for iron; two stand and talk; one sits on the ingots; one looks down from the landing -----------
  { const z = 1.55, x = riverAt(z) + 2.05; caster({ part: 0, x, z: z + 0.25, yaw: -Math.PI / 2 - 0.10, does: "rakes", at: into(z) }); }
  { const wheel: Stop = { part: 0, x: WHEEL.x + 1.28, z: WHEEL.z + 0.82, yaw: -Math.PI / 2 + 0.55, does: "turns", at: [WHEEL.x + 0.86, 1.22, WHEEL.z + 0.34], stays: 15 }, pour: Stop = { part: 0, x: 3.72, z: 5.6, yaw: -Math.PI / 2, does: "rakes", at: [2.1, BED.melt + 0.06, 6.0], stays: 16 }; caster(wheel, { round: [wheel, { ...pour, x: 4.35 }] }); }
  { const [bx, bz] = THINGS.basin, [tx, tz] = [-1.72, 18.55]; caster({ part: 0, x: bx - 0.98, z: bz, yaw: Math.PI / 2, does: "carries" }, { round: [{ part: 0, x: bx - 0.98, z: bz, yaw: Math.PI / 2, does: "stands", stays: 6 }, { part: FO, x: tx, z: tz, yaw: -Math.PI / 2, does: "carries", stays: 5 }], mask: "leather" }); }
  /* (In the corner, so that the way along the wall stays free.) */ const talkA = caster({ part: 0, x: 5.12, z: 4.60, yaw: Math.PI / 2 - 0.1, does: "stands" }, { there: !night }), talkB = caster({ part: 0, x: 6.10, z: 4.48, yaw: -Math.PI / 2 - 0.1, does: "stands" }, { there: !night });
  const [ix, iz] = THINGS.ingots[1], sitter = caster({ part: 0, x: ix + 0.47, z: iz, yaw: Math.PI / 2 + 0.1, does: "sits", seat: 0.45 });
  const watcher = add({ part: 0, x: 2.35, z: LAND.z + 0.62, yaw: 0.12, does: "stands", y: LAND.y });
  // --- In the rooms: the one who plays, one who watches, one asleep by the warm wall; the smith and whoever keeps the coals; whoever makes the patterns -------------------------
  const [tx, tz] = REST.table, player = add({ part: RE, x: tx, z: tz - 0.70, yaw: Math.PI, does: "squats", y: 0.15 }); add({ part: RE, x: tx - 1.22, z: tz + 0.28, yaw: Math.PI / 2, does: "squats", y: 0.14 }, { there: dice() < 0.6 }); add({ part: RE, x: -1.92, z: REST.z1 - REST.deep / 2 - 0.02, yaw: Math.PI / 2, does: "sleeps", y: 0.60 });
  const [ax, az] = FORGE.anvil, [fx, fz] = FORGE.hearth; /* (A hand's breadth to the left of what they strike: so the hammer goes up beside their head, not through it.) */ caster({ part: FO, x: ax - 0.12, z: az + 0.62, yaw: 0, does: "hammers", at: [ax + 0.05, FORGE.face, az] }, { mask: "leather", there: !night }); caster({ part: FO, x: fx + 0.72, z: fz - FORGE.half[1] - 0.52, yaw: Math.PI + 0.35, does: "tends", at: [fx + 0.10, FORGE.high + 0.12, fz - 0.20] });
  const [bx, bz] = FORMS.bench, maker = add({ part: FM, x: bx + 0.62, z: bz - FORMS.half[1] - 0.38, yaw: Math.PI, does: "kneads", at: [bx + 0.45, FORMS.high + 0.10, bz - 0.06] }, { mask: "glass", there: !night });
  // The one with the mask of green glass is in one haven of three, and never where one would look for them.
  if (Math.floor(dice() * 3) === 0) { const k = Math.floor(dice() * 3); add(k === 0 ? { part: HI, x: -2.55, z: 21.75, yaw: Math.PI - 0.95, does: "studies", at: [-1.35, 1.35, 23.35] } : k === 1 ? { part: 0, x: LOOKOUT.x - 1.55, z: 16.05, y: LAND.y, yaw: Math.PI - 0.35, does: "stands" } : { part: FM, x: 0.95, z: 16.9, yaw: Math.PI / 2, does: "studies", at: [FORMS.w - 0.42, 1.25, 16.95] }, { mask: "green" }); } else add({ part: 0, x: 0, z: 0, yaw: 0, does: "stands" }, { there: false });

  // --- How they get from one place to another -------------------------------------------------------------------------------------
  /** Which of the places one goes to first: the nearest on the same ground. */
  const nearest = (x: number, z: number): number => { const g = ground(x, z); let best = 0, least = Infinity; NODES.forEach(([nx, nz], k) => { if (ground(nx, nz) !== g) return; const d = Math.hypot(nx - x, nz - z); if (d < least) { least = d; best = k; } }); return best; };
  /** From inside a room to its door, round what stands there. */
  const ways: Record<number, readonly (readonly [number, number])[]> = { [RE]: [[0.75, 15.3]], [FM]: [[0.05, 17.6]], [FO]: [[-1.72, 17.6], [-1.55, 15.9]], [HI]: [[0, 17.4]] };
  function path(m: Spot, to: Place): Spot[] {
    const from = house.part(m.x, m.z), end = put(to.part, to.x, to.z), out: Spot[] = []; let { x, z } = m; const go = (q: Spot): void => { out.push(q); x = q.x; z = q.z; };
    if (from === to.part && from !== 0) { go(end); return out; }
    if (from !== 0) { house.into(from, x, z, o); const z0 = o.z; for (const [a, b] of ways[from] ?? []) if (b < z0 + 0.4) go(put(from, a, b)); go(put(from, 0, 14.6)); go(put(from, 0, 11.3)); }
    const goal = to.part === 0 ? end : put(to.part, 0, 11.3), a = nearest(x, z), b = nearest(goal.x, goal.z), all = between(a, b); let list = all.map((k): Spot => ({ x: NODES[k][0], z: NODES[k][1] }));
    // (Not back to a place one has passed already, nor on to one beyond where one wants to go.)
    if (list.length > 1 && ground(x, z) === ground(list[1].x, list[1].z) && turnsBack({ x, z }, list[0], list[1])) list = list.slice(1); if (list.length > 1 && ground(goal.x, goal.z) === ground(list[list.length - 2].x, list[list.length - 2].z) && turnsBack(goal, list[list.length - 1], list[list.length - 2])) list = list.slice(0, -1);
    if (list.length === 1 && ground(x, z) === ground(goal.x, goal.z) && Math.hypot(goal.x - x, goal.z - z) < 2.4) list = []; for (const q of list) go(q); go(goal);
    if (to.part !== 0) { go(put(to.part, 0, 14.6)); for (const [p, q] of [...(ways[to.part] ?? [])].reverse()) if (q < to.z + 0.4) go(put(to.part, p, q)); go(end); } return out;
  }
  const turnsBack = (p: Spot, a: Spot, b: Spot): boolean => { const ux = b.x - a.x, uz = b.z - a.z, l = Math.hypot(ux, uz), t = ((p.x - a.x) * ux + (p.z - a.z) * uz) / l, off = Math.abs((p.x - a.x) * uz - (p.z - a.z) * ux) / l; return t > 0 && t < l && off < 0.55; };
  // Whoever shows the way stops beside the bellows: at the wheel, as long as the slab is down; else at what lies behind it.
  const wheel: Place = { part: 0, x: -5.55, z: -8.35, yaw: 1.85, does: "points", at: [WHEEL.x - 0.6, WHEEL.y + 0.35, WHEEL.z] }, behind: Place = { part: 0, x: -5.75, z: -9.0, yaw: 0.25, does: "points", at: [SLAB.x, 1.45, HALL.back] };
  return {
    player, guides: [sitter, watcher, maker], talkers: [talkA, talkB], get last() { return house.opened > 0.8 ? behind : wheel; },
    found(g: Guest) { if (house.part(g.x, g.z) !== HI) return false; house.into(HI, g.x, g.z, o); return o.z > ANCHOR.z - ANCHOR.r; },
    near(g: Guest) { const k = house.part(g.x, g.z); return k === HI || k === 0 && g.z < -7.4 && g.x < -1; },
    leaving: (g: Guest) => g.y > 1.5 && Math.hypot(g.x, g.z - 16.5) < 3.2, path,
  };
}
