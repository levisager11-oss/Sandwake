// How the villages in the salt are laid out: four ways in which one can have grown, two for those that somebody has
// drawn first, and what is left of one when everybody has gone. See stilts.ts for the space it all lies in.
import { Builder, clamp, floorAt, inX, inZ, outX, outZ, UNDER, WIDE, type Hut, type P3, type Roof, type Village } from "./stilts";

const TAU = Math.PI * 2;
export type Kind = "warm" | "cold" | "left";

/** The village of a haven: `i`, `j` its square in the net. The same every time. */
export function layOut(i: number, j: number, kind: Kind): Village {
  const mod = (n: number, m: number): number => ((n % m) + m) % m, seed = (i * 7919 + j * 104729) | 0;
  // (Neighbours in the net never get the same one.)
  const [plan, lay] = kind === "cold" ? COLD[mod(i + j, COLD.length)] : GROWN[mod(i * 2 + j * 3, GROWN.length)];
  const b = new Builder(seed, 100, plan);
  b.v.strict = kind === "cold"; b.v.left = kind === "left";
  lay(b);
  if (kind === "left") forsake(b);
  return b.v;
}

/** Roofs as they come: mostly reed, some of sheet, now and then an old sail. */
const roofs = (b: Builder): Roof => b.pick(["reed", "reed", "reed", "sheet", "sheet", "sail"] as const);
/** Houses on a floor, as many as fit side by side along it, their backs to its far edge. */
function people(b: Builder, pad: number, o: { lofts?: number; deep?: number; gap?: number; from?: number; to?: number } = {}): void {
  const p = b.v.pads[pad], gap = o.gap ?? 1.1, end = o.to ?? p.hx - 0.5;
  let a = (o.from ?? -p.hx + 0.5) + b.roll() * 0.6;
  while (a < end - 3.6) {
    // Some stand along the floor, some with their gable to its front, and none in line with the next.
    const gable = b.chance(0.34), wide = Math.min(end - a, gable ? b.between(3.7, 4.9) : b.between(3.9, 7.4)), half = Math.min(gable ? b.between(2.2, 3.3) : b.between(1.9, 2.6), p.hz - 0.95), room = Math.max(0, p.hz * 2 - half * 2 - 1.75);
    if (wide < 3.6) break;
    const at = -p.hz + 0.45 + half + b.roll() * room, h = gable ? b.hut(pad, a + wide / 2, at, half, wide / 2, { gable, roof: roofs(b) }) : b.hut(pad, a + wide / 2, at, wide / 2, half, { roof: roofs(b) });
    if (b.chance(o.lofts ?? 0.3)) b.loft(h, { roof: roofs(b) });
    a += wide + (b.chance(0.35) ? 0.15 : gap * b.between(0.8, 2.2));
  }
}
/** A low stage just over the salt with a ladder up to a floor, and boats beside it. */
function landing(b: Builder, pad: number, a: number, z: number, boats = 2): void {
  const p = b.v.pads[pad], x = outX(p, a, z), q = outZ(p, a, z), mid = (p.y + UNDER) / 2;
  const low = b.pad(x, q, UNDER + b.between(1.3, 2.4), b.between(2.6, 3.8), b.between(1.6, 2.2), p.turn + b.between(-0.3, 0.3), { rail: false, apart: 3.4, thick: 0.13 });
  // (Nobody likes to climb twenty metres in one go.)
  if (p.y - UNDER > 13) { const half = b.pad(x + b.between(-1.6, 1.6), q + b.between(-0.6, 0.6), mid, 1.7, 1.3, p.turn, { rail: true, apart: 3, thick: 0.12 }); b.join(low, half, { kind: "ladder", wide: 0.6 }); b.join(half, pad, { kind: "ladder", wide: 0.6 }); }
  else b.join(low, pad, { kind: "ladder", wide: 0.6 });
  for (let n = 0; n < boats; n++) b.boat(x + b.between(-6, 6), q + b.between(-6, 6));
}
/** Boats that hang under a floor, out of the salt's way. */
function stow(b: Builder, pad: number): void {
  const p = b.v.pads[pad], long = Math.min(5.6, p.hx * 1.3); if (p.y < -16) return;
  b.boat(outX(p, 0, p.hz * 0.3), outZ(p, 0, p.hz * 0.3), { hung: p.y - 0.4, y: p.y - b.between(4.2, 7), turn: p.turn + (b.roll() - 0.5) * 0.3, roll: (b.roll() - 0.5) * 0.12, long });
}

