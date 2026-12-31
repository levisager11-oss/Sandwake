// The whale of the sand in the game: whether one lives where one flies, who thinks for it when friends fly together, what it does to whoever flies, stands or walks there, and that one sees and hears it. What goes on in it stands in
// src/run/whale.ts, how it moves in src/world/whale-moves.ts, how it looks in src/render/whale.
import type { IUniform } from "three";
import { bodyOf } from "./flight/spec";
import type { Flight } from "./flight/flight";
import { createFlight } from "./flight/flight";
import type { Crew, Person } from "./net/crew";
import { falls, hearWhale, heeds, SILENT, sayWhale } from "./net/whale";
import { blames, type Flown, told, usual, without } from "./render/measure";
import { left, tellSwell } from "./render/sand";
import type { LandscapeStage } from "./render/stage";
import { createWhaleModel, type WhaleModel } from "./render/whale";
import { become, bites, blowhole, lay, lieDown, move, newMind, OVER, seekBed, think, type Heard, type Home, type Mind, type Scar, type Told, type Waters } from "./run/whale";
import { keptLand } from "./world/kept";
import { rand2 } from "./world/noise";
import { calmed, newSwell, swell, swellAt } from "./world/swell";
import { DROPS, keepsOut, newBody, rides, standOn, whale as solid, type Stand } from "./world/whale-body";
import { FALLS, LIES, newTrail, throat, turnTo } from "./world/whale-moves";
import { BEFORE, clear, deepSand, GRAVEYARD, homeOn, known, wayKnown, YARD } from "./world/whale-way";
import type { Walker } from "./walk/walker";

/** Where one is, as far as a whale is concerned: somewhere in a free flight, or on a crazy way of a journey. */
export type Where = { sort: "free" } | { sort: "leg"; seed: number; n: number; from: { x: number; z: number }; to: { x: number; z: number } };
/** In a free flight there is one round the graveyard of its kind: so far from there it stays, and from so far off it is there (m). On a journey it stays near its place beside the way. */
const RANGE = 4300, NEAR = 9500, BESIDE = 750;
/** As near as this its body is made ready (m), so much with each picture (ms); and farther off than that nobody sees it. */
const READY = 4600, WORKS = 3; const { atan2, cos, hypot, max, min, sin } = Math;
/** So long one still sees how its jaws close (s). */
const SHUTS = 0.95;
/** So far before whom it has thrown out it lies (m): right below nobody would see it. */
const AHEAD = 100;

