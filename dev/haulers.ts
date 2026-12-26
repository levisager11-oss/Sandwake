// Practice pilots who carry the great load, each with a game of their own, and between these a net that is as bad as one likes. For the tests
// (tests/load.test.ts) and for the page on which one can watch them (dev/load.ts).
import type { Controls } from "../src/core/types";
import { autopilot } from "../src/flight/autopilot";
import { guide } from "../src/flight/guide";
import { createFlight, type Flight } from "../src/flight/flight";
import { SPECS, type Craft } from "../src/flight/spec";
import { createFriend, type Friend } from "../src/net/friend";
import { say, take, type Word } from "../src/net/word";
import { keepBeside } from "../src/practice";
import { launch } from "../src/run/journey";
import { hangs, hear, keepOff, loadStep, newLoad, say as tell, take as heed, type Around, type Carrier, type Felt, type Load, type LoadKind, type Told } from "../src/run/load";
import { newRun, runStep, type Run } from "../src/run/run";
import { rand2 } from "../src/world/noise";
import type { Haven } from "../src/world/havens";
import { nearestStone } from "../src/world/places";

const clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v;
export interface Net { delay: number; jitter: number; loss: number; /** How wrong they are about each other's clocks (ms). */ clock?: number }
interface Post { at: number; from: number; to: number; text: string }
interface Letter { w: Word; at: number; holds: boolean; load?: Told }

/** How high over the sand the first one flies, and how fast (m, m/s); and a step of the flight (s). */
const CLEAR = 68, PACE = 37, dt0 = 1 / 120;
/** Where each has its place, seen from the load: to the right, ahead, up (m). */
const PLACES: readonly (readonly (readonly [number, number, number])[])[] = [[], [[0, 0, 0]], [[-18, 0, 0], [18, 0, 0]], [[-20, 0, 0], [20, 0, 0], [0, -26, 4]], [[-19, 14, 0], [19, 14, 0], [-19, -18, 3], [19, -18, 3]]];

export interface Hauler {
  readonly id: string; readonly n: number; f: Flight; readonly hands: Controls; run: Run; readonly friends: Map<string, Friend>; readonly holding: Map<string, boolean>;
  load: Load; readonly around: Around;
  /** What was felt in the last picture: the strongest of each; the pull of one's own rope at its end. */
  felt: Felt; here: boolean; keeper: boolean;
  /** What somebody does instead of what they should. */
  instead: ((h: Hauler, c: Controls) => boolean) | null;
  /** How high the first one means to fly (m). */
  wants: number; resting: boolean; stage: "off" | "on" | "down"; next: number; said: number; late: number;
}
export interface Hauling { readonly all: Hauler[]; readonly now: number; /** One picture, `ms` long. */ step(ms?: number): void; leave(n: number): void }

