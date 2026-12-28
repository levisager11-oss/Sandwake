// Somebody sits down before the board: this joins the rules (stones.ts), the stones that weigh something (pebbles.ts), the hands that move them and whoever plays against one. Whoever draws it, moves the other's hand or makes its sounds only reads what stands here.
import type { P3 } from "./form";
import type { Does } from "./folk";
import { APART, choices, courseOf, isBowl, layBack, layOut, lead, newGame, PLACES, play, showing, think, type Beat, type Course, type Game, type Who } from "./stones";
import { createPebbles, layPebbles, midX, midZ, PEBBLES, ROW, TOP, WIDE, type Pebbles } from "./pebbles";
import { rand2 } from "../world/noise";

/** What the guest does in this picture. `over`: which of their hollows a finger rests on or the mouse points at (`pick` of the board says so); `tap`: the one that was let go of or clicked; `move`: a key or the stick to the left or right; `take`: beat or enter. `move` and `take` may be held. */
export interface Asks { over?: number | null; tap?: number | null; move?: -1 | 0 | 1; take?: boolean }
/** For whoever makes sounds. "lift": stones are taken up (`many`); "drop": one has fallen, just now, at `place`, so hard (m/s), on wood or on another stone; "catch"; "turn": the little boat; "choose": the guest goes to another hollow; "point", "push"; "thinks": the other one begins to; and how it has ended, for the guest. */
export interface Heard { what: "lift" | "drop" | "catch" | "turn" | "choose" | "point" | "push" | "thinks" | "won" | "lost" | "even"; place: number; many: number; hard: number; wood: boolean }
/** "shows": the other one shows how it goes; "mine": it is the guest's turn; "moves": a hand is moving stones; "thinks": the other one; "lays": all goes back for another game; "over". */
export type Phase = "shows" | "mine" | "moves" | "thinks" | "lays" | "over";
/** What the other one does, in the words of `Somebody`, in the space of the house. */
export interface Other { does: Does; at: P3 | null; looks: P3 | null; nods: number; /** Their hand holds so many stones. */ holds: number }
export interface Seen { eye: P3; look: P3; fov: number }

export interface Play {
  readonly phase: Phase; readonly game: Game; readonly pebbles: Pebbles;
  /** How high every stone is held above where it lies (m): those one may take stir a little, those one has chosen come up. */
  readonly raised: Float64Array;
  /** Which part of the showing it is: 0 to 2 the three moves, 3 all is laid back, 4 these hollows are yours; else null. */
  readonly part: number | null;
  /** Which hollow the guest has chosen, 0 to 5. */
  readonly chosen: number | null;
  /** Where the bow of the little boat points: 0 to the guest, pi to the other. How far the board is still pushed away from the guest (m). */
  readonly bow: number; readonly slid: number;
  /** After the end: how many stones more than the other the guest has caught. */
  readonly lead: number;
  readonly other: Other;
  /** What happened in the last step. */
  readonly heard: readonly Heard[];
  step(dt: number, asks?: Asks): void;
  /** Where the board stands: the middle of its underside, and which way the guest looks (yaw as in walk/walker.ts); and where the guest's eyes are, for the other to look at. */
  put(at: P3, yaw: number, eyes?: P3): void;
  /** From where one sees the board while playing, in the space of the house. `aspect`: how much wider than high the picture is; `calm`: the view does not go along. */
  seen(aspect: number, calm?: boolean): Seen;
  /** Whoever plays against one far away has emptied this hollow (0 to 5 of their own); for somebody who only looks on: whoever's turn it is. */
  tell(k: number): void;
  /** Every move of this game so far, whoever made it: the hollow that was emptied, 0 to 5 of their own. Empty until all is laid out. */
  readonly record: string;
  /** A hand is moving stones. */
  readonly busy: boolean;
  /** Somebody else sits down across, or one plays against whoever lives here again: what is in a hand falls where it is, everything is laid back, and another game begins. */
  against(how: Omit<PlayOptions, "first">): void;
  /** One looks at it from the other side now (see `Pebbles.turn`). False: a hand is just moving stones, it has to wait; unless it is to be `now`, then it lets go of them. */
  turn(now?: boolean): boolean;
  /** Where the hand of whoever sits on this side is (0: the guest's), in the space of the house; null: in their lap. */
  handOf(who: Who): P3 | null;
  /** Another game, once this one is over. */
  again(): void;
}
export interface PlayOptions { /** The very first time: the other one shows it first. */ first: boolean; /** Who begins; else the guest. */ begins?: Who; /** The other one is a friend, whose moves come by `tell`. */ told?: boolean; /** One only looks on: the moves of both come by `tell`. */ watched?: boolean }