export type Doing = Told | "blows" | "peeks";
/** What one hears of it all the time: how far off it is (m), on which side; how restless it is, 0 to 1; how much sand its wave moves, 0 to 1; how much of it is out of the sand and falls, 0 to 1. */
export interface WhaleHeard { far: number; side: number; restless: number; wave: number; roars: number; asleep: number; breath: number; /** So much of the sand it throws up strikes one's own aircraft, 0 to 1. */ pelts: number }
export interface Whales {
  /** The one that lives here now; null: none. */ readonly mind: Mind | null; readonly model: WhaleModel;
  /** One is between its jaws, or in its belly. */ readonly inside: boolean;
  /** One step of the flight, before it. */ step(dt: number): void;
  /** An aircraft stands on its back. */ holds(f: Flight): boolean;
  /** Somebody has climbed out onto it, or walks about there: with the step that has just been made (true), and then to the moment the picture shows. */ carry(w: Walker | null, step: boolean): void;
  /** The moment this picture shows; and, once the camera has its place, the picture. */ picture(back: number): void; show(dt: number): void;
  /** Whether one can walk on it there: 1, one does not slide; 0: it is not under one's feet. */ firm(x: number, z: number, y: number): number;
  /** It has closed its mouth on one: from in there one looks out, as long as there is anything to be seen. After the camera has found its place, before that is used. */ gullet(chase: { x: number; y: number; z: number; heading: number; look: number; roll: number; lookX: number; lookY: number }): void;
  /** The view goes a little after it. */ glance(chase: { x: number; y: number; z: number; heading: number; look: number; glanceX: number; glanceY: number; lookX: number; round: number; leans: number }, cabin: boolean): void;
  /** What is heard of it; null: nothing. */ heard(at: { x: number; y: number; z: number; heading: number }): WhaleHeard | null;
  /** Share of the sun's light that gets past it to an aircraft, and past the sand that hangs round it. */ shade(x: number, y: number, z: number): number;
  /** So much of the sand it throws up strikes one's own aircraft just now, 0 to 1: it darkens the sky, rattles on the glass, and shakes one. */ readonly pelts: number;
  /** It has thrown one out, high over that place, on that heading: it lies there and has blown, and goes down again. */ threw(from: { x: number; z: number; heading: number }): void;
  /** For checks: one comes to where one flies, or does something at once; and it is gone. */ call(does?: "roams" | "bursts" | "sleeps"): Mind; leave(): void;
  setLevel(level: number): void;
  /** Along beside its wave, through its leap, and over its back: its row. */ measured(fly: (seconds: number, until?: () => boolean) => Promise<Flown>, put: (f: Flight) => void): Promise<string>;
}
export function createWhales(o: {
  stage: LandscapeStage; sand: Record<string, IUniform>; flight(): Flight;
  /** Oneself on foot, if one is; the hour; from how far off one is heard (1, or less with quiet wings); and that it leaves one in peace just now. */ walker(): Walker | null; hour(): number; quiet(): number; spared(): boolean;
  /** Null: here none may be, whatever happens. */ where(): Where | null;
  /** How high the sand lies, without the wave. */ land(x: number, z: number): number;
  crew(): Crew | null; sound(what: Doing, far: number, side: number): void; jolt(hard: number): void;
  /** It is so near that one may be swallowed within the next minute (or not any more): time to make its belly ready. */ nears(on: boolean): void;
  /** Its mouth has shut, and one is swallowed. `false`: that cannot be just now. */ swallow(): boolean; /** One is in its belly, or on the way in. */ keeps(): boolean; dark(on: boolean): void;
}): Whales {
  const { stage } = o, model = createWhaleModel(stage, o.sand, stage.numbers.quality), pict = newBody(), shown = newSwell(), was = new Float64Array(solid.at.length), waters: Waters = { land: o.land, clear, deep: deepSand }; stage.scene.add(model.group); stage.over.add(model.over);
  let mind: Mind | null = null, scar: Scar | null = null, called = false, by = "", spoke = -Infinity, leg = "", met = -1, asks: Where | null = null, inside = 0, held = false, clock = 0, rode: Walker | null = null, breath = 0, peeked = false, said = 0, swung = 0, missed = 0, away = 0, blown = -9, nears = false, still = false, pelts = 0; const stand: Stand = { s: 0, r: 0, y: 0 }, two: Stand = { s: 0, r: 0, y: 0 }, p = { x: 0, y: 0, z: 0 }, own: Heard = { who: "me", x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, above: 0, loud: 0, quiet: 1, sort: "flies" }, ears: Heard[] = [];
  const me = (): string => o.crew()?.me || "me", mine = (): boolean => { const c = o.crew(); return !c || !c.me || by === c.me || c.people.size < 2; };

  /** Everybody it might hear. */
  function listen(): Heard[] {
    const f = o.flight(), w = o.walker(), c = o.crew(); ears.length = 0; ears.push(own); own.who = me(); own.quiet = o.quiet(); own.spared = o.spared() || inside > 0 || f.crashed;
    if (w) Object.assign(own, { x: w.x, y: w.y, z: w.z, vx: w.vx, vy: 0, vz: w.vz, above: 0, loud: tread(w.pace), sort: "walks" }); else Object.assign(own, { x: f.x, y: f.y, z: f.z, vx: f.vx, vy: f.vy, vz: f.vz, above: f.y - f.spec.stand - o.land(f.x, f.z), loud: f.loud, sort: f.onSand ? "stands" : "flies" });
    if (c) for (const q of c.people.values()) { if (q.me || !q.friend?.there) continue; const g = q.friend.f, foot = q.walks?.there ? q.walks : null, at = foot ?? g; ears.push({ who: q.id, x: at.x, y: at.y, z: at.z, vx: foot ? 0 : g.vx, vy: foot ? 0 : g.vy, vz: foot ? 0 : g.vz, above: foot ? 0 : g.y - g.spec.stand - o.land(g.x, g.z), loud: foot ? tread((foot as { pace?: number }).pace ?? 0) : g.loud, quiet: 1, sort: foot ? "walks" : g.onSand ? "stands" : "flies", spared: q.spared || q.swallowed > 0 || g.crashed || q.facts.inside || q.facts.doing === "rides" || q.facts.doing === "lost" || q.facts.doing === "arrived" }); }
    return ears;
  }
  /** Walking makes no noise it would care about, running does. */
  const tread = (pace: number): number => max(0, min(0.5, (pace - 2.6) * 0.22));
  const sideOf = (x: number, z: number, at: { x: number; z: number; heading: number }): number => { const dx = x - at.x, dz = z - at.z; return (dx * cos(at.heading) + dz * sin(at.heading)) / max(40, hypot(dx, dz)); };

  // --- Whether there is one ---------------------------------------------------------------------------
  function begin(home: Home, seed: number, x: number, z: number, way: number): Mind { by = me(); return mind = newMind(home, seed, x, z, way); }
  function gone(): void { mind = null; called = false; rode = null; if (inside) { inside = 0; held = false; } solid.there = solid.lies = false; }
  /** Once a picture: is one to be here? */
  function lives(): void {
    const w = o.where(), f = o.flight(), c = o.crew(); if (called) { if (mind && !inside && hypot(f.x - mind.x, f.z - mind.z) > 15000) gone(); return; }
    if (!w) { if (mind) gone(); leg = ""; return; }
    // (With friends only the one whose word holds decides that there is one. All others hear of it.)
    const decides = !c || !c.me || c.keeper === c.me;
    if (w.sort === "leg") {
      const key = w.seed + "/" + w.n; if (key !== leg) { leg = key; if (mind) gone(); asks = met === w.seed ? null : w; } if (!asks || asks.sort !== "leg" || mind) return;
      if (!wayKnown(asks.from, asks.to, 0.3)) return; const at = homeOn(asks.seed, asks.n, asks.from, asks.to), { seed, n } = asks; asks = null; if (!at) return; met = seed; if (!decides) return;
      const a = 6.2832 * rand2(seed, n, 1111); begin({ x: at.x, z: at.z, far: BESIDE, yard: 0, sun: false }, seed * 64 + n, at.x + sin(a) * 260, at.z - cos(a) * 260, a + 1.6); return;
    }
    if (leg) { leg = ""; gone(); } const far = hypot(f.x - GRAVEYARD.x, f.z - GRAVEYARD.z);
    if (mind) { if (far > NEAR + 2500 && !inside && !(c && c.people.size > 1)) gone(); return; }
    if (far > NEAR || !decides || !known(GRAVEYARD.x, GRAVEYARD.z, RANGE + 400, 0.3)) return;
    // There always is one: somewhere on the way there, not too near, where the sand is free.
    const seed = 1 + Math.floor(o.hour() * 40) % 9973, dx = GRAVEYARD.x - f.x, dz = GRAVEYARD.z - f.z, l = max(1, far); let best: { x: number; z: number } | null = null, most = 60;
    for (let k = 0; k < 60; k++) { const on = 1500 + 2600 * rand2(seed, k, 1112), off = (rand2(seed, k, 1113) - 0.5) * 2600, x = f.x + dx / l * on - dz / l * off, z = f.z + dz / l * on + dx / l * off, r = hypot(x - GRAVEYARD.x, z - GRAVEYARD.z); if (r < YARD + 300 || r > RANGE + 2500) continue; const free = clear(x, z) - 0.02 * Math.abs(on - 2300); if (free > most) { most = free; best = { x, z }; } }
    if (!best) return; const m = begin({ x: GRAVEYARD.x, z: GRAVEYARD.z, far: RANGE, yard: YARD, gate: BEFORE, sun: true }, seed, best.x, best.z, atan2(dx, -dz) + (rand2(seed, 1, 1114) - 0.5) * 2); m.high = 9;
  }
  /** Who thinks for it: whoever it is after; if they are not heard of any more, the one whose word holds. */
  function minds(now: number): void {
    const c = o.crew(); if (!c || !c.me) { by = "me"; return; } if (by === "me") { /* (One has been alone until now: whoever is there already is right.) */ by = ""; if (mind) mind.epoch = 0; } const listens = o.where() !== null || called;
    for (const q of c.people.values()) { if (q.me || !q.whale || q.whale.at <= (heardAt.get(q.id) ?? -Infinity)) continue; heardAt.set(q.id, q.whale.at); if (listens) hears(q, now); }
    if (mind && falls(mind, by, c.me, c.keeper === c.me, now - spoke)) takes();
    if (mind && by === c.me && !c.people.has(c.me)) by = c.me;
  }
  const heardAt = new Map<string, number>();
  function takes(): void { by = me(); mind!.epoch++; mind!.sated = min(mind!.sated, 55); }
  function hears(q: Person, now: number): void {
    const { told: w, ago, at } = q.whale!; if (now - at > SILENT) return;
    if (!heeds(mind, w, q.id, by)) return;
    const leapt = mind?.leap, m = hearWhale(mind, w, (ago + now - at) / 1000); if (m !== mind) { mind = m; } by = q.id; spoke = now; if (inside && m.shut >= 90 && m.leap === leapt) m.shut = 0.5;
  }

  // --- One step ---------------------------------------------------------------------------------------
  function after(m: Mind): void {
    for (const what of m.events) { const f = o.flight(), far = hypot(m.x - f.x, m.z - f.z); if (what === "strikes" || what === "breaks") { const j = what === "breaks" ? 1.2 : 1.35; o.jolt(j * max(0, 1 - far / 420)); } else if (what === "swells") o.jolt(0.10 * max(0, 1 - far / 200)); o.sound(what, far, sideOf(m.x, m.z, f)); if (what === "home" || what === "dives") { /* (Its breath: one last fountain, or the sand that slides off it.) */ blowhole(solid, p); if (what === "home") model.fountain(m.x, o.land(m.x, m.z), m.z, 0.35, clock); } }
    m.events.length = 0;
  }
  const whales: Whales = {
    get mind() { return mind; }, model, get inside() { return inside > 0; }, get pelts() { return pelts; },
    step(dt) {
      clock += dt; if ((said += dt) > 0.04) { said = 0; minds(performance.now()); } const m = mind; if (scar && (scar.t += dt) > OVER) scar = null;
      if (!m) { if (scar) { calmed(); lay(ghost, 0, nobody, swell, o.land, scar); } else calmed(); solid.there = false; return; }
      if (mine()) { if (!model.ready && m.sated < 1) m.sated = 1; think(m, listen(), waters, o.hour(), dt); if (m.home.sun && (m.mood === "roams" || m.mood === "rests")) seekBed(m, waters); }
      move(m, waters, dt); if (m.mood === "bursts" && m.leap) { if (!scar || scar.leap !== m.leap) scar = { leap: m.leap, t: 0 }; scar.t = m.been - m.leap.swells; }
      was.set(solid.at); const there = solid.there; lay(m, 0, solid, swell, o.land, scar); for (let k = 0; k < was.length; k++) solid.moves[k] = there && solid.there ? max(-60, min(60, (solid.at[k] - was[k]) / dt)) : 0;
      after(m); const f = o.flight();
      if (!inside && !still && !o.walker() && !o.spared() && bites(m, solid, f, 1.2 * bodyOf(f.spec))) { m.shut = m.been - m.leap!.swells; inside = 1e-6; held = true; o.sound("shuts", 0, 0); o.jolt(1); }
      if (inside) {
        const before = inside; inside += dt;
        // (First one sees the jaws close over one; then it gets dark, and one is in its belly.)
        if (before < SHUTS && inside >= SHUTS) { o.dark(true); if (!o.swallow()) { /* (Something has come between in this very second: it lets go of one, up into the air.) */ inside = 0; held = false; m.shut = Infinity; o.dark(false); f.y += 40; f.vy = 16; f.vx = 20 * sin(f.heading); f.vz = -20 * cos(f.heading); return; } }
        else if (inside > SHUTS && !o.keeps()) { inside = 0; held = false; }
        // Until it is dark one lies between its jaws, and goes where it goes.
        if (held && solid.there && m.mood === "bursts" && inside < SHUTS + 1.2) { throat(solid, p); Object.assign(f, { x: p.x, y: p.y, z: p.z, vx: 0, vy: 0, vz: 0, onSand: false, rest: 0, power: 0 }); }
      } else if (m.mood === "holds" && mine() && m.been > 6 && ![...o.crew()?.people.values() ?? []].some((q) => q.facts.eaten || q.swallowed > 0)) { become(m, "roams"); m.sated = 60; }
    },
    holds: (f) => { if (!f.onSand || !solid.lies) return false; const { y } = standOn(solid, f.x, f.z, stand); return y > -Infinity && Math.abs(f.y - f.spec.stand - y) < 0.7; },
    carry(w, step) { if (w && w === rode && solid.lies) if (step) rides(w, pict, solid); else rides(w, solid, pict); if (w && step) keepsOut(w, solid); rode = w; },
    picture(back) { if (mind) lay(mind, back, pict, shown, o.land, scar); else if (scar) lay(ghost, back, nobody, shown, o.land, scar); else calmed(shown); if (!mind) pict.there = false; },
    show(dt) {
      lives(); { const f = o.flight(), near = !!mind && mind.mood !== "sleeps" && mind.mood !== "leads" && !still && hypot(f.x - mind.x, f.z - mind.z) < 2200; if (near !== nears) o.nears(nears = near); } const c = o.crew(); if (c && !c.whales) c.whales = (late) => ({ told: mind && by === c.me ? sayWhale(mind, late) : null, so: inside ? 1 : o.spared() || !called && o.where() === null ? 2 : 0 }); tellSwell(shown, stage.origin);
      { // How near one is to where it breaks out, or to it as it stands over one.
        const f = o.flight(), m = mind, l = m?.leap, t0 = m && l && m.mood === "bursts" && !inside ? m.been - l.swells : -1; let much = 0; if (t0 > 0 && t0 < FALLS + 2.5 && pict.there) { let far = 1e9; for (let k = 0; k < 24; k += 3) far = min(far, hypot(pict.at[k] - f.x, pict.at[k + 1] - f.y, pict.at[k + 2] - f.z)); much = max(0, min(1, (72 - far) / 46)) * min(1, t0 / 0.15) * max(0.25, 1 - t0 / 5); } pelts += (much - pelts) * min(1, dt * (much > pelts ? 9 : 1.6)); if (pelts > 0.03 && !o.walker()) model.hail(f, pelts, dt); }
      const f = o.flight(); if (mind && !model.ready && hypot(f.x - mind.x, f.z - mind.z) < READY) model.prepare(WORKS); if (mind) model.show(mind, pict, { t: clock, dt, ground: sandAt }); else { model.hide(); model.goOn(clock, dt); }
      if (mind && (mind.mood === "sleeps" || mind.mood === "wakes")) { const n = Math.floor(mind.t / 11 - 0.44); if (n > breath) o.sound("blows", hypot(f.x - mind.x, f.z - mind.z), sideOf(mind.x, mind.z, f)); breath = n; } else if (mind) { const up = mind.deep < 5.5 && mind.mood !== "bursts"; if (up && !peeked) o.sound("peeks", hypot(f.x - mind.x, f.z - mind.z), sideOf(mind.x, mind.z, f)); peeked = up; }
    },
    firm(x, z, y) { if (!solid.lies) return 0; const { y: top } = standOn(solid, x, z, stand); if (!(y > top - 1.4)) return 0; const e = 0.5, a = standOn(solid, x + e, z, two).y, b = standOn(solid, x - e, z, two).y, c = standOn(solid, x, z + e, two).y, d = standOn(solid, x, z - e, two).y; return hypot(a - b, c - d) < 0.95 ? 1 : 0; },
    glance(chase, cabin) {
      const m = mind, l = m?.leap, f = o.flight(), out = clock - blown < 3.4, t = m && l && m.mood === "bursts" ? m.been - l.swells : 99; if (!m || !out && (!l || t > FALLS + 1.8) || inside) { chase.round *= Math.abs(chase.lookX) < 0.02 ? 0 : 1; chase.leans = 0; swung = missed = 0; return; }
      // (Whoever has just been blown out looks down at what has let go of them.)
      if (out || !l) { p.x = pict.at[18]; p.y = pict.at[19]; p.z = pict.at[20]; missed = 0; } else if (t < 0) { p.x = l.x + sin(l.way) * l.fast * t; p.z = l.z - cos(l.way) * l.fast * t; p.y = o.land(p.x, p.z) + 4; } else {
        // (It has missed one once its mouth is that far off and one gets away from it.)
        throat(pict, p); const now = hypot(p.x - f.x, p.y - f.y, p.z - f.z); if (t > 0.25 && now > away && now > 21) missed = min(1, missed + 0.15); away = now; if (t > 2.1) missed = 1; if (t > 1.2) { /* (Of what is that large one looks at the middle.) */ p.x = (p.x + pict.at[12]) / 2; p.y = (p.y + pict.at[13]) / 2; p.z = (p.z + pict.at[14]) / 2; } }
      const dx = p.x - chase.x, dz = p.z - chase.z, far = hypot(dx, dz), aside = turnTo(chase.heading, atan2(p.x - f.x, f.z - p.z)), clampTo = (v: number, a: number): number => max(-a, min(a, v)), near = max(0, min(1, (420 - far) / 160));
      let free = 99; for (const s of [0.6, 1.2, 1.9, 2.7]) free = min(free, f.y - f.spec.stand + min(0, f.vy) * s - o.land(f.x + f.vx * s, f.z + f.vz * s));
      const safe = max(0, min(1, (free - 4) / 5)) * (f.crashed || f.onSand ? 0 : 1);
      if (cabin) {
        // (From the seat it is one's head that turns: not farther than over one's shoulder, and up to it, for it stands over one like a tower. src/cockpit.ts turns it 1.9 times as far to the side as it is told here, and 1.6 times as far up.)
        const sh = sin(f.heading), ch = cos(f.heading), sp = sin(f.pitch), cp = cos(f.pitch), sr = sin(f.roll), cr = cos(f.roll), ex = p.x - f.x, ey = p.y + (t > 0.3 ? 6 : 0) - f.y, ez = p.z - f.z, on = ex * sh * cp + ey * sp - ez * ch * cp, r0 = ex * ch + ez * sh, u0 = -ex * sh * sp + ey * cp + ez * ch * sp, right = r0 * cr - u0 * sr, up = u0 * cr + r0 * sr, yaw = atan2(right, on), high = atan2(up, hypot(on, right)), gone = missed * safe;
        // (Straight behind one there is no right or left: one goes on looking over the shoulder over which one has begun.)
        if (!swung || Math.abs(yaw) < 2.4) swung = yaw < 0 ? -1 : 1; const about = Math.sign(yaw) === swung ? Math.abs(yaw) : 2 * Math.PI - Math.abs(yaw), most = t < 0 ? 0.3 : 0.65 + 1.45 * gone, over = gone * max(0, min(1, (about - 0.5) / 0.7));
        // Whoever has got away has it below them and then behind, where the wall of the cabin is: so they lean out over the edge and look back along the hull.
        chase.leans = swung * over * near; chase.glanceX = swung * min(about, most) / 1.9 * near * (t < 0.6 || gone > 0.05 ? 1 : 0.5); chase.glanceY = max(-0.22 - 0.30 * over, min(0.55, high)) / 1.6 * near; chase.round = 0; return;
      }
      chase.leans = 0;
      // As long as it can still catch one the view only goes a little after it: one has to see where one flies. As soon as it has missed, and nothing is in one's way for the next seconds, one looks back at it past one's own aircraft.
      const back = missed * safe;
      if (!swung || Math.abs(aside) < 2.3) swung = aside < 0 ? -1 : 1; const wide = swung * (Math.abs(aside) > 2.3 && aside * swung < 0 ? 2 * Math.PI - Math.abs(aside) : Math.abs(aside)), first = clampTo(aside * 0.6, 0.5) * max(0, min(1, (2.3 - Math.abs(aside)) / 0.5)) * (t < 0 ? 0.35 + 0.4 * max(0, 1 + t) : 1);
      if (out) { chase.glanceX = 0; chase.glanceY = max(-0.6, min(0, atan2(p.y - chase.y, max(25, far)) - chase.look)) * min(1, (3.4 - clock + blown) / 0.8); return; }
      chase.glanceX = (first + (clampTo(wide * 0.92, 2.45) - first) * back) * near; chase.round = max(chase.round, 0.86 * back); const down = atan2(p.y - chase.y, max(25, far)) - chase.look; chase.glanceY = max(-0.26 - 0.34 * back, min(0.26, down * (0.55 + 0.25 * back))) * near;
    },
    gullet(chase) {
      if (!inside || !held || !pict.there) return; const { skull: k } = pict, down = -0.5 * DROPS * pict.gape, c = cos(down), n = sin(down), s = 5.2, h = -2.6;
      // From where its throat begins one looks out between its jaws: at one's own aircraft before the light, and that closes.
      const dx = k.wx * c + k.ux * n, dy = k.wy * c + k.uy * n, dz = k.wz * c + k.uz * n, flat = max(1e-3, hypot(dx, dz)); chase.x = k.x + k.wx * s + k.ux * h; chase.y = k.y + k.wy * s + k.uy * h; chase.z = k.z + k.wz * s + k.uz * h; chase.heading = atan2(dx, -dz); chase.look = atan2(dy, flat); chase.lookX = chase.lookY = 0;
      const rx = -dz / flat, rz = dx / flat, ux = -rz * dy, uy = flat, uz = rx * dy; chase.roll = atan2(k.ux * rx + k.uz * rz, k.ux * ux + k.uy * uy + k.uz * uz);
    },
    heard(at) { const m = mind; if (!m) return null; const t = m.leap ? m.been - m.leap.swells : -9, wave = m.mood === "bursts" ? 0 : m.high / 12, far = hypot(m.x - at.x, m.z - at.z); if (far > 2600) return null; return { far, side: sideOf(m.x, m.z, at), restless: m.mood === "bursts" ? 1 : m.mood === "below" ? 0.55 + 0.45 * m.heat : m.heat, wave, roars: t < -5 ? 0 : t > -0.2 && t < 0 ? -1 : t < 0 ? 0.35 * (1 + t / (m.leap?.swells ?? 1.6)) : t < FALLS ? 0.8 : max(0, 1 - (t - FALLS) / 5), asleep: m.mood === "sleeps" || m.mood === "wakes" ? 1 : 0, breath: m.t, pelts }; },
    shade(x, y, z) { if (!pict.there) return 1 - 0.55 * pelts; const l = stage.light.dir; let free = 1; for (let k = 0; k < pict.at.length; k += 3) { const dx = pict.at[k] - x, dy = pict.at[k + 1] - y, dz = pict.at[k + 2] - z, t = dx * l.x + dy * l.y + dz * l.z; if (t <= 0) continue; const d = hypot(dx - l.x * t, dy - l.y * t, dz - l.z * t); free = min(free, max(0, min(1, (d - 6.5) / 4))); } return (0.12 + 0.88 * free) * (1 - 0.55 * pelts); },
    threw({ x, z, heading }) {
      const m = mind, was = inside > 0; inside = 0; held = false; if (!m || !was) return; blown = clock; { const a = x + sin(heading) * AHEAD, c = z - cos(heading) * AHEAD; model.fountain(a, o.land(a, c) + 4, c, 1, clock); } o.sound("blows", 0, 0); if (!mine()) return;
      // It has come up to breathe: its back lies in the sand below one, its tail that way one flies, so that one sees it before one; and it goes down as soon as one is gone.
      if (scar) scar.t = max(scar.t, FALLS + 9); become(m, "roams"); m.way = heading + Math.PI; m.x = x + sin(heading) * AHEAD + sin(m.way) * 24.5; m.z = z - cos(heading) * AHEAD - cos(m.way) * 24.5; m.trail = newTrail(m.x, m.z, m.way); Object.assign(m, { bend: 0, speed: 0, deep: LIES - 1.5, high: 2, sated: 90, heat: 0 });
    },
    call(does = "roams") {
      const f = o.flight(), on = does === "bursts" ? 90 : 420, x = f.x + sin(f.heading) * on, z = f.z - cos(f.heading) * on; gone(); const m = begin({ x, z, far: 1500, yard: 0, sun: false }, 7 + Math.floor(clock * 10), x, z, f.heading + (does === "bursts" ? 0 : 1.5)); called = true; m.high = does === "roams" ? 9 : 4;
      if (does === "sleeps") { let bed = null; for (let k = 0; k < 400 && !bed; k++) bed = seekBed(m, waters); lieDown(m, bed ?? { x, z, way: f.heading + 1.2 }); } else if (does === "bursts") { become(m, "below"); m.prey = me(); m.heat = 1; m.been = 3; } return m;
    },
    leave() { gone(); scar = null; }, setLevel(level) { model.setLevel(level); },
    async measured(fly, put) {
      const { spec } = o.flight(), x = -4700, z = -33300, there = (dx: number, dz: number, up: number, heading: number, speed = 34): void => { const { t } = o.flight(); put(createFlight(spec, { x: x + dx, z: z + dz, y: o.land(x + dx, z + dz) + spec.stand + up, heading, speed })); o.flight().t = t; };
      still = true; try {
        there(0, 260, 40, 0); const m = whales.call("roams"), making = await fly(14, () => model.ready); const { longest, steps, triangles } = model.numbers; there(70, 0, 24, 0); m.sated = 999; Object.assign(m, { x, z, way: 0 }); const beside = await fly(6);
        there(34, 100, 22, 0); m.sated = 999; m.leap = { x, z, way: 0, fast: 26, side: 1, swells: 1.6 }; become(m, "bursts"); m.leap = { x, z, way: 0, fast: 26, side: 1, swells: 1.6 }; const leaps = await fly(8.5), dusty = await fly(6);
        lieDown(m, { x, z, way: 0 }); there(-4, 190, 22, 0, 26); const over = await fly(6), why = await blames((seconds) => fly(seconds, () => { there(-4, 62, 22, 0, 0.01); return false; }), [without("whale", () => [model.group]), without("dust", () => [model.over]), ...(["rods", "wave"] as const).map((k) => ({ name: k, off() { left[k] = true; return () => { left[k] = false; }; } })), ...usual(stage)]); return "whale: " + (triangles / 1000).toFixed(0) + "k, ready in " + steps + " steps, longest " + longest.toFixed(1) + " ms, " + told(making) + ", beside its wave " + told(beside) + ", its leap " + told(leaps) + ", its dust " + told(dusty) + ", over its back " + told(over) + ", " + why;
      } finally { still = false; whales.leave(); }
    },
  };
  const ghost = newMind({ x: 0, z: 0, far: 1, yard: 0, sun: false }, 0, 1e7, 1e7, 0), nobody = newBody(); ghost.deep = 30;
  // (For the picture alone: where its skin meets the sand is looked for some five hundred times in every one while it leaps.)
  const lies = keptLand(o.land, 1.25, 128), sandAt = (x: number, z: number): number => lies(x, z) + swellAt(x, z, shown);
  return whales;
}
