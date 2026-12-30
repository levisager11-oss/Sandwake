// Friends who are guests in the same haven as oneself: what stay.ts asks about them, and how one sees them. The rules are in inside/visit.ts, their figures in render/inside/visitors.ts, and what goes over the line in net/within.ts. For whoever flies alone none of this is ever made.
import { Vector3, type Color, type Matrix4, type Vector4 } from "three";
import type { Dwellers } from "./dwellers";
import type { Somebody } from "./inside/folk";
import type { House } from "./inside/house";
import { smooth } from "./inside/form";
import type { Life } from "./inside/life";
import { BOARDS, createFleet, gripAt, LAMP, outOf, shine, THWART, type Fleet } from "./inside/sea/others";
import { acrossOf, type Seat, type Spots } from "./inside/spots";
import { apart, asksFor, atBoard, seatFor, together, visitorsIn, type Visitor } from "./inside/visit";
import type { Match } from "./match";
import type { Person } from "./net/crew";
import { PENNANT_COLOURS } from "./render/pennant";
import type { Pilots } from "./render/pilot";
import type { Inside } from "./render/inside";
import { createLamps, type Carried, type Lamps } from "./render/inside/lamps";
import { createVisitors, type Visiting, type Visitors as Figures } from "./render/inside/visitors";
import type { Works } from "./render/inside/works";
import type { LandscapeStage } from "./render/stage";

/** Oneself, as the others see one. */
export interface Me { x: number; y: number; z: number; yaw: number; pace: number }
export interface Visitors {
  /** Those who are in the same house just now, and who of them can be seen. */
  readonly here: readonly Visitor[];
  /** One's own seat in the group; and the boats of the others, on the last sea. */
  readonly mine: number; readonly fleet: Fleet;
  /** The place across from the guests' one at the board. */
  readonly across: Seat | null;
  /** Once a picture while the house is there: with a friend in the group their figures are made ready, before anybody comes in. Null: the house is let go of. */
  near(rooms: { inside: Inside; crowd: Pick<Dwellers, "lit"> } | null): void;
  /** Once a picture inside, before anybody moves. `at`: which haven it is; `seat`, `side`: where one sits oneself. */
  begin(at: string, spots: Spots, life: Life | null, me: Me, seat: Seat | null, side: 0 | 1, dt: number): void;
  /** The seat one can sit down on from there. */
  seat(spots: Spots, me: Me, people?: readonly (Somebody | null)[]): { seat: Seat; side: 0 | 1 } | null;
  /** Somebody has sat down on one's own seat at the same moment, and has the lower number: one gets up again. */
  taken(seat: Seat | null, side: 0 | 1): boolean;
  /** Keeps one out of them. */
  apart(at: { x: number; z: number }, y: number, dt: number): void;
  /** Whether a friend holds on to what works there; it is as far as they have got with it. `first`: one has just come in. */
  held(works: Works, house: House, first: boolean): boolean;
  /** To the board with what they do there. */
  plays(match: Match | null, life: Life | null): void;
  /** Where a friend stands who has just taken the tile of this house and holds it before their eyes; null: nobody does. */
  bears(house: House): { x: number; y: number; z: number; yaw: number } | null;
  /** After the camera has its place. */
  show(house: House, inside: Inside, match: Match | null, eye: Vector3, way: Vector3, t: number, dt: number): void;
  /** Where somebody is to be seen, for their name and for what is heard of them: over their head; if they are in another room, at the way there (`hidden`). Null: not in this house. */
  spot(id: string, house: House, eye: Vector3, out: Vector3): { hidden: boolean } | null;
}
/** Whoever has got up for a friend waits so long for them to sit down (s). */
const WAITS = 5;
/** So high over somebody's head their name stands (m). */
const ABOVE = 0.30;

