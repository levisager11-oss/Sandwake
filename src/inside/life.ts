// Who lives in a haven, and what they do: everybody has a place and a reason to be there, looks up when somebody comes near, and goes on. One of them notices a guest who has seen everything but the one thing worth seeing, gets up, beckons, and
// walks ahead. No picture and no sound in it: it only says who is where, does what, looks at whom and speaks.
import type { Does, Mask, Somebody } from "./folk";
import { clamp, type P3 } from "./form";
import type { House } from "./house";

export type Mood = "greets" | "mutters" | "calls" | "laughs" | "hums" | "hushes" | "thinks" | "agrees";
export interface Guest { x: number; y: number; z: number; yaw: number; pace: number }
export interface Said { who: number; mood: Mood }
export interface Life {
  /** Always the same people at the same places of the list; `null`: not here at this hour. */
  readonly people: readonly (Somebody | null)[];
  /** What has been said since the last step. */
  readonly said: Said[];
  /** The guest has been in the hidden room. */
  readonly found: boolean;
  /** Who is beckoning or leading the way just now (their place in the list), or -1. */
  readonly leads: number;
  step(dt: number, guest: Guest): void;
  /** A storm passes over the roof, 0 to 1: they look up for a moment, and speak less. */
  over: number;
  /** Nobody is walked through: keeps the guest out of whoever stands there. */
  solid(at: { x: number; z: number }, y: number): void;
  /** Who plays against the guest sits at the board, and does what the game says (or nothing in particular: null). */
  readonly player: number; plays(how: Partial<Pick<Somebody, "at" | "does" | "looks" | "nods">> | null): void;
  /** A friend of the guest wants to play against them: whoever sits at the board gets up, stands by and watches, and sits down again once that is over. `away`: they have left their place. */
  yields: boolean; readonly away: boolean;
  /** Friends who are in the house too: nobody walks through them either. */
  others: readonly { x: number; y: number; z: number }[];
}
/** Somebody's place: in which part, where, what they do there. `way`: they go about, from one place to the next, and do something at each for so many seconds. */
export interface Place { part: number; x: number; z: number; y?: number; yaw: number; does: Does; seat?: number; at?: P3 }
/** One stop on somebody's round: how long they stay there (s). */
export type Stop = Place & { stays: number };
interface One { me: Somebody; home: Place; round: readonly Stop[]; to: number; left: number; path: { x: number; z: number }[]; looksFor: number; greeted: number; says: number; /** How long they have been going after something else than their work. */ idle: number; /** So long they have been standing before somebody whom they cannot get past (s). */ held: number; /** How fast they push past somebody (m/s). */ push: number }
/** After so many seconds somebody beckons who has not been near the hidden room; so long they wait for one to follow; and so near one has to be. */
export const PATIENCE = 120, /** Whoever has not looked round for so long is not leaving, but has only just come. */ LOOKED = 20, /** So far off somebody calls whoever is already at the gate (m): they turn round, and see a hand that waves. */ CALLS = 22, WAITS = 34, NEAR = 4.2, /** From so far off somebody comes over to whoever has been in the great room for so long (m). */ COMES = 28;
/** Nobody comes nearer to the guest than that by themselves (m); and so far before a seat one stands up. */
const CLOSE = 0.98, BEFORE = 0.58;
/** So much room somebody takes, with cloak and elbows: nearer than that the guest does not get (m). */
export const ROOM = 0.86;
const PACE = 1.05, turn = (from: number, to: number, most: number): number => { const d = Math.atan2(Math.sin(to - from), Math.cos(to - from)); return from + clamp(d, -most, most); }, toward = (dx: number, dz: number): number => Math.atan2(dx, -dz);

