// Who flies together and what holds for all of them. One of them is the keeper, whoever has been there longest: their game works out what follows from what everybody
// says, and says that. If it leaves or falls silent, the next goes on from what it has heard last.
import type { Controls, World } from "../core/types";
import type { Flight } from "../flight/flight";
import type { Craft } from "../flight/spec";
import type { SailId } from "../render/craft/sails";
import { advance, newer, fresh, meet, type Facts, type Shared, type Spot } from "../run/together";
import type { Friend } from "./friend";
import { createGroup, type Numbers } from "./group";
import { createStroller, type OnFoot, type Stroller } from "./stroller";
import type { Line } from "./line";
import type { OnDeck } from "./told";
import { takeWild, type Wild } from "./wild";
import type { Whaling } from "./whale";
import { sayWithin, type Within } from "./within";
import { say } from "./word";
import type { Told } from "../run/load";

/** A keeper who has said nothing for so long is replaced; whoever has just come (or woken) listens first; and those who came within this of each other came together (ms). */
const PATIENCE = 2000, LISTENS = 1500, ALIKE = 400;
/** How often the keeper works it out (ms). */
const WORKS = 50;
/** Older than this no picture is taken to be (s). */
const LATE = 0.05;

export interface Person {
  readonly id: string; readonly me: boolean;
  /** Empty: nobody knows. */
  name: string;
  /** 0 to 3; -1 as long as nobody has given them one. */
  seat: number;
  facts: Facts; sign: [many: number, which: number]; mark: [x: number, y: number, z: number] | null;
  /** See `Said`. */
  harm: number[]; spares: number; fix: [many: number, place: number]; deck: OnDeck | null; strolls: boolean;
  /** Their aircraft as one sees it; none for oneself. */
  friend: Friend | null;
  /** Them on foot; null as long as they are not. */
  walks: Stroller | null;
  /** Them inside of a haven: how they walk there, in the space of its house, and what they say of it; null as long as they are not. */
  within: { walks: Stroller; told: Within } | null;
  /** They stand before the open stair beside Varrak, or are down there. */
  opens: boolean;
  /** What their game has said last of raiders and darts, how old that was when it came (ms) and when that was, and where their aircraft was then. */
  wild: { told: Wild; ago: number; at: number; from: { x: number; y: number; z: number } } | null;
  /** What their game has said last of the whale, how old that was when it came (ms) and when that was; since when it has them in its belly (ms, by one's own clock; 0: it has not), and that it leaves them in peace. */
  whale: { told: Whaling; ago: number; at: number } | null; swallowed: number; spared: boolean;
  /** When they joined, by one's own clock (ms). */
  joined: number;
}
export interface Crew {
  readonly me: string;
  /** Whose word holds. Empty until that is known. */
  readonly keeper: string;
  readonly shared: Shared;
  /** Everybody who is there, oneself included. */
  readonly people: ReadonlyMap<string, Person>;
  readonly numbers: Numbers;
  /** Somebody is there whose game has another version. */
  readonly strange: boolean;
  /** The group's clock (s). */
  time(now: number): number;
  /** What is so with oneself. (Whether one is inside of a haven it knows by itself.) */
  set(facts: Omit<Facts, "inside" | "eaten">): void;
  /** A signal, and where it points to. */
  sign(which: number, at?: { x: number; y: number; z: number } | null): void;
  /** Something is mended on the aircraft that carries one. */
  fixed(place: number): void;
  call(name: string): void;
  /** What one's own game says of raiders and darts whenever a word goes out, seen from where that has one's aircraft. `late`: how old all of it is by then (s). */
  raids: ((from: { x: number; y: number; z: number }, late: number) => string | null) | null;
  /** What one's own game says of the whale, if it thinks for it (`late`: how old it is by then, s); and `Word.j`. */
  whales: ((late: number) => { told: Whaling | null; so: 0 | 1 | 2 }) | null;
  /** Something the keeper decides (to set out, to begin again). False if that is somebody else. */
  change(fn: (s: Shared, t: number, who: string[]) => Shared): boolean;
  step(now: number): void;
  /** Says goodbye without closing: the page is about to go. */
  bye(): void;
  close(): void;
}

