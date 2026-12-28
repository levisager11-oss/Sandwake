// The gate on the table of a haven: nobody and nothing stands in the way in, neither people nor what is built there nor the bridge, wherever the haven lies; and the finer one that takes its place near by.
import { describe, expect, it } from "vitest";
import { GATE, gateOf, roomOf } from "../src/inside/table";
import { doorway, ROOM_FOR } from "../src/render/havens/doorway";
import { before, gate, placed } from "../src/render/havens/gate";
import { Kit, RUNS, WALKS } from "../src/render/havens/kit";
import { plan } from "../src/render/havens/plan";
import { survey } from "../src/render/havens/site";
import { havensNear, type Haven } from "../src/world/havens";
import { ladderOf } from "../src/world/ladders";

const run = <T>(g: Generator<unknown, T>): T => { for (;;) { const r = g.next(); if (r.done) return r.value; } };
// (Some of every land and of every temper.)
const all: Haven[] = [...havensNear(0, 0, 26000), ...([[-76000, 0, "salt"], [0, 70000, "coast"], [80000, 0, "black"], [0, -76000, "canyon"]] as const).flatMap(([x, z, land]) => { const near = havensNear(x, z, 38000).filter((h) => h.land === land); return ["warm", "cold", "left"].flatMap((t) => near.filter((h) => h.temper === t).slice(0, 2)); })].filter((h) => roomOf(h));

describe("the gate of a haven", () => {
  it("has nobody and nothing before it, and stands beside the bridge", () => {
    expect(all.length).toBeGreaterThan(20); expect(new Set(all.map((h) => h.land ?? "dunes")).size).toBe(5);
    for (const h of all) {
      const s = run(survey(h)), k = new Kit(0), name = `${h.name} (${h.land ?? "dunes"}, ${h.temper})`; k.clear((h.i * 7919 + h.j * 104729) | 0, 1); k.use(0, 0, 0.5); run(plan(k, s));
      const inWay = before(s), { x: x0, z: z0, turn } = placed(s), c = Math.cos(turn), q = Math.sin(turn);
      for (const p of [...k.people, ...k.beasts]) {
        if (Math.abs(p.y - s.deck) < 2.5) expect(inWay(p.x, p.z, 0.5), name + ": somebody stands there").toBe(false);
        // (Nor does anybody come past there on their way over the bridge.)
        if (p.does === WALKS || p.does === RUNS) for (let t = 0; t <= 1; t += 0.02) { const x = p.x + (p.toX - p.x) * t, z = p.z + (p.toZ - p.z) * t; if (Math.hypot(x, z - s.far) < 31) expect(inWay(x, z, 0.2), name + ": somebody walks through it").toBe(false); }
      }
      let built = 0; for (let i = 0; i < k.points; i++) { const x = k.places[i * 3] - x0, z = k.places[i * 3 + 2] - z0, y = k.places[i * 3 + 1] - s.deck, u = c * x - q * z, n = q * x + c * z; if (Math.abs(u) < GATE.wide && n > -GATE.deep && n < GATE.deep + 3 && y > 0.12 && y < 3) built++; }
      expect(built, name + ": something is built there").toBe(0);
      const l = ladderOf(h), g = gateOf(h); if (l) expect(Math.hypot(l.top.x - g.at.x, l.top.z - g.at.z), name + ": the ladder").toBeGreaterThan(3.6);
    }
  }, 120000);
  it("is one piece that can be left out, and the finer one fits into the room there is for it", () => {
    const h = all[0], s = run(survey(h)), k = new Kit(0); k.clear(1, 1); k.box(0, 0, 0, 1, 1, 1); const one = [...k.index.slice(0, k.big)], first = k.big; run(gate(k, s)); k.gate = k.big - first; k.close();
    // (Its corners lie before all others: whoever begins behind them draws the haven without it.)
    expect([...k.index.slice(k.gate, k.gate + one.length)]).toEqual(one); expect(k.gate / 3).toBeLessThan(900);
    for (const old of [false, true]) {
      const d = new Kit(7, ROOM_FOR.points, ROOM_FOR.corners); run(doorway(d, old)); expect(d.points).toBeLessThan(ROOM_FOR.points - 1); expect(d.big).toBeLessThan(ROOM_FOR.corners - 3); expect(d.big / 3).toBeLessThan(16000);
      for (let i = 0; i < d.points; i++) { const [u, y, n] = d.places.slice(i * 3, i * 3 + 3); if (!Number.isFinite(u + y + n)) throw new Error("a place that is no number"); expect(Math.abs(u)).toBeLessThan(GATE.wide + 0.2); expect(n).toBeLessThan(GATE.deep + 1); expect(n).toBeGreaterThan(-GATE.deep - 0.2); }
    }
  });
});
