// How the iron works in the black land are laid out: four ways in which one can have grown, one for those that somebody has
// drawn first, and what is left of one when the lava has come back. See forge.ts for the space it all lies in.
import { WIND } from "./dunes";
import { Builder, flowAt, type Arch, type Lie, type P3, type Works } from "./forge";
import { inX, inZ } from "./stilts";

export type Kind = "warm" | "cold" | "left";

/** The works of a haven: `i`, `j` its square in the net, `wall` the direction from the table to it, `ground` how high the ground lies (to the right of the
 * table's middle, and from there away from the works). The same every time, and in small steps. */
export function* layForge(i: number, j: number, kind: Kind, wall: number, ground: Lie): Generator<undefined, Works> {
  const mod = (n: number, m: number): number => ((n % m) + m) % m, seed = (i * 7919 + j * 104729) | 0;
  // (Neighbours in the net never get the same one, unless both are cold.)
  const [plan, lay] = kind === "cold" ? BATTERY : GROWN[mod(i * 2 + j * 3, GROWN.length)];
  const b: Builder = new Builder(seed, plan, (x, z) => ground(x, z - b.w.far)), c = Math.cos(wall), s = Math.sin(wall);
  b.w.strict = kind === "cold"; b.w.left = kind === "left";
  yield* lay(b, [c * WIND.x + s * WIND.z, c * WIND.z - s * WIND.x]);
  if (kind === "left") { yield; forsake(b); }
  return b.w;
}
type Blows = readonly [number, number];
type Steps = Generator<undefined, void>;

const hearth = (u: number, y: number, w: number, h: number, deep = 4.4): Arch => ({ u, y, w, h, deep, heat: 1, kind: "hearth" });
const room = (u: number, y: number, w = 1.1, h = 1.9): Arch => ({ u, y, w, h, deep: 0.9, heat: 1, kind: "room" });
/** Little windows and doors in the great walls, in rows, wherever no hearth is: somebody lives in every hole. */
function windows(b: Builder, arches: Arch[], half: number, y0: number, y1: number, p: number): void {
  const taken = [...arches];
  for (let y = y0; y < y1 - 2.6; y += 3.7) for (let u = -half + 2.2; u < half - 1.6; u += b.between(2.8, 4.6)) if (b.chance(p) && taken.every((a) => Math.abs(a.u - u) > a.w / 2 + 1.7 || y > a.y + a.h + 1.4)) arches.push({ ...room(u, y + b.between(-0.3, 0.3), b.between(0.8, 1.3), b.between(1.2, 2)), heat: b.chance(0.7) ? b.between(0.5, 1) : 0.05 });
}
/** A paved floor on the lava before a wall. Gives its height. */
function paved(b: Builder, x: number, z: number, hx: number, hz: number): number { const top = b.under(x, z, hx, hz).high + 0.25; b.bank(x, z, hx, hz, top, { lean: 0.02 }); return top; }

