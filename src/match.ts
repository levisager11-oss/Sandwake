// The game with stones as it stands on the low table in the room to rest: the board and its stones (render/inside/board.ts), the game itself (inside/play.ts), and the finger, the mouse or the keys with which the guest plays it.
import { Vector3, type PerspectiveCamera } from "three";
import type { Somebody } from "./inside/folk";
import { createDuel, type Seated, type Side } from "./inside/duel";
import type { P3 } from "./inside/form";
import type { House } from "./inside/house";
import { preparePlay, type Asks, type Play } from "./inside/play";
import { choices, play as moveOf } from "./inside/stones";
import type { Input } from "./input";
import type { Told } from "./net/within";
import { createBoard, type BoardModel } from "./render/inside/board";
import type { Shown } from "./render/inside/part";
import type { StonesMarks } from "./ui/stones";

export interface MatchOptions { part: Shown; house: House; seed: number; input: Input; /** Where fingers and the mouse are caught. */ glass: HTMLElement; /** What the guest knows of the game: 0 nothing, 1 somebody has shown it, 2 they have played one to its end; and now they know so much. */ knows(): number; learned(much: number): void;
  /** What is to be heard, and from where (in the house). */ hears(what: "stone" | "lift" | "catch" | "wood", x: number, y: number, z: number, hard: number): void }
