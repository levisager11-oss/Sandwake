// What somebody on foot finds on the table of a haven: where they can walk there, and the gate that leads inside.
import type { Solid } from "../walk/walker";
import type { Haven } from "../world/havens";
import { WIND } from "../world/dunes";
import { faceOf } from "../world/facing";
import { ladderOf } from "../world/ladders";
import { BUILT, kindOf, type Kind } from "./trail";

/** Which inside lies behind the gate of a haven; null: it stays shut. */
export const roomOf = (h: Haven): Kind | null => { const k = kindOf(h); return BUILT.includes(k) ? k : null; };

const LEE = Math.atan2(WIND.z, WIND.x), MASTS = [[-1.25, 28.6], [-0.68, 28.6], [0.16, 28.6], [0.74, 28.6], [1.32, 28.6]] as const, FIRE = [0, 25.5] as const;
/** So far from the middle of the table the gate stands; half its width, half its depth (m). */
export const GATE = { out: 30.0, wide: 1.8, deep: 1.7 } as const;
export interface Gate { /** Where one stands before it, and where one looks to see it. */ x: number; y: number; z: number; yaw: number; /** The middle of it, and in which direction from the middle of the table it lies (from x towards z). */ at: { x: number; z: number }; way: number }

/** Straight across from the haven its bridge comes in, and there one is met: so far beside that the gate stands (radians, round the middle of the table); and no nearer. Nobody shall stand in the way in. */
const BESIDE = 0.44, LEAST = 0.38;
const known = new WeakMap<Haven, Gate>();
/** On the side of the haven, beside the bridge, or as near to that as masts and fire leave room. */
export function gateOf(h: Haven): Gate {
  let g = known.get(h); if (g) return g;
  const face = faceOf(h), to = Math.atan2(-Math.cos(face), Math.sin(face)), first = (h.i + h.j) % 2 ? 1 : -1;
  const free = (way: number, beside: number): boolean => {
    const x = Math.cos(way) * GATE.out, z = Math.sin(way) * GATE.out; if (![...MASTS, FIRE].every(([a, r]) => Math.hypot(Math.cos(LEE + a) * r - x, Math.sin(LEE + a) * r - z) > 4.6)) return false;
    // (Farther round there may be the ladder: see `seekLadder`.)
    const l = beside > 0.5 ? ladderOf(h) : null; return !l || Math.hypot(l.top.x - h.x - x, l.top.z - h.z - z) > 4.2;
  };
  let way = to + first * BESIDE; seek: for (let k = 0; k < 90; k++) { const beside = BESIDE + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.02; if (beside < LEAST) continue; for (const e of [first, -first]) if (free(to + e * beside, beside)) { way = to + e * beside; break seek; } }
  const c = Math.cos(way), s = Math.sin(way), near = GATE.out - GATE.deep - 1.1;
  g = { x: h.x + c * near, y: h.table.top, z: h.z + s * near, yaw: Math.atan2(c, -s), at: { x: h.x + c * GATE.out, z: h.z + s * GATE.out }, way }; known.set(h, g); return g;
}
/** Whether a place lies on the table. */
export const onTable = (h: Haven, x: number, z: number): boolean => Math.hypot(x - h.x, z - h.z) < h.table.r + 0.5;
/** Nobody walks off the rim, through a mast, into the fire or through the gate from behind. */
export function tableSolid(h: Haven): Solid {
  const g = gateOf(h), c = Math.cos(g.way), s = Math.sin(g.way), shut = roomOf(h) === null;
  return (at) => {
    for (const [a, r, wide] of [...MASTS.map(([a, r]) => [a, r, 0.75] as const), [FIRE[0], FIRE[1], 2.3] as const]) { const x = h.x + Math.cos(LEE + a) * r, z = h.z + Math.sin(LEE + a) * r, dx = at.x - x, dz = at.z - z, d = Math.hypot(dx, dz) || 1e-6; if (d < wide) { at.x = x + dx / d * wide; at.z = z + dz / d * wide; } }
    if (!shut) { const dx = at.x - g.at.x, dz = at.z - g.at.z, out = dx * c + dz * s, side = -dx * s + dz * c, B = 0.35, w = GATE.wide + B, d = GATE.deep + B; if (Math.abs(out) < d && Math.abs(side) < w) { if (d - Math.abs(out) < w - Math.abs(side)) { const k = Math.sign(out || -1) * d - out; at.x += c * k; at.z += s * k; } else { const k = Math.sign(side || 1) * w - side; at.x -= s * k; at.z += c * k; } } }
    const dx = at.x - h.x, dz = at.z - h.z, r = Math.hypot(dx, dz), most = h.table.r - 1.3; if (r > most) { at.x = h.x + dx / r * most; at.z = h.z + dz / r * most; }
  };
}