// --- Those that have grown -------------------------------------------------------------------------------------------
/** Three furnaces side by side in one great wall, and one chimney for all of them, as high as a chimney can be. */
function* stack(b: Builder): Steps {
  const { w } = b, e = b.chance(0.5) ? 1 : -1, T = w.level = b.between(-5, -3.8); w.far = Math.round(b.between(88, 91));
  b.flow(b.between(-2, 2), -10, 42, 27, T, 5.5, 17);
  const floor = paved(b, 0, 34.5, 28, 9.5), face = b.bank(0, 19, 25.5, 7, T + 0.3, { rail: true }), high = Math.min(8.8, T - floor - 3);
  for (const k of [-1, 0, 1]) { face.arches.push(hearth(k * 15.5, floor, 6.4, high)); b.furnace(k * 15.5, 19, T + 0.3, T + b.between(10, 11.4), 4.3, k === -e ? 0.7 : 1); }
  windows(b, face.arches, 25.5, floor, T, 0.62);
  // Where the furnaces are fed: an iron way behind them, as high as their mouths, with rails on it.
  b.way([-e * 21.5, T + 8.4, 12.6], [e * 21.5, T + 8.4, 12.6], 2.6, "iron", true); b.way([e * 31, T + 0.1, 0.5], [e * 21.5, T + 8.4, 11.2], 1.8, "iron");
  b.arrive(e * 7.75, 25.4, e * 3);
  yield;
  // The great chimney, and the long flue that leads the smoke up to it.
  const cx = -e * 25, cz = -18; w.mark = { kind: "chimney", x: cx, z: cz, y: T, top: b.under(cx, cz, 4, 4).high + b.between(60, 64), r: 3.9, turn: 0 };
  b.stack(cx, cz, T, w.mark.top, 3.9, { r1: 2.05, smoke: 1, great: true });
  { const ax = -e * 15.5, az = 11, dx = cx - ax, dz = cz - az, l = Math.hypot(dx, dz); b.house((ax + cx) / 2, (az + cz) / 2, l / 2 - 2, 1.35, { turn: Math.atan2(-dz, dx), wall: 1.3, peak: 1.1, cover: "vault", lit: 0, y: T - 0.2 }); }
  b.house(e * 17.5, -13, 8.4, 5.2, { turn: b.askew(0.08), wall: 5, cover: "iron", smithy: true, lit: 1 }); b.blow(e * 16.5, -4.4, T, 3, b.askew(0.05));
  w.pipes.push({ path: [[e * 16.5, T + 0.9, -4.4], [e * 15.8, T + 0.9, 6], [e * 15.5, T + 1.2, 14]], r: 0.42 }, { path: [[e * 12, T + 0.9, -3.4], [1, T + 0.9, 4], [0, T + 1.2, 14]], r: 0.42 });
  b.heap(e * 34, 9, 4.4, "coal", { y: T }); b.heap(-e * 33, 6, 4.8, "ore", { y: T });
  yield* b.dwell(8, -38, 38, -32, 4);
  yield;
  // Below: the hall in which it is cast, bars of iron, and what the furnaces have spat out.
  b.house(-e * 13.5, 35.5, 11.5, 5.6, { y: floor, turn: 0, wall: 4.6, peak: 3.2, cover: "hall", lit: 1, bays: 5 });
  b.store(e * 19, 33, 4.6, 2, "bars", 0, floor); b.store(e * 20, 39.5, 5, 1.8, "plates", 0, floor);
  tip(b, e * 40, 33, 12.5, [e * 36, T + 0.4, 8]); b.heap(-e * 39, 36, 8, "scrap");
}

/** Slag, tipped from an iron way on legs over the edge of the flow. */
function tip(b: Builder, x: number, z: number, r: number, from: P3): void {
  const h = b.heap(x, z, r, "slag", { hot: true }), dx = x - from[0], dz = z - from[2], l = Math.hypot(dx, dz), end = 1 - 2.5 / l;
  b.way(from, [from[0] + dx * end, Math.max(from[1] + 0.6, h.y + h.high + 3.2), from[2] + dz * end], 2.3, "iron", true);
}

/** A wheel in the wind as wide as a house is long; it works the bellows for the great furnace. */
function* wheel(b: Builder, wind: Blows): Steps {
  const { w } = b, e = b.chance(0.5) ? 1 : -1, T = w.level = b.between(-5.2, -4.2); w.far = Math.round(b.between(87, 90));
  b.flow(0, -9, 42, 26, T, 5.5, 17); b.flow(-e * 12, -25, 25, 12, T + 4.8, 4, 15);
  const floor = paved(b, 0, 33.5, 27, 8.5), low = b.bank(0, 18, 24.5, 6.4, T + 0.3, { rail: true });
  // The great furnace has a wall of its own, higher than the rest.
  const tower = b.bank(-e * 10, 19, 7.6, 7.4, T + 7.5, { lean: 0.09 }); tower.arches.push(hearth(0, floor, 6.8, Math.min(9.4, T - floor - 1), 5)); b.furnace(-e * 10, 18.5, T + 7.5, T + 15.5, 4.2, 1);
  for (const u of [-21, 1, 9.5, 18]) low.arches.push({ ...hearth(e * u, floor, 4, Math.min(5.4, T - floor - 3), 2.6), heat: b.between(0.55, 0.9) });
  windows(b, low.arches, 24.5, floor, T, 0.6); low.arches = low.arches.filter((a) => Math.abs(a.u + e * 10) > 7.6 + a.w / 2 + 0.6);
  yield;
  const x = e * 22, z = -5; w.mark = { kind: "wheel", x, z, y: T, top: T + b.between(33, 35.5), r: b.between(10, 10.8), turn: Math.atan2(-wind[0], -wind[1]) };
  b.arrive(e * 5.5, 24, e * 2.5);
  b.blow(e * 4, -3.5, T, 3, 0, 2.0, 7.2);
  w.pipes.push({ path: [[e * 19, T + 8.1, -4.4], [-e * 3, T + 8.1, -3.5]], r: 0.16 }, { path: [[-e * 1.5, T + 1, -2.6], [-e * 8, T + 1, 3], [-e * 10, T + 1.4, 12]], r: 0.5 });
  b.house(-e * 14, -4, 7.4, 4.6, { turn: b.askew(0.1), wall: 4.4, cover: "iron", smithy: true, lit: 1 });
  b.heap(e * 33, 8, 4.6, "coal", { y: T }); b.heap(-e * 28, 6, 4.6, "ore", { y: T });
  { const y = T + 4.8, sx = e * 1.5; b.way([sx + e * 3.4, T + 0.05, -12.5], [sx - e * 1.6, y + 0.05, -17.5], 2, "steps"); }
  yield* b.dwell(5, -36, 14, -33, -17); yield* b.dwell(6, -38, 38, -17, 6);
  b.store(e * 17, 34.5, 5, 2, "bars", 0, floor); b.store(-e * 21, 36, 3.6, 2.6, "ribs", 0, floor);
  tip(b, e * 40, 32, 11.5, [e * 36, T + 0.4, 7]);
}

