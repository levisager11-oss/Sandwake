import { describe, expect, it } from "vitest";
import { createClock } from "../src/net/clock";
import { rand2 } from "../src/world/noise";

/** Two devices that talk ten times a second. `apart`: how much their clocks differ. */
function talk(apart: (t: number) => number, seconds: number, delay = (n: number): number => 40 + 120 * rand2(n, 1, 5)) {
  const a = createClock(), b = createClock(), post: { at: number; to: "a" | "b"; said: number; echo?: [number, number] }[] = [], theirs = (t: number): number => t + apart(t);
  let heardA: [number, number] | null = null, heardB: [number, number] | null = null; const wrong: { t: number; ms: number }[] = [];
  for (let t = 0, n = 0; t < seconds * 1000; t += 5) {
    if (t % 100 === 0) { n++;
      post.push({ at: t + delay(n * 2), to: "b", said: t, echo: heardA ? [heardA[0], t - heardA[1]] : undefined }); // a says, by its own clock (t)
      post.push({ at: t + delay(n * 2 + 1), to: "a", said: theirs(t), echo: heardB ? [heardB[0], theirs(t) - heardB[1]] : undefined });
    }
    for (const p of post.filter((q) => q.at <= t)) {
      post.splice(post.indexOf(p), 1);
      if (p.to === "a") { a.heard(p.said, p.echo, t); heardA = [p.said, t]; wrong.push({ t, ms: a.ago(p.said, t) - (t - (p.said - apart(p.at))) }); }
      else { b.heard(p.said, p.echo, theirs(t)); heardB = [p.said, theirs(t)]; }
    }
  }
  return { a, b, wrong };
}

describe("one clock for all", () => {
  it("knows how old a word is, though the clocks are hours apart", () => {
    const { a, wrong } = talk(() => 5 * 3600e3, 12), late = wrong.filter((w) => w.t > 1500).map((w) => Math.abs(w.ms));
    expect(Math.max(...late)).toBeLessThan(40); expect(late.reduce((s, v) => s + v, 0) / late.length).toBeLessThan(18);
    expect(a.loop).toBeGreaterThan(80); expect(a.loop).toBeLessThan(200);
  });
  it("before anything has come back it counts from the quickest word", () => {
    const c = createClock(); c.heard(1000, undefined, 50100); c.heard(1100, undefined, 50170); c.heard(1200, undefined, 50330);
    expect(c.ago(1200, 50330)).toBeCloseTo(60, 5); expect(c.ago(1100, 50170)).toBeCloseTo(0, 5);
  });
  it("is right again soon after a clock has jumped", () => {
    const { wrong } = talk((t) => t < 6000 ? 200 : 60200, 12);
    expect(Math.max(...wrong.filter((w) => w.t > 8200).map((w) => Math.abs(w.ms)))).toBeLessThan(45);
  });
  it("never says that something comes from the future", () => { const { a, wrong } = talk(() => -4000, 5); expect(wrong.length).toBeGreaterThan(20); expect(a.ago(1e12, 0)).toBe(0); });
});
