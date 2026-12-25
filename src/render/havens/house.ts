// A house on a ledge: thick walls that lean in a little, round corners, a flat roof with a low wall
// round it, a few openings where somebody needed them. No two are alike, and none is quite straight.
import { BARE, Kit, LINEN, mix, RAW, ROCK, smooth, WASH, WOOD } from "./kit";
import { cell, cloth, type Depth, type Look, type Opening, perch } from "./pieces";

export interface House {
  x0: number; x1: number; y: number; top: number;
  /** Where its front stands, and what is behind it. */
  front: Depth; rear: (x: number) => number;
  /** Its doors: place, floor. */
  doors: { x: number; y: number; z: number }[];
  dye: number;
  /** It has a dome in place of a terrace: nothing can stand on it. */
  domed: boolean;
}
export interface HousePlan { x0: number; x1: number; y: number; top: number; z: number; turn: number; rear: (x: number) => number; lit: number; paint: number; dyes: readonly number[]; sky: number; awnings: number; ruin: number }

export function house(k: Kit, o: HousePlan): House {
  const mid = (o.x0 + o.x1) / 2, lean = 0.035 + 0.045 * k.roll(), R = 0.45, high = o.top - o.y, washed = k.chance(0.7), dye = washed ? k.pick([BARE, BARE, BARE, LINEN, ...o.dyes]) : BARE, dice = k.roll(), paint = o.paint * (0.7 + 0.5 * k.roll()), id = Math.floor(dice * 97);
  const stuff = washed ? WASH : ROCK, wide = o.x1 - o.x0;
  /** A corner that has fallen out of its top: how much is missing. */
  const lost = (x: number): number => o.ruin <= 0 ? 0 : high * o.ruin * 0.8 * smooth(0.05, 0.55, k.uneven(x, id * 7, 3.2, 41) + o.ruin * 0.35);
  const front: Depth = (x, y) => o.z + o.turn * (x - mid) - lean * (y - o.y) + 0.10 * k.uneven(x, y + id * 13, 2.8, 42) + 0.035 * k.uneven(x, y, 0.9, 43);
  const look: Look = { floor: o.y, paint, sky: o.sky }, doors: House["doors"] = [], crest = (x: number): number => o.top + 0.45 + 0.10 * k.uneven(x, id, 1.6, 44) - lost(x);

  // --- Its sides, round the corners up to the front.
  for (const way of [-1, 1]) {
    const x = way < 0 ? o.x0 : o.x1, zf = (y: number): number => front(x - way * R, y), n = 6, nv = Math.max(2, Math.round(high / 2.6));
    k.use(stuff, dye, dice);
    k.sheet(n, nv, (u, v, p) => {
      const q = way < 0 ? u : 1 - u, y = mix(o.y - 0.3, crest(x), v), z1 = zf(y), z0 = o.rear(x) - 0.6, i = Math.round(q * n);
      // Four places round the corner, the rest along the side.
      if (i >= 3) { const g = (i - 3) / 3 * Math.PI / 2; p.x = x - way * (R - Math.cos(g) * R) - way * lean * 0.7 * (y - o.y); p.z = z1 - R + Math.sin(g) * R; } else { p.x = x - way * lean * 0.7 * (y - o.y) + 0.08 * k.uneven(i * 2, y, 2.2, 45); p.z = mix(z0, z1 - R, i / 3); }
      p.y = y; p.a = 9; p.b = y - o.y; p.d = paint; p.open = o.sky * (0.5 + 0.35 * v) * (i >= 3 ? 1.15 : 0.85);
    });
  }
  // --- Its front, floor by floor.
  const floors = Math.max(1, Math.floor((high + 0.5) / 3.05)), each = high / floors, xa = o.x0 + R, xb = o.x1 - R, big = floors === 1 && wide > 7 && k.chance(0.35);
  for (let f = 0; f < floors; f++) {
    const y0 = o.y + f * each, y1 = y0 + each, n = Math.max(1, Math.round((xb - xa) / k.between(2.5, 3.9))), cuts = Array.from({ length: n + 1 }, (_, i) => mix(xa, xb, i / n + (i > 0 && i < n ? (k.roll() - 0.5) * 0.35 / n : 0))), door = f === 0 ? Math.floor(k.roll() * n) : -1;
    for (let i = 0; i < n; i++) {
      const a = cuts[i], b = cuts[i + 1], room = b - a, m = (a + b) / 2, lit = k.chance(o.lit) ? 0.40 + 0.60 * k.roll() : 0.10 * k.roll() * Math.sign(o.lit);
      k.use(stuff, dye, dice);
      const top = f === floors - 1 ? y1 - 0.02 : y1;
      if (lost(m) > (floors - f - 0.6) * each) { ragged(k, front, a, b, y0, crest, look); continue; }
      let hole: Opening | null = null;
      if (i === door) {
        const w = big ? Math.min(room * 0.72, 3.6) : k.between(1.0, 1.4), h = big ? Math.min(each * 0.8, w * 1.02) : Math.min(each * 0.8, k.between(2.05, 2.55));
        hole = { x: m, y: y0, w: Math.min(w, room - 0.5), h, kind: "arch", deep: k.between(0.45, 0.8), lit: big && o.lit > 0 ? Math.max(0.5, lit) : lit, room: 1 + k.roll() };
        doors.push({ x: m, y: y0, z: front(m, y0) });
      } else if (k.chance(f === 0 ? 0.62 : 0.80) && room > 1.5) {
        const tall = f > 0 && k.chance(0.25), w = tall ? k.between(0.8, 1.1) : k.between(0.6, 1.3), h = tall ? k.between(1.7, 2.1) : k.between(0.7, 1.35);
        hole = { x: m + (k.roll() - 0.5) * 0.5 * Math.max(0, room - w - 0.8), y: y0 + (tall ? 0.35 : Math.min(each - h - 0.5, k.between(0.9, 1.4))), w, h, kind: tall || k.chance(0.55) ? "arch" : k.chance(0.5) ? "round" : "square", deep: k.between(0.35, 0.65), lit };
        if (tall) balcony(k, front, hole);
      }
      k.use(stuff, dye, dice);
      cell(k, front, a, b, y0, top, hole, { ...look, floor: y0 });
      if (i === door && !big && k.chance(o.awnings)) awning(k, m, y0 + k.between(2.55, 2.95), front, k.between(2.2, 3.4), k.between(1.6, 2.5), k.pick(o.dyes));
      if (hole && i === door && k.chance(0.35)) { const c = hole.w * 0.52, z = front(m, y0 + 1) - 0.18; cloth(k, [m - c, y0 + hole.h * 0.93, z], [m + c * 0.2, y0 + hole.h * 0.95, z], [m + c * 0.1, y0 + 0.35, z + 0.05], [m - c, y0 + 0.3, z + 0.05], k.pick(o.dyes), 0.05, [0.05, 0.25], 3, 3); }
    }
  }
  // --- Its roof, and the low wall round it.
  k.use(stuff, dye, dice);
  const inner = (x: number): number => Math.min(o.top, crest(x) - 0.1), nu = Math.max(2, Math.round(wide / 1.2)), T = 0.32;
  k.sheet(nu, 5, (u, v, p) => {
    const x = mix(o.x0 + 0.1, o.x1 - 0.1, u), c = crest(x), i = Math.round(v * 5), zf = front(x, c), corner = Math.max(smooth(o.x0 + R, o.x0, x), smooth(o.x1 - R, o.x1, x)) * R * 0.8;
    p.x = x; p.y = i === 0 ? Math.max(o.y, Math.min(c - 0.02, o.top - 0.02)) : i < 3 ? c - (i === 1 ? 0.06 : 0) : inner(x); p.z = i === 0 ? front(x, p.y) - corner : i === 1 ? zf - corner + 0.0 : i === 2 ? zf - corner - T : i === 3 ? zf - corner - T - 0.03 : mix(zf - T, o.rear(x) - 0.6, (i - 3) / 2);
    p.a = 9; p.b = i < 4 ? 2 : 0.6; p.d = paint * (i < 3 ? 1 : 0.4); p.open = o.sky * (i === 3 ? 0.6 : 0.95);
  });
  // The wall over its sides.
  for (const way of [-1, 1]) {
    const x = way < 0 ? o.x0 : o.x1, xin = x - way * (T + lean * 0.7 * high), c = crest(x), y0 = inner(x);
    k.sheet(2, 2, (u, v, p) => { const z = mix(o.rear(x) - 0.4, front(x, c) - R * 0.6, way < 0 ? 1 - u : u), i = Math.round(v * 2); p.x = i === 0 ? xin : i === 1 ? xin - way * -0.02 : x - way * lean * 0.7 * high; p.y = i === 0 ? y0 : c; p.z = z; p.a = 9; p.b = 1.5; p.d = paint; p.open = o.sky * 0.85; });
  }
  const domed = k.aside(() => finish(k, o, front, crest, doors, stuff, dye, dice));
  return { x0: o.x0, x1: o.x1, y: o.y, top: o.top, front, rear: o.rear, doors, dye, domed };
}