/** A long hall under a roof of iron, and before it the yard over which the great crane swings what has been cast. */
function* crane(b: Builder): Steps {
  const { w } = b, e = b.chance(0.5) ? 1 : -1, T = w.level = b.between(-4.8, -3.8); w.far = Math.round(b.between(90, 93));
  b.flow(0, -14, 43, 23, T, 5, 17);
  const floor = paved(b, 0, 29, 29, 14.5), face = b.bank(0, 7.6, 27, 6.4, T + 0.3, { rail: true }), high = T - floor;
  face.arches.push(hearth(-e * 20, floor, 6.4, Math.min(8.6, high - 3)), { ...hearth(-e * 9, floor, 4.4, Math.min(6, high - 3), 3), heat: 0.7 }, { ...hearth(e * 1, floor, 4.4, Math.min(6, high - 3), 3), heat: 0.85 }, { ...hearth(e * 11, floor, 4.4, Math.min(6, high - 3), 3), heat: 0.6 });
  windows(b, face.arches, 27, floor, T, 0.6);
  b.furnace(-e * 20, 7.4, T + 0.3, T + b.between(10.5, 12), 4.4, 1);
  yield;
  w.mark = { kind: "crane", x: e * 21.5, z: 9, y: T + 0.3, top: T + b.between(32, 35), r: b.between(23, 25), turn: -e * b.between(0.35, 0.6) };
  b.arrive(-e * 10.5, 13.4, -e * 6);
  b.house(-e * 2, -10, 19.5, 6.6, { turn: 0, wall: 5.6, peak: 4.2, cover: "hall", lit: 1, bays: 8 });
  for (const k of [-1, 0, 1]) b.stack(-e * 2 + k * 13, -19.4, T, T + b.between(19, 25), 1.75, { r1: 1.15, smoke: k === e ? 0.35 : b.between(0.6, 0.9) });
  b.blow(-e * 27.5, -5, T, 2, Math.PI / 2, 1.9, 6.2); w.pipes.push({ path: [[-e * 27, T + 0.9, -4], [-e * 23, T + 1, 2]], r: 0.45 });
  b.heap(e * 32, -4, 4.4, "coal", { y: T }); yield* b.dwell(7, -40, 40, -34, 2);
  b.store(-e * 18, 27, 5.4, 2.2, "ribs", 0, floor); b.store(e * 20, 24, 4.6, 2, "bars", 0, floor); b.store(e * 20, 30.5, 4.6, 2, "bars", 0, floor); b.store(-e * 19, 36, 4.6, 2, "plates", 0, floor);
  b.heap(e * 40, 36, 7.5, "scrap"); tip(b, -e * 42, 30, 11.5, [-e * 36, T + 0.4, -3]);
}

