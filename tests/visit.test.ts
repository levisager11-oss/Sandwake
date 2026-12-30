// Friends in the same house: which seats are free, who gets up for whom, that nobody can be held fast, what works there works for all, and which tile counts for whom.
import { describe, expect, it } from "vitest";
import { HOUSES } from "../src/inside/kinds";
import { keepOut } from "../src/inside/keep";
import { newLife, type Life } from "../src/inside/life";
import type { House } from "../src/inside/house";
import { acrossOf } from "../src/inside/spots";
import { apart, asksFor, atBoard, createNews, seatFor, SITS, together, visitorsIn, type Visitor } from "../src/inside/visit";
import { newWinch, turnWinch, DEEP, HIGH } from "../src/inside/canyon/winch";
import type { Person } from "../src/net/crew";
import { createStroller, sayAfoot, type Deed } from "../src/net/stroller";
import type { Within } from "../src/net/within";
import { newWalker } from "../src/walk/walker";

const PLAY = ["dunes", "salt", "coast", "canyon", "iron"] as const, open = (): boolean => true;
/** Somebody else of the group, inside. */
function person(id: string, seat: number, told: Within, at: { x: number; y: number; z: number; yaw?: number }, deed: Deed = "none"): Person {
  const walks = createStroller(), w = newWalker(at.x, at.z, at.yaw ?? 0, { ground: () => at.y }); walks.hear(sayAfoot(w, deed, 1), 0, 1000); walks.step(1001, null); return { id, me: false, name: id, seat, within: { walks, told } } as unknown as Person;
}
const HAVEN = "1,1", board = (h: House): { x: number; y: number; z: number } => { const o = { x: 0, z: 0 }; h.back(h.board.part, h.board.x, h.board.z, o); return { x: o.x, y: h.board.y, z: o.z }; };

describe("the place across, in every house", () => {
  for (const kind of PLAY) for (const variant of [0, 1, 2]) it(kind + " " + variant + ": one gets there, whoever plays there gets up for one, stands out of the way, and sits down again", () => {
    const house = HOUSES[kind]!(variant), { spots } = house, near = spots.seats.find((s) => s.plays)!, across = acrossOf(spots, house)!, b = board(house); for (const hour of [11, 23]) {
      // Just as far from the board as the one of the guests, opposite of it, and looking at it.
      expect(Math.hypot(across.eye[0] - b.x, across.eye[2] - b.z)).toBeCloseTo(Math.hypot(near.eye[0] - b.x, near.eye[2] - b.z), 6); expect(Math.abs(Math.atan2(b.x - across.eye[0], -(b.z - across.eye[2])) - across.yaw) % (2 * Math.PI)).toBeCloseTo(0, 1);
      const life: Life = newLife(house, 31 * variant + 17, hour), sat = life.people[life.player]!; expect(Math.hypot(sat.x - across.eye[0], sat.z - across.eye[2])).toBeLessThan(0.3);
      // Somewhere there one can stand while they still sit, and is asked for.
      const floor = house.floor(across.x, across.z, b.y), stands = (x: number, z: number): boolean => { const p = { x, z }; keepOut(house, life, p, { x, z }, floor, open); return Math.hypot(p.x - x, p.z - z) < 0.01 && Math.abs(house.floor(x, z, b.y) - floor) < 0.05; }; let spot: { x: number; z: number } | null = null, least = 9; for (let i = 0; i < 900; i++) { const x = across.x + (i % 30 - 14.5) * 0.08, z = across.z + (Math.floor(i / 30) - 14.5) * 0.08, yaw = Math.atan2(across.eye[0] - x, -(across.eye[2] - z)), d = Math.hypot(x - across.x, z - across.z); if (d < least && asksFor(across, { x, y: floor, z, yaw, pace: 0 }) && stands(x, z)) { least = d; spot = { x, z }; } }
      expect(spot, "nowhere to stand behind them").not.toBe(null);
      // They get up. The friend stands there meanwhile, and nobody goes through anybody.
      const guest = { x: near.eye[0], y: floor, z: near.eye[2], yaw: near.yaw, pace: 0 }, friend = { x: spot!.x, y: floor, z: spot!.z }; life.others = [friend]; life.yields = true; let closest = 9; for (let i = 0; i < 60 * 8; i++) { life.step(1 / 60, guest); closest = Math.min(closest, Math.hypot(sat.x - friend.x, sat.z - friend.z)); }
      expect(life.away).toBe(true); expect(closest).toBeGreaterThan(0.33); expect(sat.pace).toBeLessThan(0.05); expect(sat.does).toBe("stands"); const far = Math.hypot(sat.x - across.eye[0], sat.z - across.eye[2]); expect(far, "still in the way").toBeGreaterThan(0.75); expect(Math.hypot(sat.x - near.eye[0], sat.z - near.eye[2])).toBeGreaterThan(0.75); expect(Math.hypot(sat.x - b.x, sat.z - b.z)).toBeLessThan(2.1);
      { const p = { x: sat.x, z: sat.z }; house.solid(p, floor, open); expect(Math.hypot(p.x - sat.x, p.z - sat.z)).toBeLessThan(0.02); expect(Math.abs(house.floor(sat.x, sat.z, b.y) - floor)).toBeLessThan(0.05); }
      // And one gets out of the room past them.
      life.yields = false; for (let i = 0; i < 60 * 12; i++) life.step(1 / 60, guest); expect(life.away).toBe(false); expect(sat.does === "squats" || sat.does === "plays").toBe(true); expect(Math.hypot(sat.x - across.eye[0], sat.z - across.eye[2])).toBeLessThan(0.3);
    }
  });
  it("where there is nobody to play with there is none", () => { for (const kind of ["left", "sea"] as const) expect(acrossOf(HOUSES[kind]!(0).spots, HOUSES[kind]!(0))).toBe(null); });
});

