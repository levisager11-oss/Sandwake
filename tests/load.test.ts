import { describe, expect, it } from "vitest";
import { createHauling, type Hauler, type Hauling, type Net } from "../dev/haulers";
import { createFlight } from "../src/flight/flight";
import { CRAFTS, SPECS, type Craft } from "../src/flight/spec";
import { FORMS, hangs, hear, keepOff, LOADS, loadStep, LONG, newLoad, ropeOf, say, take, type Around, type Carrier, type Felt, type Load, type LoadKind } from "../src/run/load";
import { havenIn } from "../src/world/havens";

const FINE: Net = { delay: 90, jitter: 40, loss: 0.05, clock: 10 }, SLOW: Net = { delay: 250, jitter: 60, loss: 0.05, clock: 15 };
const FROM = havenIn(0, 0)!, TO = havenIn(1, 0)!;
const share = (l: number[], k: number): number => [...l].sort((a, b) => a - b)[Math.min(l.length - 1, Math.floor(l.length * k))];

/** Over a flat plain without wind: `top` is a table round the middle. */
const plain = (y = 0, table: Around["table"] = null): Around => ({ ground: (x, z) => table && Math.hypot(x - table.x, z - table.z) < table.r ? table.top : y, wind: (_x, _y, _z, _t, o) => { o.x = o.y = o.z = 0; return o; }, table });
const carrier = (id: string, x: number, y: number, z: number, v = 0, more: Partial<Carrier> = {}): Carrier => ({ id, kind: "heron", x, y, z, vx: 0, vy: 0, vz: -v, holds: true, ...more });
/** Two of them fly straight on, side by side, `apart` metres from each other. */
function pair(l: Load, seconds: number, apart: number | ((t: number) => number), each?: (t: number, f: Felt) => void, w = plain(-500), speed = 38): void {
  const from = l.t;
  for (let i = 1; i <= seconds * 120; i++) { const t = i / 120, z = -speed * (from + t), h = (typeof apart === "number" ? apart : apart(t)) / 2, f = loadStep(l, [carrier("a", -h, 0, z, speed), carrier("b", h, 0, z, speed)], "a", w, from + t, 1 / 120); each?.(t, f); }
}

/** Flies a leg, and writes down in every picture how far the games are from each other, how it moves in each, and what each feels. */
interface Seen { apart: number[]; jolts: number[]; pulls: number[][]; turns: number[][]; end: string }
function leg(g: Hauling, o: { until?: (g: Hauling) => boolean; each?: (g: Hauling) => void; seconds?: number } = {}): Seen {
  const n = g.all.length, seen: Seen = { apart: [], jolts: [], pulls: g.all.map(() => []), turns: g.all.map(() => []), end: "" }, was = g.all.map((): number[][] => []), felt = g.all.map(() => [0, 0, 0]), hit = g.all.map(() => 0);
  for (let k = 0; k < (o.seconds ?? 420) * 60; k++) {
    g.step(); o.each?.(g);
    const here = g.all.filter((h) => h.here);
    for (const h of here) {
      const { load: l, felt: f } = h, q = was[h.n], a = [f.ax, f.ay, f.az]; q.push([l.x, l.y, l.z]); if (q.length > 3) q.shift();
      if (h !== here[0]) seen.apart.push(Math.hypot(l.x - here[0].load.x, l.y - here[0].load.y, l.z - here[0].load.z));
      // (Where it strikes sand or a table it is meant to stop.)
      hit[h.n] = f.knocks > 0.3 || l.y - h.around.ground(l.x, l.z) < FORMS[l.kind].foot + 0.5 ? 0 : hit[h.n] + 1;
      if (q.length === 3 && hit[h.n] > 20) seen.jolts.push(Math.hypot(...[0, 1, 2].map((c) => q[2][c] - 2 * q[1][c] + q[0][c])) * 3600);
      seen.pulls[h.n].push(Math.hypot(...a)); seen.turns[h.n].push(Math.hypot(...a.map((v, c) => v - felt[h.n][c]))); felt[h.n] = a;
    }
    if (o.until ? o.until(g) : here.every((h) => h.run.end) || here[0].load.fate === "lost") break;
  }
  seen.end = g.all.map((h) => `${h.load.fate}/${h.run.end}`).join(" "); void n;
  return seen;
}
const fly = (kinds: readonly Craft[], load: LoadKind, net: Net, seed = 1): Hauling => createHauling({ kinds, load, from: FROM, to: TO, net, seed });
const all = (g: Hauling, fn: (h: Hauler) => void): void => { for (const h of g.all) if (h.here) fn(h); };

