// Everywhere somebody can stand in a house, and how near their eyes come there to whatever is really drawn.
import { raise } from "../src/inside/form";
import type { House } from "../src/inside/house";
import { keepOut } from "../src/inside/keep";
import { EYES } from "../src/walk/walker";

/** The nearest point `gap` has found the last time. */
const hit = { x: 0, y: 0, z: 0 };
export interface Near { /** The point that is so near, and in which part it lies. */ hx: number; hy: number; hz: number; k: number; x: number; y: number; z: number; far: number; what: string; part: string }
type Tri = Float64Array; // ax ay az, bx.., cx.., number of the surface
const CELL = 0.6, key = (i: number, j: number, k: number): number => (i + 512) * 1048576 + (j + 512) * 1024 + (k + 512);

function gap(px: number, py: number, pz: number, t: Tri): number {
  // (The nearest point of a triangle: Ericson, Real-Time Collision Detection.)
  const abx = t[3] - t[0], aby = t[4] - t[1], abz = t[5] - t[2], acx = t[6] - t[0], acy = t[7] - t[1], acz = t[8] - t[2], apx = px - t[0], apy = py - t[1], apz = pz - t[2], d1 = abx * apx + aby * apy + abz * apz, d2 = acx * apx + acy * apy + acz * apz, to = (x: number, y: number, z: number): number => { hit.x = x; hit.y = y; hit.z = z; return Math.hypot(px - x, py - y, pz - z); };
  if (d1 <= 0 && d2 <= 0) return to(t[0], t[1], t[2]); const bpx = px - t[3], bpy = py - t[4], bpz = pz - t[5], d3 = abx * bpx + aby * bpy + abz * bpz, d4 = acx * bpx + acy * bpy + acz * bpz; if (d3 >= 0 && d4 <= d3) return to(t[3], t[4], t[5]);
  const vc = d1 * d4 - d3 * d2; if (vc <= 0 && d1 >= 0 && d3 <= 0) { const v = d1 / (d1 - d3 || 1); return to(t[0] + v * abx, t[1] + v * aby, t[2] + v * abz); } const cpx = px - t[6], cpy = py - t[7], cpz = pz - t[8], d5 = abx * cpx + aby * cpy + abz * cpz, d6 = acx * cpx + acy * cpy + acz * cpz; if (d6 >= 0 && d5 <= d6) return to(t[6], t[7], t[8]);
  const vb = d5 * d2 - d1 * d6; if (vb <= 0 && d2 >= 0 && d6 <= 0) { const w = d2 / (d2 - d6 || 1); return to(t[0] + w * acx, t[1] + w * acy, t[2] + w * acz); } const va = d3 * d6 - d5 * d4; if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { const w = (d4 - d3) / (d4 - d3 + (d5 - d6) || 1); return to(t[3] + w * (t[6] - t[3]), t[4] + w * (t[7] - t[4]), t[5] + w * (t[8] - t[5])); }
  const n = 1 / (va + vb + vc || 1), v = vb * n, w = vc * n; return to(t[0] + abx * v + acx * w, t[1] + aby * v + acy * w, t[2] + abz * v + acz * w);
}