describe("seats", () => {
  const house = HOUSES.dunes!(0), { spots } = house, across = acrossOf(spots, house)!, near = spots.seats.find((s) => s.plays)!, look = (s: typeof near): [number, number, number, number] => [s.x, s.y, s.z, Math.atan2(s.eye[0] - s.x, -(s.eye[2] - s.z))], sits = (s: typeof near): { x: number; y: number; z: number } => ({ x: s.eye[0], y: s.eye[1] - SITS, z: s.eye[2] });
  const all = (...p: Person[]): Visitor[] => visitorsIn(p, HAVEN, spots.seats, across);
  it("alone it is as ever", () => { for (const s of spots.seats) expect(seatFor(spots, across, [], true, ...look(s))).toEqual({ seat: spots.seat(...look(s)), side: 0 }); expect(seatFor(spots, across, [], true, ...look(across))).toBe(spots.seat(...look(across))); });
  it("nobody sits down on a friend; at the board one sits down across from them, once that place is free", () => {
    const bench = spots.seats.find((s) => !s.plays)!, a = all(person("a", 1, { at: HAVEN }, sits(bench), "sit")); expect(a[0].seat).toBe(bench); expect(seatFor(spots, across, a, true, ...look(bench))?.seat).not.toBe(bench);
    const b = all(person("b", 2, { at: HAVEN, game: [0, 3, ""] }, sits(near), "sit")); expect(b[0].seat).toBe(near); expect(b[0].side).toBe(0); expect(seatFor(spots, across, b, true, ...look(near))?.seat).not.toBe(near); expect(seatFor(spots, across, b, true, ...look(across))).toEqual({ seat: across, side: 1 }); expect(seatFor(spots, across, b, false, ...look(across))).toBe(null);
    // Both are taken: whoever comes third stands by.
    const c = all(person("b", 2, { at: HAVEN, game: [0, 3, ""] }, sits(near), "sit"), person("c", 3, { at: HAVEN, game: [1, 3, "2"] }, sits(across), "sit")); expect(c[1].seat).toBe(across); expect(seatFor(spots, across, c, true, ...look(across))).toBe(null); expect(atBoard(c)).toEqual([{ id: "b", told: [0, 3, ""] }, { id: "c", told: [1, 3, "2"] }]);
    // The one across has stayed alone: then the place of the guests is free, and a game with them.
    const d = all(person("c", 3, { at: HAVEN, game: [1, 3, ""] }, sits(across), "sit")); expect(seatFor(spots, across, d, true, ...look(near))).toEqual({ seat: near, side: 0 });
  });
  it("only whoever is in the same haven is there", () => { expect(all(person("a", 1, { at: "2,2" }, { x: 0, y: 0, z: 5 }), person("b", 2, { at: HAVEN }, { x: 1, y: 0, z: 5 }), { id: "me", me: true, seat: 0, within: null } as unknown as Person, person("late", -1, { at: HAVEN }, { x: 0, y: 0, z: 0 })).map((v) => v.id)).toEqual(["b"]); });
  it("two who have sat down on the same place: the lower number stays", () => { const two = [person("x", 3, { at: HAVEN, game: [0, 9, "11"] }, sits(near), "sit"), person("y", 1, { at: HAVEN, game: [0, 1, ""] }, sits(near), "sit")]; expect(atBoard(all(...two))[0]!.id).toBe("y"); expect(atBoard(all(...two.reverse()))[0]!.id).toBe("y"); });
});