/** What makes a house out of a box: the ends of its roof beams, a dome or a ladder on top, carpets over the
 * wall, a lintel, a shutter. Whether it has a dome. */
function finish(k: Kit, o: HousePlan, front: Depth, crest: (x: number) => number, doors: House["doors"], stuff: number, dye: number, dice: number): boolean {
  const wide = o.x1 - o.x0, mid = (o.x0 + o.x1) / 2, tiny = k.tiny, old = o.ruin > 0;
  k.tiny = true;
  // Beams that look out under the roof, none as long as the next.
  if (k.chance(0.75)) { const n = Math.max(3, Math.round(wide / k.between(0.85, 1.25))), y = o.top - k.between(0.28, 0.5); for (let i = 0; i < n; i++) { const x = mix(o.x0 + 0.6, o.x1 - 0.6, (i + 0.5) / n), r = k.between(0.06, 0.09), l = k.between(0.16, 0.42); if (crest(x) < y + 0.3 || (old && k.chance(0.4))) continue; k.use(WOOD, 0); k.box(x, y + 0.05 * (k.roll() - 0.5), front(x, y) + l - 0.1, r, r, l, 0, 0, 0, true); } }
  for (const d of doors) if (k.chance(0.5)) { k.use(WOOD, 0); k.box(d.x, d.y + 2.62, front(d.x, d.y + 2.6) + 0.02, 0.95, 0.10, 0.14, 0, 0, 0, true); }
  for (const e of [-1, 1]) { const x = mid + e * wide * 0.32, c = crest(x); if (c > (old ? o.y + 1.5 : o.top + 0.3)) perch(k, x, c, front(x, c) - 0.2); }
  if (old) { k.tiny = tiny; return false; }
  // A carpet or two that air over the wall of the roof.
  if (k.chance(0.42)) for (let i = 0, x = o.x0 + k.between(0.8, wide * 0.5); i < 2 && x < o.x1 - 1.6; i++, x += k.between(1.7, 2.6)) {
    const w = k.between(0.9, 1.4), c = Math.min(crest(x), crest(x + w)) + 0.03, l = k.between(1.0, 1.9), f = (px: number, y: number): number => front(px, y) + 0.06;
    cloth(k, [x, c, f(x, c)], [x + w, c, f(x + w, c)], [x + w, c - l, f(x + w, c - l) + 0.05], [x, c - l, f(x, c - l) + 0.05], k.pick(o.dyes), 0.0, [0.0, 0.10], 3, 3);
    cloth(k, [x, c - 0.25, f(x, c) - 0.42], [x + w, c - 0.25, f(x + w, c) - 0.42], [x + w, c + 0.01, f(x + w, c) - 0.01], [x, c + 0.01, f(x, c) - 0.01], k.pick(o.dyes), 0.0, [0.0, 0.0], 2, 1);
  }
  k.tiny = tiny;
  const zf = front(mid, o.top), zb = o.rear(mid), deep = zf - zb, r = Math.min(wide / 2 - 0.7, deep / 2 - 0.5, 2.4);
  if (r < 1.2 || wide > 7.4 || !k.chance(0.34)) return false;
  // A dome of clay, washed like the walls, with a knob on top and small holes for the light.
  const high = Math.min(1.35, r * 0.72), z = zf - r - 0.75;
  k.use(stuff === ROCK ? WASH : stuff, stuff === ROCK ? BARE : dye, dice);
  k.turned(mid, o.top - 0.05, z, [[r * 1.04, 0], [r * 1.0, high * 0.30], [r * 0.86, high * 0.62], [r * 0.60, high * 0.86], [r * 0.28, high * 0.98], [0.10, high * 1.01], [0.09, high * 1.16], [0.02, high * 1.2]], k.fine > 1 ? 14 : 10, 0.95);
  perch(k, mid, o.top + high * 1.18, z);
  return true;
}

