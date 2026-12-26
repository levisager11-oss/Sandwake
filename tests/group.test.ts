import { describe, expect, it } from "vitest";
import type { Controls } from "../src/core/types";
import { autopilot } from "../src/flight/autopilot";
import { createFlight, step, type Flight } from "../src/flight/flight";
import { CRAFTS, SPECS } from "../src/flight/spec";
import { createGroup, type Group } from "../src/net/group";
import type { Line } from "../src/net/line";
import { say } from "../src/net/word";
import { windAt } from "../src/world/air";
import { height } from "../src/world/dunes";
import { createLossy } from "./lossy";

const world = { ground: height, wind: windAt };
/** Some devices in one room, each with a clock of its own. */
function room(many: number, net: Parameters<typeof createLossy>[0] = {}) {
  const post = createLossy<{ from: string; to: string; what: unknown }>(net), said = new Map<string, number>();
  let now = 0;
  const all = Array.from({ length: many }, (_, i) => {
    const me = "peer" + i, clock = (): number => now + i * 3600e3; let hear: (from: string, what: unknown) => void = () => {}, gone: (who: string) => void = () => {}, open = true;
    const line: Line = { get me() { return me; }, say(what) { if (!open) return; said.set(me, (said.get(me) ?? 0) + 1); for (const o of all) if (o.me !== me && o.open()) post.send(now, { from: me, to: o.me, what }); }, hear(fn) { hear = fn; }, gone(fn) { gone = fn; }, close() { open = false; for (const o of all) if (o.me !== me) o.gone(me); } };
    const f: Flight = createFlight(SPECS[CRAFTS[i % 5]], { x: 3000 + i * 40, y: height(3000 + i * 40, -8000) + 60, z: -8000, heading: 1, speed: 40 }), hands: Controls = { x: 0, y: 0, beat: 0, fold: 0 };
    const group: Group = createGroup(line, { world, clock, mine: (n, c) => say(CRAFTS[i % 5], null, f, hands, n, c) });
    return { me, line, f, hands, group, clock, get hearing() { return hear; }, gone: (who: string) => gone(who), open: () => open };
  });
  return { all, said, run(seconds: number, asleep: (i: number) => boolean = () => false) { for (let k = 0; k < seconds * 60; k++) { now += 1000 / 60; all.forEach((a, i) => { if (!a.open() || asleep(i)) return; autopilot(a.f, world, a.hands); for (let s = 0; s < 2; s++) step(a.f, a.hands, world, 1 / 120); a.f.events.length = 0; }); for (const p of post.due(now)) all.find((a) => a.me === p.to)!.hearing(p.from, p.what); all.forEach((a, i) => { if (a.open() && !asleep(i)) a.group.step(a.clock()); }); } } };
}

describe("a group in the air", () => {
  it("everybody sees the others where they are", () => {
    const { all, run, said } = room(4, { delay: 90, jitter: 40, loss: 0.05 }); run(8);
    for (const a of all) {
      expect(a.group.friends.size).toBe(3);
      for (const b of all) if (b !== a) { const g = a.group.friends.get(b.me)!; expect(Math.hypot(g.f.x - b.f.x, g.f.y - b.f.y, g.f.z - b.f.z), a.me + " sees " + b.me).toBeLessThan(0.7); expect(g.kind).toBe(CRAFTS[all.indexOf(b)]); }
      // Ten words a second, and what the net is like.
      expect(said.get(a.me)!).toBeGreaterThan(74); expect(said.get(a.me)!).toBeLessThan(84);
      const { delay, loop, lost, off } = a.group.numbers; expect(delay).toBeGreaterThan(60); expect(delay).toBeLessThan(125); expect(loop).toBeGreaterThan(120); expect(loop).toBeLessThan(240); expect(lost).toBeLessThan(0.15); expect(off).toBeLessThan(0.5);
    }
  });
  it("whoever says goodbye is gone, whoever falls silent only after a minute; a cut line is silence", () => {
    const { all, run } = room(3); run(2); all[2].group.close(); run(0.3);
    expect(all[0].group.friends.has("peer2")).toBe(false); expect(all[0].group.friends.has("peer1")).toBe(true);
    all[1].gone("peer0"); all[0].gone("peer1"); expect(all[0].group.friends.has("peer1")).toBe(true); run(50, (i) => i === 1); expect(all[0].group.friends.has("peer1")).toBe(true); expect(all[0].group.friends.get("peer1")!.silent).toBeGreaterThan(45);
    all[0].gone("peer2"); run(14, (i) => i === 1); expect(all[0].group.friends.has("peer1")).toBe(false);
    run(2); expect(all[0].group.friends.has("peer1")).toBe(true); // (and back again)
  });
  it("has four seats, and room for no rubbish", () => {
    const { all, run } = room(6); run(2); for (const a of all) expect(a.group.friends.size).toBeLessThan(4);
    const [a] = all; for (const what of [null, "hello", { n: 1 }, { ...say("heron", null, a.f, a.hands, 1, 1), f: "x" }]) expect(() => a.hearing("stranger", what)).not.toThrow();
    expect(a.group.friends.has("stranger")).toBe(false);
  });
  it("on waking the others are where they are now", () => {
    const { all, run } = room(2, { delay: 60, jitter: 10, loss: 0 }); run(3); run(20, (i) => i === 0); run(1.5);
    const g = all[0].group.friends.get("peer1")!, { f } = all[1]; expect(Math.hypot(g.f.x - f.x, g.f.y - f.y, g.f.z - f.z)).toBeLessThan(2);
  });
});