export function createCrew(line: Line, o: {
  world: World; clock?(): number; name?: string; seed: number; hour: number;
  ways: Parameters<typeof advance>[3];
  flight(): { kind: Craft; sail: SailId | null; f: Flight; hands: Controls };
  /** Oneself on foot, if one is. */
  afoot?(): OnFoot | null;
  /** The haven one is inside of, if one is: then `afoot` is in the space of its house. */
  within?(): Within | null;
  /** The stair beside Varrak stands open to oneself, and one is there. */
  opens?(): boolean;
  /** Whether a way has a great load, see run/together.ts; what one's own game knows of the one that is carried; and what the keeper says of it, `ago` seconds old. */
  greatOn?: Parameters<typeof advance>[4]; load?(): Told | null; heard?(load: Told, ago: number): void;
  /** What is broken on one's own aircraft, and the bundles on board. */
  state?(): { harm: number[]; spares: number; /** Whether it stands on the trader's ship, and one walks there, see `Said`. */ deck: OnDeck | null; strolls: boolean };
}): Crew {
  const clock = o.clock ?? (() => performance.now()), people = new Map<string, Person>();
  let shared = meet(o.seed, o.hour), keeper = "", known = false, began = clock(), listens = began + LISTENS, last = began, shown = began, worked = -Infinity;
  let ruled = -Infinity; // when the keeper has last said what holds for all (ms)
  let orphan = 0; // for how long there has been no keeper (ms)
  let offset = -began; // from one's own clock to the group's (ms)
  const self: Omit<Person, "id"> & { id: string } = { id: "", me: true, name: o.name ?? "", seat: -1, facts: fresh(), sign: [0, 0], mark: null, harm: [], spares: 0, fix: [0, 0], deck: null, strolls: false, friend: null, walks: null, within: null, opens: false, wild: null, whale: null, swallowed: 0, spared: false, joined: began };
  const time = (now: number): number => Math.max(0, (now + offset) / 1000);
  const before = (a: Person, b: Person): boolean => Math.abs(a.joined - b.joined) < ALIKE ? a.id < b.id : a.joined < b.joined;
  const alive = (p: Person): boolean => p.me || !!p.friend && p.friend.silent * 1000 < PATIENCE;

  const group = createGroup(line, {
    world: o.world, clock,
    mine(n, now) {
      // (All that flies is still where it was in the last picture: it is told where it is by now.)
      const { kind, sail, f, hands } = o.flight(), late = f.onSand ? 0 : Math.min(LATE, Math.max(0, now - shown) / 1000), w = say(kind, sail, late ? { ...f, x: f.x + f.vx * late, y: f.y + f.vy * late, z: f.z + f.vz * late } : f, hands, n, now);
      // (That one is inside of a haven stands in `i` already.)
      const { inside: _in, eaten: _eaten, ...facts } = self.facts; w.p = { ...facts as Facts, points: Math.round(self.facts.points), flare: Math.round(self.facts.flare * 10) / 10, name: self.name, since: Math.round(now - began), sign: self.sign, mark: self.mark, ...(o.state?.() ?? { harm: [], spares: 0, deck: null, strolls: false }), fix: self.fix };
      const on = o.afoot?.(), within = o.within?.(); if (on) w.w = on; if (within && (on || within.at === "whale")) w.i = sayWithin(within); if (o.opens?.()) w.o = 1;
      const r = crew.raids?.({ x: w.f[1], y: w.f[2], z: w.f[3] }, Math.min(LATE, Math.max(0, now - shown) / 1000)); if (r) w.r = r; { const q = crew.whales?.(Math.min(LATE, Math.max(0, now - shown) / 1000)); if (q?.told) w.q = q.told; if (q?.so) w.j = q.so; }
      if (keeper === self.id && known) w.g = { ...shared, ...(shared.leg?.great ? { load: o.load?.() ?? null } : {}), come: Math.round(shared.come * 10) / 10, t: Math.round(shared.t * 1000) / 1000, age: Math.round(shared.age * 10) / 10, stood: Math.round(shared.stood * 10) / 10, raged: Math.round(shared.raged * 10) / 10 };
      return w;
    },
    heard(from, w, ago, now) {
      if (!w.p) return;
      const { name, since, sign, mark, harm, spares, fix, deck, strolls, ...facts } = w.p, joined = now - ago - since; let p = people.get(from);
      if (!p) people.set(from, p = { id: from, me: false, name, seat: -1, facts, sign, mark, harm, spares, fix, deck, strolls, friend: null, walks: null, within: null, opens: false, wild: null, whale: null, swallowed: 0, spared: false, joined });
      Object.assign(p, { name, facts, sign, mark, harm, spares, fix, deck, strolls, joined: Math.min(p.joined, joined), friend: group.friends.get(from) ?? null });
      facts.inside = !!w.i; facts.eaten = w.i?.at === "whale"; if (!w.w || w.i) p.walks = null; else (p.walks ??= createStroller()).hear(w.w, ago, now);
      // (In another house they are somebody who has just come in, wherever they stand there.)
      p.opens = w.o === 1; if (!w.w || !w.i) p.within = null; else { if (p.within?.told.at !== w.i.at) p.within = { walks: createStroller(), told: w.i }; p.within.told = w.i; p.within.walks.hear(w.w, ago, now); }
      const told = w.r ? takeWild(w.r) : null; if (w.q) p.whale = { told: w.q, ago, at: now }; p.swallowed = w.j === 1 ? p.swallowed || now : 0; p.spared = w.j === 2; if (told) p.wild = { told, ago, at: now, from: { x: w.f[1], y: w.f[2], z: w.f[3] } };
      if (!w.g) return;
      // Whose word holds? The keeper's; that of one whom others have taken for it later; of one who is farther on (whoever was cut off has stood still, or flown on alone); and of two that began at once, the one who was there first.
      const was = people.get(keeper), on = newer(w.g, shared);
      // (Has the one who led gone, whoever begins something else is right, however far that was.)
      const led = keeper === self.id || !!was && now - ruled < PATIENCE;
      if (from !== keeper && known && !(on > 0 || on === 0 && (!was || before(p, was))) && (led || w.g.seed === shared.seed)) return;
      if (from === keeper && w.g.epoch < shared.epoch) return;
      const right = w.g.t * 1000 - (now - ago), off = right - offset;
      offset = !known || from !== keeper || Math.abs(off) > 250 ? right : offset + 0.1 * off;
      shared = w.g; keeper = from; known = true; ruled = now;
      if (w.g.load) o.heard?.(w.g.load, ago / 1000);
    },
  });

  function seat(): void {
    const seats: Record<string, number> = {}; let changed = false;
    for (const id of people.keys()) if (id in shared.seats) seats[id] = shared.seats[id];
    for (const p of [...people.values()].sort((a, b) => before(a, b) ? -1 : 1)) if (!(p.id in seats)) { const free = [0, 1, 2, 3].find((n) => !Object.values(seats).includes(n)); if (free !== undefined) { seats[p.id] = free; changed = true; } }
    if (changed || Object.keys(shared.seats).length !== Object.keys(seats).length) shared = { ...shared, seats };
  }
  const crew: Crew = {
    raids: null, whales: null, get me() { return self.id; }, get keeper() { return keeper; }, get shared() { return shared; }, people, numbers: group.numbers, time, get strange() { return group.strange; },
    set(facts) { const within = o.within?.(); self.facts = { ...facts, inside: !!within, eaten: within?.at === "whale" }; }, sign(which, at) { self.sign = [self.sign[0] + 1, which]; self.mark = at ? [Math.round(at.x), Math.round(at.y), Math.round(at.z)] : null; }, call(name) { self.name = name; }, fixed(place) { self.fix = [self.fix[0] + 1, place]; },
    change(fn) { if (!known || keeper !== self.id) return false; shared = fn(shared, time(last), [...people.values()].filter((p) => p.seat >= 0 || p.me).sort((a, b) => a.seat - b.seat).map((p) => p.id)); return true; },
    step(now) {
      if (!self.id && line.me) { self.id = line.me; people.set(self.id, self); }
      // Put away for a while: whoever has taken over meanwhile is heard first.
      if (now - last > PATIENCE) { listens = now + LISTENS; if (keeper === self.id) keeper = ""; }
      const past = Math.min(1000, now - last); shown = last; last = now; if (self.facts.inside !== !!o.within?.()) crew.set(self.facts);
      if (self.id) {
        for (const [id, p] of people) if (!p.me) { p.friend = group.friends.get(id) ?? null; if (!p.friend) people.delete(id); }
        // (Whoever does not say any more what holds for all is not the keeper, even if they are there.)
        const holds = keeper === self.id || now - ruled < PATIENCE ? people.get(keeper) : undefined;
        if (holds && alive(holds)) orphan = 0;
        else if (now > listens) {
          // The one with the lowest number: all have the same ones. (Before there are any, the one who was there first; and if two should each take the other for that, after a while simply one of them.)
          const all = [...people.values()].filter(alive), rank = (p: Person): number => shared.seats[p.id] ?? 9, stuck = (orphan += past) > LISTENS + 1500;
          const next = all.reduce((a, b) => (stuck ? b.id < a.id : rank(b) !== rank(a) ? rank(b) < rank(a) : before(b, a)) ? b : a);
          // (Whoever hears nobody may be the one who is cut off: that is no new keeper for anybody else.)
          if (next.me) { if (known && all.length > 1) shared = { ...shared, epoch: shared.epoch + 1 }; keeper = self.id; known = true; }
        }
        if (keeper === self.id && known && now - worked >= WORKS) {
          worked = now; seat();
          shared = advance(shared.leg?.great ? { ...shared, load: o.load?.() ?? null } : shared, new Map([...people].map(([id, p]) => [id, p.facts])), time(now), o.ways, o.greatOn);
        }
        for (const [id, p] of people) p.seat = shared.seats[id] ?? -1;
      }
      group.step(now);
      // (Whoever sits behind somebody, or walks in a house, is as high up as they say.)
      for (const p of people.values()) { p.walks?.step(now, p.facts.doing === "rides" || p.strolls ? null : o.world.ground); p.within?.walks.step(now, null); }
    },
    bye: group.bye, close() { group.close(); people.clear(); },
  };
  return crew;
}
