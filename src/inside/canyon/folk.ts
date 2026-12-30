// Who lives in the hanging village, where each of them is and what they do there, and the ways they take: over two stairs, along the galleries, through the doors. No picture in it.
import type { House } from "../house";
import type { Cast, Casting, Guest, Place, Spot, Stop } from "../life";
import { DYE } from "./dye";
import { BENCH, CLEFT, front, HATCH, KITCHEN, L2, L3, LOOM, STAIR1, STAIR2 } from "./plan";
import { REST } from "./rest";
import { TIDE } from "./tide";
import { WOOL } from "./wool";

const F = (s: number, o: number): [number, number] => { const p = front(s, 0, o); return [p[0], p[2]]; };
/** Places between which one can walk in a straight line, each on its floor (0 to 2), and which of them are neighbours. */
type Node = readonly [x: number, z: number, y: number];
const X1 = (STAIR1.x0 + STAIR1.x1) / 2 + 0.05, NODES: Record<string, Node> = {
  gate: [0, 4.75, 0], middle: [0.35, 0.6, 0], loom: [0.35, -2.75, 0], kitchen: [4.7, -2.9, 0], under: [4.95, 0.2, 0], bench: [2.55, 4.85, 0], foot: [X1, 5.05, 0], west: [-2.6, -1.0, 0], corner: [-5.35, -1.4, 0], arches: [...F(4.7, 0.95), 0], south: [-3.5, 4.35, 0],
  on1: [X1, STAIR1.z0 - 0.1, 0.1], top1: [X1, STAIR1.z1 - 0.55, L2], north: [5.45, -3.6, L2], inner: [4.62, -1.6, L2], inner2: [4.62, 2.45, L2], east: [5.6, 3.2, L2], turn: [4.6, 5.35, L2], over: [0, 5.4, L2], window: [-3.2, 5.72, L2], landing: [-5.4, 5.35, L2],
  foot2: [...F(STAIR2.s0 - 0.35, 0.78), L2], on2: [...F(STAIR2.s0 + 0.5, 0.78), L2 + 0.4], top2: [...F(STAIR2.s1 + 0.35, 0.80), L3], high: [...F(9.6, 0.80), L3], hatch: [HATCH.x - 0.05, CLEFT.north + 0.75, L3],
}, WAYS = "gate-middle middle-loom loom-kitchen middle-kitchen middle-under under-kitchen gate-bench bench-foot gate-foot middle-bench middle-west loom-west west-corner corner-arches arches-south south-gate middle-gate foot-on1 on1-top1 top1-north top1-inner north-inner inner-inner2 inner2-east inner2-turn east-turn turn-over over-window window-landing landing-foot2 foot2-on2 on2-top2 top2-high high-hatch".split(" ").map((w) => w.split("-") as [string, string]);
const names = Object.keys(NODES), far = (a: Node, b: Node): number => Math.hypot(a[0] - b[0], a[1] - b[1], (a[2] - b[2]) * 1.2), next: Record<string, string[]> = Object.fromEntries(names.map((n) => [n, WAYS.filter((w) => w.includes(n)).map(([a, b]) => a === n ? b : a)]));
/** The shortest way from node to node. */
function route(from: readonly (readonly [string, number])[], to: readonly (readonly [string, number])[]): string[] {
  const cost: Record<string, number> = {}, came: Record<string, string> = {}, open = new Set(names), end = new Map(to); for (const [n, c] of from) cost[n] = c;
  while (open.size) { let n = ""; for (const k of open) if (cost[k] !== undefined && (!n || cost[k] < cost[n])) n = k; if (!n) break; open.delete(n); for (const k of next[n]) { const c = cost[n] + far(NODES[n], NODES[k]); if (cost[k] === undefined || c < cost[k]) { cost[k] = c; came[k] = n; } } }
  let best = "", least = Infinity; for (const [n, c] of end) if (cost[n] !== undefined && cost[n] + c < least) { least = cost[n] + c; best = n; } const out: string[] = []; for (let n = best; n; n = came[n]) out.unshift(n); return out;
}
/** Which node lies before each of the three doors (plan.ts, DOORS). */
const BEFORE = ["north", "east", "north"] as const;

