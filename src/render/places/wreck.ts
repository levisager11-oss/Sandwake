// Lays an aircraft down as a wreck: bent, torn, broken in pieces, and bare to its frames where the plates are gone.
import { rand2 } from "../../world/noise";
import type { Lie } from "../../world/couriers";
import type { Body } from "../craft/body";
import type { Frame } from "../craft/frame";
import { BEAK, BLADE, BODY, GILL, HEAD, LID, MOST_VANES, RIB, RIB_JOINTS, SIDES, TAIL, TAIL_WIRE, THIGH, VANE } from "../craft/joints";
import { CELLS, type CellName } from "../craft/cells";
import { carry, CLOTH, GLASS, HARD, HULL, WHOLE, WOOD, type Mould, type Point } from "./mould";
import { BODIES, jointAt, spare, type Hold, type Puppet } from "./puppet";

export type Group = "hull" | "head" | "tail" | "right" | "left" | "legs";
/** Where on a sail a point is: which wing (0 right), which panel, across it and along its ribs (0 to 1). */
export interface Seam { part: "panel" | "front" | "feather" | "vane" | "ribbon"; side: number; p: number; u: number; v: number }

/** A piece of a wreck. All that is said about places on it is in the space of the aircraft, as it was before it fell. */
export interface Piece {
  hold: Hold; lie: Lie;
  groups: readonly Group[];
  /** Of the hull only what does not belong to its shoulders. */
  trunk?: boolean;
  /** What is left of the hull and of all that sits on it: metres to where it broke, less than 0 where it is gone. z along it, a round it (0 the back). */
  ends?(z: number, a: number): number;
  /** The same for its plates alone. */
  hull?(z: number, a: number): number;
  /** The same for cloth. */
  cloth?(s: Seam): number;
  /** How much is left of a rib, 0 to 1: the rest has snapped off. */
  rib?(side: number, r: number): number;
  /** Bends all of it, before it is laid down. */
  warp?(p: Point): void;
  /** Bare frames from here to there along the hull, so far apart; and what they are made of. */
  frames?: { from: number; to: number; step: number; wood?: boolean; /** The long timbers over its back are gone. */ open?: boolean; /** Which part of the round is left of one: from, to (radians, 0 the back). */ round?(k: number): readonly [number, number] };
  /** How many of its panes are still there, 0 to 1. */
  glass?: number;
  /** How far slack cloth hangs down (m). */
  sag?: number;
}

/** The frame of something that lies there, along the slope of the sand under it. */
export function lieFrame(l: Lie, { ground, slope: [gx, gz] }: Mould, out: Frame): Frame {
  const up = 1 / Math.hypot(gx, 1, gz);
  // (Turns what stands upright so that it stands square on the sand: about (a, 0, b).)
  const a = -gz * up, b = gx * up, k = 1 / (1 + up);
  const ch = Math.cos(l.heading), sh = Math.sin(l.heading), cp = Math.cos(l.pitch), sp = Math.sin(l.pitch), cr = Math.cos(l.roll), sr = Math.sin(l.roll);
  // Heading, then nose up, then right side down.
  const put = (o: number, x: number, y: number, z: number): void => {
    const x1 = x * cr + y * sr, y1 = -x * sr + y * cr, y2 = y1 * cp - z * sp, z2 = y1 * sp + z * cp;
    const u = x1 * ch - z2 * sh, v = x1 * sh + z2 * ch, p = -b * y2, q = b * u - a * v, r = a * y2;
    out[o] = u + p - k * b * q; out[o + 1] = y2 + q + k * (b * p - a * r); out[o + 2] = v + r + k * a * q;
  };
  put(0, 1, 0, 0); put(3, 0, 1, 0); put(6, 0, 0, 1);
  out[9] = l.x; out[10] = ground(l.x, l.z) + l.up; out[11] = l.z;
  return out;
}

const RIBBED = 5; // stretches of hull from one frame to the next, all round it
/** What a joint belongs to, or null for what no wreck has any more. */
export function groupOf(p: Puppet, joint: number): Group | null {
  if (joint === BODY) return "hull";
  if (joint === HEAD || joint === BEAK || joint === LID) return "head";
  if (joint === TAIL || (joint >= TAIL_WIRE && joint < TAIL_WIRE + 4) || (joint >= VANE && joint < VANE + MOST_VANES)) return "tail";
  if (joint < SIDES) return null;
  const side = joint >= p.side(1) ? 1 : 0, own = joint - p.side(side);
  if (own >= GILL && own <= BLADE) return "hull";
  if (own >= THIGH && own < GILL) return "legs";
  return side ? "left" : "right";
}