/** The lane of the smiths: small forges on three steps of the flow, one over the other, and in their midst the bell that tells the hours. */
function* bell(b: Builder): Steps {
  const { w } = b, e = b.chance(0.5) ? 1 : -1, T = w.level = b.between(-4.6, -3.6), low = T - 6.2, up = T + 5.2; w.far = Math.round(b.between(80, 83));
  b.flow(0, -5, 45, 25, low, 5, 17); b.flow(e * 2, -13, 36, 19, T, 4, 14); b.flow(-e * 7, -25, 23, 10, up, 3.5, 13);
  const floor = paved(b, 0, 30, 23, 6.5), front = b.bank(0, 18.6, 22, 5, low + 0.3, { rail: true }), mid = b.bank(e * 2, 6, 19, 3.4, T + 0.3, { rail: true }), top = b.bank(-e * 7, -14.6, 12.5, 2.4, up + 0.3, { rail: true }), high = low - floor;
  front.arches.push({ ...hearth(-e * 14, floor, 5.2, Math.min(6.6, high - 2.2), 3.4), heat: 1 }, { ...hearth(e * 3, floor, 4, Math.min(5, high - 2.2), 2.6), heat: 0.8 }, { ...hearth(e * 14, floor, 4, Math.min(5, high - 2.2), 2.6), heat: 0.65 });
  windows(b, front.arches, 22, floor, low, 0.6);
  for (const u of [-14, -8.5, 7, 12.5]) mid.arches.push({ ...room(e * u, low + 0.35, 2.6, 3.2), heat: b.between(0.7, 1), deep: 1.4 });
  for (const u of [-9, 8]) top.arches.push({ ...room(u, T + 0.3, 1.5, 2.3), heat: b.between(0.4, 1) });
  yield;
  w.mark = { kind: "bell", x: e * 13, z: -4, y: T, top: T + b.between(33, 36), r: 3.5, turn: b.askew(0.12) };
  b.arrive(-e * 1, 9.2, -e * 3);
  // Broad steps from one to the other, on the side.
  b.way([-e * 26, low + 0.1, 11], [-e * 20.5, T + 0.1, 0.5], 2.6, "steps"); b.way([e * 9.5, T + 0.1, -12.4], [e * 4.4, up + 0.15, -17.6], 2.2, "steps"); b.way([-e * 25, floor, 25.5], [-e * 28, low + 0.1, 15], 2.4, "steps");
  b.furnace(-e * 14, 18.4, low + 0.3, low + b.between(8.6, 9.6), 3.5, 1);
  yield* b.dwell(5, -40, 40, 11.5, 19, { smithy: 0.7, big: 0.92 }); yield* b.dwell(8, -32, 34, -27, 1, { smithy: 0.6, big: 0.95 }); yield* b.dwell(4, -28, 16, -32, -18.5, { smithy: 0.4 });
  b.blow(e * 25, -8, T, 2, e * 0.2, 1.5, 4.8);
  b.store(e * 16, 31.5, 4.4, 1.8, "bars", 0, floor); b.store(-e * 4, 32.5, 4.4, 1.8, "ribs", 0, floor); b.heap(e * 36, 27, 7, "scrap"); tip(b, -e * 38, 30, 9, [-e * 37, low + 0.4, 8]);
}

// --- What somebody has drawn first -----------------------------------------------------------------------------------
/** One long hall without a window, five chimneys in a row behind it, and only one of them smokes. */
function* battery(b: Builder): Steps {
  const { w } = b, T = w.level = -4.2; w.far = Math.round(b.between(87, 91));
  b.flow(0, -10, 43, 26, T, 5.5, 17);
  const floor = paved(b, 0, 32, 34, 8), face = b.bank(0, 17, 35, 7, T + 0.3, { rail: true, lean: 0.05 }), high = T - floor;
  // One gate from the ground to under the edge; to both sides nothing but blind slits.
  face.arches.push(hearth(0, floor, 5, Math.min(12, high - 3), 6)); for (let k = 1; k <= 6; k++) for (const e of [-1, 1]) face.arches.push({ u: e * (3 + k * 5), y: floor + 3.4, w: 0.7, h: Math.min(8, high - 6.4), deep: 1.4, heat: 0, kind: "slit" });
  b.house(0, 1.5, 30, 6, { turn: 0, wall: 8.6, cover: "slab", lit: 0.25, bays: 10, y: T - 0.1 });
  yield;
  const fire = b.pick([-2, -1, 1, 2]), top = T + b.between(35, 38); for (let k = -2; k <= 2; k++) b.stack(k * 13.4, -10.6, T, top, 2.35, { r1: 1.55, smoke: k === fire ? 0.8 : 0, great: true });
  w.mark = { kind: "row", x: 0, z: -10.6, y: T, top, r: 28, turn: 0 };
  b.arrive(0, 23.4, 0);
  for (const e of [-1, 1]) { for (const z of [-22, -13, -4]) b.house(e * 37, z, 3.2, 3.2, { turn: -e * Math.PI / 2, wall: 3.2, cover: "slab", lit: z === -4 ? 0.6 : 0 }); for (const x of [10.5, 22]) for (const z of [29.5, 36]) b.store(e * x, z, 4.6, 1.8, "bars", 0, floor); b.heap(e * 45, 32, 7, "slag"); }
}

