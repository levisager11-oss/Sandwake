// Where the sea birds of the coast live: on the edge of the cliffs and on the stacks before them. They sail in the same air that
// carries an aircraft there, so from far away one sees where it rises.
import { edgeAt } from "./coast";
import { browAt, height, landAt, stackFar, stackIn, STACKS, WIDE } from "./lands";
import { rand2 } from "./noise";

/** Points of the line along which a colony lives, how far they lie apart along a cliff (m), and how far out from its edge. */
export const LINE = 9, APART = 45, OFF = 14;
/** So far behind the edge (m) lies the place where some of them sit, and how far round it (m). */
export const SITS = 13, ROUND = 3;
/** A place on the line: where it is, the way out to sea from it, how high the rock ends there, and the place near by where some of them sit. */
export interface Perch { x: number; z: number; nx: number; nz: number; top: number; sits: { x: number; y: number; z: number } }
export interface Colony { x: number; z: number; seed: number; /** Round a stack: the line ends where it begins. */ round: boolean; line: Perch[] }

/** Side of the squares along the cliffs with one colony at most (m). */
const CELL = 1000;
/** Onto the line that runs `out` metres before the edge, from a place not far from it. */
function onto(p: { x: number; z: number }, out: number, steps: number): boolean {
  for (let k = 0; k < steps; k++) { const e = edgeAt(p.x, p.z, 8), d = Math.max(-160, Math.min(160, e.out - out)); p.x -= e.nx * d; p.z -= e.nz * d; }
  return Math.abs(edgeAt(p.x, p.z, 8).out - out) < 4;
}

const sitsAt = (x: number, z: number): Perch["sits"] => { const p = { x, z }; onto(p, -SITS, 5); return { x: p.x, y: height("coast", p.x, p.z), z: p.z }; };
function onCliff(i: number, j: number): Colony | null {
  if (rand2(i, j, 521) > 0.72) return null;
  const p = { x: (i + rand2(i, j, 522)) * CELL, z: (j + rand2(i, j, 523)) * CELL }, x0 = p.x, z0 = p.z, l = landAt(x0, z0);
  if (l.land !== "coast" || l.depth < WIDE || Math.abs(edgeAt(x0, z0).out) > CELL * 0.75 || !onto(p, OFF, 12) || Math.hypot(p.x - x0, p.z - z0) > CELL) return null;
  const line: Perch[] = [], perch = (): Perch => { const { nx, nz } = edgeAt(p.x, p.z, 25); return { x: p.x, z: p.z, nx, nz, top: browAt(p.x - nx * OFF, p.z - nz * OFF), sits: sitsAt(p.x, p.z) }; }, middle = perch();
  for (const way of [-1, 1]) {
    p.x = middle.x; p.z = middle.z; let last = middle;
    for (let k = 0; k < (LINE - 1) / 2; k++) {
      p.x = last.x - last.nz * way * APART; p.z = last.z + last.nx * way * APART;
      if (!onto(p, OFF, 4)) return null;
      last = perch(); if (way < 0) line.unshift(last); else line.push(last);
    }
    if (way < 0) line.push(middle);
  }
  // (Below a rock that stands by itself before the cliff there is an edge as well, but none to sit on.)
  if (line.some((p) => p.sits.y < p.top - 40)) return null;
  return { x: middle.x, z: middle.z, seed: rand2(i, j, 524), round: false, line };
}
function onStack(i: number, j: number): Colony | null {
  const s = stackIn(i, j); if (!s) return null;
  const line = Array.from({ length: LINE }, (_, k): Perch => {
    const a = k / (LINE - 1) * 2 * Math.PI, nx = Math.cos(a), nz = Math.sin(a); let r = s.r;
    for (let n = 0; n < 5; n++) r -= stackFar(s, s.x + nx * r, s.z + nz * r) - OFF;
    return { x: s.x + nx * r, z: s.z + nz * r, nx, nz, top: s.top, sits: { x: s.x + nx * (r - OFF - SITS), y: height("coast", s.x + nx * (r - OFF - SITS), s.z + nz * (r - OFF - SITS)), z: s.z + nz * (r - OFF - SITS) } };
  });
  return { x: s.x, z: s.z, seed: rand2(i, j, 525), round: true, line };
}

const known = new Map<string, Colony | null>();
const kept = (key: string, make: () => Colony | null): Colony | null => {
  let c = known.get(key);
  if (c === undefined) { if (known.size > 400) known.clear(); known.set(key, c = make()); }
  return c;
};
/** All of them round a place. */
export function coloniesNear(x: number, z: number, reach: number): Colony[] {
  const out: Colony[] = [], look = (cell: number, name: string, make: (i: number, j: number) => Colony | null, more: number): void => {
    for (let i = Math.floor((x - reach - more) / cell); i <= Math.floor((x + reach + more) / cell); i++) for (let j = Math.floor((z - reach - more) / cell); j <= Math.floor((z + reach + more) / cell); j++) {
      const c = kept(name + i + "," + j, () => make(i, j));
      if (c && Math.hypot(c.x - x, c.z - z) <= reach) out.push(c);
    }
  };
  if (landAt(x, z).land !== "coast") return out;
  look(CELL, "c", onCliff, CELL); look(STACKS, "s", onStack, 0);
  return out;
}
