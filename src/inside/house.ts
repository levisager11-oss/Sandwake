// The house behind a gate: which rooms it has and where they lie, where one may walk in all of it, which of them one can see from where one stands, and who and what is where. No picture in it. Every kind of haven builds its own
// (dunes/house.ts and so on; kinds.ts knows them all); here is what they have in common.
import type { Room } from "./form";
import type { Cast, Casting } from "./life";
import type { RoomName } from "./rooms";
import type { Spots } from "./spots";
import type { Kind } from "./trail";
import type { Whaled } from "./whale/visit";

/** A room in its place: turned round its own middle, and that lies at `x, z` (0, 0 if nothing is said). */
export interface Part { name: RoomName; room: Room; turn: number; x?: number; z?: number }
/** A place in the space of a part. */
export interface At { part: number; x: number; y: number; z: number }
/** Where the middle of one's own aircraft lies in a house, and which way its nose points (a heading). `long`, `wide`: half of how large it is, `back`: how far its middle lies behind the place its flight counts from (`footprint`); 0 until it is there. (m) */
export interface Berth { x: number; z: number; yaw: number; long: number; wide: number; back: number; /** In the belly of the whale: -1, what holds it does so on the other side of it. */ hand?: number }
/** What can be heard all the time, and from where; `works`: only as loud as whatever works there does so. */
export interface Sound extends At { kind: "fire" | "well" | "wheel" | "draught" | "bubbling" | "sleeper" | "drip" | "falls" | "sea" | "lens" | "loom" | "wind" | "winch" | "melt" | "sand"; much: number; works?: boolean }
export interface House {
  /** Which kind of haven; or the last sea; or the belly of the whale. */ readonly kind: Kind | "sea" | "whale"; parts: readonly Part[];
  /** One's own aircraft is in there with one, and one gets out only by flying (render/inside/guests.ts). */ readonly berth?: Berth;
  /** The belly of the whale: how one gets on in there (whale/visit.ts). */ readonly whale?: Whaled;
  /** In which part a place lies. */
  part(x: number, z: number): number;
  /** From the house's space into that of a part, and back. */
  into(k: number, x: number, z: number, out: { x: number; z: number }): void; back(k: number, x: number, z: number, out: { x: number; z: number }): void;
  floor(x: number, z: number, y: number): number;
  /** Where one walks on a stair that winds: which way it runs there (radians, as one looks). Whoever goes along it turns with it, or they would have to turn all the way down. null: elsewhere. */
  winds?(x: number, z: number, y: number): number | null;
  /** `open(k)`: the part is there already; else its door stays shut. */
  solid(at: { x: number; z: number }, y: number, open: (k: number) => boolean): void;
  /** Whether anything of a part can be seen by somebody who stands there; `y`: how high up their eyes are, for houses with more than one floor. */
  seen(k: number, x: number, z: number, y?: number): boolean;
  /** The parts behind a door with a curtain, three at most, in the order in which the hall knows them (`hangs` 2, 3 and 4 of its surfaces). */
  readonly doors: readonly number[];
  /** The way out of a part towards the hall, in the space of the house: whatever is heard from in there comes through it. */
  way(k: number, out: { x: number; z: number }): void;
  /** What the tile lies on; the middle of the table with the board. */
  readonly tile: At; readonly board: At;
  /** How far the way to the hidden room is open, 0 to 1. In some havens only what works there opens it (`Works` sets it). */
  opened: number;
  /** A haven where nobody is glad of guests: the same house, with half its lamps, less colour, few people, and those watch (inside/life.ts). */
  cold?: boolean;
  /** Cloths one walks through: in which part, at which z, from x to x. */
  readonly cloths: readonly (readonly [part: number, z: number, from: number, to: number])[];
  readonly sounds: readonly Sound[];
  /** How large a part sounds: 0 full of cloth, 1 the hall of the dunes. */
  echo(k: number): number;
  /** Whether a floor hides somebody who stands there from an eye: only houses with one floor over another have to know. */
  covers?(eye: { x: number; y: number; z: number }, x: number, y: number, z: number): boolean;
  /** A walk through the hall for whoever measures: where one is after `s` metres, and where one looks. */
  stroll(s: number): { x: number; z: number; yaw: number };
  /** A good place to look round from in every part but the hall: for whoever measures how smooth it is. */
  readonly stands: readonly At[];
  readonly spots: Spots; cast(c: Casting): Cast;
}
/** A room that lies behind a door has it in the direction of -z, and all such doors are of one make: on the hall's side the wall ends at `wall`, the room begins at `room`, half of the way through belongs to either (`half`). (m, in the space of the room) */
export const DOORWAY = { wall: 13.2, half: 13.45, room: 14 } as const;
/** Beside every door hangs its curtain, drawn aside: keeps somebody (in the space of the room behind) out of it; true if they had to move. For halls with straight walls. */
export function doorBeside(q: { x: number; z: number }, curtain: { x: number; half: number; z: number }): boolean {
  if (q.z < 11.5 || q.z > 12.7 || Math.abs(q.x) > 2.2) return false; const x = q.x - curtain.x, w = curtain.half + 0.24, d = q.z - (curtain.z - 0.27); if (d <= 0 || Math.abs(x) >= w) return false; if (d < w - Math.abs(x)) q.z -= d; else q.x = curtain.x + Math.sign(x || 1) * w; return true;
}
/** A way through a straight wall, `half` as wide: true if somebody is in it (or was led into it by the shorter way). */
export function throughDoor(q: { x: number; z: number }, half = 0.85, B = 0.34): boolean {
  const over = q.z - (12.6 - 0.30), lim = half - B * 0.85; if (over <= 0 || Math.abs(q.x) > half + B) return false; const dx = Math.abs(q.x) - lim; if (dx > 0) { if (over <= dx) return false; q.x = Math.sign(q.x) * lim; } return true;
}
/** Round and round over the same points: after `s` metres. */
export function along(points: readonly (readonly [number, number])[], s: number): { x: number; z: number; yaw: number } {
  const n = points.length, long = points.map((p, i) => Math.hypot(points[(i + 1) % n][0] - p[0], points[(i + 1) % n][1] - p[1])), all = long.reduce((a, b) => a + b, 0); let t = ((s % all) + all) % all, i = 0; while (i < n - 1 && t > long[i]) t -= long[i++]; const a = points[i], b = points[(i + 1) % n], k = t / (long[i] || 1); return { x: a[0] + (b[0] - a[0]) * k, z: a[1] + (b[1] - a[1]) * k, yaw: Math.atan2(b[0] - a[0], -(b[1] - a[1])) };
}
/** From the house into its parts, and back. */
export function placed(parts: readonly Part[]): Pick<House, "into" | "back"> {
  const cs = parts.map((p) => [Math.cos(p.turn), Math.sin(p.turn), p.x ?? 0, p.z ?? 0] as const);
  return { into(k, x, z, out) { const [c, s, a, b] = cs[k], u = x - a, w = z - b; out.x = u * c - w * s; out.z = u * s + w * c; }, back(k, x, z, out) { const [c, s, a, b] = cs[k]; out.x = x * c + z * s + a; out.z = -x * s + z * c + b; } };
}