/** The nets of the skin, in the order in which skin.ts lays them (tests see to it that this stays so). */
const FRONT = [10, 4], FEATHER = [4, 12], LEAF = [4, 9];
export function seamAt(p: Puppet, k: number, out: Seam): Seam {
  const { skin } = p.kit, panel = (skin.across + 1) * (skin.along + 1), front = (FRONT[0] + 1) * (FRONT[1] + 1), quill = (FEATHER[0] + 1) * (FEATHER[1] + 1), leaf = (LEAF[0] + 1) * (LEAF[1] + 1);
  const wing = skin.panels * panel + front + (skin.wing.ribs.length - skin.panels) * quill;
  const net = (part: Seam["part"], n: number, q: number, [nu, nv]: readonly number[]): Seam => { out.part = part; out.p = n; out.u = q % (nu + 1) / nu; out.v = Math.floor(q / (nu + 1)) / nv; return out; };
  if (k < 2 * wing) {
    out.side = k < wing ? 0 : 1;
    const q = k % wing;
    if (q < skin.panels * panel) return net("panel", Math.floor(q / panel), q % panel, [skin.across, skin.along]);
    const r = q - skin.panels * panel;
    return r < front ? net("front", 0, r, FRONT) : net("feather", Math.floor((r - front) / quill), (r - front) % quill, FEATHER);
  }
  out.side = 0;
  const t = k - 2 * wing;
  if (t < skin.tail.vanes * leaf) return net("vane", Math.floor(t / leaf), t % leaf, LEAF);
  let from = t - skin.tail.vanes * leaf, n = 0;
  for (const r of skin.ribbons) { const many = (r.parts + 1) * 2; if (from < many) return net("ribbon", n, from, [1, r.parts]); from -= many; n++; }
  return net("ribbon", n, 0, [1, 1]);
}
const seam: Seam = { part: "panel", side: 0, p: 0, u: 0, v: 0 };

/** How a sail has been torn that nobody has mended for a while. `much` 0 to 1; `span`: how long a panel is (m). */
export function tatters(seed: number, much: number, span = 2.8): (s: Seam) => number {
  const d = (s: Seam, n: number): number => rand2(s.side * 31 + s.p * 7 + (s.part === "panel" ? 0 : 400), n, Math.floor(seed * 9999));
  return (s) => {
    if (s.part === "ribbon") return d(s, 1) < much * 0.8 ? -1 : WHOLE;
    if (s.part === "vane") return (1.25 - much * (0.5 + 1.1 * d(s, 2)) - s.v) * 2;
    if (s.part === "front") return (1.3 - much * 1.5 * d(s, 3) - Math.abs(s.u - d(s, 4)) * 0.8) * 2;
    if (s.part === "feather") return (1.35 - much * (0.4 + 1.3 * d(s, 5)) - s.v) * 4;
    // Every panel has lost its hem, one more, another less, and has a hole or two from which it goes on tearing.
    const deep = 1.12 - much * (0.35 + 0.85 * d(s, 6)), slant = (d(s, 7) - 0.5) * 0.7 * much, tongue = Math.abs(((s.u * 2.3 + d(s, 8)) % 1) - 0.5) * 0.5 * much;
    let left = (deep + slant * (s.u - 0.5) + tongue - s.v) * span;
    for (let h = 0; h < 2; h++) if (d(s, 10 + h) < much * 1.1) {
      const hu = 0.2 + 0.6 * d(s, 12 + h), hv = 0.25 + 0.6 * d(s, 14 + h), r = (0.1 + 0.42 * d(s, 16 + h)) * much;
      left = Math.min(left, Math.hypot((s.u - hu) * 0.9, (s.v - hv) * span * (0.35 + 0.5 * d(s, 18 + h))) - r);
    }
    return left;
  };
}