// --- Those that have grown -------------------------------------------------------------------------------------------
/** Houses all round a yard of water, higher towards the back; in its middle the mill that lifts the brine. */
function court(b: Builder): void {
  b.v.far = Math.round(b.between(86, 92));
  const n = 7, cx = b.between(-3, 3), cz = 5, rx = b.between(26, 29), rz = b.between(21, 23.5), ring: number[] = [], up = b.between(4, 6.5), off = b.between(-0.16, 0.16);
  for (let k = 0; k < n; k++) {
    const f = k / n * TAU + (k ? off : 0), back = (1 - Math.cos(f)) / 2, turn = Math.abs(((f + Math.PI) % TAU) - Math.PI) < 1.75 ? f : f - Math.PI;
    const p = b.pad(cx + Math.sin(f) * rx, cz + Math.cos(f) * rz, k ? -4.6 + up * back * 1.5 + b.between(-1.3, 1.9) : -1.2, k ? b.between(6.2, 8.4) : 7.6, k ? b.between(4.4, 5.4) : 4.6, turn + b.between(-0.10, 0.10));
    ring.push(p);
    if (k) people(b, p, { lofts: 0.25 + 0.35 * back });
  }
  b.hut(ring[0], -5, -1.6, 1.9, 1.7, { roof: "sail", wall: 2.5 });
  for (let k = 0; k < n; k++) b.join(ring[k], ring[(k + 1) % n]);
  const m = b.pad(cx + b.between(-3, 3), cz - 3, b.between(-1, 1), 4.6, 4.6, b.roll(), { apart: 4.4, thick: 0.4, lean: 1.4 }), p = b.v.pads[m];
  b.v.marks.push({ kind: "mill", x: p.x, z: p.z, y: p.y, top: b.between(38, 42), r: b.between(8.8, 9.8), turn: 0 });
  b.join(ring[b.pick([2, 5])], m, { kind: "hung", wide: 1.1 });
  landing(b, ring[1], 0, 6.5); landing(b, ring[5], 0, -6.5, 1);
  stow(b, ring[3]); stow(b, ring[2]);
  b.cones(cx + b.between(-3, 3), cz + 13, b.roll(), 4, 3, 4.6, 1.7);
  b.cones(cx - 40, cz + b.between(4, 16), b.roll() * 0.4, 3, 5, 5.2, 2.1); b.cones(cx + 41, cz + b.between(-12, 10), b.roll() * 0.4, 3, 4, 5.2, 2.0);
  b.arrive(ring[0], cx * 0.5);
}

