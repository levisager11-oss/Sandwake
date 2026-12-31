// Whole games that fly one leg together with raiders beside the way, only a bad net between them. For raids.test.ts, and for measuring how hard they are.
import type { Controls } from "../src/core/types";
import { createConvoy, waysFrom, type Convoy } from "../src/convoy";
import { createCourse, type Course } from "../src/course";
import { autopilot } from "../src/flight/autopilot";
import { createFlight, step, type Flight } from "../src/flight/flight";
import { SPECS, type Craft } from "../src/flight/spec";
import { createCrew, type Crew } from "../src/net/crew";
import type { Line } from "../src/net/line";
import { keepBeside } from "../src/practice";
import type { Hunter } from "../src/run/hunt";
import { firstWay } from "../src/run/journey";
import type { RaidEvent } from "../src/run/raiders";
import { setOff } from "../src/run/together";
import type { HavenUi } from "../src/ui/haven";
import type { LegUi } from "../src/ui/leg";
import { fresh } from "../src/ui/settings";
import { windAt } from "../src/world/air";
import { height } from "../src/world/dunes";
import { nearestStone } from "../src/world/places";
import { createLossy } from "./lossy";

const legUi: LegUi = { frame() {}, result() {}, hide() {} }, havenUi: HavenUi = { open: false, gains() {}, ways() {}, steer() {}, hide() {} }, WORLD = { ground: height, wind: windAt };
const clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v;

export interface Game {
  me: string; open: boolean; f: Flight; hands: Controls; course: Course; crew: Crew; convoy: Convoy; settings: ReturnType<typeof fresh>; caught: number;
  /** Everything one has heard of the raid so far, and all it has cost the hull. */
  /** The whale has them: their aircraft stands still in there. */ eaten?: boolean;
  told: { type: RaidEvent["type"]; t: number; x: number; y: number; z: number }[]; cost: number; longest: number;
}
/** What somebody does with the stick; null: flies on to the haven by themselves, at a height of 110 m. */
export type Pilot = (g: Game, all: Game[]) => Controls | null;
const own: Controls = { x: 0, y: 0, beat: 0, fold: 0 };
/** On to the haven at such a height, round what stands in the way. */
export function cruise(g: Game, high: number, slow = 46, to?: number): Controls {
  const { f, course } = g, { goal } = course.run; autopilot(f, course.world, own, nearestStone, to ?? Math.atan2(goal.x - f.x, -(goal.z - f.z)));
  own.y = clamp((high - f.above) * 0.014 - f.vy * 0.035, -0.3, 0.45); own.beat = f.strain < 0.8 && !f.seized && (f.above < high - 10 || f.speed < slow) ? 1 : 0; return own;
}
const held: Controls = { x: 0, y: 0, beat: 0, fold: 0 };
/** Keeps beside the first one, wherever that one flies, as a practice pilot does: so far to the right, ahead and up (m). Alone it finds its own way. */
export const beside = (right: number, ahead: number, up: number): Pilot => (g) => {
  const lead = g.crew.people.get("p0")?.friend, { f } = g;
  if (!lead?.there || lead.f.onSand || g.course.run.left < 1500 || f.above < 30 || Math.hypot(lead.f.x - f.x, lead.f.z - f.z) > 900) return cruise(g, 110);
  keepBeside(f, lead.f, [right, ahead, up], held); return held;
};
/** So far from the goal somebody is taken for landed: this is about raiders, not about landing (m). */
const LANDS = 700;

