import { describe, expect, it } from "vitest";
import type { Controls } from "../src/core/types";
import { autopilot } from "../src/flight/autopilot";
import { createFlight, step, type Flight } from "../src/flight/flight";
import { CRAFTS, SPECS, type Craft } from "../src/flight/spec";
import { createFriend, type Friend } from "../src/net/friend";
import { say, take, type Word } from "../src/net/word";
import { windAt } from "../src/world/air";
import { height } from "../src/world/dunes";
import { rand2 } from "../src/world/noise";
import { createLossy } from "./lossy";

const world = { ground: height, wind: windAt };
/** Somebody who never keeps still: another idea every half second, dives, tight turns, and up again when the sand is near. (The thumb needs a tenth of a second to get there.) */
function restless(seed: number): (f: Flight, hands: Controls) => void {
  const low: Controls = { x: 0, y: 0, beat: 0, fold: 0 }, want = { x: 0, y: 0 };
  return (f, hands) => {
    const n = Math.floor(f.t / 0.55), luck = (k: number): number => rand2(n, k, seed);
    want.x = 2 * luck(1) - 1; want.y = 1.4 * luck(2) - 0.7; hands.beat = luck(3) < 0.5 ? 1 : 0; hands.fold = luck(4) < 0.12 && f.above > 150 ? 1 : 0;
    if (f.above < 45) { autopilot(f, world, low); want.y = Math.max(0.4, low.y); hands.beat = 1; hands.fold = 0; }
    hands.x += (want.x - hands.x) * 0.08; hands.y += (want.y - hands.y) * 0.08;
  };
}
interface Seen { t: number; far: number; x: number; y: number; z: number; tx: number; ty: number; tz: number }
/** One flies, the other looks: what is seen in every picture, and where the first really was in that moment. */
function watch(kind: Craft, net: Parameters<typeof createLossy>[0], seconds = 60, each?: (t: number, f: Flight, friend: Friend) => boolean | void, pilot: ReturnType<typeof restless> = restless(7)) {
  const f = createFlight(SPECS[kind], { x: 3000, y: height(3000, -8000) + 160, z: -8000, heading: 1, speed: 40 }), hands: Controls = { x: 0, y: 0, beat: 0, fold: 0 }, post = createLossy<{ w: Word; at: number }>(net), friend = createFriend(world), seen: Seen[] = [];
  for (let i = 0, n = 0; i < seconds * 120; i++) {
    const t = (i + 1) * 1000 / 120;
    pilot(f, hands); step(f, hands, world, 1 / 120); f.events.length = 0;
    const quiet = each?.(t, f, friend);
    if (i % 12 === 0 && !quiet) post.send(t, { w: say(kind, null, f, hands, ++n, t), at: t });
    if (i % 2 === 0) continue;
    for (const p of post.due(t)) friend.hear(take(p.w)!, t - p.at, t);
    friend.step(t);
    if (friend.there) seen.push({ t, far: Math.hypot(friend.f.x - f.x, friend.f.y - f.y, friend.f.z - f.z), x: friend.f.x, y: friend.f.y, z: friend.f.z, tx: f.x, ty: f.y, tz: f.z });
  }
  return { seen, friend, f };
}
const share = (l: number[], k: number): number => [...l].sort((a, b) => a - b)[Math.min(l.length - 1, Math.floor(l.length * k))];
/** The hardest pull there is from picture to picture (m/s²). */
function pulls(at: readonly (readonly [number, number, number])[]): number[] {
  const out: number[] = [];
  for (let i = 2; i < at.length; i++) out.push(Math.hypot(...[0, 1, 2].map((k) => at[i][k] - 2 * at[i - 1][k] + at[i - 2][k])) * 3600);
  return out;
}

