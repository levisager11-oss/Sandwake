// Friends who are in the same house as oneself: who of the group that is, where they sit, which seats that leaves, what of their doing concerns one's own house (what works there, the tile, the game with stones). No picture and no net in it: everybody has the house to themselves, and only takes over what the others say of it.
import type { Person } from "../net/crew";
import type { Told, Within } from "../net/within";
import type { Deed, OnFoot } from "../net/stroller";
import type { Seated } from "./duel";
import type { House } from "./house";
import { near, seatNear, type Seat, type Spots } from "./spots";

/** So much lower than their eyes somebody sits (m); and so far one sits from the next one at least. */
export const SITS = 0.78; const BESIDE = 0.55;
export interface Visitor {
  id: string; name: string; /** Their seat in the group: it says which colour is theirs. */ colour: number;
  /** Where they stand (or the middle of what they sit on), and where they look, in the space of the house. */
  x: number; y: number; z: number; yaw: number; pitch: number; pace: number; gait: number; slide: number; deed: Deed;
  /** The seat they have, and on which side of the board that is, if one plays there. */
  seat: Seat | null; side: 0 | 1 | null; told: Within;
}
/** Everybody else who is in that haven just now. */
export function visitorsIn(people: Iterable<Person>, at: string, seats: readonly Seat[], across: Seat | null): Visitor[] {
  const all: Visitor[] = [];
  for (const p of people) {
    const w = p.within; if (p.me || !w || w.told.at !== at || !w.walks.there || p.seat < 0) continue; const { x, y, z, yaw, pitch, pace, gait, slide, deed } = w.walks, { told } = w; let seat: Seat | null = null;
    if (deed === "sit" && !told.boat) { if (told.game) seat = told.game[0] ? across : seats.find((s) => s.plays) ?? null; else { let least = 0.7; for (const s of [...seats, ...(across ? [across] : [])]) { const d = Math.hypot(s.eye[0] - x, s.eye[2] - z); if (d < least && Math.abs(s.eye[1] - SITS - y) < 0.6) { least = d; seat = s; } } } }
    all.push({ id: p.id, name: p.name, colour: p.seat, x, y, z, yaw, pitch, pace, gait, slide, deed, seat, side: told.game ? told.game[0] : null, told });
  }
  return all;
}
/** What friends say who sit at the board, on either side. (If two have sat down on the same one, whoever has the lower number.) */
export function atBoard(all: readonly Visitor[]): [Seated | null, Seated | null] {
  const by = (side: 0 | 1): Seated | null => { let one: Visitor | null = null; for (const v of all) if (v.told.game && v.side === side && (!one || v.colour < one.colour)) one = v; return one && { id: one.id, told: one.told.game as Told }; }; return [by(0), by(1)];
}
/** The seat on which somebody who stands there can sit down, that is not taken: as ever, or, if a friend sits before the board, the place across from them; `free`: whoever plays there as a rule has got up already. */
export function seatFor(spots: Spots, across: Seat | null, all: readonly Visitor[], free: boolean, x: number, y: number, z: number, yaw: number, people: readonly ({ x: number; y: number; z: number } | null)[] = []): { seat: Seat; side: 0 | 1 } | null {
  /* (Whoever lives there may sit on the same bench: nobody sits down in somebody.) */ const taken = (s: Seat): boolean => all.some((v) => v.seat === s) || s !== across && people.some((p) => !!p && Math.hypot(p.x - s.eye[0], p.z - s.eye[2]) < BESIDE && Math.abs(p.y + SITS - s.eye[1]) < 1.1), s = spots.seat(x, y, z, yaw); if (s && !taken(s)) return { seat: s, side: 0 };
  if (across && free && !taken(across) && spots.seats.some((q) => q.plays && taken(q))) { const o = seatNear([across])(x, y, z, yaw); if (o) return { seat: o, side: 1 }; }
  if (!s) return null; const other = seatNear(spots.seats.filter((q) => !taken(q)))(x, y, z, yaw); return other && { seat: other, side: 0 };
}
/** Whether somebody stands behind the place across from a friend who sits at the board, and looks at it: then whoever lives there gets up for them. */
export const asksFor = (across: Seat | null, p: { x: number; y: number; z: number; yaw: number; pace: number }): boolean => !!across && p.pace < 0.35 && Math.abs(p.y - across.y) < 1 && Math.hypot(p.x - across.x, p.z - across.z) < across.near && Math.abs(near(Math.atan2(across.eye[0] - p.x, -(across.eye[2] - p.z)) - p.yaw)) < 1.25;

/** So near friends get to each other (m), and so fast one is moved aside (m/s): slower than anybody walks, so nobody can bar a door or a stair. */
const ROOM = 0.52, YIELDS = 0.9;
/** Nobody stands inside of a friend: moves `at` away from them, softly. */
export function apart(all: readonly Visitor[], at: { x: number; z: number }, y: number, dt: number): void {
  for (const v of all) { if (Math.abs(v.y - y) > 1.2) continue; const dx = at.x - v.x, dz = at.z - v.z, d = Math.hypot(dx, dz); if (d >= ROOM) continue; const k = Math.min(YIELDS * dt, ROOM - d) / Math.max(d, 1e-3); if (d < 1e-3) at.x += k * 1e-3; else { at.x += dx * k; at.z += dz * k; } }
}

/** What works in a haven, as far as it concerns this. */
interface Working<H> { readonly much: number; step(held: boolean, dt: number, hears: H): void }
const MUTE = (): void => {};
/** What works in there is turned by whoever holds on to it, in every game. And whoever comes later finds it as the others have left it: then it goes on by itself, unheard, until it is as far. Gives back whether a friend holds on to it just now. `most`: so many steps at once. */
export function together<H extends (...p: never[]) => void>(works: Working<H>, house: House, all: readonly Visitor[], most: number): boolean {
  let held = false, much = 0, open = 0; for (const { told } of all) if (told.works) { much = Math.max(much, told.works[0]); open = Math.max(open, told.works[1]); held ||= told.works[2] === 1; }
  for (let k = 0; k < most && (works.much < much - 0.06 || much > 0.99 && house.opened < open - 0.04); k++) works.step(works.much < much, 1 / 30, MUTE as unknown as H);
  return held;
}

/** Listens for tiles that friends take. Whatever was before one has first heard of somebody does not count. */
export function createNews(): (people: Iterable<Person>, at: string | null) => { piece: number; by: Person } | null {
  const known = new Map<string, number>();
  return (people, at) => {
    let news: { piece: number; by: Person } | null = null; const here = new Set<string>();
    for (const p of people) { if (p.me) continue; here.add(p.id); const t = p.within?.told; if (!t) { if (!known.has(p.id)) known.set(p.id, -1); continue; } const many = t.tile?.[0] ?? 0, was = known.get(p.id); known.set(p.id, many); if (t.tile && was !== undefined && was >= 0 && many > was && at === t.at) news = { piece: t.tile[1], by: p }; }
    for (const id of known.keys()) if (!here.has(id)) known.delete(id); return news;
  };
}
/** How somebody inside is told to the others: on their feet, or on what they sit on. */
export function sayInside(w: { x: number; y: number; z: number; vx: number; vz: number; yaw: number; pitch: number; gait: number }, seat: Seat | null, deed: Deed, say: (w: never, deed: Deed, done: number) => OnFoot): OnFoot {
  return say((seat ? { ...w, x: seat.eye[0], y: seat.eye[1] - SITS, z: seat.eye[2], vx: 0, vz: 0, slide: 0 } : { ...w, slide: 0 }) as never, seat ? "sit" : deed, 1);
}