/** A wall whose upper part has fallen. */
function ragged(k: Kit, F: Depth, a: number, b: number, y0: number, crest: (x: number) => number, l: Look): void {
  const n = Math.max(2, Math.round((b - a) / 0.8));
  k.sheet(n, 3, (u, v, p) => { p.x = mix(a, b, u); const top = Math.max(y0 + 0.05, crest(p.x) - 0.02); p.y = mix(y0, top, Math.min(1, v * 1.5)); p.z = F(p.x, p.y) - (v > 0.7 ? 0.45 : 0); p.a = 9; p.b = p.y - l.floor; p.d = l.paint * 0.6; p.open = 0.8 * (l.sky ?? 1); });
}
/** A few boards on two beams before a tall window, with a rail. */
function balcony(k: Kit, F: Depth, o: Opening): void {
  const w = o.w / 2 + 0.55, z = F(o.x, o.y), y = o.y - 0.08;
  k.use(WOOD, 0); k.box(o.x, y, z + 0.5, w, 0.06, 0.55);
  const tiny = k.tiny; k.tiny = true;
  for (const e of [-1, 1]) { k.box(o.x + e * w * 0.7, y - 0.13, z + 0.4, 0.07, 0.07, 0.6); k.pole([[o.x + e * w * 0.95, y, z + 1], [o.x + e * w * 0.95, y + 1, z + 1]], 0.035, 4); }
  k.pole([[o.x - w, y + 0.95, z + 1], [o.x + w, y + 0.97, z + 1]], 0.04, 4); k.pole([[o.x - w, y + 0.5, z + 1], [o.x + w, y + 0.5, z + 1]], 0.025, 3);
  k.tiny = tiny;
}
/** A cloth over a door, on two poles. */
export function awning(k: Kit, x: number, y: number, F: Depth, wide: number, deep: number, dye: number, floor?: number): void {
  const z = F(x, y) + 0.05, w = wide / 2, low = y - deep * k.between(0.12, 0.28), foot = floor ?? y - 2.8, slant = (k.roll() - 0.5) * 0.4;
  cloth(k, [x - w, y, F(x - w, y) + 0.05], [x + w, y + slant * 0.4, F(x + w, y) + 0.05], [x + w * 1.05, low + slant, z + deep], [x - w * 1.05, low, z + deep], dye, 0.32, [0.02, 0.16], 5, 4);
  const hem = 0.32; cloth(k, [x - w * 1.05, low, z + deep], [x + w * 1.05, low + slant, z + deep], [x + w * 1.05, low + slant - hem, z + deep + 0.03], [x - w * 1.05, low - hem, z + deep + 0.03], dye, 0.03, [0.03, 0.12], 5, 1);
  k.use(WOOD, 0);
  for (const e of [-1, 1]) k.pole([[x + e * w * 1.03 + 0.05, foot, z + deep + 0.05], [x + e * w * 1.03, low + (e > 0 ? slant : 0) + 0.12, z + deep]], 0.05, 4);
}