/** One floor over the other like the steps of a hill, everything on one great stand, and a lookout on top of it. */
function heap(b: Builder): void {
  b.v.far = Math.round(b.between(87, 93));
  const floors: number[] = [], side = b.chance(0.5) ? 1 : -1;
  let z = 27, y = b.between(-8.5, -7), x = side * b.between(2, 5);
  for (const [hx, hz] of [[19, 5.6], [17, 5.2], [14, 5.0], [10.5, 4.8], [6.5, 4.6]]) {
    const p = b.pad(x, z, y, hx * b.between(0.92, 1.05), hz, b.between(-0.07, 0.07), { apart: 6 });
    floors.push(p);
    const n = floors.length, gate = n === 2;
    if (n < 5) people(b, p, { lofts: n === 1 ? 0 : 0.3, gap: 1.4, ...(gate ? { from: -b.v.pads[p].hx + 0.5, to: 1 } : {}) });
    if (gate) people(b, p, { lofts: 0.5, from: 6.5 });
    z -= hz * 2 + 1.6; y += b.between(4.3, 5.2); x += side * b.between(-3.4, 1.6);
  }
  // Steps from floor to floor, now on one side, now on the other.
  for (let k = 0; k < 4; k++) { const p = b.v.pads[floors[k]], q = b.v.pads[floors[k + 1]], e = (k % 2 ? 1 : -1) * side, at = clamp(q.x + e * (q.hx - 1.4), p.x - p.hx + 1.4, p.x + p.hx - 1.4); b.join(floors[k], floors[k + 1], { aim: [at, (p.z + q.z) / 2], kind: "steps", wide: 1.6 }); }
  const top = b.v.pads[floors[4]];
  b.v.marks.push({ kind: "lookout", x: top.x, z: top.z, y: top.y, top: b.between(38, 42), r: 3.4, turn: top.turn });
  // Two who like to be alone.
  for (const e of [-1, 1]) {
    const q = b.pad(e * b.between(33, 37), b.between(2, 14), b.between(-5, 4), b.between(4.2, 5), b.between(3.8, 4.4), b.between(-0.4, 0.4), { apart: 4.6, lean: 1.6 });
    const h = b.hut(q, 0, -0.9, 2.7, 2.2, { roof: roofs(b) }); if (b.chance(0.5)) b.loft(h, { roof: "reed" });
    b.join(floors[e === side ? 1 : 2], q, { kind: "hung", wide: 1.1 });
    if (e === side) landing(b, q, 0, 5.4, 1); else stow(b, q);
  }
  landing(b, floors[0], side * 8, 8, 3); stow(b, floors[1]);
  b.cones(-side * 30, 31, 0.2, 6, 3, 5, 1.9); b.cones(side * 36, 34, -0.3, 4, 4, 5, 1.9); b.cones(0, -34, 0.1, 9, 2, 5.4, 2.1);
  b.arrive(floors[1], clamp(b.v.pads[floors[1]].x + 3.6, -9, 9));
}

/** A long crooked street with houses on both sides, and at its end the crane that loads the salt. */
function street(b: Builder): void {
  b.v.far = Math.round(b.between(90, 95));
  const n = 7, flip = b.chance(0.5) ? 1 : -1, bend = b.between(0, TAU), roll = b.between(0, TAU), spine: number[] = [];
  const at = (k: number): [number, number, number] => { const x = (k / n - 0.5) * 92 * flip; return [x, 13 + 7 * Math.sin(x / 17 + bend), -2.6 + 2.6 * Math.sin(x / 21 + roll)]; };
  for (let k = 0; k < n; k++) {
    const [x0, z0] = at(k), [x1, z1, y] = at(k + 1), long = Math.hypot(x1 - x0, z1 - z0);
    // (The step on which one arrives lies about as high as the table.)
    spine.push(b.pad((x0 + x1) / 2, (z0 + z1) / 2, k === 3 ? -1.4 : y, long / 2 - 0.8, k === 3 ? 3 : 2.1, Math.atan2(-(z1 - z0) * flip, (x1 - x0) * flip), { apart: 5.6, cross: false }));
  }
  for (let k = 1; k < n; k++) b.join(spine[k - 1], spine[k], { wide: 2.6, kind: "steps" });
  let low = 0;
  spine.forEach((s, k) => {
    const p = b.v.pads[s];
    if (k < n - 1) { const hz = b.between(4.0, 4.9), q = b.pad(outX(p, b.between(-0.8, 0.8), -3.2 - hz), outZ(p, 0, -3.2 - hz), p.y + b.between(-0.6, 4.4), b.between(5.4, 6.2), hz, p.turn + b.between(-0.06, 0.06)); people(b, q, { lofts: 0.45 }); b.join(s, q, { kind: "steps" }); if (k % 3 === 1) stow(b, q); }
    // Before the street the houses lie lower, so that one looks over their roofs.
    if (k !== 3 && k < n - 1 && low < 3 && b.chance(0.6)) { low++; const hz = b.between(3.8, 4.4), q = b.pad(outX(p, 0, 3.4 + hz), outZ(p, 0, 3.4 + hz), p.y - b.between(3.2, 5.6), b.between(4.8, 5.8), hz, p.turn + b.between(-0.1, 0.1)); people(b, q, { lofts: 0 }); b.join(s, q, { kind: "steps" }); if (low === 1) landing(b, q, 0, 6.6, 2); }
  });
  const last = b.v.pads[spine[n - 1]], c = b.pad(last.x + flip * 1.5, last.z - 7.4, last.y + 1.2, 4.4, 4, last.turn, { apart: 3.6, thick: 0.3 }), p = b.v.pads[c];
  b.join(spine[n - 1], c, { kind: "steps" });
  b.v.marks.push({ kind: "crane", x: p.x, z: p.z, y: p.y, top: b.between(36, 40), r: b.between(23, 26), turn: flip * b.between(1.9, 2.3) });
  const m = b.v.marks[0], hx = m.x + Math.sin(m.turn) * m.r, hz = m.z + Math.cos(m.turn) * m.r;
  b.v.cones.push({ x: hx, z: hz, r: 7.2, high: 5.3 }); b.cones(hx, hz, 0.3, 5, 5, 6, 2.1);
  landing(b, spine[low % 2 ? 2 : 4], 1, 7.5, 2);
  b.cones(-flip * 34, 38, 0.15, 6, 3, 5, 1.8); b.cones(0, -22, -0.1, 8, 2, 5.4, 2);
  b.arrive(spine[3], clamp(b.v.pads[spine[3]].x, -8, 8));
}