export function canyonFolk(house: Pick<House, "parts" | "part" | "into" | "back">, { dice, night, add }: Casting): Cast {
  const at = (name: string): number => house.parts.findIndex((p) => p.name === name), WO = at("canyon-wool"), DY = at("canyon-dye"), RE = at("canyon-rest"), TI = at("canyon-tide"), o = { x: 0, z: 0 }, put = (k: number, x: number, z: number): Spot => { house.back(k, x, z, o); return { x: o.x, z: o.z }; }, IN = Math.PI / 2;
  // --- Who is there ---------------------------------------------------------------------------------------------------------
  // Two at the loom, one a floor above the other; one at the hearth.
  add({ part: 0, x: -1.85, z: -4.08, y: 0.45, yaw: 0.02, does: "weaves", seat: 0.45, at: [-1.85, 1.12, LOOM.z + 0.12] }); add({ part: 0, x: 0.75, z: -4.05, y: L2 + 0.45, yaw: -0.05, does: "weaves", seat: 0.45, at: [0.70, L2 + 1.10, LOOM.z + 0.12] }, { there: !night });
  add({ part: 0, x: CLEFT.east - 0.36, z: KITCHEN.z - 0.10, yaw: IN + 0.06, does: "stirs", at: [CLEFT.east + 0.50, 1.18, KITCHEN.z + 0.02] });
  // Two who talk before an arch, with the canyon behind them.
  { const [ax, az] = F(8.42, 0.92), [bx, bz] = F(7.50, 1.02), a = Math.atan2(bx - ax, -(bz - az)); add({ part: 0, x: ax, z: az, yaw: a - 0.25, does: "stands" }, { there: !night }); add({ part: 0, x: bx, z: bz, yaw: a + Math.PI + 0.25, does: "stands" }, { there: !night }); }
  // Somebody carries wool from the dyers to where it is kept, and stops at the rail on the way.
  { const wet: Stop = { part: DY, x: 0.05, z: 15.35, yaw: Math.PI, does: "stands", stays: 5 }, dry: Stop = { part: WO, x: -0.9, z: 15.55, yaw: Math.PI + 1.3, does: "carries", stays: 6 }, /* (Where the gallery is wide enough for two.) */ looks: Stop = { part: 0, x: 4.42, z: 3.45, y: L2, yaw: -IN, does: "stands", stays: 7 }; add({ part: 0, x: 4.42, z: 3.45, y: L2, yaw: -IN, does: "carries" }, { round: [looks, wet, dry] }); }
  // One dyer or two, each at a vat (the second one now and then sits beside the board instead); one who winds wool beside the wheel.
  const watches = dice() < 0.6;
  { const [ax, az, ar] = DYE.vats[1], [bx, bz, br] = DYE.vats[3]; add({ part: DY, x: ax + ar + 0.42, z: az - 0.05, y: L2, yaw: -IN - 0.05, does: "stirs", at: [ax + 0.26, L2 + 0.74, az] }); add({ part: DY, x: bx - br - 0.40, z: bz + 0.10, y: L2, yaw: IN + 0.1, does: "stirs", at: [bx - 0.26, L2 + 0.74, bz] }, { there: !night && !watches }); }
  add({ part: WO, x: 0.45, z: WOOL.wheel[2] - 1.55, y: L2 + 0.37, yaw: Math.PI - 0.55, does: "winds", seat: 0.37 });
  // Where one rests: one before the board, one who watches, one asleep.
  const [tx, tz] = REST.table, player = add({ part: RE, x: tx, z: tz - 0.70, yaw: Math.PI, does: "squats", y: L2 + 0.15 }); add({ part: RE, x: tx - 1.22, z: tz + 0.28, yaw: IN, does: "squats", y: L2 + 0.14 }, { there: watches }); add({ part: RE, x: REST.w + 0.62, z: 17.33, yaw: 0, does: "sleeps", y: L2 + 0.56 });
  // One sits beside the gate, and knows the way; so does the one who carries the wool.
  const sitter = add({ part: 0, x: BENCH.south[0] + 0.42, z: CLEFT.south - BENCH.deep * 0.55, y: BENCH.high, yaw: 0.05, does: "sits", seat: BENCH.high }), carrier = 5;
  // The one with the mask of green glass is in one haven of three, and never where one would look for them.
  if (Math.floor(dice() * 3) === 0) { const k = Math.floor(dice() * 3), [sx, sz] = F(9.18, 1.95), h: Place = k === 0 ? { part: TI, x: 1.75, z: TIDE.z + 0.70, y: L3, yaw: IN + 0.35, does: "studies", at: [2.75, L3 + 1.45, TIDE.z + 1.15] } : k === 1 ? { part: 0, x: sx, z: sz, y: L3, yaw: -IN - 0.2, does: "stands" } : { part: DY, x: 0.35, z: 19.05, y: L2, yaw: 0.1, does: "stands" }; add(h, { mask: "green" }); } else add({ part: 0, x: 0, z: 0, yaw: 0, does: "stands" }, { there: false });

  // --- How they get from one place to another -------------------------------------------------------------------------------------
  const doorOf = (k: number): string => BEFORE[[0, 1, 2].find((j) => { const p = house.parts[k]; return Math.abs(p.turn - [IN, IN, Math.PI][j]) < 0.01 && (j === 2 || Math.sign(p.z ?? 0) === (j ? 1 : -1)); }) ?? 0];
  /** The nodes one can go to straight from a place, and how far it is to each. */
  const round = (x: number, z: number, y: number): [string, number][] => { const all = names.map((n): [string, number] => [n, Math.abs(NODES[n][2] - y) > 1.2 ? Infinity : Math.hypot(NODES[n][0] - x, NODES[n][1] - z)]).sort((a, b) => a[1] - b[1]); return all.slice(0, 1).map(([n, d]) => [n, d * 1.5]); };
  function path(from: Spot, to: Place): Spot[] {
    const k = house.part(from.x, from.z), end = put(to.part, to.x, to.z), out: Spot[] = [], y0 = (from as { y?: number }).y ?? 0; if (k === to.part && k !== 0) return [end];
    if (k !== 0 && k !== TI) { house.into(k, from.x, from.z, o); if (Math.abs(o.x) > 0.5 || o.z > 15.6) out.push(put(k, 0, 15.1)); out.push(put(k, 0, 14.2), put(k, 0, 11.9)); } else if (k === TI) out.push(put(TI, 0, 15.2), put(TI, 0, 11.9));
    const a = k === TI ? [["hatch", 0]] as const : k !== 0 ? [[doorOf(k), 0]] as const : round(from.x, from.z, y0), y1 = to.y ?? (to.part ? L2 : 0), b = to.part === TI ? [["hatch", 0]] as const : to.part !== 0 ? [[doorOf(to.part), 0]] as const : round(end.x, end.z, y1), way = route(a, b);
    // (Whoever stands beside the way does not first go back to its beginning.)
    for (const [i, n] of way.entries()) { const [x, z] = NODES[n], p = i ? null : out[out.length - 1] ?? from, q = NODES[way[i + 1]]; if (p && q && way.length > 1) { const ux = q[0] - x, uz = q[1] - z, l = Math.hypot(ux, uz), s = ((p.x - x) * ux + (p.z - z) * uz) / l; if (s > 0.35 && Math.abs((p.x - x) * uz - (p.z - z) * ux) / l < 0.55) continue; } out.push({ x, z }); }
    if (to.part !== 0) out.push(put(to.part, 0, to.part === TI ? 12.3 : 11.9), put(to.part, 0, to.part === TI ? 15.4 : 14.5)); out.push(end); return out;
  }
  const [lx, lz] = F(9.78, 2.0), top: Place = { part: 0, x: lx, z: lz, y: L3, yaw: 0.05, does: "points", at: [HATCH.x, L3 + 1.35, CLEFT.north + 0.1] };
  return {
    player, guides: [sitter, carrier], talkers: [3, 4], last: top,
    found(g: Guest) { if (house.part(g.x, g.z) !== TI) return false; house.into(TI, g.x, g.z, o); return o.z > TIDE.z - TIDE.r + 0.2; },
    near(g: Guest) { const k = house.part(g.x, g.z); return k === TI || k === 0 && g.y > L3 - 1 && g.z < -1.6; },
    leaving: (g: Guest) => house.part(g.x, g.z) === 0 && g.y < 1 && Math.hypot(g.x, g.z - 5.6) < 2.6, path,
  };
}