/** Which plates of a hull are gone: whole ones between the seams, `much` 0 to 1 of them, more of them where `more` says so. */
export function plates(seed: number, laps: readonly number[], much: number, more?: (z: number, a: number) => number): (z: number, a: number) => number {
  const SEAMS = [-2.75, -2.15, -1.5, -0.95, -0.42, 0.42, 0.95, 1.5, 2.15, 2.75], n = SEAMS.length, wide = 0.55;
  const there = (r: number, c: number): boolean => { const k = ((c % n) + n) % n, z = (laps[Math.max(0, r)] + laps[Math.min(laps.length - 1, r + 1)]) / 2; return rand2(r * 17 + k, 3, Math.floor(seed * 7777)) >= much + (more?.(z, (SEAMS[k] + 0.3)) ?? 0); };
  return (z, a) => {
    let r = -1, c = -1;
    for (const l of laps) if (z >= l) r++;
    for (const s of SEAMS) if (a >= s) c++;
    if (r < 0) r = 0;
    if (r >= laps.length - 1) return WHOLE;
    const z0 = laps[r], z1 = laps[r + 1], a0 = c < 0 ? SEAMS[n - 1] - 2 * Math.PI : SEAMS[c], a1 = c === n - 1 ? SEAMS[0] + 2 * Math.PI : SEAMS[c + 1], own = there(r, c);
    // How far it is to the next plate that is not as this one.
    let far = 0.6;
    if (r > 0 && there(r - 1, c) !== own) far = Math.min(far, z - z0);
    if (r < laps.length - 2 && there(r + 1, c) !== own) far = Math.min(far, z1 - z);
    if (there(r, c - 1) !== own) far = Math.min(far, (a - a0) * wide);
    if (there(r, c + 1) !== own) far = Math.min(far, (a1 - a) * wide);
    // Some hang on by a corner, torn aslant.
    if (own) return far >= 0.6 ? WHOLE : far + 0.012;
    return rand2(r * 13 + c, 5, Math.floor(seed * 7777)) < 0.35 ? (0.45 - (z - z0) / (z1 - z0) + 0.7 * (a - a0) / (a1 - a0) - 0.35) * 0.5 : -far - 0.02;
  };
}

/** The same for a hull of planks (`edges`: from the ridge to the keel, on one side): some have sprung out of it from one scarf to the next, and what is left of them ends in splinters. */
export function planks(seed: number, edges: readonly number[], from: number, to: number, much: number): (z: number, a: number) => number {
  const LONG = 1.6, dice = Math.floor(seed * 7777), last = edges.length - 2;
  /** How far one is into a piece of a strake, and which piece that is. */
  const pieceAt = (z: number, c: number): { r: number; in_: number } => { const u = (z - from) / LONG + rand2(c, 41, dice), r = Math.floor(u); return { r, in_: (u - r) * LONG }; };
  const there = (c: number, r: number): boolean => rand2(r * 31 + c, 43, dice) >= much;
  return (z, a) => {
    if (z < from || z > to) return WHOLE;
    const A = Math.abs(a), side = a < 0 ? 20 : 0; let k = 0; while (k < last && A >= edges[k + 1]) k++;
    const c = k + side, { r, in_ } = pieceAt(z, c), wide = 0.55, up = (A - edges[k]) * wide, down = (edges[k + 1] - A) * wide;
    // (Splinters: long teeth along the grain.)
    const teeth = 0.10 + 0.16 * Math.abs(Math.sin(A * 31 + r * 5 + c)) + 0.10 * Math.abs(Math.sin(A * 73 + c * 3));
    if (!there(c, r)) return -Math.min(there(c, r - 1) ? in_ - teeth * 1.6 : 0.6, there(c, r + 1) ? LONG - in_ - teeth : 0.6, up + 0.03, down + 0.03);
    let far = 0.6;
    if (!there(c, r - 1)) far = Math.min(far, in_ + teeth * 1.6);
    if (!there(c, r + 1)) far = Math.min(far, LONG - in_ + teeth);
    for (const [n, d] of [[k - 1, up], [k + 1, down]]) if (n >= 0 && n <= last) { const q = pieceAt(z, n + side); if (!there(n + side, q.r)) far = Math.min(far, d); }
    return far >= 0.6 ? WHOLE : far + 0.012;
  };
}

/** Every plate gives a little, and curls where it is torn. */
function dent(p: Point, z: number, a: number, seed: number, left: number): void {
  const n = (k: number, f: number): number => Math.sin(z * f + seed * 40 + k) * Math.sin(a * (f * 0.8) + k * 2.1 + seed * 17);
  const in_ = 0.02 * n(1, 3.1) + 0.012 * n(2, 6.3), curl = left < 0.4 ? (0.4 - left) ** 2 * 0.35 * (0.4 + 0.6 * n(3, 2.2)) : 0;
  p.x += p.nx * (in_ + curl); p.y += p.ny * (in_ + curl); p.z += p.nz * (in_ + curl);
  const tilt = 0.12 * n(4, 5.1); p.nz += tilt; p.nx += 0.08 * n(5, 7.7) + 0.4 * curl;
}