/** Where one can walk to. */
export interface Spot { x: number; z: number }
/** What a house tells of its people (each kind of haven has its own: dunes/folk.ts and so on). */
export interface Cast {
  /** Who plays against the guest; who gets up to show somebody the way; two who talk with each other: their places in the list. */
  player: number; guides: readonly number[]; talkers: readonly [number, number] | null;
  /** Where whoever shows the way stops, and at what they point. */
  readonly last: Place;
  /** The guest has been in the hidden room; they are near it; they stand before the gate, about to leave. */
  found(guest: Guest): boolean; near(guest: Guest): boolean; leaving(guest: Guest): boolean;
  /** The way somebody takes from where they are to a place: the points they walk over. */
  path(from: Spot, to: Place): Spot[];
}
export interface Casting {
  /** A number between 0 and 1, always the same ones for the same haven. */
  dice(): number; night: boolean;
  /** Puts somebody there; `there: false`: not at this hour, but their place in the list is kept. Tells which place that is. */
  add(home: Place, more?: { mask?: Mask; apron?: boolean; round?: readonly Stop[]; there?: boolean }): number;
}

export function newLife(house: House, seed: number, hour: number): Life {
  let s = (Math.abs(seed) % 2147483646) + 1; const dice = (): number => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 4; i++) dice();
  const o = { x: 0, z: 0 }, night = hour < 6.2 || hour > 20.5, put = (k: number, x: number, z: number): Spot => { house.back(k, x, z, o); return { x: o.x, z: o.z }; };
  /** How high somebody is at a place: as told, or on its floor. */
  /** (Whoever sits is as high as their seat; whose `y` is told has that in it.) */ const level = (h: Place): number => { if (h.y !== undefined) return h.y; const q = put(h.part, h.x, h.z), y = house.floor(q.x, q.z, 0); return (y > -99 ? y : 0) + ((h.seat ?? 0) > 0.15 ? h.seat! : 0); };
  let by: Guest = { x: 1e9, y: 0, z: 1e9, yaw: 0, pace: 0 };
  const all: (One | null)[] = [], said: Said[] = [], masks: Mask[] = ["veil", "leather", "brass", "veil", "glass", "leather"];
  const place = (p: Place): { x: number; z: number; yaw: number; at: P3 | null } => { const q = put(p.part, p.x, p.z), t = house.parts[p.part].turn; let a: P3 | null = null; if (p.at) { const w = put(p.part, p.at[0], p.at[2]); a = [w.x, p.at[1], w.z]; } return { ...q, yaw: p.yaw - t, at: a }; };
  function add(home: Place, more: { mask?: Mask; apron?: boolean; round?: readonly Stop[]; there?: boolean } = {}): number {
    if (more.there === false) { all.push(null); return all.length - 1; }
    const h = place(home), id = Math.floor(dice() * 1e6); all.push({ me: { id, mask: more.mask ?? masks[Math.floor(dice() * masks.length)], x: h.x, y: level(home), z: h.z, yaw: h.yaw, does: home.does, pace: 0, looks: null, at: h.at, seat: home.seat ?? 0, speaks: 0, nods: 0, ...(more.apron ? { apron: true } : {}) }, home, round: more.round ?? [], to: 0, left: 3 + dice() * 9, path: [], looksFor: 0, greeted: 0, says: 4 + dice() * 20, idle: 0, held: 0, push: 0 }); return all.length - 1;
  }
  const cast: Cast = house.cast({ dice, night, add }), cold = !!house.cold, { player } = cast, pathTo = (m: Spot, to: Place): Spot[] => cast.path(m, to);
  // In a cold haven few are left: who plays, two who know the way, and one or two more. What they do they do alone.
  if (cold) { const keep = new Set([player, ...cast.guides.filter((n) => all[n]).slice(0, 2)]), rest = all.map((_, n) => n).filter((n) => all[n] && !keep.has(n)); for (let k = night ? 1 : 2; k > 0 && rest.length; k--) keep.add(rest.splice(Math.floor(dice() * rest.length), 1)[0]); for (const n of rest) all[n] = null; }
  const talkers = cast.talkers && all[cast.talkers[0]] && all[cast.talkers[1]] ? cast.talkers : null;
  /** Whether there is room on all sides for somebody to go by. */
  function roomy(me: Spot & { y: number }): boolean { for (let i = 0; i < 8; i++) { const x = me.x + Math.sin(i * Math.PI / 4) * 0.95, z = me.z + Math.cos(i * Math.PI / 4) * 0.95, q = { x, z }; house.solid(q, me.y, () => true); if (Math.hypot(q.x - x, q.z - z) > 0.12) return false; } return true; }
  /** One step along their way; true once they are there. They wait for whoever stands before them, but not for long: then they go round them. */
  /** Two who meet pass each other on the right, and nobody walks through anybody. */
  function aside(p: One, dt: number): void {
    const { me } = p, fx = Math.sin(me.yaw), fz = -Math.cos(me.yaw), past = (q: { x: number; y: number; z: number }): void => {
      if (Math.abs(q.y - me.y) > 1.2) return; const dx = q.x - me.x, dz = q.z - me.z, d = Math.hypot(dx, dz) || 1e-6; if (d > 1.7) return; const ahead = (dx * fx + dz * fz) / d, right = -dx * fz + dz * fx;
      if (ahead > 0.2 && Math.abs(right) < 0.7) { const k = 0.9 * dt * (1 - d / 1.9) * (right > 0.25 ? -1 : 1); me.x -= fz * k; me.z += fx * k; } if (d < 0.62) { const k = Math.min(1.3 * dt, 0.62 - d); me.x -= dx / d * k; me.z -= dz / d * k; }
    };
    for (const q of all) if (q && q !== p && q.me.does !== "sleeps") past(q.me); for (const q of life.others) past(q);
  }
  function walkOn(p: One, dt: number, guest: Guest, pace = PACE): boolean {
    const { me } = p; { /* (If the guest stands just where they wanted to go by, they go by elsewhere.) */ let n = p.path[0]; while (p.path.length > 1 && Math.hypot(guest.x - n.x, guest.z - n.z) < 1.1 && Math.hypot(me.x - n.x, me.z - n.z) < 2.6) { p.path.shift(); n = p.path[0]; } }
    const q = p.path[0]; if (!q) { me.pace = 0; return true; } const dx = q.x - me.x, dz = q.z - me.z, d = Math.hypot(dx, dz), gx = guest.x - me.x, gz = guest.z - me.z, g = Math.hypot(gx, gz), blocked = g < 1.25 && Math.abs(guest.y - me.y) < 1.5 && (gx * dx + gz * dz) / Math.max(g * d, 1e-6) > 0.35;
    p.idle = blocked ? p.idle + dt : Math.max(0, p.idle - 0.6 * dt);
    if (p.idle > 0.7 && d > 0.3 && g < 1.5) {
      // To the side on which they pass anyway, and forwards; and not into a wall.
      const side = gx * dz - gz * dx > 0 ? 1 : -1, x0 = me.x, z0 = me.z, k = g < 1.15 ? 1.7 : 0.7, ax = dx / d - side * dz / d * k, az = dz / d + side * dx / d * k, l = Math.hypot(ax, az); p.push = p.push || me.pace; p.push += (0.75 - p.push) * (1 - Math.exp(-5 * dt)); me.x += ax / l * p.push * dt; me.z += az / l * p.push * dt; if (g < CLOSE) { me.x -= gx / Math.max(g, 1e-6) * Math.min(1.4 * dt, CLOSE - g); me.z -= gz / Math.max(g, 1e-6) * Math.min(1.4 * dt, CLOSE - g); } house.solid(me, me.y, () => true);
      /* (Where there is no room for two they stand still, look at the guest and wait until they are let past: nobody walks on the spot.) */ const went = Math.hypot(me.x - x0, me.z - z0); p.held = went < 0.35 * p.push * dt ? Math.min(2, p.held + dt) : Math.max(0, p.held - 2 * dt); const stands = p.held > 0.5; me.pace += ((stands ? 0 : p.push) - me.pace) * (1 - Math.exp(-6 * dt)); me.yaw = turn(me.yaw, stands ? toward(gx, gz) : toward(ax, az), 4 * dt); return false;
    }
    p.push = p.held = 0; me.yaw = turn(me.yaw, toward(dx, dz), 3.4 * dt); const ahead = Math.max(0, Math.cos(me.yaw - toward(dx, dz))), want = blocked ? 0 : pace * ahead ** 2 * (p.path.length === 1 ? clamp(d / 0.5, 0.25, 1) : 1); me.pace += (want - me.pace) * (1 - Math.exp(-5 * dt)); const step = Math.min(d, me.pace * dt); if (d > 1e-6) { me.x += dx / d * step; me.z += dz / d * step; } { const ex = me.x - guest.x, ez = me.z - guest.z, e = Math.hypot(ex, ez); if (e < CLOSE && Math.abs(guest.y - me.y) < 1.5) { const k = Math.min(1.4 * dt, CLOSE - e) / Math.max(e, 1e-3); me.x += ex * k; me.z += ez * k; } } aside(p, dt); { const y = house.floor(me.x, me.z, me.y); if (y > -99) me.y = y; }
    if (d < (p.path.length > 1 ? 0.30 : 0.06)) { p.path.shift(); if (!p.path.length) { me.pace = 0; return true; } } return false;
  }
  /* (Before their seat they stand on the floor.) */ const before = (h: Place): Place => (h.seat ?? 0) > 0.15 ? { ...h, seat: 0, y: h.y === undefined ? h.y : h.y - h.seat!, x: h.x + Math.sin(h.yaw) * BEFORE, z: h.z - Math.cos(h.yaw) * BEFORE } : h;
  const settle = (p: One, h: Place, dt: number): void => { const g = place(h), { me } = p; /* (Where the guest stands they do not go; they do it from where they are.) */ if (p.round.length && Math.hypot(by.x - g.x, by.z - g.z) < CLOSE && Math.hypot(me.x - g.x, me.z - g.z) > 0.05) { g.x = me.x; g.z = me.z; } me.x += (g.x - me.x) * Math.min(1, 3 * dt); me.z += (g.z - me.z) * Math.min(1, 3 * dt); me.yaw = turn(me.yaw, g.yaw, 2.6 * dt); me.does = h.does; me.at = g.at; me.seat = h.seat ?? 0; me.y = level(h); me.pace = 0; };
  const speak = (n: number, mood: Mood): void => { said.push({ who: n, mood }); all[n]!.me.speaks = 1; };

  // --- The one at the board, when friends want to play against each other -------------------------------------------------------------
  /** 0: at their place, 1: gets up and stands by, 2: on the way back; and for how long. */
  let steps: 0 | 1 | 2 = 0, stepped = 0, by_: Place | null = null; const table = put(Math.max(0, house.board.part), house.board.x, house.board.z);
  /** Where they stand meanwhile: near the board, but not where somebody sits or wants to sit down, and not in anybody's way. */
  function beside(home: Place): Place {
    const k = home.part, { seats } = house.spots; let best: Place = { ...home, does: "stands", seat: 0, y: undefined }, least = 1e9; const from = put(k, home.x, home.z), far = Math.hypot(from.x - table.x, from.z - table.z) || 1, hx = (from.x - table.x) / far, hz = (from.z - table.z) / far, open = (): boolean => true;
    for (const r of [1.25, 1.45, 1.65, 1.9]) for (let i = 0; i < 24; i++) {
      const a = i / 24 * Math.PI * 2, x = table.x + Math.sin(a) * r, z = table.z + Math.cos(a) * r, y = house.floor(x, z, house.board.y), q = { x, z }; if (y < -99 || Math.abs(y - (house.board.y - 0.31)) > 0.4 || house.part(x, z) !== k) continue; house.solid(q, y, open); if (Math.hypot(q.x - x, q.z - z) > 0.01) continue;
      // (Not right behind the one who sits there now: there the friend comes from. And not in the door.)
      const back = ((x - table.x) * hx + (z - table.z) * hz) / r; if (back > 0.80 || back < -0.55) continue; house.into(k, x, z, o); if (Math.abs(o.x) < 0.95 && o.z < 15.4) continue;
      if (seats.some((s) => Math.hypot(s.x - x, s.z - z) < 0.55 || Math.hypot(s.eye[0] - x, s.eye[2] - z) < 0.85) || all.some((p) => { if (!p || p.home === home) return false; const h = put(p.home.part, p.home.x, p.home.z); return Math.hypot(h.x - x, h.z - z) < 1.0; })) continue;
      const cost = Math.hypot(x - from.x, z - from.z) + 0.3 * Math.abs(r - 1.45); if (cost < least) { least = cost; house.into(k, x, z, o); best = { part: k, x: o.x, z: o.z, yaw: Math.atan2(table.x - x, -(table.z - z)) + house.parts[k].turn, does: "stands" }; }
    } return best;
  }
  function standsBy(p: One, dt: number, guest: Guest): void {
    const { me } = p; if (life.yields && steps !== 1) { steps = 1; stepped = 0; p.path = []; } if (!life.yields && steps === 1) { steps = 2; stepped = 0; p.path = pathTo(me, before(p.home)); } stepped += dt; me.at = null; me.nods = 0;
    if (steps === 1) {
      by_ ??= beside(p.home); if (stepped < 0.8) { me.does = "stands"; me.seat = 0; me.pace = 0; { const y = house.floor(me.x, me.z, me.y); if (y > -99) me.y = y; } me.looks = [table.x, house.board.y + 0.5, table.z]; p.path = pathTo(me, by_); return; }
      if (p.path.length) { me.does = "stands"; me.looks = null; if (stepped < 9) { walkOn(p, dt, guest); return; } p.path = []; } settle(p, by_, dt); me.looks = [table.x, house.board.y, table.z]; return;
    }
    me.does = "stands"; me.looks = null; if (stepped < 9 && !walkOn(p, dt, guest)) return; settle(p, p.home, dt); steps = 0;
  }

  // --- The one who shows the way -----------------------------------------------------------------------------------------------------
  let time = 0, found = false, leads = -1, stage: "off" | "gets up" | "comes" | "leads" | "points" | "goes home" = "off", since = 0, waited = false, went = false, roamed = 0, asked = -99, playing: Partial<Pick<Somebody, "at" | "does" | "looks" | "nods">> | null = null, plays = false, heard = false, up = 0, late_ = false, stood = 0; const aim = { x: 0, z: 0 };
  function show(dt: number, guest: Guest): void {
    const p = all[leads]!, { me } = p, far = Math.hypot(guest.x - me.x, guest.z - me.z), face = toward(guest.x - me.x, guest.z - me.z); since += dt; me.looks = [guest.x, guest.y + 1.5, guest.z];
    if (stage === "gets up") { me.does = since > 0.9 ? "beckons" : "stands"; me.at = null; me.seat = 0; me.y = level(before(p.home)); me.pace = 0; { const f = place(before(p.home)), k = 1 - Math.exp(-4 * dt); me.x += (f.x - me.x) * k; me.z += (f.z - me.z) * k; } if (since > 0.6) me.yaw = turn(me.yaw, face, 2.4 * dt); if (since > 1.8 && late_ && far > 6.5) { stage = "comes"; since = 0; p.path = []; return; } if (since > 3.6 && far < 7) { stage = "leads"; since = 0; p.path = pathTo(me, cast.last); } else if (since > WAITS) { stage = "goes home"; since = 0; p.path = pathTo(me, before(p.home)); } return; }
    // Whoever has stood about for two minutes somewhere else in the hall does not see a hand that waves: somebody comes over to them, stops a few steps before them and beckons.
    if (stage === "comes") {
      if (since > WAITS) { stage = "goes home"; since = 0; p.path = pathTo(me, before(p.home)); return; }
      /* (Not on a narrow way, where the guest would stand before them as soon as they go on.) */ if (far < 1.9 || far < 4.4 && (stood > 0 || roomy(me))) { me.pace += (0 - me.pace) * (1 - Math.exp(-6 * dt)); me.yaw = turn(me.yaw, face, 2.4 * dt); me.does = "beckons"; if ((stood += dt) > 2.6) { stage = "leads"; since = 0; p.path = pathTo(me, cast.last); } return; }
      stood = 0; me.does = "stands"; /* (Whoever is on the way does not turn round at every step of the guest.) */ if (!p.path.length || Math.hypot(guest.x - aim.x, guest.z - aim.z) > 2) { aim.x = guest.x; aim.z = guest.z; const k = house.part(guest.x, guest.z); house.into(k, guest.x, guest.z, o); p.path = pathTo(me, { part: k, x: o.x, z: o.z, y: guest.y, yaw: 0, does: "stands" }); } walkOn(p, dt, guest); return;
    }
    if (stage === "leads") {
      // (They go ahead, and wait, and beckon once more, whenever the guest falls behind.)
      if (far > NEAR) { me.pace += (0 - me.pace) * (1 - Math.exp(-6 * dt)); me.yaw = turn(me.yaw, face, 2.4 * dt); me.does = "beckons"; if (since > WAITS) { stage = "goes home"; since = 0; p.path = pathTo(me, before(p.home)); } return; }
      me.does = "stands"; me.looks = null; since = 0; if (walkOn(p, dt, guest)) { stage = "points"; /* (Who has been shown it once need not be shown it again.) */ waited = went = true; since = 0; speak(leads, "hushes"); } return;
    }
    if (stage === "points") { settle(p, cast.last, dt); me.looks = since % 5 < 2.5 ? [guest.x, guest.y + 1.5, guest.z] : null; if (found || since > 26) { stage = "goes home"; since = 0; p.path = pathTo(me, before(p.home)); } return; }
    me.does = "stands"; me.at = null; me.looks = null; if (walkOn(p, dt, guest)) { settle(p, p.home, dt); if (since > 0.5 && Math.abs(turn(me.yaw, place(p.home).yaw, 9) - me.yaw) < 0.1) { stage = "off"; leads = -1; } }
  }
  const life: Life = {
    get people() { return all.map((p) => p && p.me); }, said, get found() { return found; }, get leads() { return leads; }, player,
    over: 0, plays(how) { playing = how; plays = how !== null; }, yields: false, get away() { return steps !== 0 && (steps === 2 || stepped > 0.8); }, others: [],
    solid(at, y) {
      for (const p of all) {
        if (!p) continue; const { me } = p; if (Math.abs(me.y - y) > 1.2 || me.does === "sleeps") continue;
        // (Whoever sits has their knees before them.)
        const low = me.does === "squats" || me.does === "plays" || me.does === "sits" || me.does === "sews" || me.does === "tends", x = me.x + (low ? Math.sin(me.yaw) * 0.18 : 0), z = me.z - (low ? Math.cos(me.yaw) * 0.18 : 0), dx = at.x - x, dz = at.z - z, d = Math.hypot(dx, dz) || 1e-6;
        if (d < ROOM) { at.x = x + dx / d * ROOM; at.z = z + dz / d * ROOM; }
      }
    },
    step(dt, guest) {
      said.length = 0; time += dt; by = guest; if (life.over > 0.22 && !heard) { heard = true; up = 6.5; const n = all.findIndex((p, i) => !!p && i !== leads && house.part(p.me.x, p.me.z) === house.part(guest.x, guest.z) && p.me.does !== "sleeps" && p.me.mask !== "green"); if (n >= 0) speak(n, "hushes"); } else if (life.over < 0.05) heard = false; up -= dt; const k = house.part(guest.x, guest.z); if (cast.found(guest)) found = true; const near = cast.near(guest);
      // Whoever has been in here for two minutes and has not come near it is shown the way; and whoever has looked round and is about to leave without it is beckoned once, too. Whoever pays no heed is left alone.
      const goes = cast.leaving(guest); if (!goes) roamed += dt; const late = !waited && time > PATIENCE, parts = !went && goes && roamed > LOOKED && time > asked + 60;
      if (!found && !near && leads < 0 && !plays && (late || parts)) {
        /* (Whoever leaves is called by whoever is nearest to the gate, also by those two who talk with each other.) */ const list = [...cast.guides, ...(late ? [] : cast.talkers ?? [])].filter((n) => all[n]).sort((a, b) => Math.hypot(all[a]!.me.x - guest.x, all[a]!.me.z - guest.z) - Math.hypot(all[b]!.me.x - guest.x, all[b]!.me.z - guest.z)), at = { x: guest.x, z: guest.z }; house.solid(at, guest.y, () => true); const free = Math.hypot(at.x - guest.x, at.z - guest.z) < 0.3, n = list.find((n) => { const { me } = all[n]!; return Math.hypot(me.x - guest.x, me.z - guest.z) < (late ? (free && k === 0 && house.part(me.x, me.z) === 0 ? COMES : 9) : CALLS) && Math.abs(guest.y - me.y) < (late ? 1.5 : 3); });
        if (n !== undefined) { late_ = late; leads = n; stage = "gets up"; since = 0; asked = time; if (late) waited = true; else went = true; if (!cold) speak(n, "calls"); }
      }
      for (const [n, p] of all.entries()) {
        if (!p) continue; const { me } = p; me.speaks = Math.max(0, me.speaks - dt / 1.6); me.nods = Math.max(0, me.nods - dt / 0.9); if (n === leads) { show(dt, guest); continue; }
        if (n === player && (life.yields || steps)) { standsBy(p, dt, guest); continue; }
        if (n === player && plays) { settle(p, { ...p.home, does: "plays" }, dt); me.does = playing?.does ?? "plays"; me.at = playing?.at ?? null; me.looks = playing?.looks ?? null; me.nods = playing?.nods ?? 0; continue; }
        if (p.round.length) {
          if (p.path.length) { me.does = p.round[p.to].does === "stands" ? "stands" : "carries"; me.at = null; if (walkOn(p, dt, guest, 0.92)) p.left = p.round[p.to].stays; }
          else { settle(p, p.round[p.to], dt); if ((p.left -= dt) < 0) { p.to = (p.to + 1) % p.round.length; p.path = pathTo(me, p.round[p.to]); } }
        } else settle(p, p.home, dt);
        // They look up when somebody comes near, some nod, one or two say something; then they go on.
        const d = Math.hypot(guest.x - me.x, guest.z - me.z), here = Math.abs(guest.y - me.y) < 1.6 && house.part(me.x, me.z) === k; if (me.does === "sleeps") continue;
        // (In a cold haven nobody greets and nobody goes on: they look, long, whoever comes near and whoever does not; now and then one says half a word to themselves.)
        if (cold) { p.greeted -= dt; p.looksFor -= dt; if (here && d < 8.5 && p.looksFor < -(1.2 + 0.5 * (n % 4))) p.looksFor = 7 + 6 * dice(); if (here && d < 2.4 && p.greeted <= 0) { p.greeted = 70; if (me.mask !== "green" && dice() < 0.3) speak(n, "mutters"); } me.looks = here && p.looksFor > 0 ? [guest.x, guest.y + 1.55, guest.z] : null; if (up > 0 && up < 6 - 0.23 * n && up > 1.4 - 0.1 * n) me.looks = [me.x * 0.75, me.y + 9, me.z * 0.75]; continue; }
        if (here && d < 3.4 && p.greeted <= 0) { p.greeted = 45 + 40 * dice(); p.looksFor = 1.8 + 2.2 * dice(); const q = dice(); if (q < 0.45) me.nods = 1; if (q > 0.25 && q < 0.75) speak(n, me.mask === "green" ? "thinks" : q < 0.62 ? "greets" : "mutters"); if (me.mask === "green") { said.pop(); me.speaks = 0; } }
        p.greeted -= dt; p.looksFor -= dt; me.looks = p.looksFor > 0 ? [guest.x, guest.y + 1.55, guest.z] : null;
        // (Up there something goes over them. One after the other they look, and go on.)
        if (up > 0 && up < 6 - 0.23 * n && up > 1.4 - 0.1 * n) me.looks = [me.x * 0.75, me.y + 9, me.z * 0.75];
        if ((p.says -= dt * (1 - 0.75 * life.over)) < 0) { p.says = 11 + 26 * dice(); if (here && d < 17 && me.mask !== "green") speak(n, (["mutters", "hums", "thinks", "agrees", "laughs"] as const)[Math.floor(dice() * (night ? 3 : 5))]); }
      }
      // (The two who talk look at each other.)
      const a = talkers && all[talkers[0]]?.me, b = talkers && all[talkers[1]]?.me; if (a && b) { if (!a.looks) a.looks = [b.x, b.y + 1.55, b.z]; if (!b.looks) b.looks = [a.x, a.y + 1.55, a.z]; }
    },
  };
  return life;
}