/** The sentences of the game, in the order in which one needs them: the three moves that are shown, what it is about, whose hollows these are; whose turn it is, what the dots mean; how it has ended. */
export type MatchLine = "stones0" | "stones1" | "stones2" | "stones3" | "stones4" | "stonesTurn" | "stonesDots" | "stonesWon" | "stonesLost" | "stonesEven";
export interface Match {
  /** Makes board and stones ready, a little with each call (ms); true once they lie there. */
  step(ms: number): boolean;
  /** Somebody sits down before it (true), or gets up; `side` 1: across from where guests sit, in the place of whoever lives there. */
  sit(on: boolean, side?: Side): void;
  /** What friends say of it who sit on either side: once a picture, before `frame`; and what one says oneself while one sits there. `away`: whoever plays with guests has got up. */
  friends(said: readonly [Seated | null, Seated | null], away: boolean): void; readonly told: Told | null;
  /** Where the hand of a friend is who sits on that side, in the space of the house; null: in their lap. */
  handOf(side: Side): P3 | null;
  /** Once a picture: `eyes`: where the guest's are. */
  frame(dt: number, t: number, cam: PerspectiveCamera, eyes: P3): void;
  /** From where one looks at it while playing: in the space of the house. */
  seen(aspect: number, calm: boolean): { eye: P3; look: P3; fov: number };
  /** What the other one does, for the people of the house; null: nobody plays, or friends do. */
  readonly other: Partial<Pick<Somebody, "at" | "does" | "looks" | "nods">> | null;
  readonly over: boolean; again(): void; dispose(): void;
  /** What is to be said just now, or null. */
  readonly says: MatchLine | null;
  /** How many stones more the guest has caught than the other, and how many both have, once it is over. */
  readonly score: [number, number];
  /** Says once more how it goes. */
  explains(): void;
  /** What is to be drawn over the board (px on a screen of that size). */
  marks(cam: PerspectiveCamera, wide: number, high: number): StonesMarks;
}
const LINES = ["stones0", "stones1", "stones2", "stones3", "stones4"] as const, EACH_LINE = 5;
export function createMatch(o: MatchOptions): Match {
  const { part, house, input, glass } = o, board: BoardModel = createBoard({ uniforms: part.uniforms, sunlit: part.sunlit }), probe = new Float32Array(12), q = { x: 0, z: 0 }, from = new Vector3(), way = new Vector3(), { part: AT } = house.board, base: P3 = [house.board.x, house.board.y, house.board.z]; board.put(base, 0);
  const duel = createDuel(); let side: Side = 0, turned = false, said: readonly [Seated | null, Seated | null] = [null, null], away = false, laying: Generator<undefined, Play> | null = null;
  let hung = false;
  /** Whoever got up while they were being shown how it goes is shown it from the beginning when they come back: meanwhile all of it is laid out anew. */
  let anew: Generator<undefined, Play> | null = null;
  let play: Play | null = null, making: Generator<undefined, Play> | null = null, on = false, over: number | null = null, tap: number | null = null, px = 0, py = 0, there = false, tapped = false, before = 0, beat = false, turns = 0, tells = -1;
  const back = (p: P3): P3 => { house.back(AT, p[0], p[2], q); return [q.x, p[1], q.z]; };
  // (A finger that has wandered did not mean to tap.)
  let dx = 0, dy = 0; const moves = (e: PointerEvent): void => { px = e.clientX; py = e.clientY; there = e.pointerType === "mouse" || e.buttons > 0; }, down = (e: PointerEvent): void => { moves(e); dx = px; dy = py; }, up = (e: PointerEvent): void => { moves(e); if (Math.hypot(px - dx, py - dy) < 16) tapped = true; if (e.pointerType !== "mouse") there = false; };
  function listen(yes: boolean): void { const f = yes ? "addEventListener" : "removeEventListener"; glass[f]("pointermove", moves as EventListener); glass[f]("pointerdown", down as EventListener); glass[f]("pointerup", up as EventListener); there = tapped = false; }
  /** Which hollow lies under the finger. */
  function under(cam: PerspectiveCamera): number | null { const r = glass.getBoundingClientRect(); way.set((px - r.left) / r.width * 2 - 1, 1 - (py - r.top) / r.height * 2, 0.5).unproject(cam); from.copy(cam.position); way.sub(from).normalize(); house.into(AT, from.x, from.z, q); from.x = q.x; from.z = q.z; const { turn } = house.parts[AT], c = Math.cos(turn), n = Math.sin(turn); way.set(way.x * c - way.z * n, way.y, way.x * n + way.z * c); return board.pick(from, way); }
  return {
    step(ms) { const until = performance.now() + ms; if (!board.step(ms)) return false; /* (Hung up once all of it is there: so its shaders are built before anybody sees it.) */ if (!hung) { hung = true; part.late(board.group); } making ??= preparePlay(o.seed, { first: o.knows() < 1 }); while (!play && performance.now() < until) { const s = making.next(); if (s.done) { play = s.value; play.put(base, 0); } } return !!play; },
    sit(yes, at = 0) { side = at; if (yes === on) return; on = yes; if (!yes && play?.phase === "shows") anew ??= preparePlay(o.seed, { first: true }); listen(yes); before = 0; }, friends(all, gone) { said = all; away = gone; }, get told() { return duel.told; },
    handOf(who) { const at = play?.handOf(who === (turned ? 1 : 0) ? 0 : 1) ?? null; return at && back(at); },
    frame(dt, t, cam, eyes) {
      if (!play) return; const asks: Asks = {};
      // Whoever sits across sees it from there. Then whatever friends have done; and whoever has come late gets the board as it is by now, laid out a little with every picture.
      { const across = on && side === 1; if (across !== turned && play.turn(across)) { turned = across; board.put(base, turned ? Math.PI : 0); } } duel.step(play, on ? side : null, said); const { mode, behind } = duel;
      if (behind) { laying ??= preparePlay(o.seed, { first: false, told: true, watched: true, begins: behind.begins }, behind.record); for (const until = performance.now() + 1.5; laying && performance.now() < until;) { const s = laying.next(); if (s.done) { play = s.value; laying = null; duel.caught(); } } } else laying = null;
      if (anew && play.phase !== "shows") anew = null; for (const until = performance.now() + 1.5; anew && performance.now() < until;) { const s = anew.next(); if (s.done) { play = s.value; anew = null; } }
      if (on && mode !== "waits") {
        over = there ? under(cam) : null; tap = tapped ? under(cam) : null; tapped = false; asks.over = over; asks.tap = tap; const { x, beat: b } = input.controls, move = x > 0.5 ? 1 : x < -0.5 ? -1 : 0; if (move && input.source !== "mouse" && input.source !== "touch") asks.move = move; before = move; if (b > 0.3 && !beat && (input.source === "keys" || input.source === "pad")) { /* (Once it is over the same button lays the stones out anew.) */ if (play.phase === "over") duel.again(play); else asks.take = true; } beat = b > 0.3;
      }
      // (What a hand holds comes to lie, whoever has got up meanwhile. But how it goes is only shown to somebody who sits there and sees it. And while whoever lives there is on their feet nobody thinks or shows.)
      if ((on || mode === "watches" || play.busy && play.phase !== "shows") && !(mode === "alone" && away && (play.phase === "thinks" || play.phase === "shows"))) {
        house.into(AT, eyes[0], eyes[2], q); play.put(base, turned ? Math.PI : 0, on ? [q.x, eyes[1], q.z] : undefined); play.step(dt, asks); void before; if (tells >= 0 && (tells += dt / EACH_LINE) >= 4) tells = -1;
        for (const h of play.heard) { if (h.what === "lift" && play.phase === "moves" && h.place < 6) turns++; const at = back(board.hollowAt(h.place < 7 ? 0 : 1, h.place % 7)); if (h.what === "drop") o.hears(h.wood ? "wood" : "stone", ...at, Math.min(1, 0.25 + h.hard * 0.5)); else if (h.what === "lift" || h.what === "catch") o.hears(h.what, ...at, Math.min(1, 0.3 + h.many * 0.08)); else if (h.what === "push") { o.hears("wood", ...at, 0.5); o.learned(1); } else if (on && (h.what === "won" || h.what === "lost" || h.what === "even")) o.learned(2); }
      }
      part.probe(base[0], base[1] + 0.15, base[2], probe, true); board.light(probe); board.show(play, dt, t);
    },
    seen(aspect, calm) { play!.put(base, side ? Math.PI : 0); const s = play!.seen(aspect, calm); play!.put(base, turned ? Math.PI : 0); return { eye: back(s.eye), look: back(s.look), fov: s.fov }; },
    get other() { if (!on || !play || duel.mode !== "alone") return null; const { at, looks, nods } = play.other; /* (They stay on their cushion, also when they point: only standing people have a gesture of its own for that.) */ return { at: at && back(at), does: "plays" as const, looks: looks && back(looks), nods }; },
    get over() { return play?.phase === "over"; }, again() { if (play) duel.again(play); },
    get score(): [number, number] { return [play?.game.in[6] ?? 0, play?.game.in[13] ?? 0]; }, explains() { tells = 0; },
    get says() {
      if (!on || !play) return null; const { part: p, phase, lead } = play; if (p !== null) return LINES[p]; if (tells >= 0) return LINES[Math.floor(tells)];
      if (phase === "over") return lead > 0 ? "stonesWon" : lead < 0 ? "stonesLost" : "stonesEven"; if (phase === "mine" && turns < 3 && o.knows() < 2) return play.chosen === null ? "stonesTurn" : "stonesDots"; return null;
    },
    marks(cam, wide, high) {
      const p = play!, to = (h: number, up = 0): [number, number] => { const [x, y, z] = back(board.hollowAt(h < 7 ? 0 : 1, h % 7)); way.set(x, y + up, z).project(cam); return [(way.x + 1) / 2 * wide, (1 - way.y) / 2 * high]; }, many = (h: number): number => { let n = 0; for (const q of p.pebbles.place) if (q === h) n++; return n; };
      const a = to(0), b = to(1), size = Math.hypot(b[0] - a[0], b[1] - a[1]) * 0.44, move = p.phase === "mine" && p.chosen !== null ? moveOf(p.game, p.chosen) : null, up = high * 0.13;
      const first = to(6), second = to(13);
      return { size, mine: p.phase === "mine" && !move ? choices(p.game, 0).map((k) => to(k)) : p.part === 4 ? [0, 1, 2, 3, 4, 5].map((k) => to(k)) : [], falls: move ? move.into.map((h) => to(h)) : [], catches: move?.caught ? move.caught.places.map((h) => to(h)) : [], you: { at: [Math.min(wide - 34, first[0] + size * 2.1), first[1] - up * 0.3], many: many(6) }, they: { at: [Math.max(34, second[0] - size * 2.1), second[1] - up * 0.3], many: many(13) } };
    },
    dispose() { listen(false); board.dispose(); },
  };
}
