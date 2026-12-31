import { describe, expect, it } from "vitest";
import { createFlight } from "../src/flight/flight";
import { SPECS } from "../src/flight/spec";
import { falls, hearWhale, heeds, sayWhale, takeWhale } from "../src/net/whale";
import { say, take, TALK } from "../src/net/word";
import { lay, lieDown, move, newMind, PATIENT, think, type Heard, type Mind, type Scar, type Waters } from "../src/run/whale";
import { newSwell, swellAt } from "../src/world/swell";
import { newBody } from "../src/world/whale-body";

const land = (x: number, z: number): number => 40 + 9 * Math.sin(x / 210) + 6 * Math.sin(z / 170 + 1), w: Waters = { land, clear: () => 400, deep: () => true }, home = { x: 0, z: 0, far: 4000, yard: 0, sun: false }, over = <T>(v: T): unknown => JSON.parse(JSON.stringify(v));
/** One game thinks for it, another one hears of that ten times a second, some words late and some never. Gives back how far apart the two whales and their waves ever were. */
function both(seconds: number, begins: (m: Mind) => void, prey: (t: number) => Partial<Heard>): { nose: number; tail: number; sand: number; moods: Set<string>; late: number } {
  const a = newMind(home, 7, 300, -400, 2); begins(a); let b = null as Mind | null, dice = 5; const roll = (): number => (dice = dice * 48271 % 2147483647) / 2147483647, mail: { at: number; said: number; what: unknown }[] = [], A = newBody(), B = newBody(), sa = newSwell(), sb = newSwell(), out = { nose: 0, tail: 0, sand: 0, moods: new Set<string>(), late: 0 }; let next = 0, ca: Scar | null = null, cb: Scar | null = null, apart = 0;
  for (let n = 0; n < seconds * 60; n++) {
    const t = n / 60, h: Heard = { who: "anna", x: 0, y: 60, z: 0, vx: 0, vy: 0, vz: 0, above: 16, loud: 0, quiet: 1, sort: "flies", ...prey(t) }; think(a, [h], w, 9, 1 / 60); move(a, w, 1 / 60); a.events.length = 0;
    if (t >= next) { next += 0.1; if (roll() > 0.08) mail.push({ at: t + 0.04 + 0.12 * roll(), said: t, what: over(sayWhale(a)) }); }
    if (b) { move(b, w, 1 / 60); b.events.length = 0; }
    for (let k = 0; k < mail.length; k++) if (mail[k].at <= t) { const q = mail.splice(k--, 1)[0], told = takeWhale(q.what); expect(told).toBeTruthy(); b = hearWhale(b, told!, t - q.said); }
    if (!b) continue; const mark = (m: Mind, c: Scar | null): Scar | null => m.mood === "bursts" ? { leap: m.leap!, t: m.been - m.leap!.swells } : c && { ...c, t: c.t + 1 / 60 }; ca = mark(a, ca); cb = mark(b, cb); lay(a, 0, A, sa, land, ca); lay(b, 0, B, sb, land, cb); out.moods.add(a.mood);
    // (What it does changes there a tenth of a second later: that is what a word takes.)
    if (a.mood !== b.mood) { apart += 1 / 60; out.late = Math.max(out.late, apart); continue; } apart = 0; if (t < 1) continue;
    if (A.there && B.there) for (const [k, key] of [[0, "nose"], [12, "tail"]] as const) out[key] = Math.max(out[key], Math.hypot(A.at[k * 3] - B.at[k * 3], A.at[k * 3 + 1] - B.at[k * 3 + 1], A.at[k * 3 + 2] - B.at[k * 3 + 2]));
    for (let k = 0; k < 6; k++) { const x = sa.x + (k - 3) * 9, z = sa.z + k * 5; out.sand = Math.max(out.sand, Math.abs(swellAt(x, z, sa) - swellAt(x, z, sb))); }
  }
  return out;
}
describe("friends and the whale", () => {
  it("see it at the same place, and its wave under the same dune, while it wanders and comes nearer", () => { const q = both(60, () => {}, (t) => ({ x: 900 - 30 * t, z: -30 * t, vx: -30, vz: -30, loud: t > 20 ? 1 : 0 })); expect(q.moods.has("comes")).toBe(true); expect(q.late).toBeLessThan(0.42); expect(q.sand).toBeLessThan(1.3); });
  it("see the same leap at the same moment", () => { const q = both(30, (m) => { Object.assign(m, { mood: "below", been: 4, heat: 1, prey: "anna", x: 10, z: 20, way: 0, speed: 40 }); }, (t) => ({ x: 0, z: -42 * t, y: land(0, -42 * t) + 16, vx: 0, vz: -42, loud: t < 8 ? 1 : 0 })); expect(q.moods.has("bursts")).toBe(true); expect(q.moods.has("rests")).toBe(true); expect(q.late).toBeLessThan(0.42); expect(q.nose).toBeLessThan(1.2); expect(q.tail).toBeLessThan(1.2); });
  it("stand on the same back, to a hand's breadth, while it breathes; and it wakes for both", () => { const q = both(PATIENT + 8, (m) => { lieDown(m, { x: 60, z: 30, way: 1 }); }, () => ({ x: 60 - Math.sin(1) * 46, z: 30 + Math.cos(1) * 46, y: land(20, 50) + 9, above: 7, sort: "stands" })); expect(q.nose).toBeLessThan(0.08); expect(q.tail).toBeLessThan(0.08); expect(q.late).toBeLessThan(0.42); });
  it("agree on who thinks for it: whoever it is after, and the keeper if they are gone; and never two for long", () => {
    // Three games: each hears the others a tenth of a second late, and does what src/whales.ts does with their words.
    const ids = ["anna", "ben", "cleo"], games = ids.map((me) => ({ me, m: null as Mind | null, by: "", spoke: -Infinity, on: true })), mail: { at: number; from: string; said: number; what: unknown }[] = []; games[0].m = newMind(home, 7, 300, -400, 2); games[0].by = "anna"; let next = 0, both_ = 0, most = 0, off = 0; const thinks = new Map<string, number>();
    // Ben beats low first; then Cleo does, near it, and Ben is still; at last Cleo's line is cut.
    const heard = (t: number): Heard[] => ids.map((who, k) => ({ who, x: k * 160 - 40 * Math.max(0, t - 2), y: 60, z: 40 * k, vx: -40, vy: 0, vz: 0, above: 18, loud: k === 1 && t < 14 || k === 2 && t > 19 ? 1 : 0, quiet: 1, sort: "flies" as const, spared: !games[k].on }));
    for (let n = 0; n < 45 * 60; n++) {
      const t = n / 60; if (t > 30) games[2].on = false; if (t >= next) { next += 0.1; for (const g of games) if (g.on && g.m && g.by === g.me) mail.push({ at: t + 0.1, from: g.me, said: t, what: over(sayWhale(g.m)) }); }
      const here = mail.filter((q) => q.at <= t); mail.splice(0, mail.length, ...mail.filter((q) => q.at > t));
      for (const g of games) { if (!g.on) continue; for (const q of here) { const w = takeWhale(q.what)!; if (q.from === g.me || !heeds(g.m, w, q.from, g.by)) continue; g.m = hearWhale(g.m, w, t - q.said); g.by = q.from; g.spoke = t * 1000; } if (g.m && falls(g.m, g.by, g.me, g.me === "anna", t * 1000 - g.spoke)) { g.by = g.me; g.m.epoch++; } if (!g.m) continue; if (g.by === g.me) think(g.m, heard(t), w, 9, 1 / 60); move(g.m, w, 1 / 60); g.m.events.length = 0; }
      const now = games.filter((g) => g.on && g.by === g.me); if (now.length !== 1) { both_ += 1 / 60; most = Math.max(most, both_); } else { both_ = 0; thinks.set(now[0].me, (thinks.get(now[0].me) ?? 0) + 1 / 60); }
      if (t > 1 && games[0].m && games[1].m && games[0].m.mood === games[1].m.mood && games[0].m.mood !== "bursts") off = Math.max(off, Math.hypot(games[0].m.x - games[1].m.x, games[0].m.z - games[1].m.z));
    }
    expect(thinks.get("ben"), "while it is after Ben").toBeGreaterThan(5); expect(thinks.get("cleo"), "while it is after Cleo").toBeGreaterThan(3); expect(thinks.get("anna")).toBeGreaterThan(1); expect(most, "nobody, or two at once").toBeLessThan(2.6); expect(games[0].m!.epoch).toBeGreaterThan(1); expect(games[0].by).toBe(games[1].by); expect(off).toBeLessThan(25);
  });
  it("hear of it in the ordinary word, and believe only what can be", () => {
    const f = createFlight(SPECS.heron, { x: 5, y: 60, z: 7, heading: 1, speed: 40 }), hands = { x: 0, y: 0, beat: 0, fold: 0 }, m = newMind(home, 7, 300, -400, 2), told = sayWhale(m), word = { ...say("heron", null, f, hands, 1, 5), q: told, j: 1 }; expect(TALK).toBe(6);
    const got = take(over(word))!; expect(got.q).toEqual(told); expect(got.j).toBe(1); expect(take(over({ ...word, j: 2 }))!.j).toBe(2); expect(take(over({ ...word, j: 3 }))!.j).toBeUndefined(); expect(JSON.stringify(told).length).toBeLessThan(220);
    const leaps = over({ ...told, m: 3, l: [1, 2, 0.5, 20, 1, 1.6, -1] }) as Record<string, unknown>; expect(takeWhale(leaps)).toBeTruthy();
    // (A leap without its warning is none.)
    for (const bad of [null, 4, "whale", {}, { ...told, e: 0 }, { ...told, e: 1.5 }, { ...told, m: 99 }, { ...told, n: told.n.slice(1) }, { ...told, n: told.n.map(() => NaN) }, { ...told, n: told.n.map(() => 1e12) }, { ...told, h: [0, 0, 1, 2] }, { ...told, p: 5 }, { ...told, p: "x".repeat(99) }, { ...told, m: 3 }, { ...told, l: [1, 2, 0.5, 20, 1, 1.6, -1] }, { ...leaps, l: [1, 2, 0.5, 20, 1, 0.3, -1] }, { ...leaps, l: [1, 2, 0.5, 200, 1, 1.6, -1] }, { ...leaps, l: [1, 2, 0.5, 20, 0, 1.6, -1] }]) { expect(takeWhale(over(bad)), JSON.stringify(bad)?.slice(0, 80)).toBeNull(); const all = take(over({ ...word, q: bad })); expect(all).toBeTruthy(); expect(all!.q).toBeUndefined(); }
  });
});