describe("the great load on its ropes", () => {
  it("hangs between two who fly calmly, each bears half, and what swings comes to rest", () => {
    for (const kind of LOADS) {
      const l = newLoad(kind, { x: 0, y: -36, z: 0, vx: 0, vz: -48 }, ["a", "b"]); let most = 0, felt = 0; pair(l, 40, 36, (t, f) => { if (t > 25) { most = Math.max(most, Math.hypot(l.vx, l.vy, l.vz + 38)); felt = Math.max(felt, f.groans); } });
      expect(most, kind).toBeLessThan(2.5); expect(felt, kind).toBe(0); expect(l.y).toBeGreaterThan(-LONG - 1); expect(l.y).toBeLessThan(-30);
      const [a, b] = l.ropes; expect(Math.abs(a.pull - b.pull) / (a.pull + b.pull), kind).toBeLessThan(0.2);
    }
  });
  it("pulls softly at first and firmly in the end, and tears after about two seconds of too much", () => {
    const l = newLoad("bell", { x: 0, y: -36, z: 0, vx: 0, vz: -38 }, ["a", "b"]); pair(l, 10, 36); let last = -1, jump = 0, most = 0, groaned = 0, tore = 0;
    pair(l, 12, (t) => 36 + 9 * t, (t, f) => { const p = Math.hypot(f.ax, f.ay, f.az); if (f.tore && !tore) tore = t; if (!tore) { if (last >= 0) jump = Math.max(jump, Math.abs(p - last)); most = Math.max(most, p); } last = p; if (f.groans > 0.4 && !groaned) groaned = t; });
    expect(jump * 120).toBeLessThan(30); expect(most).toBeGreaterThan(4); expect(most).toBeLessThan(9.5); expect(groaned).toBeGreaterThan(1.5); expect(tore - groaned).toBeGreaterThan(1); expect(tore - groaned).toBeLessThan(4);
    // Far enough apart that it hurts is more than sixty metres.
    expect(36 + 9 * groaned).toBeGreaterThan(55);
  });
  it("with a single rope left it falls, lies where it fell, and is lost for good", () => {
    const l = newLoad("figure", { x: 0, y: -36, z: 0, vx: 0, vz: -38 }, ["a", "b"]), w = plain(-90); let t = 0, tore = 0;
    const on = (seconds: number, holds: boolean): void => { for (const end = t + seconds; t < end; t += 1 / 120) if (loadStep(l, [carrier("a", -18, 0, -38 * t, 38), carrier("b", 18, 0, -38 * t, 38, { holds })], "a", w, t, 1 / 120).tore) tore = t; };
    on(8, true); const off = t; on(4, false); expect(tore - off).toBeGreaterThan(0.5); expect(tore - off).toBeLessThan(1.5); on(8, false); expect(l.fate).toBe("lost");
    expect(l.y).toBeCloseTo(-90 + FORMS.figure.lies, 0); const { x, z } = l; on(3, true); expect(Math.hypot(l.x - x, l.z - z)).toBeLessThan(0.01); expect(l.ropes.some((r) => r.holds)).toBe(false); expect(Math.hypot(l.ux, l.uz)).toBeGreaterThan(0.8);
  });
  it("stands on its table and waits: whoever flies off first has rope enough, and does not pull it away", () => {
    const table = { x: 0, z: 0, top: 24, r: 34 }, l = newLoad("bell", { x: 0, y: 24, z: 0 }, ["a", "b"]), w = plain(0, null); w.ground = plain(0, table).ground; let t = 0, most = 0;
    for (; t < 20; t += 1 / 120) { const a = t * 0.5, f = loadStep(l, [carrier("a", 70 * Math.sin(a), 60, 70 * Math.cos(a), 0), carrier("b", 15, 27, 0)], "a", w, t, 1 / 120); most = Math.max(most, Math.hypot(f.ax, f.ay, f.az)); expect(f.groans).toBe(0); }
    expect(Math.hypot(l.x, l.z)).toBeLessThan(0.1); expect(l.y).toBeCloseTo(24 + FORMS.bell.foot, 2); expect(most).toBeLessThan(1.2); expect(l.up).toBe(false); expect(hangs(l, "a", { x: 0, y: 60, z: 0, spec: { stand: 3 } }, table)).toBe(null);
    // Both up over it: now it comes along.
    for (const from = t; t < from + 24; t += 1 / 120) { const y = 50 + 1.5 * (t - from); loadStep(l, [carrier("a", -16, y, 0), carrier("b", 16, y, 0)], "a", w, t, 1 / 120); }
    expect(l.up).toBe(true); expect(l.y).toBeGreaterThan(40); expect(hangs(l, "a", { x: -16, y: 86, z: 0, spec: { stand: 3 } }, table)!.y).toBeGreaterThan(25); expect(hangs(l, "a", { x: -16, y: 86, z: 0, spec: { stand: 3 } }, table)!.x).toBeCloseTo(-16, 0);
  });
  it("is there when it has stood on the haven's table for two seconds; beside the table it is not", () => {
    for (const off of [0, 60]) {
      const table = { x: 0, z: 0, top: 24, r: 34 }, l = newLoad("mast", { x: off, y: 40, z: 0, vx: 0, vz: 0 }, ["a", "b"]), w = plain(0, table); let t = 0, stood = 0, there = 0;
      for (; t < 14; t += 1 / 120) { const y = 78 - 3 * t - off * 0.4; loadStep(l, [carrier("a", off - 15, y, 0), carrier("b", off + 15, y, 0)], "a", w, t, 1 / 120); if (l.rests > 0 && !stood) stood = t; if (l.fate === "there" && !there) there = t; }
      if (off) { expect(l.fate).toBe("carried"); expect(l.ropes.every((r) => r.holds)).toBe(true); continue; }
      expect(there - stood).toBeGreaterThan(1.5); expect(there - stood).toBeLessThan(3.5); expect(l.ropes.some((r) => r.holds)).toBe(false); expect(l.y).toBeCloseTo(24 + FORMS.mast.foot, 1);
    }
  });
  it("does not climb the edge of a table it is flown against", () => {
    const table = { x: 0, z: -200, top: 26, r: 34 }, l = newLoad("bell", { x: 0, y: -28, z: 0, vx: 0, vz: -30 }, ["a", "b"]), w = plain(0, table); let hard = 0, high = -1e9;
    // (They fly 32 m over its foot: the load hangs below the top.)
    pair(l, 6.4, 30, (_t, f) => { hard = Math.max(hard, f.knocks); high = Math.max(high, l.y); }, { ...w, ground: (x, z) => w.ground(x, z) - 32, table: null }, 30); expect(hard).toBeGreaterThan(20); expect(l.z).toBeGreaterThan(-168); expect(high).toBeLessThan(-6);
  });
  it("nobody stands in it: whoever does is rolled aside, along the whole length of the mast", () => {
    const l = newLoad("mast", { x: 0, y: 0, z: 0, turn: Math.PI / 2 }, []); for (const x of [0, 4.5]) { const f = createFlight(SPECS.heron, { x, y: SPECS.heron.stand, z: 0.4, heading: 0, speed: 0 }); f.onSand = true; for (let i = 0; i < 360; i++) keepOff(f, l, 1 / 120); expect(Math.abs(f.z)).toBeGreaterThan(5); expect(Math.abs(f.x - x)).toBeLessThan(0.5); const { z } = f; keepOff(f, l, 1 / 120); expect(f.z).toBe(z); }
  });
  it("the bell is silent in calm flight and rings when one flies badly", () => {
    const strikes = (rough: boolean): number => { const l = newLoad("bell", { x: 0, y: -34, z: 0, vx: 0, vz: -38 }, ["a", "b"]); let n = 0; for (let i = 1; i < 30 * 120; i++) { const t = i / 120, k = rough ? 1 : 0, x = k * 12 * Math.sin(1.4 * t), y = k * 8 * Math.sin(2.1 * t); if (loadStep(l, [carrier("a", x - 16, y, -38 * t, 38), carrier("b", x + 16, -0.4 * y, -38 * t, 38)], "a", plain(-500), t, 1 / 120).rings > 0.08) n++; } return n; };
    expect(strikes(false)).toBeLessThan(3); expect(strikes(true)).toBeGreaterThan(8);
  });
});