/** Every house on legs of its own, some high, some low, with bridges of rope between them. */
function rookery(b: Builder): void {
  b.v.far = Math.round(b.between(95, 99));
  const list: number[] = [], spots: [number, number][] = [[b.between(-5, 5), 41]];
  for (let t = 0; t < 400 && spots.length < 12; t++) { const a = b.roll() * TAU, r = Math.sqrt(b.roll()), x = Math.cos(a) * r * 45, z = 1 + Math.sin(a) * r * 37; if (Math.hypot(x, z - 1) > 11.5 && spots.every(([p, q]) => Math.hypot(p - x, q - z) > 13.6)) spots.push([x, z]); }
  spots.forEach(([x, z], k) => {
    const back = clamp((41 - z) / 76, 0, 1), y = k ? clamp(-6 + 11 * back + b.between(-4.5, 5), -10, 9.5) : -1.4;
    const p = b.pad(x, z, y, b.between(4.3, 5.8), b.between(3.7, 4.6), clamp(x * -0.012, -0.5, 0.5) + b.between(-0.3, 0.3), { apart: 5.4, lean: 2.4, thick: 0.19 });
    list.push(p);
    const h = b.hut(p, k ? b.between(-0.5, 0.5) : -2.4, -0.9, k ? b.between(2.5, 3.5) : 1.8, b.between(2.0, 2.5), { roof: roofs(b), peak: b.between(1.8, 3) });
    if (k && b.chance(0.5)) b.loft(h, { roof: roofs(b) });
    if (k % 4 === 2) stow(b, p);
  });
  // The lookout stands among them on legs of its own.
  const mid = b.pad(b.between(-2, 2), 1, b.between(3, 6), 4.4, 4.4, b.roll(), { apart: 4.2, lean: 3, thick: 0.34 }), m = b.v.pads[mid];
  list.push(mid); spots.push([m.x, m.z]);
  b.v.marks.push(b.chance(0.5) ? { kind: "mill", x: m.x, z: m.z, y: m.y, top: b.between(37, 41), r: b.between(8.2, 9.2), turn: 0 } : { kind: "lookout", x: m.x, z: m.z, y: m.y, top: b.between(41, 45), r: 3.8, turn: m.turn });
  // The shortest net that holds them all together, and a few short cuts.
  const far = (p: number, q: number): number => Math.hypot(spots[p][0] - spots[q][0], spots[p][1] - spots[q][1]), clear = (p: number, q: number): boolean => spots.every(([x, z], k) => { if (k === p || k === q) return true; const ux = spots[q][0] - spots[p][0], uz = spots[q][1] - spots[p][1], t = clamp(((x - spots[p][0]) * ux + (z - spots[p][1]) * uz) / (ux * ux + uz * uz), 0, 1); return Math.hypot(x - spots[p][0] - ux * t, z - spots[p][1] - uz * t) > 7.4; });
  const joined = new Set([0]), pairs = new Set<string>(), tie = (p: number, q: number): void => { pairs.add(`${Math.min(p, q)},${Math.max(p, q)}`); b.join(list[p], list[q], { wide: 1.1, kind: "hung" }); };
  while (joined.size < list.length) {
    let best = Infinity, from = 0, to = 0;
    for (const p of joined) for (let q = 0; q < list.length; q++) { if (joined.has(q)) continue; const d = far(p, q) + 1.6 * Math.abs(b.v.pads[list[p]].y - b.v.pads[list[q]].y) + (clear(p, q) ? 0 : 60); if (d < best) { best = d; from = p; to = q; } }
    joined.add(to); tie(from, to);
  }
  for (let p = 0, more = 3; p < list.length && more; p++) for (let q = p + 1; q < list.length && more; q++) if (!pairs.has(`${p},${q}`) && far(p, q) < 20 && clear(p, q) && Math.abs(b.v.pads[list[p]].y - b.v.pads[list[q]].y) < 5 && b.chance(0.5)) { tie(p, q); more--; }
  landing(b, list[1], 0, 6.2, 2); landing(b, list[3], 0, 6.2, 2); landing(b, list[0], 6, 5.6, 1);
  b.cones(b.between(-20, 20), 20, b.roll(), 4, 3, 4.6, 1.6); b.cones(-42, -22, 0.3, 4, 4, 5, 2); b.cones(42, 26, -0.2, 4, 4, 5, 2);
  b.arrive(list[0], spots[0][0] * 0.6);
}