export function raidGames(o: { crafts: Craft[]; seed: number; leg: number; start: { x: number; z: number; heading: number }; net?: Parameters<typeof createLossy>[0]; pilots?: (Pilot | undefined)[]; gap?: number }) {
  const post = createLossy<{ from: number; to: number; what: unknown }>(o.net ?? { delay: 90, jitter: 40, loss: 0.05 }), hear: ((from: string, w: unknown) => void)[] = [], gone: ((who: string) => void)[] = [], all: Game[] = []; let now = 0;
  const clock = (i: number): number => now + i * 5e6, at = o.start;
  o.crafts.forEach((kind, i) => {
    const spec = SPECS[kind], g = { me: "p" + i, open: true, settings: fresh(), told: [], cost: 0, longest: 0, caught: 0, hands: { x: 0, y: 0, beat: 0, fold: 0 } } as unknown as Game;
    g.f = createFlight(spec, { x: at.x + 200 * i, y: height(at.x + 200 * i, at.z) + 60, z: at.z, heading: at.heading, speed: 40 });
    const line: Line = { me: g.me, say(what) { if (!g.open) return; g.longest = Math.max(g.longest, JSON.stringify(what).length); all.forEach((_, k) => { if (k !== i && all[k].open) post.send(now, { from: i, to: k, what }); }); }, hear(fn) { hear[i] = fn; }, gone(fn) { gone[i] = fn; }, close() { g.open = false; all.forEach((_, k) => { if (k !== i) gone[k](g.me); }); } };
    g.course = createCourse({ flight: () => g.f, craft: () => spec, settings: g.settings, legUi, havenUi, onEarned() {}, onLanded() {}, onAgain() {}, onOut() {}, onRetry() {}, onOver: () => ({ best: 0, name: "" }) });
    g.crew = createCrew(line, { world: WORLD, clock: () => clock(i), ways: waysFrom, seed: o.seed, hour: 9.4, name: g.me, flight: () => ({ kind, sail: null, f: g.f, hands: g.hands }), within: () => g.eaten ? { at: "whale" } : null });
    const stand = (p: { x: number; z: number } | null): void => { g.caught = 0; if (p) { g.f = createFlight(spec, { x: p.x, z: p.z, y: height(p.x, p.z) + spec.stand, heading: 0, speed: 0 }); g.f.onSand = true; g.f.rest = 1; } };
    g.convoy = createConvoy({ crew: g.crew, course: g.course, flight: () => g.f, fell: stand, put({ x, z, up, heading, stands }, there) { g.f = createFlight(spec, { x, z, y: (stands ? stands.table.top : height(x, z) + up) + spec.stand, heading, speed: stands ? 0 : 42 }); if (stands) { g.f.onSand = true; g.f.rest = 1; } there(); } });
    all.push(g);
  });
  const it = {
    all, get now() { return now; }, /** Seconds since they set out. */ t: 0, pilots: o.pilots ?? [],
    /** Pictures come so often (a second). */ fps: 60,
    raider: (g: Game, i: number): Hunter => g.course.raid!.raiders[i] as Hunter,
    run(seconds: number, each: () => boolean | void = () => {}): void {
      for (let k = 0; k < seconds * it.fps; k++) {
        now += 1000 / it.fps; it.t += 1 / it.fps;
        for (const p of post.due(now)) if (all[p.to].open) hear[p.to]("p" + p.from, p.what);
        all.forEach((g, i) => { if (g.open) picture(g, i); });
        if (each() === true) return;
      }
    },
  };
  /** (Whatever one does: nothing of what one hears of the raid may stay lying about.) */
  const heard = (g: Game): void => { const { raid } = g.course; for (const e of raid?.events ?? []) g.told.push({ type: e.type, t: it.t, x: e.x, y: e.y, z: e.z }); if (raid) raid.events.length = 0; };
  function picture(g: Game, i: number): void {
    const t = clock(i), { course, convoy } = g; g.crew.step(t); convoy.frame(t);
    for (let s = 0; s < 120 / it.fps; s++) {
      if (convoy.on) convoy.step(t, 1 / 120);
      const { run } = course; if (g.eaten) { course.after(1 / 120, true); heard(g); continue; }
      if (convoy.doing === "down" && !run.end) { g.caught = course.stand({ x: g.f.x, y: g.f.y, z: g.f.z }, g.caught, false, 1 / 120); heard(g); continue; }
      if (convoy.carrier) { const p = g.crew.people.get(convoy.carrier)?.friend?.f; if (p) Object.assign(g.f, { x: p.x, y: p.y, z: p.z, vx: p.vx, vy: p.vy, vz: p.vz, heading: p.heading, above: p.above, onSand: p.onSand }); course.after(1 / 120); heard(g); continue; }
      if (convoy.on && run.end && run.end !== "landed" && convoy.doing === "flies") { const p = convoy.fall(); g.caught = 0; if (p) { g.f = createFlight(g.f.spec, { x: p.x, z: p.z, y: height(p.x, p.z) + g.f.spec.stand, heading: 0, speed: 0 }); g.f.onSand = true; g.f.rest = 1; } continue; }
      if (convoy.on && !run.end) {
        Object.assign(g.hands, it.pilots[i]?.(g, all) ?? cruise(g, 110)); const { hull } = run; course.step(g.hands, 1 / 120);
        // (Only what darts take: sand and storm would hide it.)
        for (const e of course.raid?.events ?? []) if (e.type === "hits") g.cost += Math.max(0, hull - run.hull);
        heard(g);
        if (run.left < LANDS && !run.end) { Object.assign(g.f, { x: run.goal.x, z: run.goal.z, y: run.goal.top + g.f.spec.stand, vx: 0, vy: 0, vz: 0, onSand: true, rest: 1, above: 0 }); }
      } else {
        Object.assign(g.hands, { x: 0, y: 0, beat: 0, fold: 0 }); step(g.f, run.end ? g.hands : autopilot(g.f, WORLD, g.hands, nearestStone), run.end ? { ground: course.world.ground, wind: (_x, _y, _z, _t, out) => { out.x = out.y = out.z = 0; return out; } } : WORLD, 1 / 120); if (run.end) course.after(1 / 120); heard(g);
      }
      g.f.events.length = 0;
    }
  }
  // Meet, then set out on the leg that is wanted.
  it.run(2.6);
  const to = firstWay(at.x, at.z, at.heading); if (!to) throw new Error("no haven there");
  all[0].crew.change((s, t, who) => { const q = setOff({ ...s, seed: o.seed }, who, at, [to.to.x, to.to.z], t, 0); q.leg = { ...q.leg!, n: o.leg, gap: o.gap ?? 3000 }; return q; });
  it.t = 0; it.run(1);
  return it;
}