/** How high the stones are carried: the guest's, that no hand hides, low over the board; the other's higher, since their hand needs room; and how high that hand is over them (m). */
const CARRY = [TOP + 0.030, TOP + 0.044] as const, OVER = 0.022;
/** How far the board is pushed towards the guest at the end of the showing (m). */
const PUSH = 0.055;
const smooth = (t: number): number => { t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); }, mix = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Everything a game needs, in small steps: the stones have to come to rest first. */
export function* preparePlay(seed: number, o: PlayOptions, /** Moves that have been made already: it goes on from there. */ record = ""): Generator<undefined, Play> {
  const pebbles = yield* layPebbles(after(record, o.begins).in, seed); return start(seed, o, pebbles, record);
}
export function newPlay(seed: number, first: boolean | PlayOptions = false): Play { return start(seed, typeof first === "boolean" ? { first } : first, createPebbles(newGame().in, seed)); }
/** How it stands after these moves. (Those that nobody may make are passed over, and so is everything after them.) */
export function after(record: string, begins: Who = 0): Game { let g = newGame(begins); for (const c of record) { if (!choices(g).includes(Number(c))) break; g = play(g, Number(c)).after; } return g; }

function start(seed: number, o: PlayOptions, pebbles: Pebbles, record = ""): Play {
  let count = 0; const random = (): number => rand2(count++, 5, seed);
  let phase: Phase = o.first ? "shows" : "moves", game = after(record, o.begins), course: Course | null = o.first ? showing() : null, next: Game | null = null, t = 0, done = 0;
  let chosen: number | null = null, last = 2, byKey = false, held = 0, again_ = 0, took = false, bow = o.first || game.turn ? Math.PI : 0, turns = 0, towards = bow, slid = o.first ? PUSH : 0, idle = 0, thinks: { k: number; seconds: number; over: number[] } | null = null, nods = 0, waits = 0;
  const raised = new Float64Array(PEBBLES.length), wants = new Float64Array(PLACES), rises = new Float64Array(PLACES), heard: Heard[] = [], to = { x: 0, y: 0, z: 0, yaw: 0 }; let eyes: P3 | null = null, gaze = 0, hurry = 1;
  const hear = (what: Heard["what"], place = 0, many = 0, hard = 0, wood = false): void => { heard.push({ what, place, many, hard, wood }); };

  /** Where a hand is for a beat, and where between two of them. */
  const LAP: readonly [P3, P3] = [[0, CARRY[0] + 0.02, 0.24], [0.05, TOP + 0.02, -WIDE / 2 - 0.12]], spot = (b: Beat, s: number): P3 => {
    if (b.does === "turn") return [Math.sin(bow) * 0.02, TOP + 0.012, Math.cos(bow) * 0.02]; if (b.does === "point") return [mix(midX(0), midX(5), smooth(s)), TOP + 0.05, ROW - 0.01]; if (b.does === "push") return [0.06, TOP * 0.8, -WIDE / 2 - 0.012];
    const h = b.place, own = b.hand ? -1 : 1; return [midX(h), b.does === "take" ? CARRY[b.hand] - 0.024 * (1 - smooth(s * 1.15 - 0.15)) : CARRY[b.hand], midZ(h) + (isBowl(h) ? 0.03 * own * (b.does === "pour" ? 1 - 1.4 * s : 1) : 0)];
  };
  const hold = [LAP[0], LAP[1]] as [P3, P3], busy = [false, false];
  function hands(): void {
    for (const who of [0, 1] as const) {
      const all = course ? course.beats.filter((b) => b.hand === who) : []; let k = -1; while (k + 1 < all.length && all[k + 1].at <= t) k++;
      const now = all[k], next = all[k + 1]; let p: P3; busy[who] = false;
      if (now && t < now.at + now.lasts) { p = spot(now, (t - now.at) / now.lasts); busy[who] = true; }
      else {
        // On the way: there evenly, a little higher between two hollows; and from the last place back into the lap.
        const from = now ? spot(now, 1) : LAP[who], t0 = now ? now.at + now.lasts : (next?.at ?? 0) - 0.6, aim = next ? spot(next, 0) : LAP[who], t1 = next ? next.at : t0 + 0.7, s = smooth(t1 > t0 ? (t - t0) / (t1 - t0) : 1), high = 0.016 * Math.sin(s * Math.PI) * Math.min(1, Math.hypot(aim[0] - from[0], aim[2] - from[2]) / 0.09);
        p = [mix(from[0], aim[0], s), mix(from[1], aim[1], s) + high, mix(from[2], aim[2], s)]; busy[who] = !!next && (!!now || t > t0) || !!now && s < 0.9;
      }
      hold[who] = p; const h = pebbles.hands[who]; [h.x, h.y, h.z] = p;
    }
  }
  /** Everything of a course that begins between two moments. */
  function goes(a: number, b: number): void {
    for (const x of course!.beats) {
      const n = x.does === "pour" ? Math.max(1, Math.round(x.lasts / APART)) : x.many;
      if (x.does === "drop" || x.does === "pour") { for (let k = 0; k < n; k++) { const at = x.at + k * APART; if (at >= a && at < b && pebbles.hands[x.hand].holds.length) pebbles.drop(x.hand, x.place); } continue; }
      if (x.at < a || x.at >= b) continue;
      if (x.does === "take") { const many = Math.min(x.many, pebbles.many(x.place)); pebbles.take(x.hand, x.place, x.many); hear(x.caught && !isBowl(x.place) && many ? "catch" : "lift", x.place, many); if (x.caught && x.hand === 0 && many > 2) waits = 0.5; }
      else if (x.does === "turn") { towards = x.who ? Math.PI : 0; hear("turn"); } else hear(x.does as "point" | "push");
    }
  }
  function begin(c: Course, p: Phase): void { course = c; phase = p; t = 0; chosen = null; }
  function moves(k: number): void { const m = play(game, k); next = m.after; record += k; begin(courseOf(m), "moves"); }
  /** Whose turn it is now, and what follows from that. */
  function goOn(): void {
    course = null; t = 0; idle = 0;
    if (phase === "shows" || phase === "lays") { game = newGame(phase === "shows" ? 0 : o.begins ?? 0); next = null; record = ""; if (phase === "shows") nods = 1; }
    else if (next) { game = next; next = null; }
    if (game.over) { phase = "over"; done = 0; const l = lead(game); hear(l > 0 ? "won" : l < 0 ? "lost" : "even"); nods = 1; return; }
    towards = game.turn ? Math.PI : 0; if (game.turn === 0) { phase = "mine"; return; }
    phase = "thinks"; thinks = null; hear("thinks"); if (!o.told) thinks = think(game, random);
  }
  if (!o.first) goOn();

  /** What is in a hand falls where that is, and nothing goes on; how many lie where then. */
  function letsGo(): number[] {
    for (const who of [0, 1] as const) { const { x, z, holds } = pebbles.hands[who]; let at = 0; for (let h = 1; h < PLACES; h++) if (Math.hypot(midX(h) - x, midZ(h) - z) < Math.hypot(midX(at) - x, midZ(at) - z)) at = h; while (holds.length) pebbles.drop(who, at); }
    course = null; next = null; return Array.from({ length: PLACES }, (_, h) => pebbles.many(h));
  }
  /** Of one's hollows the one that is next in a direction, and not empty. */
  function choose(way: number): number | null { const all = choices(game, 0); if (!all.length) return null; if (chosen === null) return all.reduce((a, b) => Math.abs(b - last) < Math.abs(a - last) ? b : a); return (way > 0 ? all.find((k) => k > chosen!) : all.reverse().find((k) => k < chosen!)) ?? chosen; }
  function mine(asks: Asks, dt: number): void {
    const may = choices(game, 0), before = chosen, way = asks.move ?? 0; idle += dt;
    // (A key that is held goes on by itself after a moment.)
    if (way && (way !== held || (again_ -= dt) <= 0)) { chosen = choose(way); byKey = true; again_ = way !== held ? 0.42 : 0.2; } held = way;
    if (asks.over !== undefined && asks.over !== null) { chosen = may.includes(asks.over) ? asks.over : null; byKey = false; } else if (!byKey) chosen = null;
    let k: number | null = asks.tap ?? null; if (asks.take && !took) { if (chosen === null) { chosen = choose(0); byKey = true; } else k = chosen; } if (chosen !== before) { idle = 0; if (chosen !== null) hear("choose", chosen); }
    if (k !== null && may.includes(k)) { last = k; moves(k); }
  }
  /** Which stones come up a little, and how far: the chosen ones stay up; those one may take breathe once, one hollow after the other, when one's turn begins and whenever one has waited for long. */
  function stir(dt: number): void {
    wants.fill(0);
    if (phase === "mine" && !o.watched) { for (const k of choices(game, 0)) { const s = ((idle - 0.25) % 6.5) - k * 0.11; wants[k] = chosen === k ? 0.0165 : chosen === null && s > 0 && s < 0.42 && idle > 0.25 ? 0.0065 * Math.sin(s / 0.42 * Math.PI) : 0; } }
    // The winner's stones do the same, from one end of the bowl to the other.
    for (let h = 0; h < PLACES; h++) rises[h] += (wants[h] - rises[h]) * (1 - Math.exp(-dt * (chosen === h ? 15 : 11)));
    const l = phase === "over" ? lead(game) : 0, at = l > 0 ? 6 : 13;
    for (let i = 0; i < raised.length; i++) { const h = pebbles.place[i], own = PEBBLES[i].own; let up = h < PLACES ? rises[h] * (0.72 + 0.56 * own + 0.14 * Math.sin(idle * 3.4 + own * 40)) : raised[i] * Math.exp(-dt * 12); if (l && h === at && done < 9) { const s = ((done - 0.5) % 3) - (0.5 - pebbles.pose[i * 7 + 2] * (l > 0 ? 5 : -5)) * 0.5; if (s > 0 && s < 0.4) up += 0.006 * Math.sin(s / 0.4 * Math.PI) * (0.6 + 0.8 * own); } raised[i] = up; }
  }
  /** From the space of the board into that of the house. */
  const out = (p: P3, slides = true): P3 => { const c = Math.cos(to.yaw), s = Math.sin(to.yaw), z = p[2] - (slides ? slid : 0); return [to.x + c * p[0] - s * z, to.y + p[1], to.z + s * p[0] + c * z]; };
  const other: Other = { does: "plays", at: null, looks: null, nods: 0, holds: 0 };
  function theirs(dt: number): void {
    nods = Math.max(0, nods - dt / 0.9); if (waits > 0 && (waits -= dt) <= 0) nods = 1; const doing = course?.beats.find((b) => b.hand === 1 && b.does === "point" && t > b.at - 0.35 && t < b.at + b.lasts);
    other.does = doing ? "points" : "plays"; other.nods = nods; other.holds = pebbles.hands[1].holds.length; const [x, y, z] = hold[1]; other.at = busy[1] ? out([x, y + (doing ? 0 : OVER), z]) : null;
    // They look at the stones their hand is with; thinking, at one hollow after the other; and at the guest when it is theirs to say something.
    const face: P3 = eyes ?? out([0, TOP + 0.6, 0.62], false); let looks: P3 = out([0, TOP, 0]);
    if (phase === "thinks" && thinks) { const k = thinks.over[Math.min(thinks.over.length - 1, Math.floor(t / thinks.seconds * thinks.over.length))]; looks = out([midX(7 + k), TOP, midZ(7 + k)]); }
    else if (phase === "over" && done > 0.4 || phase === "mine" && (idle < 0.9 || idle % 7 > 5.4) || doing && t < doing.at + 0.2 || nods > 0.2) looks = face; else if (busy[1]) looks = out([x, TOP, z]); else if (phase === "mine" && chosen !== null) looks = out([midX(chosen), TOP, midZ(chosen)]); else if (busy[0]) looks = out([hold[0][0], TOP, hold[0][2]]);
    other.looks = looks;
  }
  const me: Play = {
    get phase() { return phase; }, get part() { const p = phase === "shows" ? course?.parts : undefined; if (!p) return null; let k = 0; while (k + 1 < p.length && p[k + 1] <= t) k++; return k; }, get game() { return game; }, pebbles, raised, get chosen() { return chosen; }, get bow() { return bow; }, get slid() { return slid; }, get lead() { return lead(game); }, other, heard,
    step(dt, asks = {}) {
      dt = Math.min(Math.max(dt, 0), 0.1); heard.length = 0;
      if (phase === "mine") { if (o.watched) idle += dt; else mine(asks, dt); }
      else if (phase === "thinks") { t += dt; if (thinks && t >= thinks.seconds) { const { k } = thinks; thinks = null; moves(k); } }
      else if (phase === "over") done += dt;
      // Whoever has seen it already taps, and it goes on more quickly.
      if (phase === "shows" && ((asks.tap ?? null) !== null || asks.take && !took)) hurry = 3; if (phase !== "shows") hurry = 1; took = !!asks.take;
      if (course) {
        const before = t; t += dt * hurry; hands(); goes(before, t); const push = course.beats.find((b) => b.does === "push"); if (push && t > push.at) slid = PUSH * (1 - smooth((t - push.at) / push.lasts));
        if (t >= course.seconds && !pebbles.hands[0].holds.length && !pebbles.hands[1].holds.length) goOn();
      } else hands();
      const far = towards - bow; turns += (far * 70 - turns * 9.5) * dt; bow += turns * dt;
      pebbles.step(dt); for (const h of pebbles.hits) hear("drop", h.place, 1, h.hard, h.wood);
      stir(dt); theirs(dt); gaze += ((phase === "over" ? 1 : phase === "shows" || busy[1] || phase === "thinks" ? 0.45 : 0) - gaze) * (1 - Math.exp(-dt * 1.6));
    },
    put(at, yaw, e) { to.x = at[0]; to.y = at[1]; to.z = at[2]; to.yaw = yaw; if (e) eyes = e; },
    seen(aspect, calm = false) {
      // As near as it goes with the whole board in the picture; held upright, from farther off. The view goes up a little to whoever sits opposite while it is their turn.
      const half = aspect < 1 ? 0.395 : 0.425, fov = Math.min(66, Math.max(36, 2 * Math.atan(0.60 / aspect) * 180 / Math.PI)), far = Math.max(0.60, half / (Math.tan(fov * Math.PI / 360) * aspect)), up = 0.80, g = calm ? 0 : gaze;
      return { eye: out([0, TOP + Math.sin(up) * far, WIDE / 2 - 0.02 + Math.cos(up) * far], false), look: out([0, TOP - 0.01 + 0.030 * g, 0.012 - 0.05 * g], false), fov };
    },
    tell(k) { if ((phase === "thinks" && o.told || phase === "mine" && o.watched) && choices(game).includes(k)) moves(k); },
    get record() { return phase === "shows" || phase === "lays" ? "" : record; }, get busy() { return !!course; },
    against(how) {
      const lies = letsGo(); o = { first: false, ...how }; thinks = null; slid = 0; record = ""; const fresh = newGame().in.every((n, h) => n === lies[h]); if (fresh) { phase = "lays"; goOn(); } else begin(layBack(lies), "lays"); towards = o.begins ? Math.PI : 0;
    },
    turn(now = false) {
      if (course || pebbles.hands[0].holds.length || pebbles.hands[1].holds.length) { if (!now) return false; game = { ...game, in: letsGo() }; } pebbles.turn(); game = { in: game.in.map((_, h) => game.in[(h + PLACES / 2) % PLACES]), turn: (1 - game.turn) as Who, over: game.over }; bow += Math.PI; towards += Math.PI; if (bow > 3 * Math.PI / 2) { bow -= 2 * Math.PI; towards -= 2 * Math.PI; } raised.fill(0); chosen = null; thinks = null; if (phase === "mine" || phase === "thinks") phase = game.turn ? "thinks" : "mine"; return true;
    },
    handOf(who) { if (who) return other.at; const [x, y, z] = hold[0]; return busy[0] ? out([x, y + OVER, z]) : null; },
    again() { if (phase === "over") { begin(layOut(game.in), "lays"); towards = o.begins ? Math.PI : 0; } },
  };
  hands(); theirs(0); return me;
}