// --- Those that somebody has drawn first ---------------------------------------------------------------------------
/** Sheds in line, cones in ranks, and lamps on masts along a straight way. */
function ranks(b: Builder, z0: number): void {
  for (const e of [-1, 1]) {
    for (let k = 0; k < 3; k++) { const p = b.pad(e * (22 + k * 11.5), z0, -7, 4.4, 5.4, 0, { apart: 4.6, lean: 0, rail: false, cross: false }); b.hut(p, 0, 0, 3.9, 4.9, { off: 0, lx: 0, lz: 0, wall: 3, peak: 3.6, roof: "sheet" }); if (k) b.join(p - 1, p, { kind: "walk", wide: 2 }); }
    b.cones(e * 31, z0 + 21, 0, 6, 4, 6, 2);
  }
}
/** One steep black hall at the end of a straight way. */
function hall(b: Builder): void {
  b.v.far = Math.round(b.between(94, 99));
  const deep = b.between(13, 16), z = 24 - deep, wide = b.between(9.5, 11.5), p = b.pad(0, z, 0, wide + 2.4, deep + 2.4, 0, { apart: 4.9, lean: 0, thick: 0.3, cross: false });
  b.hut(p, 0, 0, deep, wide, { turn: Math.PI / 2, lx: 0, lz: 0, wall: b.between(4, 6), peak: b.between(25, 30), roof: "spire" });
  const way = b.pad(0, (z + deep + 2.4 + b.v.far - WIDE - 7) / 2 + 0.4, 0, 1.9, (b.v.far - WIDE - 7 - z - deep - 2.4) / 2 - 0.4, 0, { apart: 4.9, lean: 0, thick: 0.22, cross: false });
  b.join(p, way, { kind: "walk", wide: 3.6 });
  ranks(b, 10);
  for (const e of [-1, 1]) { const q = e < 0 ? b.v.pads.findIndex((o) => o.x < 0) : b.v.pads.findIndex((o) => o.x > 5); b.join(p, q, { kind: "steps", wide: 1.6 }); b.v.marks.push({ kind: "mast", x: e * (wide + 7), z: z - deep, y: UNDER, top: 42, r: 0.34, turn: 0 }); }
  b.arrive(way, 0);
}
/** Five narrow towers in a row, the highest in the middle, and one level way that joins them. */
function towers(b: Builder): void {
  b.v.far = Math.round(b.between(84, 90));
  const tall = b.between(21, 25), z = 4;
  for (let k = -2; k <= 2; k++) {
    const p = b.pad(k * 15.5, z, 0, 4.4, 4.4, 0, { apart: 4.2, lean: 0, thick: 0.3, rail: k !== 0, cross: false });
    b.hut(p, 0, 0, 3.1, 3.1, { off: 0, lx: 0, lz: 0, wall: tall - Math.abs(k) * 5.6, peak: b.between(5.4, 6.4), roof: "spire" });
    if (k > -2) b.join(p - 1, p, { kind: "walk", wide: 2 });
  }
  const long = b.v.far - WIDE - 7 - z - 4.4, way = b.pad(0, z + 4.4 + long / 2 + 0.4, 0, 1.9, long / 2 - 0.4, 0, { apart: 4.9, lean: 0, thick: 0.22, cross: false });
  b.join(2, way, { kind: "walk", wide: 3.6 });
  ranks(b, -16);
  b.v.marks.push({ kind: "mast", x: 0, z, y: tall + 5, top: tall + 15, r: 0.2, turn: 0 });
  b.arrive(way, 0);
}