describe("what the keeper says of it", () => {
  it("is short, and nonsense is not believed", () => {
    const l = newLoad("bell", { x: -212345.678, y: 123.456, z: 198765.432, vx: -31.234, vy: -12.345, vz: 33.333, turn: -2.345 }, ["a", "b", "c", "d"]); pair(l, 0.1, 30, undefined, plain(-500)); for (const r of l.ropes) r.out = 22.4;
    const told = say(l); expect(JSON.stringify(told).length).toBeLessThan(92); expect(take(JSON.parse(JSON.stringify(told)))).toEqual(told);
    for (const bad of [null, 7, "x", {}, [], told.slice(0, 8), [...told, 1], told.map((v, i) => i === 1 ? NaN : v), told.map((v, i) => i === 0 ? 1e9 : v), told.map((v, i) => i === 10 ? 5 : v), told.map((v, i) => i === 11 ? "0" : v)]) expect(take(bad)).toBe(null);
  });
  it("melts in: nothing jumps, and soon both are at one", () => {
    const a = newLoad("bell", { x: 0, y: -36, z: 0, vx: 0, vz: -38 }, ["a", "b"]), b = newLoad("bell", { x: 0, y: -33, z: 4, vx: 0, vz: -35 }, ["a", "b"]); let last = 0, jump = 0;
    for (let i = 1; i <= 360; i++) { const t = i / 120; for (const l of [a, b]) loadStep(l, [carrier("a", -18, 0, -38 * t, 38), carrier("b", 18, 0, -38 * t, 38)], "b", plain(-500), t, 1 / 120); const d = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z); if (i > 1) jump = Math.max(jump, Math.abs(d - last)); last = d; if (i % 12 === 0) hear(b, take(say(a))!, 0); }
    expect(last).toBeLessThan(0.12); expect(jump).toBeLessThan(0.12);
  });
});

