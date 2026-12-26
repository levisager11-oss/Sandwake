// Only in builds for testing: pilots who fly beside one, as friends would. What they say goes over a net inside this device that is as slow as the real one.
import type { Controls, World } from "./core/types";
import { createFlight, step, type Flight } from "./flight/flight";
import { SPECS, type Craft } from "./flight/spec";
import type { Line } from "./net/line";
import { say, type Word } from "./net/word";

const clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v;
export const KINDS: readonly Craft[] = ["heron", "shrike", "swift"];
/** Where they fly, seen from whoever they follow: to the right, ahead, up (m). */
const PLACES = [[-19, 16, 2], [25, 30, 5], [-44, 46, 8]] as const;

/** Keeps to a place beside another aircraft. */
export function keepBeside(f: Flight, lead: Flight, [right, ahead, up]: readonly [number, number, number], out: Controls): void {
  const s = Math.sin(lead.heading), c = Math.cos(lead.heading), soon = 1.3, x = lead.x + c * right + s * ahead, z = lead.z + s * right - c * ahead, dx = x - f.x, dz = z - f.z;
  // (It aims at where the place will be in a moment, and never turns round for it.)
  const want = Math.atan2(dx + lead.vx * soon * 1.6, -(dz + lead.vz * soon * 1.6)), off = Math.atan2(Math.sin(want - f.heading), Math.cos(want - f.heading)), behind = dx * s - dz * c, dy = lead.y + up - f.y;
  out.x = clamp(1.7 * off + 0.5 * lead.roll * clamp(1 - Math.hypot(dx, dz) / 60, 0, 1), -1, 1);
  out.y = clamp(0.035 * dy + 0.05 * (lead.vy - f.vy) - 0.012 * clamp(behind, -20, 0), -0.7, 0.7);
  out.beat = clamp(0.35 * lead.power + 0.06 * behind + 0.05 * dy + 0.05 * (Math.hypot(lead.vx, lead.vz) - Math.hypot(f.vx, f.vz)), 0, 1); out.fold = 0;
}

export interface Practice { readonly line: Line; /** On by a picture, beside `lead`. */ fly(lead: Flight, now: number, dt: number): void; many: number }
export function createPractice(world: World): Practice {
  const all: { f: Flight; hands: Controls; n: number; next: number }[] = [], post: { at: number; from: string; word: string }[] = [];
  let hears: (from: string, what: unknown) => void = () => {}, leaves: (who: string) => void = () => {}, echo: Word | null = null, echoed = 0;
  const it: Practice = {
    many: 0,
    line: { me: "own", say(w) { echo = w as Word; echoed = performance.now(); }, hear(fn) { hears = fn; }, gone(fn) { leaves = fn; }, close() { all.length = 0; } },
    fly(lead, now, dt) {
      while (all.length > it.many) { all.pop(); leaves("practice" + all.length); }
      while (all.length < it.many) { const k = all.length, [right, ahead, up] = PLACES[k], s = Math.sin(lead.heading), c = Math.cos(lead.heading); all.push({ f: createFlight(SPECS[KINDS[k]], { x: lead.x + c * right + s * (ahead - 40), y: lead.y + up + 6, z: lead.z + s * right - c * (ahead - 40), heading: lead.heading, speed: Math.max(38, lead.speed) }), hands: { x: 0, y: 0, beat: 0, fold: 0 }, n: Math.floor(now), next: now + 33 * k }); }
      all.forEach((p, k) => {
        const { f } = p, far = Math.hypot(f.x - lead.x, f.z - lead.z);
        // (Lost, or lying in the sand: it comes again from behind.)
        if (f.crashed || far > 900) { const s = Math.sin(lead.heading), c = Math.cos(lead.heading); Object.assign(f, createFlight(f.spec, { x: lead.x + c * PLACES[k][0] - s * 90, y: lead.y + 12, z: lead.z + s * PLACES[k][0] + c * 90, heading: lead.heading, speed: Math.max(38, lead.speed) })); }
        for (let left = Math.min(dt, 0.1); left > 1e-6; left -= 1 / 120) { keepBeside(f, lead, PLACES[k], p.hands); step(f, p.hands, world, Math.min(left, 1 / 120)); }
        f.events.length = 0;
        if (now >= p.next) { p.next = now + 100; const w = say(KINDS[k], null, f, p.hands, ++p.n, now); if (echo) w.e = { own: [echo.c, Math.max(0, now - echoed - 90)] }; if (Math.random() > 0.03) post.push({ at: now + 60 + 60 * Math.random(), from: "practice" + k, word: JSON.stringify(w) }); }
      });
      for (const p of post.filter((q) => q.at <= now)) { post.splice(post.indexOf(p), 1); if (Number(p.from.slice(8)) < all.length) hears(p.from, JSON.parse(p.word)); }
    },
  };
  return it;
}