export function createHauling(o: { kinds: readonly Craft[]; load: LoadKind; from: Haven; to: Haven; net: Net; seed?: number; /** They set out one after the other (s). */ apart?: number; starts?: "table" | "air" }): Hauling {
  const { kinds, from, to, net, seed = 1, apart = 0.4 } = o, many = kinds.length, places = PLACES[many], who = kinds.map((_, i) => "p" + i), post: Post[] = []; let now = 0, letters = 0;
  const a = launch(from.table.x, from.table.top + 3, from.table.z, Math.atan2(to.x - from.x, -(to.z - from.z))), ca = Math.cos(a), sa = Math.sin(a);
  const all = kinds.map((kind, i): Hauler => {
    const spec = SPECS[kind], [right, ahead] = places[i], x = from.table.x + ca * right + sa * ahead, z = from.table.z + sa * right - ca * ahead;
    const f = createFlight(spec, o.starts === "air" ? { x, z, y: from.table.top + 75, heading: a, speed: 38 } : { x, z, y: from.table.top + spec.stand, heading: a, speed: 0 }); if (o.starts !== "air") { f.onSand = true; f.rest = 1; }
    const run = newRun(f, a, 1, 750, from.table, 1, to.table), tables = [to.table, from.table];
    const around: Around = { ground: run.world.ground, wind: run.world.wind, table: to.table, from: from.table, nearest: (x0, y0, z0, out) => nearestStone(x0, y0, z0, out, tables) };
    const at = o.starts === "air" ? { x: from.table.x, y: from.table.top + 41, z: from.table.z, vx: sa * 38, vz: -ca * 38, turn: a } : { x: from.table.x, y: from.table.top, z: from.table.z, turn: a };
    return { id: who[i], n: i, f, hands: { x: 0, y: 0, beat: 0, fold: 0 }, run, friends: new Map(), holding: new Map(), load: newLoad(o.load, at, who), around, felt: { ax: 0, ay: 0, az: 0, groans: 0, strained: 0, tore: false, rings: 0, knocks: 0 }, here: true, keeper: i === 0, instead: null, wants: f.y, resting: false, stage: o.starts === "air" ? "on" : "off", next: 33 * i, said: 0, late: 0 };
  });
  const carriers = (h: Hauler): Carrier[] => {
    const { f } = h, own = h.load.ropes[h.n].holds && !f.crashed, list: Carrier[] = [{ id: h.id, kind: f.spec.name.toLowerCase() as Craft, x: f.x, y: f.y, z: f.z, vx: f.vx, vy: f.vy, vz: f.vz, holds: own }];
    for (const [id, p] of h.friends) if (p.there && p.silent < 4) list.push({ id, kind: p.kind, x: p.f.x, y: p.f.y, z: p.f.z, vx: p.f.vx, vy: p.f.vy, vz: p.f.vz, holds: h.holding.get(id) !== false && !p.f.crashed });
    return list;
  };
  /** One who knows how: off the table, on beside the first one, over the haven's table until the load stands, then down oneself. */
  function fly(h: Hauler): void {
    const { f, hands: c, run, load } = h, spec = f.spec, [right, ahead, up] = places[h.n], lead = all[0].here ? h.friends.get("p0") : undefined;
    if (f.strain > 0.72) h.resting = true; else if (f.strain < 0.35) h.resting = false;
    if (h.stage === "off") {
      Object.assign(c, { x: 0, y: 0, beat: 0, fold: 0 }); if (now < 1000 + apart * 1000 * h.n) return;
      c.beat = 1; c.y = 0.34; if (f.y - from.table.top > 38 || f.strain > 0.7) h.stage = "on"; return;
    }
    const { goal } = run, dx = goal.x - f.x, dz = goal.z - f.z, far = Math.hypot(dx, dz), way = Math.atan2(goal.x - from.table.x, -(goal.z - from.table.z));
    if (far < 850) h.stage = "down";
    if (h.stage === "on") {
      if (h.n === 0 || !lead?.there) {
        // Round the rocks as the autopilot does; but calmly over the dunes, as high as what lies ahead asks for, and no faster than all can follow.
        autopilot(f, h.around, c, nearestStone, Math.atan2(dx, -dz)); const x = c.x; let top = -1e9;
        for (const s of [0, 1.5, 3, 5, 7, 9]) top = Math.max(top, h.around.ground(f.x + f.vx * s, f.z + f.vz * s));
        h.wants += clamp(top + CLEAR - h.wants, -4 * dt0, 7 * dt0); const rise = clamp((h.wants - f.y) * 0.02 - f.vy * 0.004, -0.14, 0.2);
        guide(f, c, 200, f.heading, rise, PACE); c.x = x; c.fold = 0; if (rise > 0.12 && Math.hypot(f.vx, f.vz) > PACE + 4) c.beat = 0;
      } else { const [r0, a0, u0] = places[0]; keepBeside(f, lead.f, [right - r0, ahead - a0, up - u0], c); if (f.above < 48 && !h.resting) { c.y = Math.max(c.y, 0.25); c.beat = 1; } }
      if (h.resting && f.above > 55) c.beat *= 0.4;
      return;
    }
    // Down on a slope, each over a place of its own on the table; the load first.
    const below = hangs(load, h.id, f, goal), hung = below?.y ?? 0, tx = goal.x + (below?.x ?? Math.cos(way) * right * 0.8), tz = goal.z + (below?.z ?? Math.sin(way) * right * 0.8), ex = tx - f.x, ez = tz - f.z;
    const off = Math.atan2(ex, -ez) - f.heading, want = goal.top + spec.stand + hung + clamp((far - 45) * 0.08, 0, 24) + (hung ? 1 : 0), v = Math.hypot(f.vx, f.vz);
    guide(f, c, 200, f.heading, clamp((want - f.y) * 0.025 - f.vy * 0.012, -0.22, 0.2), far > 260 ? PACE : Math.min(PACE, 10 + 0.1 * far)); c.fold = 0;
    c.x = clamp(1.5 * Math.atan2(Math.sin(off), Math.cos(off)), -1, 1);
    if (far < 260) c.beat = want - f.y > 1.5 || v < 11 && far > goal.r * 0.75 ? 1 : 0;
    if (f.onSand && far < goal.r) c.x = c.y = c.beat = 0;
    // (Whoever beats until the wings seize falls: near the end one lets them rest whenever there is height for it.)
    if (h.resting && f.y - want > 6 || f.strain > 0.9 && f.y - goal.top > 9 || !hung && f.strain > 0.5 && f.y - want > 3 && far < goal.r) c.beat = 0;
  }
  const it: Hauling = {
    all, get now() { return now; },
    leave(n) { const h = all[n]; h.here = false; for (const g of all) if (g !== h) { g.friends.delete(h.id); g.holding.set(h.id, false); } if (h.keeper) { h.keeper = false; const next = all.find((g) => g.here); if (next) setTimeoutLike(next); } },
    step(ms = 1000 / 60) {
      now += ms;
      for (const h of all) if (h.late && now > h.late) { h.late = 0; h.keeper = true; }
      for (let i = 0; i < post.length; i++) {
        const p = post[i]; if (p.at > now) continue; post.splice(i--, 1); const h = all[p.to]; if (!h.here || !all[p.from].here) continue;
        const m = JSON.parse(p.text) as Letter, w = take(m.w); if (!w) continue; const ago = now - m.at + (net.clock ?? 0) * (rand2(p.from, p.to, seed + 5) * 2 - 1), id = who[p.from];
        let friend = h.friends.get(id); if (!friend) h.friends.set(id, friend = createFriend(h.around));
        const fresh = w.n > (h.holding.get("#" + id) as unknown as number ?? -1);
        friend.hear(w, Math.max(0, ago), now); if (!fresh) continue;
        h.holding.set("#" + id, w.n as unknown as boolean); h.holding.set(id, m.holds); if (m.load && !h.keeper) { const said = heed(m.load); if (said) hear(h.load, said, Math.max(0, ago) / 1000); }
      }
      for (const h of all) {
        if (!h.here) continue;
        // (As in the game: what one says is what the last picture showed, and only then everything goes on.)
        if (now >= h.next) {
          h.next = Math.max(now, h.next + 100);
          const text = JSON.stringify({ w: say(kinds[h.n], null, h.f, h.hands, ++h.said, now), at: now, holds: h.load.ropes[h.n].holds && !h.f.crashed, ...(h.keeper ? { load: tell(h.load) } : {}) } satisfies Letter);
          all.forEach((g, k) => { if (k === h.n || !g.here) return; letters++; if (rand2(letters, 1, seed) >= net.loss) post.push({ at: now + net.delay + net.jitter * (2 * rand2(letters, 2, seed) - 1), from: h.n, to: k, text }); });
        }
      }
      for (const h of all) {
        if (!h.here) continue;
        for (const p of h.friends.values()) p.step(now);
        const felt: Felt = { ax: 0, ay: 0, az: 0, groans: 0, strained: 0, tore: false, rings: 0, knocks: 0 }, steps = Math.max(1, Math.round(ms / (1000 / 120))), dt = ms / 1000 / steps;
        for (let s = 0; s < steps; s++) {
          if (!h.instead?.(h, h.hands)) fly(h);
          const list = carriers(h), g = loadStep(h.load, list, h.id, h.around, now / 1000, dt), { f } = h;
          f.vx += g.ax * dt; f.vy += g.ay * dt; f.vz += g.az * dt;
          keepOff(f, h.load, dt); h.run.hangs = hangs(h.load, h.id, f, h.run.goal);
          if (!h.run.end) runStep(h.run, f, h.hands, dt);
          f.events.length = 0;
          felt.ax = g.ax; felt.ay = g.ay; felt.az = g.az; felt.groans = Math.max(felt.groans, g.groans); felt.strained = Math.max(felt.strained, g.strained); felt.tore ||= g.tore; felt.rings = Math.max(felt.rings, g.rings); felt.knocks = Math.max(felt.knocks, g.knocks);
        }
        h.felt = felt;
      }
    },
  };
  /** The next one takes over after two seconds, as in net/crew.ts. */
  const setTimeoutLike = (h: Hauler): void => { h.late = now + 2000; };
  return it;
}