describe("carried over a net", () => {
  for (const [name, net] of [["an ordinary one", FINE], ["a slow one", SLOW]] as const) for (const kinds of [["heron", "swift"], ["heron", "swift", "lammer", "shrike"]] as const) it(`${name}, ${kinds.length} games: the same place in all of them, no jerk, a pull that changes softly, and it arrives`, () => {
    const g = fly(kinds, kinds.length === 2 ? "bell" : "mast", net), seen = leg(g);
    all(g, (h) => { expect(h.load.fate, seen.end).toBe("there"); expect(h.run.end, seen.end).toBe("landed"); });
    expect(share(seen.apart, 0.95)).toBeLessThan(net === FINE ? 0.6 : 1.5); expect(Math.max(...seen.apart)).toBeLessThan(4);
    expect(share(seen.jolts, 0.99)).toBeLessThan(35); expect(Math.max(...seen.jolts)).toBeLessThan(net === FINE ? 60 : 90);
    for (const h of g.all) { expect(share(seen.turns[h.n], 0.99)).toBeLessThan(0.3); expect(Math.max(...seen.turns[h.n])).toBeLessThan(1.3); expect(Math.max(...seen.pulls[h.n])).toBeLessThan(12); }
  }, 60000);

  const pairs = CRAFTS.flatMap((a, i) => CRAFTS.slice(i).map((b): [Craft, Craft] => [a, b]));
  for (let i = 0; i < pairs.length; i += 5) it(`${pairs.slice(i, i + 5).map((p) => p.join(" and ")).join(", ")} bring it home`, () => {
    pairs.slice(i, i + 5).forEach((p, k) => { const g = fly(p, LOADS[(i + k) % 3], FINE, 3 + i + k), seen = leg(g); all(g, (h) => { expect(h.load.fate, p.join() + " " + seen.end).toBe("there"); expect(h.run.end, p.join() + " " + seen.end).toBe("landed"); }); });
  }, 120000);

  it("one flies away: that rope tears, the other two carry it on", () => {
    const g = fly(["heron", "swift", "shrike"], "bell", FINE); leg(g, { until: (q) => q.now > 40000 }); let groaned = 0, tore = 0;
    g.all[1].instead = (h, c) => { Object.assign(c, { x: 0.8, y: 0.1, beat: h.f.above < 90 ? 1 : 0, fold: 0 }); return true; };
    leg(g, { until: (q) => q.now > 60000, each: (q) => { if (q.all[1].felt.groans > 0.5) groaned ||= q.now; if (q.all[1].felt.tore) tore ||= q.now; expect(q.all[0].felt.tore || q.all[2].felt.tore).toBe(false); } });
    expect(tore - groaned).toBeGreaterThan(700); expect(tore - groaned).toBeLessThan(4000);
    for (const h of [g.all[0], g.all[2]]) { expect(h.load.fate).toBe("carried"); expect(ropeOf(h.load, "p1")!.holds).toBe(false); expect(ropeOf(h.load, "p0")!.holds && ropeOf(h.load, "p2")!.holds).toBe(true); expect(h.load.y - h.around.ground(h.load.x, h.load.z)).toBeGreaterThan(4); }
  }, 60000);

  it("the keeper leaves: nothing jumps, and the next one says where it is", () => {
    const g = fly(["heron", "swift", "shrike"], "figure", FINE); leg(g, { until: (q) => q.now > 60000 }); g.leave(0); const seen = leg(g, { until: (q) => q.now > 85000 });
    expect(Math.max(...seen.jolts)).toBeLessThan(45); expect(share(seen.apart, 0.95)).toBeLessThan(1.5); expect(g.all[1].keeper).toBe(true); expect(g.all[2].load.silent).toBeLessThan(1); expect(g.all[2].load.fate).toBe("carried");
  }, 60000);
});