/** Lays one piece of a wreck. In small steps. */
export function* lay(m: Mould, p: Puppet, craft: keyof typeof BODIES, piece: Piece, detail: number, seed: number, seat: Frame): Generator<void> {
  const body = BODIES[craft], { groups, warp } = piece, sail = piece.cloth ?? tatters(seed, 0.6), wants = (joint: number): boolean => { const g = groupOf(p, joint); return g !== null && groups.includes(g) && !(piece.trunk && joint >= SIDES); };
  yield* p.hold(piece.hold);
  /** Round the hull: 0 the back, positive right. */
  const round = (q: Point): number => { const sec = body.section(q.z); return Math.atan2(q.x / sec.w, (q.y - sec.belt) / (sec.top - sec.belt)); };
  for (const g of p.parts(detail, wants)) {
    if (!g) { yield; continue; }
    yield* m.taking(g, (q, k) => {
      // The upper half of the sheet is the hull; and the hull is what is torn.
      const hull = q.v < 0.499, joint = jointAt(p, g, k, spare), on = groupOf(p, joint) === "hull" || joint === HEAD || joint === BEAK;
      const own = joint - p.side(joint >= p.side(1) ? 1 : 0) - RIB;
      if (piece.rib && own >= 0 && joint >= SIDES) {
        // (A rib hangs on several joints, one behind the other.)
        const r = Math.floor(own / RIB_JOINTS), all = p.kit.skin.wing.ribs[r].length;
        q.left = (piece.rib(joint >= p.side(1) ? 1 : 0, r) - q.x / all) * all;
      }
      carry(q, spare);
      if (on) {
        const { z } = q, a = round(q), end = piece.ends?.(z, a) ?? WHOLE;
        if (hull) { q.left = Math.min(end, piece.hull?.(z, a) ?? WHOLE); if (q.left > -0.5) dent(q, z, a, seed, q.left); }
        else q.left = Math.min(WHOLE, end + (piece.trunk ? -0.30 : 0.16));
      }
      warp?.(q); carry(q, seat);
      return hull ? HULL : HARD;
    });
    yield;
  }
  // The sails, and the vanes of the tail.
  const skin = p.skin, own = { right: groups.includes("right"), left: groups.includes("left"), tail: groups.includes("tail"), head: groups.includes("head") }, sag = piece.sag ?? 0.12, from = m.corners;
  yield* m.taking(skin, (q, k) => {
    const s = seamAt(p, k, seam), wing = s.part === "panel" || s.part === "front" || s.part === "feather", rib = p.kit.skin.ribbons[s.p]?.on;
    if (wing ? !(s.side ? own.left : own.right) : s.part === "vane" ? !own.tail : rib === "neck" ? !own.head : typeof rib === "number" ? !(p.kit.skin.ribbons[s.p].side ? own.left : own.right) : !own.tail) return -1;
    q.left = sail(s);
    const free = s.part === "panel" ? (4 * s.u * (1 - s.u)) ** 1.2 * Math.min(1, s.v * 1.6) : s.part === "ribbon" ? s.v : s.part === "vane" || s.part === "feather" ? 0.15 * s.v : 0.1;
    // Near a tear nothing holds it any more.
    const loose = free * (0.55 + 0.45 * Math.min(1, Math.max(0, 1 - q.left / 0.7)));
    q.sway = loose; q.shade = 1;
    warp?.(q); carry(q, seat);
    q.y -= sag * loose * (1 + 0.4 * Math.sin(s.u * 7 + s.p * 2 + s.v * 3));
    return CLOTH;
  });
  yield;
  // Cloth is held by its arm and by the ribs on both sides, as far as they are there.
  yield* m.prune(from, skin.getAttribute("position").count, (k) => {
    const s = seamAt(p, k, seam);
    if (s.part !== "panel") return s.v < 0.05 || (s.part === "front" && s.v > 0.95);
    return s.v < 0.03 || (s.u < 0.03 && s.v < (piece.rib?.(s.side, s.p) ?? 1)) || (s.u > 0.97 && s.v < (piece.rib?.(s.side, s.p + 1) ?? 1));
  });
  yield;
  if (piece.frames && groups.includes("hull")) yield* ribsOf(m, body, piece, seat);
  if (piece.glass && p.panes && groups.includes("head")) m.take(p.panes, (q, k) => {
    const pane = Math.floor(k / 4);
    if (rand2(pane, 9, Math.floor(seed * 999)) > piece.glass!) return -1;
    // (What is left of a pane sticks in one corner of it.)
    const c = Math.floor(rand2(pane, 10, Math.floor(seed * 999)) * 4);
    q.left = k % 4 === c ? 0.25 : (k + 2) % 4 === c ? -0.35 : rand2(k, 11, 5) * 0.25 - 0.05;
    q.u = q.x; q.v = q.z;
    jointAt; carry(q, spareHead(p)); warp?.(q); carry(q, seat);
    return GLASS;
  });
}
function spareHead(p: Puppet): Frame { for (let c = 0; c < 4; c++) for (let r = 0; r < 3; r++) spare[c * 3 + r] = p.joints[HEAD * 16 + c * 4 + r]; return spare; }