describe("friends and oneself", () => {
  it("nobody stands inside of another, and nobody can bar a door", () => {
    const all = visitorsIn([person("a", 1, { at: HAVEN }, { x: 0, y: 0, z: 0 })], HAVEN, [], null), me = { x: 0.1, z: 0.05 }; for (let i = 0; i < 60; i++) apart(all, me, 0, 1 / 60); expect(Math.hypot(me.x, me.z)).toBeGreaterThan(0.5);
    // Whoever walks on gets past, also right through where they stand; and on another floor they are not in the way at all.
    const p = { x: 0, z: 2 }; for (let i = 0; i < 60 * 4; i++) { p.z -= 1.6 / 60; apart(all, p, 0, 1 / 60); p.x = 0; } expect(p.z).toBeLessThan(-1.5); const q = { x: 0.1, z: 0 }; apart(all, q, 4, 1 / 60); expect(q.x).toBe(0.1); const r = { x: 0, z: 0 }; for (let i = 0; i < 90; i++) apart(all, r, 0, 1 / 60); expect(Math.hypot(r.x, r.z)).toBeGreaterThan(0.4);
  });
  it("what one turns turns for all, and whoever comes later finds it as it is", () => {
    const house = { opened: 0 } as House, w = newWinch(), works = { get much() { return (w.high - DEEP) / (HIGH - DEEP); }, step(held: boolean, dt: number, _hears: (what: string) => void) { turnWinch(w, held, dt); house.opened = w.drawn; } };
    const told = (much: number, opened: number, held: 0 | 1): Visitor[] => visitorsIn([person("a", 1, { at: HAVEN, works: [much, opened, held] }, { x: 0, y: 0, z: 0 })], HAVEN, [], null);
    expect(together(works, house, [], 3)).toBe(false); expect(works.much).toBe(0); expect(together(works, house, told(0.01, 0, 1), 3)).toBe(true); expect(works.much).toBeLessThan(0.02);
    together(works, house, told(0.6, 0, 0), 900); expect(works.much).toBeGreaterThan(0.53); expect(works.much).toBeLessThan(0.64); expect(house.opened).toBe(0); together(works, house, told(1, 1, 0), 900); expect(house.opened).toBeGreaterThan(0.95);
    // (Never back: what I have done myself stays done.)
    const { much } = works; together(works, house, told(0.1, 0, 0), 900); expect(works.much).toBeCloseTo(much, 2);
  });
  it("a tile counts for whoever is in the same haven when it is taken, once, and nothing that was before", () => {
    const news = createNews(), a = (tile?: [number, number], at = HAVEN): Person[] => [person("a", 1, { at, ...(tile ? { tile } : {}) }, { x: 0, y: 0, z: 0 })], out = [{ id: "a", me: false, seat: 1, within: null } as unknown as Person];
    // Somebody one meets in there who has found one long before.
    expect(news(a([2, 4]), HAVEN)).toBe(null); expect(news(a([2, 4]), HAVEN)).toBe(null); expect(news(a([3, 1]), HAVEN)).toMatchObject({ piece: 1 }); expect(news(a([3, 1]), HAVEN)).toBe(null); expect(news(out, HAVEN)).toBe(null); expect(news(a([3, 1]), HAVEN)).toBe(null);
    // In another haven, or outside in the air: not mine. And coming in afterwards does not make it so.
    expect(news(a([4, 5], "9,9"), HAVEN)).toBe(null); expect(news(a([4, 5], "9,9"), "9,9")).toBe(null); expect(news(a([5, 0]), null)).toBe(null); expect(news(a([5, 0]), HAVEN)).toBe(null);
    // Somebody I have known outside goes in and finds their first one.
    const n2 = createNews(); expect(n2(out, HAVEN)).toBe(null); expect(n2(a(), HAVEN)).toBe(null); expect(n2(a([1, 3]), HAVEN)).toMatchObject({ piece: 3 }); expect(n2([], HAVEN)).toBe(null); expect(n2(a([1, 3]), HAVEN)).toBe(null);
  });
});