export interface Drawn { cells: Map<number, Tri[]>; names: string[]; parts: string[]; of: number[] }
/** All of a house as it is drawn, but for cloths: they give way. */
export function drawn(house: House): Drawn {
  const cells = new Map<number, Tri[]>(), names: string[] = [], parts: string[] = [], of: number[] = [], o = { x: 0, z: 0 };
  for (const [k, { name, room }] of house.parts.entries()) for (const s of room.surfaces) {
    if (s.hangs) continue; const id = names.length; names.push(s.name); parts.push(name); of.push(k); const g = raise({ surfaces: [s] }, 256); let b = g.next(); while (!b.done) b = g.next(); const { position: P, index: I } = b.value as unknown as { position: Float32Array; index: ArrayLike<number> };
    for (let q = 0; q < I.length; q += 3) { const t = new Float64Array(10); for (let c = 0; c < 3; c++) { const v = I[q + c] * 3; house.back(k, P[v], P[v + 2], o); t[c * 3] = o.x; t[c * 3 + 1] = P[v + 1]; t[c * 3 + 2] = o.z; } t[9] = id;
      const lo = [0, 1, 2].map((a) => Math.floor((Math.min(t[a], t[a + 3], t[a + 6]) - 0.3) / CELL)), hi = [0, 1, 2].map((a) => Math.floor((Math.max(t[a], t[a + 3], t[a + 6]) + 0.3) / CELL)); for (let i = lo[0]; i <= hi[0]; i++) for (let j = lo[1]; j <= hi[1]; j++) for (let l = lo[2]; l <= hi[2]; l++) { const n = key(i, j, l), list = cells.get(n); if (list) list.push(t); else cells.set(n, [t]); } }
  }
  return { cells, names, parts, of };
}
/** How far it is from there to whatever is drawn (0.3 m at most), and what that is. */
export function nearest(d: Drawn, x: number, y: number, z: number): { far: number; id: number; hx: number; hy: number; hz: number } {
  let far = 0.3, id = -1, hx = 0, hy = 0, hz = 0; for (const t of d.cells.get(key(Math.floor(x / CELL), Math.floor(y / CELL), Math.floor(z / CELL))) ?? []) { const g = gap(x, y, z, t); if (g < far) { far = g; id = t[9]; hx = hit.x; hy = hit.y; hz = hit.z; } } return { far, id, hx, hy, hz };
}
/** Every place (a net `step` wide) somebody gets to who comes in through the gate and goes on wherever they can. */
export function* places(house: House, step = 0.1, /** Without the places that are shut for the sake of one's eyes. */ bare = false): Generator<{ x: number; y: number; z: number }> {
  const { gate } = house.parts[0].room, open = (): boolean => true, seen = new Set<string>(), p = { x: gate.x, z: gate.z }, first = { x: gate.x, y: gate.y ?? house.floor(gate.x, gate.z, 0), z: gate.z }, todo = [first], name = (x: number, y: number, z: number): string => Math.round(x / step) + "," + Math.round(z / step) + "," + Math.round(y / 0.5);
  seen.add(name(first.x, first.y, first.z)); while (todo.length) {
    const a = todo.pop()!; yield a;
    for (let k = 0; k < 8; k++) { const w = k * Math.PI / 4; p.x = a.x + Math.cos(w) * step; p.z = a.z + Math.sin(w) * step; if (bare) for (let n = 0; n < 3; n++) house.solid(p, a.y, open); else keepOut(house, null, p, a, a.y, open); if (Math.hypot(p.x - a.x, p.z - a.z) > 0.45) continue; const y = house.floor(p.x, p.z, a.y); if (y === -Infinity || Math.abs(y - a.y) > 0.6) continue; const n = name(p.x, y, p.z); if (seen.has(n)) continue; seen.add(n); todo.push({ x: p.x, y, z: p.z }); }
  }
}
/** The heights one's eyes are at while one walks and breathes. */
const HEIGHTS = [EYES + 0.01, EYES - 0.045];
/** All places where one's eyes would be nearer than `least` to something. */
export function* tight(house: House, d: Drawn, least: number, step = 0.1): Generator<Near> { for (const { x, y, z } of places(house, step)) for (const up of HEIGHTS) { const { far, id, hx, hy, hz } = nearest(d, x, y + up, z); if (id >= 0 && far < least) yield { x, y, z, far, what: d.names[id], part: d.parts[id], k: d.of[id], hx, hy, hz }; } }
/** The worst of them for every surface, the worst first. */
export function tooNear(house: House, least = 0.2, step = 0.1): Near[] { const d = drawn(house), worst = new Map<string, Near>(); for (const n of tight(house, d, least, step)) { const w = n.part + n.what, was = worst.get(w); if (!was || n.far < was.far) worst.set(w, n); } return [...worst.values()].sort((a, b) => a.far - b.far); }
