// Raiders that are after a whole group: one's own part in it. The keeper's game says whom each of them hunts (run/prey.ts); the game of whoever that is moves
// it just as when one flies alone (run/hunt.ts), decides whether a dart hits, and says where all of that is; and the others see it from there (net/shade.ts).
// No picture and no net in here.
import type { Course } from "./course";
import type { Flight } from "./flight/flight";
import { sizeOf } from "./flight/spec";
import type { Crew, Person } from "./net/crew";
import { createShade, type Shade } from "./net/shade";
import { LEGS, sayRaider, sayWild, type Flying } from "./net/wild";
import { become, down, fall, leave, PATIENCE, tell, type Hunter } from "./run/hunt";
import { HOME, sight, whom, type Quarry } from "./run/prey";
import { dared } from "./run/dares";
import { lurks } from "./run/flares";
import { DARTS, raidersOn, type Dart, type Pack, type Raid } from "./run/raiders";
import { before, depth } from "./world/storm";

/** How often the keeper looks after one of them (ms); and nothing heard of a pilot for so long (s): the raider looks for somebody else. */
const LOOKS = 100, SILENT = 1;
/** How long a dart is still told of after it has ended, and a raider after it is gone (ms): long enough that all have heard of it. */
const TOLD = 700, GONE = 3000;
/** Before the first shot at somebody new (s), and how far off one still comes round first (m). */
const FIRST = 2.5, AFAR = 700;
/** How much longer it stays for every friend more (s). */
const MORE = 24;
/** How fast it melts away what a guess about a dart had wrong (1/s). */
const MELTS = 9;

/** A dart of one's own, with the number it is told by; and one that another game moves. */
interface Own { d: Dart; n: number; ends: number }
interface Theirs { d: Dart; x: number; y: number; z: number; off: { x: number; y: number; z: number }; heard: number }

export interface Hunts {
  /** Once a picture, after the group has been heard. `on`: one is on a leg with others; `carrier`: on whose second seat one is. */
  frame(now: number, on: boolean, carrier: string): void;
}