export function createVisitorsIn(o: { stage: LandscapeStage; /** Everybody in the group, and who one is oneself; null: one flies alone. */ people(): Iterable<Person> | null; seat(): number; /** The figures of the group, as soon as there are any. */ pilots(): Pilots | null }): Visitors {
  let here: Visitor[] = [], across: Seat | null = null, figures: Figures | null = null, there = false, of: Inside | null = null, asked = 0, free = false, lamps: Lamps | null = null, light: Dwellers["lit"]["probe"] = () => {}; const reach = new Map<string, { k: number; x: number; y: number; z: number }>(), q = { x: 0, z: 0 }, spot = { x: 0, y: 0, z: 0 }, held = { x: 0, y: 0, z: 0, yaw: 0 }, eyes = { x: 0, y: 0, z: 0 }, carried: (Carried | null)[] = [null, null, null, null];
  const fleet = createFleet(), alone: readonly (Visiting | null)[] = [null, null, null, null];
  return {
    get here() { return here; }, get mine() { return Math.max(0, o.seat()); }, fleet, get across() { return across; },
    near(rooms) {
      if (!rooms || of && of !== rooms.inside) { lamps?.dispose(); lamps = null; figures?.dispose(); figures = null; there = false; of = null; here = []; across = null; reach.clear(); asked = 0; if (!rooms) return; }
      const { inside, crowd } = rooms; if (of !== inside) { of = inside; across = acrossOf(inside.house.spots, inside.house); }
      if (figures || !o.people()) return; const made = o.pilots()?.made; if (!made) return; const mine = figures = createVisitors({ ...made, ...crowd.lit }); light = crowd.lit.probe; if (inside.house.kind === "left" || inside.house.kind === "whale") { const own = crowd.lit.probe, some = lamps = createLamps({ uEyeAt: crowd.lit.uniforms.uEyeAt, uSeconds: inside.part(0)!.uniforms.uSeconds }, eyes); mine.group.add(some.group); light = (x, y, z, out) => { own(x, y, z, out); some.shine(x, y, z, out); }; }
      // (On the last sea there is hardly any light but that of the lamps in the boats, one's own among them.)
      if (inside.house.kind === "sea") { const own = crowd.lit.probe; light = (x, y, z, out) => { own(x, y, z, out); const cave = inside.part(1)?.uniforms; if (!cave || inside.house.part(x, z) !== 1) return; shine([cave.uLantern.value as Vector4, ...fleet.boats.flatMap((b) => { if (!b) return []; const [x, y, z] = outOf(b, LAMP); return [{ x, y, z, w: 0.85 }]; })], (cave.uLampTint.value as Color).r, x, y, z, out); }; } inside.scene.add(mine.group); void o.stage.early(mine.group).then(() => { if (figures === mine) there = true; });
    },
    begin(at, spots, life, me, seat, side, dt) {
      const people = o.people(); if (!people) { here = []; if (life) { life.others = here; life.yields = false; } return; }
      here = visitorsIn(people, at, spots.seats, across); if (!life) return; life.others = here;
      // Two want to play against each other: whoever lives there gets up as soon as the second one stands behind them and looks at the board.
      const mine = seat?.plays ? side : null, before = mine === 0 || here.some((v) => v.side === 0), sits = mine === 1 || here.some((v) => v.side === 1), asks = before && (mine === null && !seat && asksFor(across, me) || here.some((v) => v.side === null && !v.seat && asksFor(across, v)));
      asked = sits || asks ? WAITS : Math.max(0, asked - dt); life.yields = asked > 0; free = life.away || sits;
    },
    seat: (spots, me, people) => seatFor(spots, across, here, free, me.x, me.y, me.z, me.yaw, people),
    taken: (seat, side) => !!seat && here.some((v) => (seat.plays && v.side !== null ? v.side === side : v.seat === seat) && v.colour < o.seat()),
    apart(at, y, dt) { if (here.length) apart(here, at, y, dt); },
    held: (works, house, first) => here.length > 0 && together(works, house, here, first ? 900 : 3),
    bears(house) { const v = here.find((p) => p.deed === "hold" && house.part(p.x, p.z) === house.tile.part); return v && figures?.heldOf(v.colour, held) ? held : null; },
    plays(match, life) { match?.friends(atBoard(here), !!life?.away); },
    show(house, inside, match, eye, way, t, dt) {
      if (!figures || !there) return; if (!here.length) { figures.show(alone, light, house.floor, eye, t, dt); lamps?.show(carried.fill(null), dt, t); return; } const list: (Visiting | null)[] = [null, null, null, null];
      for (const v of here) {
        if (!inside.part(house.part(v.x, v.z))?.group.visible || v.told.whale?.[6]) /* (Whoever sits in their aircraft is seen there.) */ continue; const sits = v.deed === "sit", floor = sits ? house.floor(v.x, v.z, v.y) : v.y, high = sits ? Math.max(0, v.y - (floor > -99 ? floor : v.y)) : 0;
        const boat = fleet.boats[v.colour]; if (boat?.on && v.deed === "sit") {
          // On the thwart of their boat, both hands at the oars; they lean with it.
          const [x, y, z] = outOf(boat, THWART), [r, l] = [1, 0].map((side) => { const [a, b, c] = outOf(boat, gripAt(boat, side as 0 | 1)); return { x: a, y: b, z: c }; });
          list[v.colour] = { colour: PENNANT_COLOURS[v.colour], pose: { x, y, z, yaw: v.yaw, pitch: v.pitch, pace: 0, gait: 0, slide: 0, wind: { x: 0, z: 0 }, deed: "sit", done: smooth(0, 1, boat.aboard), faces: boat.yaw, seat: THWART[1] - BOARDS, up: boat.pitch, roll: -boat.roll, at: r, also: l } }; continue;
        }
        // (Whoever plays: the right hand goes to the stones, and comes back into the lap.)
        const hand = v.side === null ? null : match?.handOf(v.side) ?? null; let r = reach.get(v.id); if (!r) reach.set(v.id, r = { k: 0, x: 0, y: 0, z: 0 }); if (hand) { const near = r.k < 0.02 ? 1 : 1 - Math.exp(-14 * dt); r.x += (hand[0] - r.x) * near; r.y += (hand[1] - r.y) * near; r.z += (hand[2] - r.z) * near; } r.k += ((hand ? 1 : 0) - r.k) * (1 - Math.exp(-6 * dt)); if (!hand && r.k < 0.02) r.k = 0;
        list[v.colour] = { colour: PENNANT_COLOURS[v.colour], pose: { x: v.x, y: v.y, z: v.z, yaw: v.yaw, pitch: v.pitch, pace: v.pace, gait: v.gait, slide: 0, wind: { x: 0, z: 0 }, deed: v.deed, done: sits ? r.k : 1, ...(sits ? { faces: v.seat?.yaw ?? v.told.boat?.[0] ?? v.yaw, seat: high, ...(r.k > 0 ? { at: { x: r.x, y: r.y, z: r.z } } : {}) } : {}) } };
      }
      figures.show(list, light, house.floor, eye, t, dt, way); if (!lamps) return;
      // Where nobody lives any more everybody has a lamp of their own, as one has oneself. Whoever sits, or needs both hands, puts it down beside them.
      eyes.x = eye.x; eyes.y = eye.y; eyes.z = eye.z; carried.fill(null); for (const v of here) {
        const k = house.part(v.x, v.z), part = inside.part(k), hand = { x: 0, y: 0, z: 0 }; if (!part || !list[v.colour] || !figures.handOf(v.colour, hand)) continue; const e = (part.uniforms.uRoom.value as Matrix4).elements, yaw = v.seat?.yaw ?? v.yaw, ahead = v.deed === "sit" ? 0.62 : 0.12; q.x = v.x - Math.cos(yaw) * 0.42 + Math.sin(yaw) * ahead; q.z = v.z - Math.sin(yaw) * 0.42 - Math.cos(yaw) * ahead; house.solid(q, v.y, () => true); const { x, z } = q, y = house.floor(x, z, v.y + 0.3), busy = v.deed === "sit" || v.deed === "turn" || v.deed === "hold";
        carried[v.colour] = { hand, down: busy && y > -50 ? { x, y, z } : null, room: k, at: { x: e[12], y: e[13], z: e[14] }, lit: (part.uniforms.uLampTint.value as Color).r };
      }
      lamps.show(carried, dt, t);
    },
    spot(id, house, eye, out) {
      const v = here.find((p) => p.id === id); if (!v) return null; const k = house.part(v.x, v.z), now = house.part(eye.x, eye.z);
      if (k !== now && of && !of.part(k)?.group.visible) { house.way(k === 0 ? now : k, q); out.set(q.x, eye.y, q.z); return { hidden: true }; }
      if (figures?.headOf(v.colour, spot)) out.set(spot.x, spot.y + ABOVE, spot.z); else out.set(v.x, v.y + (v.deed === "sit" ? 0.85 : 1.78) + ABOVE, v.z); return { hidden: false };
    },
  };
}