describe("a friend as one sees them", () => {
  it("is where they really are, over an ordinary net", () => {
    for (const kind of CRAFTS) {
      const { seen } = watch(kind, { delay: 90, jitter: 40, loss: 0.05 }), far = seen.filter((s) => s.t > 1500).map((s) => s.far);
      expect(share(far, 0.95), kind).toBeLessThan(0.4); expect(Math.max(...far), kind).toBeLessThan(1.5);
    }
  });
  it("and not far from it over a bad one", () => {
    for (const kind of CRAFTS) { const { seen } = watch(kind, { delay: 300, jitter: 60, loss: 0.05 }), far = seen.filter((s) => s.t > 1500).map((s) => s.far); expect(share(far, 0.95), kind).toBeLessThan(3.1); }
  });
  it("never jerks", () => {
    for (const kind of CRAFTS) for (const net of [{ delay: 90, jitter: 40, loss: 0.05 }, { delay: 300, jitter: 60, loss: 0.05 }]) {
      const seen = watch(kind, net).seen.filter((s) => s.t > 1500), real = pulls(seen.map((s) => [s.tx, s.ty, s.tz])), shown = pulls(seen.map((s) => [s.x, s.y, s.z])), name = kind + " " + net.delay;
      expect(share(shown, 0.99), name).toBeLessThan(share(real, 0.99) + 25);
      // (Wings thrown open in a dive pull with seven times the weight, and nobody can know that a moment before: there it may take a few pictures more.)
      expect(Math.max(...shown), name).toBeLessThan(Math.max(...real) + (net.delay > 200 ? 260 : 120));
    }
  });
  it("who falls silent in a turn is held level, and is there again when they speak", () => {
    let most = 0, lowest = 1e9;
    const { seen, friend } = watch("heron", { delay: 90, jitter: 40, loss: 0 }, 40, (t, _f, fr) => { if (t > 12000 && t < 30000) { if (t > 16000) { most = Math.max(most, Math.abs(fr.f.roll)); lowest = Math.min(lowest, fr.f.above); } return true; } return false; });
    expect(most).toBeLessThan(0.85); expect(lowest).toBeGreaterThan(5); expect(friend.f.crashed).toBe(false);
    expect(share(seen.filter((s) => s.t > 32000).map((s) => s.far), 0.95)).toBeLessThan(0.6); expect(friend.silent).toBeLessThan(0.4);
  });
  it("an old word never moves them back", () => {
    const f = createFlight(SPECS.heron, { x: 0, y: height(0, 0) + 100, z: 0, heading: 1, speed: 40 }), hands = { x: 0, y: 0, beat: 0, fold: 0 }, friend = createFriend(world), old = say("heron", null, f, hands, 1, 0);
    for (let i = 0; i < 120; i++) step(f, hands, world, 1 / 120);
    friend.hear(say("heron", null, f, hands, 11, 1000), 50, 1050); friend.step(1050); const { x, z } = friend.f;
    friend.hear(old, 1100, 1100); friend.step(1066);
    expect(Math.hypot(friend.f.x - x, friend.f.z - z)).toBeLessThan(1.5);
  });
  it("somewhere else they simply are there, and do not race across the desert", () => {
    const f = createFlight(SPECS.heron, { x: 0, y: height(0, 0) + 100, z: 0, heading: 1, speed: 40 }), hands = { x: 0, y: 0, beat: 0, fold: 0 }, friend = createFriend(world);
    friend.hear(say("heron", null, f, hands, 1, 0), 50, 50); friend.step(50); expect(friend.jumped).toBe(true); friend.step(66); expect(friend.jumped).toBe(false);
    f.x += 5000; friend.hear(say("heron", null, f, hands, 2, 100), 50, 150); friend.step(150);
    expect(friend.jumped).toBe(true); expect(Math.abs(friend.f.x - f.x)).toBeLessThan(6);
  });
  it("a Kestrel that stands still in the air stands still there as well, over an ordinary net and a bad one, drifts and turns as it does, and sinks as softly", () => {
    // (Rears up, hangs, drifts aside, hangs, turns on the spot, hangs; then the wings rest.)
    const does = (t: number): Partial<Controls> => t < 4 ? { y: 0.8, beat: 1 } : t < 6.5 ? { beat: 1 } : t < 8 ? { beat: 1, x: 0.5 } : t < 9 ? { beat: 1 } : t < 10.5 ? { beat: 1, x: 1 } : t < 12 ? { beat: 1 } : {};
    for (const [net, far] of [[{ delay: 90, jitter: 40, loss: 0.05 }, 0.6], [{ delay: 220, jitter: 120, loss: 0.1 }, 1.6]] as const) {
      const hung: number[] = [], agrees: boolean[] = []; const { seen } = watch("kestrel", net, 14, (t, f, friend) => { if (t > 5000 && t < 12000) { hung.push(f.speed); agrees.push(friend.f.hang > 0.5); } }, (f, hands) => { Object.assign(hands, { x: 0, y: 0, beat: 0, fold: 0 }, does(f.t)); });
      expect(Math.max(...hung)).toBeLessThan(9); expect(agrees.every((q) => q)).toBe(true); const still = seen.filter((q) => q.t > 5000 && q.t < 12000), rest = seen.filter((q) => q.t > 5200 && q.t < 6500);
      expect(share(still.map((q) => q.far), 0.95), JSON.stringify(net)).toBeLessThan(far); expect(Math.max(...pulls(still.map((q) => [q.x, q.y, q.z] as const)))).toBeLessThan(40); expect(Math.hypot(rest.at(-1)!.x - rest[0].x, rest.at(-1)!.z - rest[0].z)).toBeLessThan(1.5);
    }
  });
  it("can change the aircraft", () => {
    const hands = { x: 0, y: 0, beat: 0, fold: 0 }, friend = createFriend(world), at = { x: 0, y: height(0, 0) + 100, z: 0, heading: 1, speed: 40 };
    friend.hear(say("heron", null, createFlight(SPECS.heron, at), hands, 1, 0), 0, 0); friend.step(16); friend.hear(say("lammer", "lammer-tide", createFlight(SPECS.lammer, at), hands, 2, 100), 0, 100); friend.step(116);
    expect(friend.kind).toBe("lammer"); expect(friend.sail).toBe("lammer-tide"); expect(friend.f.spec).toBe(SPECS.lammer);
  });
});