type Lay = readonly [string, (b: Builder) => void];
const GROWN: readonly Lay[] = [["court", court], ["heap", heap], ["street", street], ["rookery", rookery]], COLD: readonly Lay[] = [["hall", hall], ["towers", towers]];

/** What years without anybody do to one: ways fall, floors give way at a corner, roofs come down, and the salt climbs. */
function forsake(b: Builder): void {
  const { v } = b;
  v.grown = b.between(7, 10);
  v.pads.forEach((p, k) => {
    p.gone = b.between(0.08, 0.34);
    if (k === v.gate || p.hx < 4 || !b.chance(0.42)) return;
    // A corner has sunk, and the houses with it.
    p.sx = b.between(0.05, 0.15) * (b.chance(0.5) ? 1 : -1); p.sz = b.between(-0.06, 0.10); p.gone += 0.14;
    for (const h of v.huts) if (h.pad === k) { h.lx -= p.sx; h.lz -= p.sz; h.y = h.y + p.sx * inX(p, h.x, h.z) + p.sz * inZ(p, h.x, h.z); }
    for (let n = p.first; n < p.last; n++) { const q = v.posts[n]; q.top = floorAt(p, q.hx, q.hz) - 0.3; }
  });
  v.huts.forEach((h: Hut) => { h.ruin = b.chance(0.24) ? 0.15 : b.between(0.35, 1); if (h.under) h.ruin = Math.min(h.ruin, 0.4); });
  // (Ways end where the floors are now.)
  const on = (n: number, [x, , z]: P3): P3 => [x, floorAt(v.pads[n], x, z), z]; for (const w of v.ways) { w.a = on(w.from, w.a); w.b = on(w.to, w.b); }
  let fell = 0; for (const w of v.ways) if (b.chance(w.kind === "hung" ? 0.6 : 0.4) || !fell) { w.lost = true; fell++; }
  for (const c of v.cones) { c.r *= b.between(0.8, 1.5); c.high = c.r * b.between(0.3, 0.55); }
  for (const o of v.boats) if (o.hung !== null && b.chance(0.6)) { o.hung = null; o.y = UNDER + 0.1; o.roll = b.between(0.3, 0.9); }
}
