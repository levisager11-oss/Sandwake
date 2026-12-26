// The game with stones as it stands on the low table in the room to rest: the board and its stones (render/inside/board.ts), the game itself (inside/play.ts), and the finger, the mouse or the keys with which the guest plays it.
import { Vector3, type PerspectiveCamera } from "three";
import { REST } from "./inside/dunes/rest";
import type { Somebody } from "./inside/folk";
import type { P3 } from "./inside/form";
import type { House } from "./inside/house";
import { preparePlay, type Asks, type Play } from "./inside/play";
import type { Input } from "./input";
import { createBoard, type BoardModel } from "./render/inside/board";
import type { Shown } from "./render/inside/part";

export interface MatchOptions { part: Shown; house: House; /** Which part of the house it stands in. */ at: number; seed: number; input: Input; /** Where fingers and the mouse are caught. */ glass: HTMLElement; /** Nobody has shown the guest yet how it goes; and now somebody has. */ first(): boolean; learned(): void;
  /** What is to be heard, and from where (in the house). */ hears(what: "stone" | "lift" | "catch" | "wood", x: number, y: number, z: number, hard: number): void }
export interface Match {
  /** Makes board and stones ready, a little with each call (ms); true once they lie there. */
  step(ms: number): boolean;
  /** Somebody sits down before it (true), or gets up. */
  sit(on: boolean): void;
  /** Once a picture: `eyes`: where the guest's are. */
  frame(dt: number, t: number, cam: PerspectiveCamera, eyes: P3): void;
  /** From where one looks at it while playing: in the space of the house. */
  seen(aspect: number, calm: boolean): { eye: P3; look: P3; fov: number };
  /** What the other one does, for the people of the house; null: nobody plays. */
  readonly other: Partial<Pick<Somebody, "at" | "does" | "looks" | "nods">> | null;
  readonly over: boolean; again(): void; dispose(): void;
}
export function createMatch(o: MatchOptions): Match {
  const { part, house, input, glass } = o, board: BoardModel = createBoard({ uniforms: part.uniforms, sunlit: part.sunlit }), probe = new Float32Array(12), q = { x: 0, z: 0 }, from = new Vector3(), way = new Vector3(), base: P3 = [REST.table[0], REST.high, REST.table[1]]; part.group.add(board.group); board.put(base, 0);
  let play: Play | null = null, making: Generator<undefined, Play> | null = null, on = false, over: number | null = null, tap: number | null = null, px = 0, py = 0, there = false, tapped = false, before = 0, beat = false;
  const back = (p: P3): P3 => { house.back(o.at, p[0], p[2], q); return [q.x, p[1], q.z]; };
  // (A finger that has wandered did not mean to tap.)
  let dx = 0, dy = 0; const moves = (e: PointerEvent): void => { px = e.clientX; py = e.clientY; there = e.pointerType === "mouse" || e.buttons > 0; }, down = (e: PointerEvent): void => { moves(e); dx = px; dy = py; }, up = (e: PointerEvent): void => { moves(e); if (Math.hypot(px - dx, py - dy) < 16) tapped = true; if (e.pointerType !== "mouse") there = false; };
  function listen(yes: boolean): void { const f = yes ? "addEventListener" : "removeEventListener"; glass[f]("pointermove", moves as EventListener); glass[f]("pointerdown", down as EventListener); glass[f]("pointerup", up as EventListener); there = tapped = false; }
  /** Which hollow lies under the finger. */
  function under(cam: PerspectiveCamera): number | null { const r = glass.getBoundingClientRect(); way.set((px - r.left) / r.width * 2 - 1, 1 - (py - r.top) / r.height * 2, 0.5).unproject(cam); from.copy(cam.position); way.sub(from).normalize(); house.into(o.at, from.x, from.z, q); from.x = q.x; from.z = q.z; house.into(o.at, way.x, way.z, q); way.x = q.x; way.z = q.z; return board.pick(from, way); }
  return {
    step(ms) { const until = performance.now() + ms; if (!board.step(ms)) return false; making ??= preparePlay(o.seed, { first: o.first() }); while (!play && performance.now() < until) { const s = making.next(); if (s.done) { play = s.value; play.put(base, 0); } } return !!play; },
    sit(yes) { if (yes === on) return; on = yes; listen(yes); before = 0; },
    frame(dt, t, cam, eyes) {
      if (!play) return; const asks: Asks = {};
      if (on) {
        over = there ? under(cam) : null; tap = tapped ? under(cam) : null; tapped = false; asks.over = over; asks.tap = tap; const { x, beat: b } = input.controls, move = x > 0.5 ? 1 : x < -0.5 ? -1 : 0; if (move && input.source !== "mouse" && input.source !== "touch") asks.move = move; before = move; if (b > 0.3 && !beat && (input.source === "keys" || input.source === "pad")) asks.take = true; beat = b > 0.3;
        house.into(o.at, eyes[0], eyes[2], q); play.put(base, 0, [q.x, eyes[1], q.z]); play.step(dt, asks); void before;
        for (const h of play.heard) { const at = back(board.hollowAt(h.place < 7 ? 0 : 1, h.place % 7)); if (h.what === "drop") o.hears(h.wood ? "wood" : "stone", ...at, Math.min(1, 0.25 + h.hard * 0.5)); else if (h.what === "lift" || h.what === "catch") o.hears(h.what, ...at, Math.min(1, 0.3 + h.many * 0.08)); else if (h.what === "push") { o.hears("wood", ...at, 0.5); o.learned(); } }
      }
      part.probe(base[0], base[1] + 0.15, base[2], probe, true); board.light(probe); board.show(play, dt, t);
    },
    seen(aspect, calm) { const s = play!.seen(aspect, calm); return { eye: back(s.eye), look: back(s.look), fov: s.fov }; },
    get other() { if (!on || !play) return null; const { at, does, looks, nods } = play.other; return { at: at && back(at), does, looks: looks && back(looks), nods }; },
    get over() { return play?.phase === "over"; }, again() { play?.again(); },
    dispose() { listen(false); board.dispose(); },
  };
}