type Lay = readonly [string, (b: Builder, wind: Blows) => Steps];
const GROWN: readonly Lay[] = [["stack", stack], ["wheel", wheel], ["crane", crane], ["bell", bell]], BATTERY: Lay = ["battery", battery];

/** The lava has come once more, from one side, and has stayed. Fires are out, roofs have come down, chimneys have lost their heads. */
function forsake(b: Builder): void {
  const { w } = b, e = b.chance(0.5) ? 1 : -1, T = w.level, x = e * b.between(37, 42), z = b.between(-20, -12), young = b.flow(x, z, b.between(23, 27), b.between(21, 25), T + b.between(3.2, 4.4), 8, 12, true);
  for (const a of w.banks.flatMap((q) => q.arches)) a.heat = 0;
  for (const f of w.furnaces) { f.fire = 0; if (b.chance(0.5)) f.top -= b.between(1.5, 4); }
  const under = (h: { x: number; z: number }): number => flowAt(young, h.x, h.z, w.lie);
  for (const h of w.houses) { h.lit = 0; h.ruin = h.hz < 2 ? 0.2 : under(h) > h.y + 0.4 ? b.between(0.55, 0.9) : b.chance(0.25) ? 0.2 : b.between(0.4, 1); }
  for (const s of w.stacks) { s.smoke = 0; if (s.great || b.chance(0.55)) { const t = s.great ? b.between(0.62, 0.74) : b.between(0.35, 0.8); s.r1 = s.r0 + (s.r1 - s.r0) * t; s.top = s.y + (s.top - s.y) * t; s.broken = true; } }
  // (Nobody would know the works again if nothing were left of what one knew them by.)
  const great = w.stacks.find((s) => s.great); if (great && w.mark.kind === "chimney") w.mark.top = great.top;
  let fell = 0; for (const v of w.ways) if (v.kind === "iron" && (b.chance(0.6) || !fell)) { v.lost = true; fell++; }
  for (const h of w.heaps) h.hot = false;
  // Over the edge it hangs down in thick ropes, between what was once busy.
  const hang = (px: number, wide: number): void => {
    const z0 = 10, path: P3[] = [], r: number[] = []; let pz = z0, py = b.on(px, z0) + 0.4, vx = px;
    for (let n = 0; n < 60; n++) {
      const low = Math.max(b.w.lie(vx, pz), ...w.banks.filter((q) => q.top > T - 1 ? false : Math.abs(inX(q, vx, pz)) < q.hx && Math.abs(inZ(q, vx, pz)) < q.hz).map((q) => q.top)), on = flowTop(w, vx, pz, low);
      py = Math.max(on, py - 2.6); path.push([vx, py, pz]); r.push(wide * (1 + 0.16 * Math.sin(n * 1.7 + px)) * (py > low + 1 ? 0.86 : 1.15));
      if (py <= low + 0.05 && n > 6 && b.chance(0.34)) break;
      pz += py > on + 0.2 ? 0.7 : 2.1; vx += b.between(-0.5, 0.5);
    }
    r[r.length - 1] *= 0.7; w.tongues.push({ path, r });
  };
  const edge = Math.min(...w.banks.filter((q) => Math.abs(q.top - T - 0.3) < 0.1).map((q) => q.x * e + q.hx), 30);
  hang(e * (edge - 3.5), b.between(2.6, 3.2)); hang(e * (edge - 11), b.between(1.7, 2.3)); if (b.chance(0.7)) hang(e * (edge + 5), b.between(2.6, 3.4));
}
/** The highest thing of stone or lava at a place, seen from above. */
function flowTop(w: Works, x: number, z: number, low: number): number {
  let y = low; for (const f of w.flows) y = Math.max(y, flowAt(f, x, z, w.lie)); for (const q of w.banks) if (Math.abs(inX(q, x, z)) < q.hx + 0.4 && Math.abs(inZ(q, x, z)) < q.hz + 0.4) y = Math.max(y, q.top); return y;
}