/** A piece of a plain material for something so many metres long and wide: the corner of it on the painted sheet, and how much a metre is there. */
export function cellOf(name: CellName, dice: number): (along: number, round: number, p: Point) => void {
  const c = CELLS[name], u0 = c.u + c.w * (0.03 + 0.5 * dice), v0 = c.v + c.h * (0.03 + 0.5 * ((dice * 7.3) % 1)), k = c.w / c.metres;
  const wrap = (x: number, w: number): number => { const t = Math.abs(((x / w) % 2 + 2) % 2 - 1); return t * w; };
  return (along, round, p) => { p.u = u0 + wrap(along * k, c.w * 0.44); p.v = v0 + wrap(round * k, c.h * 0.44); };
}

/** The frames inside the hull, and the long timbers that hold them together. */
function* ribsOf(m: Mould, body: Body, piece: Piece, seat: Frame): Generator<void> {
  const { from, to, step, wood, round, open } = piece.frames!, many = Math.max(1, Math.round((to - from) / step)), what = wood ? WOOD : HARD, at = [0, 0, 0], thick = wood ? 0.05 : 0.026, deep = wood ? 0.13 : 0.06;
  const place = (z: number, a: number, off: number, q: Point): void => { const s = body.section(z); body.onHull(z, a, off, at, s); q.x = at[0]; q.y = at[1]; q.z = z; };
  for (let k = 0; k <= many; k++) {
    const z = from + (to - from) * k / many, [a0, a1] = round?.(k) ?? [-Math.PI, Math.PI], girth = (body.section(z).w + 0.3) * (a1 - a0), n = Math.max(6, Math.round((a1 - a0) * RIBBED)), cell = cellOf("horn", (k * 0.37) % 1);
    const edge = [[-thick, -0.012], [thick, -0.012], [thick, -deep], [-thick, -deep], [-thick, -0.012]];
    for (let e = 0; e < 4; e++) m.net(n, 1, what, (u, v, q) => {
      const a = a0 + (a1 - a0) * u, [dz, off] = edge[e + v];
      place(z + dz, a, off, q); q.z = z + dz;
      if (wood) { q.u = u * girth + k * 3.1; q.v = (e + v) * 0.09; } else cell(u * girth, (e + v) * 0.05, q);
      q.shade = e === 2 ? 0.75 : 0.95; q.worn = 0.4; q.left = Math.min(1, Math.min(u, 1 - u) * girth + (a1 - a0 > 6.2 ? 9 : 0.02));
      piece.warp?.(q); carry(q, seat);
    });
    if (k % 2) yield;
  }
  for (const a of open ? [1.75, -1.75, 2.4, -2.4, Math.PI] : [0, 0.62, -0.62, 1.3, -1.3, 2.0, -2.0, 2.6, -2.6, Math.PI]) {
    const w = 0.02 + (Math.abs(a) > 3 ? 0.03 : 0), cell = cellOf("horn", Math.abs(a) / 4), edge = [[-w, -0.014], [w, -0.014], [w, -deep * 0.75], [-w, -deep * 0.75], [-w, -0.014]];
    for (let e = 0; e < 3; e++) m.net(many * 2, 1, what, (u, v, q) => {
      const z = from + (to - from) * u, s = body.section(z), [side, off] = edge[e + v];
      place(z, a + side / Math.max(0.12, s.w), off, q);
      if (wood) { q.u = u * (to - from) + a * 5; q.v = (e + v) * 0.08; } else cell(u * (to - from), (e + v) * 0.05, q);
      q.shade = 0.9; q.worn = 0.3; q.left = 1;
      piece.warp?.(q); carry(q, seat);
    });
    yield;
  }
}
