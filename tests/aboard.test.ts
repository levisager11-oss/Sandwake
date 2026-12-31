// The deck that flies: landing on it, standing and walking on it, leaving it.
import { Euler, Matrix4, Quaternion, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import type { Controls } from "../src/core/types";
import { steer } from "../src/flight/aiming";
import { createFlight, type Flight } from "../src/flight/flight";
import { CRAFTS, SPECS, type Craft } from "../src/flight/spec";
import { createShip, type Ship } from "../src/run/aboard";
import { leave } from "../src/run/afoot";
import { freeRun, runStep, standStep, type Run } from "../src/run/run";
import { look } from "../src/walk/eyes";
import { walk, type Legs, type Walker } from "../src/walk/walker";
import { rand2 } from "../src/world/noise";
import { nearestStone } from "../src/world/places";
import { DECK, planeAt } from "../src/world/ship-way";

const STEP = 1 / 120, quiet = (): Controls => ({ x: 0, y: 0, beat: 0, fold: 0 }), clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
/** Near the origin, and as far from it as the dunes reach. */
const LINES = [{ seed: 5, x: 3000, z: -8000, way: 0.7 }, { seed: 8, x: 37500, z: -36500, way: 3.9 }], T0 = 100;
/** Where somebody is as the ship sees them: ahead of its middle, to the right of it, over the deck (m), and how fast against it (m/s). */
function against(ship: Ship, q: { x: number; y: number; z: number; vx: number; vz: number }, t: number, feet = 0) { const s = ship.to(t), dx = q.x - s.x, dz = q.z - s.z, sn = Math.sin(s.way), cs = Math.cos(s.way); return { ahead: dx * sn - dz * cs, right: dx * cs + dz * sn, up: q.y - feet - s.y - planeAt(s, dx, dz), v: Math.hypot(q.vx - s.vx, q.vz - s.vz) }; }
const of = (ship: Ship, f: Flight) => against(ship, f, f.t, f.spec.stand), onDeck = (ship: Ship, f: Flight): boolean => { const p = of(ship, f); return Math.abs(p.ahead) < DECK.long / 2 && Math.abs(p.right) < DECK.wide / 2 && Math.abs(p.up) < 0.01; };
/** An aircraft beside the ship that flies towards it. `from`: 0 from behind, 90 from the right, 180 from ahead. */
function comes(kind: Craft, line = LINES[0], from = 0, far = 240, high = 26, speed = 34, after = 40, off = 0): { ship: Ship; f: Flight; run: Run } {
  const ship = createShip(line, T0), t = T0 + after, s = ship.to(t), a = s.way + Math.PI - from * Math.PI / 180, spec = SPECS[kind], f = createFlight(spec, { x: s.x + Math.sin(a) * far + Math.cos(a) * off, z: s.z - Math.cos(a) * far + Math.sin(a) * off, y: s.y + spec.stand + high, heading: a + Math.PI, speed });
  f.t = t; const run = freeRun(f, false); run.ship = ship; return { ship, f, run };
}
/** One that stands on it, `ahead` of the middle and `right` of it. */
function stands(kind: Craft, line = LINES[0], ahead = 0, right = 0, turn = 0): { ship: Ship; f: Flight; run: Run } {
  const c = comes(kind, line), { ship, f } = c, s = ship.to(f.t), sn = Math.sin(s.way), cs = Math.cos(s.way), x = sn * ahead + cs * right, z = -cs * ahead + sn * right;
  Object.assign(f, { x: s.x + x, z: s.z + z, y: s.y + planeAt(s, x, z) + f.spec.stand, vx: s.vx, vy: s.vy, vz: s.vz, heading: s.way + turn, pitch: 0, roll: 0, onSand: true, rest: 1, speed: 0, above: 0 }); return c;
}
/** Flies until it stands still, or for `most` seconds. The hardest touch, the harm, and how long it took. */
function lands({ ship, f, run }: ReturnType<typeof comes>, hand: (f: Flight, ship: Ship) => Controls = quiet, most = 40) {
  let hard = 0, n = 0;
  for (; n < most * 120 && !f.crashed && f.rest < 0.5; n++) { runStep(run, f, hand(f, ship), STEP); for (const e of f.events) if (e.type === "touch") hard = Math.max(hard, e.hard); f.events.length = 0; }
  return { ok: f.rest >= 0.5 && onDeck(ship, f), hard, seconds: n * STEP, hull: run.hull };
}
/** Somebody who has flown before: turns towards it, beats while they are too low, and rests their hands once it is under them. */
function light(f: Flight, ship: Ship): Controls {
  const h = quiet(), p = of(ship, f); if (f.onSand || Math.abs(p.ahead) < DECK.long / 2 && Math.abs(p.right) < DECK.wide / 2 && p.up > -1) return h;
  const s = ship.at, dx = s.x + s.vx * 2 - f.x, dz = s.z + s.vz * 2 - f.z, to = Math.atan2(dx, -dz) - f.heading, far = Math.hypot(dx, dz); h.x = clamp(1.4 * Math.atan2(Math.sin(to), Math.cos(to)), -1, 1);
  if (p.up < far * 0.08 && !f.seized) { h.beat = 1; h.y = 0.25; } else if (p.up > far * 0.1) h.y = -0.2;
  return h;
}

describe("landing on a ship that flies", () => {
  for (const kind of CRAFTS) it(kind + " is helped down onto it with quiet hands from behind, from both sides and from ahead, near the origin and far from it", () => {
    const told: string[] = [];
    for (const line of LINES) for (const from of [0, 90, 180, 270]) { const c = comes(kind, line, from), r = lands(c); told.push(`${from}°: ${r.seconds.toFixed(0)} s, touch ${r.hard.toFixed(1)}`); expect(r.ok, kind + " from " + from).toBe(true); expect(r.hull).toBe(1); expect(r.hard).toBeLessThan(5); expect(r.seconds).toBeLessThan(25); }
    console.log(kind + " " + told.join(", "));
  });
  it("whoever pulls the nose up and turns over the deck, as many do, comes down on it whole, too: what a wingtip touches at a walking pace costs nothing", () => {
    // Keys, and no more sense than anybody has who sees it for the first time: towards it, nose up from forty metres on, and a beat when it falls.
    let sum = 0; const told: string[] = []; for (const kind of CRAFTS) for (const from of [0, 90, 180, 270]) for (const off of [-12, 0, 12]) {
      const c = comes(kind, LINES[0], from, 240, 26, 32, 40, off), r = lands(c, (f, ship) => { const h = quiet(), s = ship.at, dx = s.x + s.vx - f.x, dz = s.z + s.vz - f.z, far = Math.hypot(dx, dz), turn = Math.atan2(Math.sin(Math.atan2(dx, -dz) - f.heading), Math.cos(Math.atan2(dx, -dz) - f.heading)), up = of(ship, f).up, roll = clamp(turn * 1.8 - f.headingRate * 0.4, -0.7, 0.7); h.x = f.roll < roll - 0.07 ? 1 : f.roll > roll + 0.07 ? -1 : 0; if (far < 38) { h.y = 1; if (up < 1.5 && f.climb < -3) h.beat = 1; } else { const want = 4 + 0.1 * far; if ((want - up) * 0.25 > f.vy + 0.6) h.y = 1; else if ((want - up) * 0.25 < f.vy - 2.5) h.y = -1; if (up < want - 1 || f.speed < 17) h.beat = f.strain < 0.95 ? 1 : 0; } return h; });
      told.push(`${kind} ${from} ${off}: ${r.seconds.toFixed(0)} s, touch ${r.hard.toFixed(1)}, hull ${r.hull.toFixed(2)}`); expect(r.ok, told.at(-1)).toBe(true); expect(r.hull, told.at(-1)).toBeGreaterThan(0.75); sum += r.hull;
    }
    expect(sum / told.length, "on average: before it was 0.88, and 0.30 at the worst").toBeGreaterThan(0.95);
  }, 60000);
  it("whoever only wants to get past it, level and beating, is not held up, however low over its deck; whoever rests their wings comes down on it, and gets off again with the next beats", () => {
    for (const kind of CRAFTS) for (const from of [0, 90, 180]) for (const high of [8, 25, 40]) {
      const c = comes(kind, LINES[0], from, 240, high, 38), { f, run, ship } = c, way = f.heading, y = f.y, h = quiet(), what = `${kind} from ${from}, ${high} m`; let slow = 99, n = 0, past = false;
      for (; n < 25 * 120 && !past && !f.crashed; n++) { Object.assign(h, quiet()); steer(f, { yaw: way, pitch: clamp((y - f.y) * 0.02, -0.2, 0.2) }, h); h.beat = !f.seized && f.strain < 0.9 && (f.speed < 40 || f.y < y - 1) ? 1 : 0; runStep(run, f, h, STEP); f.events.length = 0; slow = Math.min(slow, Math.hypot(f.vx, f.vz)); const { x, z } = ship.to(f.t); past = (f.x - x) * Math.sin(way) - (f.z - z) * Math.cos(way) > 150; }
      expect(past, what).toBe(true); expect(slow, what).toBeGreaterThan(28); expect(Math.abs(f.y - y), what).toBeLessThan(5); expect(run.hull, what).toBe(1);
    }
    for (const kind of CRAFTS) { const c = comes(kind, LINES[0], 0, 120, 8, 40); expect(lands(c).ok, kind).toBe(true); const { f, run, ship } = c, h = { ...quiet(), beat: 1 }; for (let n = 0; n < 6 * 120; n++) { runStep(run, f, h, STEP); f.events.length = 0; } expect(f.crashed, kind).toBe(false); const p = of(ship, f); expect(Math.hypot(p.ahead, p.right), kind).toBeGreaterThan(50); }
  }, 60000);
  it("where a friend stands already one is led down beside them", () => {
    const told: string[] = [];
    for (const kind of CRAFTS) for (const from of [0, 90, 180, 270]) for (const aside of from === 90 ? [4] : from === 270 ? [-4] : [-4, 4]) { const c = comes(kind, LINES[0], from); c.ship.aside = aside; const r = lands(c), p = of(c.ship, c.f); told.push(`${kind} ${from}° ${p.right.toFixed(1)}`); expect(r.ok, `${kind} from ${from}, ${aside}`).toBe(true); expect(r.hull, `${kind} from ${from}, ${aside}`).toBe(1); }
    console.log(told.join(", "));
  }, 60000);
  it("whoever flies with a light hand comes down on it from anywhere, high or low, fast or slow, at once", () => {
    let k = 0, all = 0, whole = 0, longest = 0; const r = (): number => rand2(++k, 3, 77);
    for (const kind of CRAFTS) for (let n = 0; n < 24; n++) {
      const c = comes(kind, { seed: n, x: (r() - 0.5) * 70000, z: (r() - 0.5) * 70000, way: r() * 6.28 }, r() * 360, 230 + 120 * r(), -20 + 65 * r(), 26 + 26 * r(), r() * 900, (r() - 0.5) * 60); if (nearestStone(c.f.x, c.f.y, c.f.z, { d: 0, nx: 0, ny: 0, nz: 0, rock: null }).d < 60) continue;
      const got = lands(c, light, 60); all++; if (got.ok) whole++; longest = Math.max(longest, got.seconds);
    }
    console.log(`${whole} of ${all} landed, the slowest after ${longest.toFixed(0)} s`); expect(all).toBeGreaterThan(100); expect(whole).toBeGreaterThanOrEqual(all - 1);
  }, 60000);
  it("so does whoever only points at its deck with the mouse and leaves the stick to the hand that flies there", () => {
    for (const kind of CRAFTS) for (const from of [0, 60, 120, 180, 240, 300]) {
      const c = comes(kind, LINES[from % 120 ? 1 : 0], from, 260, from % 90 ? -8 : 30), aim = { yaw: c.f.heading, pitch: 0 };
      const got = lands(c, (f, ship) => {
        const h = quiet(), p = of(ship, f), dx = ship.at.x - f.x, dz = ship.at.z - f.z, far = Math.hypot(dx, dz), yaw = Math.atan2(dx, -dz);
        if (Math.abs(p.ahead) > DECK.long / 2 || Math.abs(p.right) > DECK.wide / 2) { aim.yaw += Math.atan2(Math.sin(yaw - aim.yaw), Math.cos(yaw - aim.yaw)) * 3 * STEP; aim.pitch += (Math.atan2(ship.at.y + f.spec.stand + 2 - f.y, far) - aim.pitch) * 3 * STEP; h.beat = p.up < far * 0.05 && !f.seized ? 1 : 0; }
        steer(f, aim, h); return h;
      });
      expect(got.ok, kind + " from " + from).toBe(true); /* (Coming in too low a wing may touch the rim.) */ expect(got.hull).toBeGreaterThan(0.85); expect(got.seconds).toBeLessThan(25);
    }
  });
  it("nobody lands on it from below: there is a hull", () => {
    for (const kind of CRAFTS) for (const [ahead, right] of [[0, 0], [30, 8], [-24, -7], [38, 0], [10, 12]]) {
      const { ship, f, run } = stands(kind, LINES[0], ahead, right); f.y -= 45; f.onSand = false; f.rest = 0; f.vy += 30; f.pitch = 1.1; let most = -Infinity, stood = false;
      for (let n = 0; n < 6 * 120 && !f.crashed; n++) { runStep(run, f, { ...quiet(), y: 1, beat: 1 }, STEP); f.events.length = 0; const p = of(ship, f); if (Math.abs(p.ahead) < DECK.long / 2 && Math.abs(p.right) < DECK.wide / 2) { most = Math.max(most, p.up); stood ||= f.onSand; } else break; }
      expect(stood, kind).toBe(false); expect(most, `${kind} ${ahead} ${right}`).toBeLessThan(-2);
    }
  });
  it("its side is as hard as rock", () => {
    for (const kind of CRAFTS) { const { f, run } = comes(kind, LINES[0], 90, 40, -4 - SPECS[kind].stand, 60); for (let n = 0; n < 120 && !f.crashed; n++) runStep(run, f, { ...quiet(), beat: 1, pulls: 1 }, STEP); /* (Who beats and pulls is not helped over the rim.) */ expect(f.crashed || run.hull < 1, kind).toBe(true); }
  });
});

describe("standing on it", () => {
  for (const kind of CRAFTS) it(kind + " does not slide, held by its pilot or left alone, for a minute", () => {
    for (const line of LINES) for (const [ahead, right, turn] of [[0, 0, 0], [34, 9, 1.2], [-31, -8, 3]]) for (const alone of [false, true]) {
      const { ship, f, run } = stands(kind, line, ahead, right, turn); let slid = 0, rose = 0, tilt = 0;
      for (let n = 0; n < 60 * 120; n++) { if (alone) standStep(run, f, f, 1, STEP); else runStep(run, f, quiet(), STEP); f.events.length = 0; const p = of(ship, f); slid = Math.max(slid, Math.hypot(p.ahead - ahead, p.right - right)); rose = Math.max(rose, Math.abs(p.up)); tilt = Math.max(tilt, Math.abs(f.heading - ship.at.way - turn)); }
      expect(slid).toBeLessThan(1e-5); expect(rose).toBeLessThan(1e-5); expect(tilt).toBeLessThan(0.002); expect(f.onSand && f.rest > 60).toBe(true); expect(run.hull).toBe(1);
    }
  });
  it("sets off again by beating its wings alone, whichever way it stands, and gets well away", () => {
    for (const kind of CRAFTS) for (const line of LINES) for (const turn of [0, 1.57, 3.1, 4.7]) {
      const { ship, f, run } = stands(kind, line, 0, 0, turn); let n = 0, least = 0;
      for (; n < 30 * 120 && !f.crashed; n++) { runStep(run, f, { ...quiet(), beat: f.strain < 0.85 ? 1 : 0, y: 0.15 }, STEP); f.events.length = 0; const p = of(ship, f); least = Math.min(least, p.up); if (Math.hypot(p.ahead, p.right) > 200) break; }
      const p = of(ship, f); expect(Math.hypot(p.ahead, p.right), `${kind} ${turn}`).toBeGreaterThan(200); expect(f.crashed).toBe(false); expect(run.hull, `${kind} ${turn}`).toBe(1); expect(least, `${kind} ${turn}`).toBeGreaterThan(-20);
    }
  });
  it("whoever goes over the edge falls, as wings fall that nobody beats", () => {
    // (Without the helping hand: that one would catch them again beside the ship, as it does beside a table.)
    for (const kind of CRAFTS) {
      const { ship, f, run } = stands(kind, LINES[1], 0, 11.5); f.vx += Math.cos(ship.at.way) * 7; f.vz += Math.sin(ship.at.way) * 7; f.rest = 0; let off = 0, lost = false;
      for (let n = 0; n < 6 * 120 && off < 2 * 120; n++) { ship.step(f, { ...quiet(), beat: off ? 0 : 0.31 }, run.world, STEP); lost ||= f.events.some((e) => e.type === "liftoff"); if (lost) off++; f.events.length = 0; }
      expect(lost, kind).toBe(true); expect(f.onSand).toBe(false); expect(of(ship, f).up, kind).toBeLessThan(-6); expect(f.above).toBeGreaterThan(80);
    }
  });
  it("whoever flies past it, or is far away, flies number for number as without it", () => {
    for (const kind of CRAFTS) { const [a, b] = [true, false].map((with_) => { const { f, run } = comes(kind, LINES[0], 60, 500, 140, 40); if (!with_) run.ship = null; for (let n = 0; n < 6 * 120; n++) { runStep(run, f, { ...quiet(), x: 0.3 * Math.sin(n / 200), beat: n % 400 < 200 ? 1 : 0 }, STEP); f.events.length = 0; } return [f.x, f.y, f.z, f.vx, f.vy, f.vz, f.heading, f.strain, run.hull]; }); expect(a).toEqual(b); }
  });
});

/** Pictures as the game draws them (src/app.ts): some steps of the flight, a stride, and then all of it at the moment the picture shows. `each`: called with the ship at that moment. */
function pictures(c: ReturnType<typeof stands>, w: Walker, solids: Parameters<typeof walk>[3], times: (n: number) => number, seconds: number, legs: (t: number) => Partial<Legs>, each: (seen: { t: number; x: number; y: number; z: number }, dt: number) => void): void {
  const { ship, f, run } = c, last = { ...f }, KEYS = ["t", "x", "y", "z"] as const, seen = { t: f.t, x: f.x, y: f.y, z: f.z }; let owed = 0;
  const deck = { ground: (x: number, z: number): number => { const y = ship.under(x, z, w.y); return y > -Infinity ? y : -999; }, firm: () => 1 };
  for (let n = 0, t = 0; t < seconds; n++) {
    const dt = times(n); t += dt; owed += dt;
    while (owed >= STEP) { Object.assign(last, f); standStep(run, f, w, 0.25, STEP); f.events.length = 0; owed -= STEP; }
    ship.carry(f.t); walk(w, { x: 0, y: 0, run: false, turn: 0, tilt: 0, ...legs(t) }, deck, solids, dt); w.steps.length = 0;
    const share = owed / STEP; for (const k of KEYS) seen[k] = last[k] + (f[k] - last[k]) * share;
    ship.carry(seen.t); each(seen, dt);
  }
}
const RATES: [string, (n: number) => number][] = [["60", () => 1 / 60], ["30", () => 1 / 30], ["an uneven 20", (n) => [0.033, 0.071, 0.05, 0.042, 0.083, 0.021][n % 6]]];
/** A place in the world as a carpenter on the deck would measure it. */
const turned = new Matrix4(), q = new Quaternion(), e = new Euler(0, 0, 0, "YXZ"), one = new Vector3(1, 1, 1);
const onBoard = (ship: Ship, p: { x: number; y: number; z: number }): Vector3 => { const s = ship.at; e.set(s.nod, -s.way, -s.roll); return new Vector3(p.x - s.x, p.y - s.y, p.z - s.z).applyMatrix4(turned.compose(new Vector3(), q.setFromEuler(e), one).invert()); };

describe("on foot on it", () => {
  const out = (kind: Craft, line: (typeof LINES)[number], ahead = 6, right = 3) => { const c = stands(kind, line, ahead, right, 0.8), a = leave(c.f, { long: 5, wide: 1.6, back: 1 }, { ground: () => 0 }); c.ship.takes(a.walker, c.f); a.solids.push(c.ship.rail); return { c, w: a.walker, solids: a.solids }; };
  for (const [name, times] of RATES) it("at " + name + " pictures a second the eye of somebody who stands stays where it is over the deck, and so does the aircraft", () => {
    for (const line of LINES) {
      const { c, w, solids } = out("heron", line), eye = new Vector3(), was = new Vector3(NaN), stood = new Vector3(NaN); let most = 0, feet = 0, trembles = 0, n = 0; const first = onBoard(c.ship, w);
      pictures(c, w, solids, times, 40, () => ({}), (seen) => {
        look(w, 0, false, eye, q.clone()); const on = onBoard(c.ship, eye), body = onBoard(c.ship, { ...seen, y: seen.y - c.f.spec.stand });
        if (n++) { most = Math.max(most, on.distanceTo(was)); trembles = Math.max(trembles, body.distanceTo(stood)); } was.copy(on); stood.copy(body); feet = Math.max(feet, Math.hypot(onBoard(c.ship, w).x - first.x, onBoard(c.ship, w).z - first.z));
      });
      console.log(`${name}: the eye at most ${(most * 1000).toFixed(3)} mm from picture to picture (with breathing, and the head held upright on a deck that leans), the feet of the aircraft ${(trembles * 1000).toFixed(3)} mm, one's own ${(feet * 1000).toFixed(1)} mm in all`);
      expect(most).toBeLessThan(0.001); expect(trembles).toBeLessThan(0.0001); expect(feet).toBeLessThan(0.002);
    }
  });
  it("one walks on it as on any floor that stands still, and nobody walks off its edge", () => {
    for (const line of LINES) {
      const { c, w } = out("heron", line, 0, 0), s = c.ship.at, sn = Math.sin(s.way), cs = Math.cos(s.way), b: Walker = { ...w, x: w.x - s.x, z: w.z - s.z, y: 0, steps: [] };
      // The same walk over a floor in the middle of the world. (Up to the edge: there the one has a rim, the other goes on.)
      const legs = (t: number): Partial<Legs> => ({ y: 1, run: t > 3, turn: t < 1.5 ? 0.004 : 0 }); let off = 0, high = 0, reached = 0;
      pictures(c, w, [c.ship.rail], (n) => [0.033, 0.071, 0.05][n % 3], 26, legs, (_, dt) => {
        reached += dt; if (reached < 2.5) { walk(b, { x: 0, y: 0, run: false, turn: 0, tilt: 0, ...legs(reached) }, { ground: () => 0, firm: () => 1 }, [], dt); off = Math.max(off, Math.hypot(w.x - c.ship.at.x - b.x, w.z - c.ship.at.z - b.z)); }
        const at = c.ship.at, dx = w.x - at.x, dz = w.z - at.z; high = Math.max(high, Math.abs(w.y - at.y - planeAt(at, dx, dz)));
        expect(Math.abs(dx * sn - dz * cs)).toBeLessThan(DECK.long / 2); expect(Math.abs(dx * cs + dz * sn)).toBeLessThan(DECK.wide / 2);
      });
      expect(off).toBeLessThan(0.003); expect(high).toBeLessThan(0.02);
      const p = onBoard(c.ship, w); expect(Math.max(Math.abs(p.z) - DECK.long / 2, Math.abs(p.x) - DECK.wide / 2)).toBeGreaterThan(-0.6);
    }
  });
  it("one gets out onto the deck even where the aircraft stands at its rim", () => {
    for (const kind of CRAFTS) for (const [ahead, right] of [[38, 12], [-38, -12], [0, 12.5], [0, -12.5]]) for (const turn of [0, 1.6, 3.1, 4.7]) { const { ship, f } = stands(kind, LINES[0], ahead, right, turn), { walker: w } = leave(f, { long: 6, wide: 2, back: 1 }, { ground: () => 0 }); ship.takes(w, f); const p = onBoard(ship, w); expect(Math.abs(p.z)).toBeLessThan(DECK.long / 2); expect(Math.abs(p.x)).toBeLessThan(DECK.wide / 2); expect(Math.abs(p.y)).toBeLessThan(1e-6); }
  });
});