/** A room that opens to the outside in a wall that is there already: a frame of stone that stands out a
 * little and runs back into it at its rim. */
export function plug(k: Kit, wall: Depth, o: Opening, l: Look, out = 0.5, rim = 0.75): void {
  const F: Depth = (x, y) => { const dx = Math.max(0, Math.abs(x - o.x) - o.w / 2) / rim, dy = Math.max(0, y > o.y + o.h / 2 ? y - o.y - o.h : o.y - y) / rim, d = Math.min(1.3, Math.hypot(dx, dy)); return wall(x, y) + out - (out + 0.35) * d * d; };
  k.use(ROCK, RAW, 0.45);
  cell(k, F, o.x - o.w / 2 - rim, o.x + o.w / 2 + rim, o.kind === "arch" ? o.y : o.y - rim, o.y + o.h + rim, { ...o, deep: Math.min(o.deep, out - 0.12) }, l);
}
/** A room cut into the bare rock, high up: the rock before it is taken away, and a hand's breadth round it.
 * Its rim is the same rock, worn round, and runs back into the wall unevenly. */
export function burrow(k: Kit, s: { wall: Depth; lid(x: number, y: number, rim: number): number }, o: Opening, l: Look): number {
  const my = o.y + o.h / 2, z = (s.wall(o.x, my) * 2 + s.wall(o.x - o.w, my) + s.wall(o.x + o.w, my) + s.wall(o.x, my + o.h) + s.wall(o.x, my - o.h)) / 6 + 0.12, R = 1.0, W = o.w / 2, H = o.h / 2;
  const F: Depth = (x, y) => { const g = Math.atan2(y - my, x - o.x), r = R * (0.75 + 0.30 * k.uneven(g * 1.3, o.x, 1, 47)), d = Math.min(1.6, Math.hypot(Math.max(0, Math.abs(x - o.x) - W), Math.max(0, Math.abs(y - my) - H)) / r); return mix(mix(z, s.wall(x, y) + 0.1, Math.min(1, d)), s.wall(x, y) - 0.5, Math.max(0, d - 0.55) ** 1.3) + 0.06 * k.uneven(x, y, 0.9, 46); };
  k.use(ROCK, RAW, 0.35);
  cell(k, F, o.x - W - R, o.x + W + R, o.y - R, o.y + o.h + R, o.kind === "arch" ? { ...o, kind: "square" } : o, { ...l, paint: 0 });
  k.hole(4, 4, (u, v, p) => { const a = (u - 0.5) * 2, b = (v - 0.5) * 2, q = Math.max(Math.abs(a), Math.abs(b)), e = 0.16; p.x = o.x + a * (W + e) * (1 - 0.12 * b * b); p.y = my + b * (H + e) * (1 - 0.12 * a * a); p.z = q > 0.9 ? Math.max(F(p.x, p.y), s.wall(p.x, p.y)) + 0.12 : s.lid(p.x, p.y, 0.9); });
  k.cut.push((x, y) => Math.abs(x - o.x) < W + R && y > o.y - R && y < o.y + o.h + R);
  return z;
}
