// Who lives in a haven in the salt, and the ways they take through the white house: along the pools, over the dams between them, through the three doors. No picture in it.
import type { House } from "../house";
import type { Cast, Casting, Guest, Place, Spot, Stop } from "../life";
import { graph } from "../ways";
import { BASIN, SALT, SLUICE } from "./hall";
import { GARDEN } from "./garden";
import { PAN } from "./pan";
import { GLOW } from "./rest";
import { SHELLS } from "./shells";

export function saltFolk(house: House, { dice, night, add }: Casting): Cast {
  const at = (name: string): number => house.parts.findIndex((p) => p.name === name), GA = at("salt-garden"), PA = at("salt-pan"), RE = at("salt-rest"), HI = at("salt-shells"), o = { x: 0, z: 0 }, put = (k: number, x: number, z: number): Spot => { house.back(k, x, z, o); return { x: o.x, z: o.z }; };
  // --- Who is there ---------------------------------------------------------------------------------------------------------
  const [px, pz] = PAN.at; add({ part: PA, x: px + 0.35, z: pz - PAN.hz - 0.52, yaw: Math.PI + 0.1, does: "stirs", at: [px + 0.42, PAN.rim + 0.04, pz - 0.35] }); add({ part: PA, x: px - 0.95, z: pz - PAN.hz - 0.62, yaw: Math.PI - 0.15, does: "tends", at: [px - 0.80, 0.22, pz - PAN.hz + 0.02] }, { there: !night });
  const [tx, tz] = GLOW.table, player = add({ part: RE, x: tx, z: tz - 0.70, yaw: Math.PI, does: "squats", y: 0.15 }); add({ part: RE, x: tx - 1.22, z: tz + 0.28, yaw: Math.PI / 2, does: "squats", y: 0.14 }, { there: dice() < 0.7 }); add({ part: RE, x: GLOW.w + 0.62, z: 17.32, yaw: 0, does: "sleeps", y: 0.58 });
  // In the garden somebody looks after the young twigs; now and then they go to the other trough.
  const g1: Stop = { part: GA, x: GARDEN.w - GARDEN.trough.wide - 0.42, z: 17.35, yaw: Math.PI / 2, does: "studies", at: [GARDEN.w - 0.55, 1.0, 17.45], stays: 16 }; add(g1, { round: [g1, { part: GA, x: -GARDEN.w + GARDEN.trough.wide + 0.42, z: 18.4, yaw: -Math.PI / 2, does: "studies", at: [-GARDEN.w + 0.55, 1.0, 18.3], stays: 14 }] });
  // In the hall one carries brine from the last pool to the boiling house, two talk beside the water, one rakes along a pool, one sits under a pane.
  const pan = house.parts[PA], side = Math.sign(pan.turn), dip: Stop = { part: 0, x: side * 2.95, z: -3.6, yaw: -side * Math.PI / 2, does: "stands", stays: 5 }, mouth = put(PA, 0, 11.6);
  add({ ...dip, does: "carries" }, { round: [dip, { part: 0, x: mouth.x, z: mouth.z, yaw: 0, does: "carries", stays: 0.2 }, { part: PA, x: 1.35, z: 15.6, yaw: Math.PI / 2, does: "carries", stays: 6 }, { part: 0, x: mouth.x, z: mouth.z, yaw: 0, does: "carries", stays: 0.2 }] });
  /* (Close to the wall: between the basin and it one has to get past them.) */ const t1 = add({ part: 0, x: -4.42, z: 8.45, yaw: 0.12, does: "stands" }, { there: !night }), t2 = add({ part: 0, x: -4.34, z: 7.42, yaw: Math.PI + 0.12, does: "stands" }, { there: !night });
  const benches = house.parts[0].room.surfaces.flatMap((s) => { const m = /^bench bay (-?1) (\d)$/.exec(s.name); return m ? [[+m[1], SALT.z0 + SALT.bay * (+m[2] + 0.5)] as const] : []; }), [be, bz] = benches[Math.floor(dice() * benches.length)], sitter = add({ part: 0, x: be * (SALT.w - 0.30), z: bz + (dice() < 0.5 ? -0.7 : 0.7), yaw: -be * Math.PI / 2, does: "sits", seat: 0.44 });
  const rakes: Stop = { part: 0, x: -side * 2.95, z: 1.5, yaw: side * Math.PI / 2, does: "stirs", at: [-side * 2.2, 0.55, 1.5], stays: 13 }; add(rakes, { there: !night, round: [rakes, { ...rakes, z: -0.1, at: [-side * 2.2, 0.55, -0.1], stays: 11 }] });
  // The one with the mask of green glass is in one haven of three, and never where one would look for them.
  if (Math.floor(dice() * 3) === 0) { const k = Math.floor(dice() * 3); add(k === 0 ? { part: HI, x: 1.7, z: SHELLS.z + 2.2, yaw: Math.PI - 0.5, does: "studies", at: [1.2, SHELLS.y + 1.5, SHELLS.z + SHELLS.r - 0.15] } : k === 1 ? { part: 0, x: 3.9, z: -15.9, yaw: Math.PI - 0.7, does: "stands" } : { part: GA, x: 0.4, z: 19.75, yaw: 0.2, does: "stands" }, { mask: "green" }); } else add({ part: 0, x: 0, z: 0, yaw: 0, does: "stands" }, { there: false });

  // --- The ways: both long sides, joined before the gate, over every dam and behind the basin; and in through each door ------------------------------------------
  const L = 3.75, zs = [14.6, 8.35, 3.35, -1.65, -6.75, -11.4, -15.95], nodes: Spot[] = [], links: [number, number][] = []; for (const [i, z] of zs.entries()) { nodes.push({ x: -L, z }, { x: L, z }); if (i) links.push([i * 2 - 2, i * 2], [i * 2 - 1, i * 2 + 1]); if (i !== 5) links.push([i * 2, i * 2 + 1]); }
  for (const k of [GA, PA, RE]) { const a = nodes.length, e = put(k, 0, 10.85); nodes.push({ x: e.x, z: e.z }, put(k, 0, 12.2), put(k, 0, 14.75)); links.push([a, a + 1], [a + 1, a + 2]); /* (On its long side it lies between two others.) */ const s = e.x > 0 ? 1 : 0; for (let i = 1; i < zs.length; i++) if (e.z <= zs[i - 1] && e.z >= zs[i]) links.push([a, (i - 1) * 2 + s], [a, i * 2 + s]); }
  const inner: Record<number, [number, number][]> = { [GA]: [[0, 15.3], [0, 17.0], [0, 18.6], [0.1, 19.6]], [PA]: [[0.4, 15.9], [-0.9, 16.6]], [RE]: [[1.0, 15.2], [1.9, 17.4]] }; for (const [i, k] of [GA, PA, RE].entries()) { let last = 14 + i * 3 + 2; for (const [x, z] of inner[k]) { nodes.push(put(k, x, z)); links.push([last, nodes.length - 1]); last = nodes.length - 1; } }
  // (Down the steps and through the hatch nobody goes but the guest and whoever is there already.)
  const ways = graph(nodes, links, (a, b) => { const k = house.part(a.x, a.z); if (k !== house.part(b.x, b.z)) return false; if (k) return true; for (let i = 0; i <= 8; i++) { const x = a.x + (b.x - a.x) * i / 8, z = a.z + (b.z - a.z) * i / 8, q = { x, z }; house.parts[0].room.solid(q, 0); if (Math.hypot(q.x - x, q.z - z) > 0.02) return false; } return true; });
  const wheel: Place = { part: 0, x: SLUICE.x + 0.95, z: SLUICE.z - 1.0, yaw: -Math.PI / 2 + 0.75, does: "points", at: [SLUICE.x + 0.2, SLUICE.high, SLUICE.z] }, below: Place = { part: 0, x: POINT, z: -10.6, yaw: -Math.PI / 2 - 0.35, does: "points", at: [0.4, -1.4, -12.2] };
  return {
    player, guides: [sitter, t1], talkers: [t1, t2],
    // (As long as water stands in the basin they point at the wheel; then down the steps.)
    get last() { return house.opened < 1 ? wheel : below; },
    found: (g: Guest) => { if (house.part(g.x, g.z) !== HI) return false; house.into(HI, g.x, g.z, o); return o.z > SHELLS.z - SHELLS.r; }, near: (g: Guest) => house.part(g.x, g.z) === HI || g.y < -0.5 && g.z < BASIN.z1,
    leaving: (g: Guest) => house.part(g.x, g.z) === 0 && Math.hypot(g.x, g.z - 15.4) < 3.5, path: (from: Spot, to: Place) => ways(from, put(to.part, to.x, to.z)),
  };
}
const POINT = 3.2;