export function createHunts(o: { crew: Crew; course: Course; flight(): Flight }): Hunts {
  const { crew, course } = o, pack: Pack = { others: [], patience: 0 }, pulls = [new Map<string, number>(), new Map<string, number>()], taken = new Map<string, number>(), theirs = new Map<string, Theirs>();
  let raid: Raid | null = null, shades: Shade[] = [], voice: string[] = [], least: number[] = [], over: number[] = [], own: Own[] = [], many = 0, meant = DARTS, struck = 0, looked = -Infinity, turn = 0, at0 = 0, before0 = 0, carried = "";

  /** Another leg, other raiders. At first nobody moves them. */
  function begin(r: Raid | null): void {
    // (Of those of the last one nobody says anything any more: they fly off.)
    for (const q of raid?.raiders ?? []) if (q.told) { q.told = false; (q as Hunter).loose = true; if (q.mood === "circles") q.done = true; else leave(raid!, q as Hunter, true); }
    raid = r; own = []; theirs.clear(); taken.clear(); many = struck = 0; voice = ["", ""]; least = [1e9, 1e9]; over = [0, 0]; for (const p of pulls) p.clear();
    if (!r) return;
    r.pack = pack; pack.patience = PATIENCE + MORE * (Math.min(4, crew.shared.many) - 1); for (const q of r.raiders) { q.told = q.other = true; (q as Hunter).loose = true; }
    shades = r.raiders.map((q) => createShade(q as Hunter));
    // (So many darts are meant for each of them on this leg, by all raiders together: as many as if they flew alone.)
    { const { seed, leg } = crew.shared; meant = dared(raidersOn(seed, leg!.n), leg!.danger, seed, leg!.n) > 1 ? 2 * (DARTS - 1) : DARTS; }
  }
  const leg = (): number => crew.shared.leg!.n, prey = (i: number): string => crew.shared.prey[i] ?? "", mover = (i: number): string => prey(i) || crew.keeper;
  const flightOf = (p: Person): Flight | null => p.me ? o.flight() : p.friend?.there ? p.friend.f : null;

  /** The keeper: whom could this one be after? */
  function quarry(i: number): Quarry[] {
    const h = raid!.raiders[i] as Hunter, { run } = course, all: Quarry[] = [];
    for (const p of crew.people.values()) {
      const f = flightOf(p), { doing } = p.facts, low = doing === "lands";
      if (p.me ? h.enough : p.wild && p.wild.told.leg === leg() % LEGS && p.wild.told.enough >> i & 1) continue;
      if (!f || p.facts.eaten || p.facts.leg !== leg() || doing !== "flies" && !low || f.crashed || !p.me && p.friend!.silent > SILENT || Math.hypot(run.goal.x - f.x, run.goal.z - f.z) < HOME) continue;
      const inside = p.me ? run.inside : run.storms && run.calm <= 0 ? depth(before(run.storm, f.x, f.y, f.z, f.t)) * run.thin : 0;
      all.push({ who: p.id, sees: sight(h, f, inside), far: Math.hypot(f.x - h.f.x, f.y - h.f.y, f.z - h.f.z), low, taken: raid!.raiders.some((r, k) => k !== i && !r.done && prey(k) === p.id && r.mood !== "circles" && r.mood !== "leaves" && r.mood !== "falls") });
    }
    return all;
  }
  function choose(now: number): void {
    const n = raid!.raiders.length; if (!n || crew.keeper !== crew.me || !crew.me || now - looked < LOOKS) return;
    const i = turn++ % n, dt = Math.min(0.5, (now - looked) / 1000 * n), who = whom(prey(i), raid!.raiders[i].mood, quarry(i), pulls[i], dt); looked = now;
    if (who !== crew.shared.prey[i]) crew.change((s) => ({ ...s, prey: raid!.raiders.map((_, k) => k === i ? who : s.prey[k] ?? "") }));
  }

  /** It does not hunt one any more. Whoever it has had enough of has shaken it off, and whoever has brought it as far as their haven. */
  function quits(h: Hunter): void {
    if (h.loose || h.mood === "circles" || h.mood === "falls" || h.mood === "leaves") return;
    if (h.hunted && !h.counted && (h.enough || course.run.left < HOME + 150)) { h.counted = true; raid!.shaken++; }
    if (!course.run.end) tell(raid!, "lost", h.f, 0.6);
  }
  /** One's own game moves it from now on, from where one sees it: it is after oneself, or (`loose`) after nobody. */
  function mine(h: Hunter, i: number, loose: boolean): void {
    const f = o.flight(), anew = h.told, turns = anew || h.loose !== loose; if (!turns) return;
    if (anew) { h.told = false; voice[i] = crew.me; h.look = h.clear = h.jink = h.rests = h.dazed = h.dodge = 0; h.f.t = f.t; h.floor = h.f.y - 60; Object.assign(h.last, h.f); } else if (loose) quits(h);
    h.loose = h.other = loose;
    if (h.mood === "circles") { h.hunted = h.counted = false; return; }
    if (h.mood === "falls" || h.mood === "leaves") { if (anew) h.hunted = false; return; }
    if (loose) { h.hunted = false; leave(raid!, h, true); tell(raid!, "horn", h.f, 0.4); return; }
    const far = Math.hypot(f.x - h.f.x, f.z - h.f.z) > AFAR;
    Object.assign(h, { x: f.x, y: f.y, z: f.z, vx: f.vx, vy: f.vy, vz: f.vz, ago: 0, sure: 0.8, walled: 0, hunted: true, counted: false, fresh: false, reload: FIRST, ready: 0, gone: 0, least: 1e9, soon: -9, lean: 0, wait: 0, pass: far ? "stoop" : "round", lazy: Math.max(1, sizeOf(f.spec)) ** 0.8 } satisfies Partial<Hunter>);
    become(h, far ? "comes" : "hunts"); tell(raid!, "seen", h.f, 0.8);
  }

  /** What another game says of it. Whoever moved it before is believed until the next one speaks, so that nobody has to guess for long. */
  function hear(p: Person, now: number): void {
    const { told, ago, at, from } = p.wild!; taken.set(p.id, at);
    if (told.leg !== leg() % LEGS) return;
    for (const r of told.raiders) {
      const h = raid!.raiders[r.i] as Hunter | undefined, right = mover(r.i) === p.id; if (r.mood === 0 && lurks(raid!)) continue; /* (That is one of those that circled there before the trap was laid: the other game is a moment behind.) */ if (!h || !right && !(h.told && voice[r.i] === p.id)) continue;
      const was = h.mood; if (!h.told) { quits(h); h.told = h.loose = true; h.sees = false; shades[r.i].begin(before0); }
      voice[r.i] = p.id; shades[r.i].hear(r, from, ago + now - at, now);
      if (h.mood !== was) { if (was === "circles" && h.mood !== "leaves" && h.mood !== "falls") tell(raid!, p.id === carried ? "seen" : "horn", h.f, 0.7); else if (h.mood === "leaves") tell(raid!, p.id === carried ? "leaves" : "horn", h.f, 0.4); }
    }
    raid!.raiders.forEach((r, i) => { if (told.struck >> i & 1) { if (r.told) shades[i].fall(now); else if (!r.done) fall(raid!, r as Hunter); } });
    for (const d of told.darts) dart(p, d, ago + now - at, from, now);
  }
  function dart(p: Person, t: Flying, ago: number, from: { x: number; y: number; z: number }, now: number): void {
    const key = p.id + "/" + t.n, on = t.so ? 0 : ago / 1000, x = from.x + t.x + t.vx * on, y = from.y + t.y + t.vy * on, z = from.z + t.z + t.vz * on; let q = theirs.get(key);
    if (!q) {
      const d: Dart = { x, y, z, vx: t.vx, vy: t.vy, vz: t.vz, age: 0, mine: false, at: t.at ? raid!.raiders[t.at - 1] ?? null : null, spent: false, told: true };
      theirs.set(key, q = { d, x, y, z, off: { x: 0, y: 0, z: 0 }, heard: now }); if (!t.so) { raid!.darts.push(d); tell(raid!, "fires", d); }
    }
    const { d } = q; q.heard = now; if (d.spent) return;
    Object.assign(q, { x, y, z, off: { x: d.x - x, y: d.y - y, z: d.z - z } }); Object.assign(d, { vx: t.vx, vy: t.vy, vz: t.vz });
    if (!t.so) return;
    Object.assign(d, { x, y, z, hit: t.so === 2 }); burnt(d);
    tell(raid!, !d.hit ? "ends" : !t.at && p.id === carried ? "hits" : "struck", d, d.hit ? 1 : 0.8);
  }
  function burnt(d: Dart): void { d.spent = true; const k = raid!.darts.indexOf(d); if (k >= 0) raid!.darts.splice(k, 1); }

  /** The darts of one's own game get their numbers, and are told of a moment longer than they fly. */
  function count(): void {
    for (const d of raid!.darts) if (!d.told && !own.some((q) => q.d === d)) { own.push({ d, n: many++ % 64, ends: 0 }); if (!d.at) meant--; }
    for (const r of raid!.raiders) { const h = r as Hunter; h.quiver = Math.min(h.quiver, meant); if (meant <= 0 && (h.told || h.loose || h.mood === "circles")) h.enough = true; }
    for (const q of own) if (q.d.spent && !q.ends) q.ends = at0 + TOLD;
    own = own.filter((q) => !q.ends || at0 < q.ends);
  }
  crew.raids = (from, late) => {
    if (!raid) return null;
    count();
    const raiders = raid.raiders.flatMap((r, i) => { const h = r as Hunter; return r.told || !h.woken || r.done && at0 - over[i] > GONE ? [] : [sayRaider(i, r.done ? h.f : { ...h.f, x: h.f.x + h.f.vx * late, y: h.f.y + h.f.vy * late, z: h.f.z + h.f.vz * late }, h.hands, h, from)]; });
    const darts = own.map(({ d, n }) => { const on = d.spent ? 0 : late; return { n, at: d.at ? raid!.raiders.indexOf(d.at) + 1 : 0, so: !d.spent ? 0 : d.hit ? 2 : 1, x: d.x + d.vx * on - from.x, y: d.y + d.vy * on - from.y, z: d.z + d.vz * on - from.z, vx: d.vx, vy: d.vy, vz: d.vz }; });
    const enough = raid.raiders.reduce((n, r, i) => (r as Hunter).enough ? n | 1 << i : n, 0);
    return raiders.length || darts.length || struck || enough ? sayWild({ leg: leg(), struck, enough, raiders, darts }) : null;
  };

  return {
    frame(now, on, carrier) {
      const next = on ? course.raid : null, dt = Math.min(0.2, Math.max(0, now - at0) / 1000); before0 = at0; at0 = now; carried = carrier;
      if (next !== raid) begin(next);
      if (!raid || !crew.shared.leg) return;
      const f = o.flight();
      pack.others = [...crew.people.values()].filter((p) => !p.me && p.friend?.there && p.facts.leg === leg() && p.facts.doing !== "meets" && !p.facts.eaten).map((p) => p.friend!.f);
      count(); choose(now);
      raid.raiders.forEach((r, i) => { if (crew.me && mover(i) === crew.me) mine(r as Hunter, i, !prey(i)); });
      for (const p of crew.people.values()) if (!p.me && p.wild && p.wild.at !== taken.get(p.id)) hear(p, now);
      raid.raiders.forEach((r, i) => {
        const h = r as Hunter; if (!h.done) over[i] = 0; else if (!over[i]) over[i] = now; /* (Those that lie in wait are as good as gone until they come: see `lay` in run/flares.ts.) */
        if (h.struck && !(struck >> i & 1)) { struck |= 1 << i; shades[i].fall(now); }
        if (!h.told) return;
        h.other = !prey(i) || prey(i) !== crew.me && prey(i) !== carrier; if (shades[i].step(now)) down(raid!, h);
        h.far = Math.hypot(h.f.x - f.x, h.f.y - f.y, h.f.z - f.z);
        // One hears its horn from far off, and the wings when it goes by, whomever it is after.
        if (!h.horn && h.mood === "circles" && h.far < 2900) { h.horn = true; tell(raid!, "horn", h.f, 0.35); }
        if (h.far > 160) least[i] = 1e9; else if (h.far < least[i]) least[i] = h.far; else if (h.far > least[i] + 6 && least[i] > 0) { if (least[i] < 75 && !h.done) tell(raid!, "sweeps", h.f, Math.min(1, Math.max(0.15, 1.35 - least[i] / 60))); least[i] = -1; }
      });
      for (const [key, q] of theirs) {
        const { d, off } = q, since = (now - q.heard) / 1000;
        if (since > 6) theirs.delete(key); if (!d.spent && since > 1) burnt(d); if (d.spent) continue;
        const e = Math.exp(-MELTS * since); d.x = q.x + d.vx * since + off.x * e; d.y = q.y + d.vy * since + off.y * e; d.z = q.z + d.vz * since + off.z * e; d.age += dt;
      }
    },
  };
}
