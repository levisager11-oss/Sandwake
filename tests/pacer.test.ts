import { describe, expect, it } from "vitest";
import { blamed, createPacer, leastOf, SCALES, stepFor, tooMuch } from "../src/render/pacer";

/**
 * Runs the pacer on a pretend device for `seconds`: `work(scale)` is the time drawing a frame
 * takes at a resolution scale, and the screen shows frames in whole refreshes of `hz`.
 */
function run(work: (scale: number) => number, seconds: number, hz = 60, pacer = createPacer()) {
  let t = 0, changes = 0, lowest = 0;
  const seen: number[] = [];
  while (t < seconds) {
    const frame = Math.max(1, Math.ceil(work(pacer.scale) * hz - 1e-6)) / hz;
    if (pacer.tick(frame)) { changes++; seen.push(pacer.at); }
    lowest = Math.max(lowest, pacer.at);
    t += frame;
  }
  return { pacer, changes, lowest, seen };
}
/** A device whose frame time goes with the number of pixels: `ms` at the full resolution. */
const fill = (ms: number, fixed = 2) => (scale: number) => (fixed + (ms - fixed) * scale * scale) / 1000;

describe("the resolution follows the device", () => {
  it("leaves a fast device at the full resolution", () => {
    const r = run(fill(9), 120);
    expect(r.pacer.at).toBe(0);
    expect(r.changes).toBe(0);
  });

  it("lowers the resolution until a slow device is smooth, and stays there", () => {
    // 30 ms at full resolution: 33 fps. At 0.72 it is under 16.7 ms: 60 fps.
    const r = run(fill(30), 60);
    expect(SCALES[r.pacer.at]).toBeLessThanOrEqual(0.72);
    expect(r.pacer.avg).toBeLessThan(1 / 55);
    // It tries the next step up now and then, finds it slow and comes back: rarely.
    const later = run(fill(30), 600, 60, r.pacer);
    expect(later.pacer.avg).toBeLessThan(1 / 50);
    expect(later.changes).toBeLessThanOrEqual(12);
  });

  it("sees a gain that one step hides behind the screen's refresh", () => {
    // 30 ms and 21 ms are both shown as 33 ms on a 60 Hz screen: the second step shows the gain.
    const r = run(fill(30), 14);
    expect(r.seen.slice(0, 2)).toEqual([1, 2]);
    expect(r.pacer.at).toBe(2);
  });

  it("gives the resolution back when a slow spell is over", () => {
    let heavy = true;
    const p = createPacer();
    run((s) => fill(heavy ? 30 : 9)(s), 30, 60, p);
    expect(p.at).toBeGreaterThan(0);
    heavy = false;
    run((s) => fill(heavy ? 30 : 9)(s), 120, 60, p);
    expect(p.at).toBe(0);
  });

  it("does not blur the picture where drawing is not what is slow", () => {
    // A screen that shows 30 frames a second (a phone saving power), or a slow processor.
    for (const work of [() => 0.008, () => 0.03]) {
      const r = run(work, 600, 30);
      expect(r.pacer.at).toBe(0);
      expect(r.pacer.spent).toBe(true);
      // Mostly at the full resolution: a few short trials in ten minutes.
      expect(r.changes).toBeLessThanOrEqual(16);
    }
  });

  it("stops at the floor it is given", () => {
    // A step may start from any scale above the floor (the caller clamps what it draws to it).
    const p = createPacer((at) => SCALES[at] > 0.8);
    run(fill(200), 60, 60, p);
    expect(p.at).toBe(2);
    expect(p.spent).toBe(true);
  });

  it("starts again from the full resolution and waits before judging", () => {
    const p = createPacer();
    run(fill(60), 30, 60, p);
    expect(p.at).toBeGreaterThan(1);
    p.restart(4);
    expect(p.at).toBe(0);
    let t = 0;
    while (t < 3.5) { expect(p.tick(1 / 20)).toBe(false); t += 1 / 20; }
  });

  it("is not fooled by single hitches on a fast phone", () => {
    // Loading, a new shader, a moved slider: 60 frames a second with a long frame every few seconds.
    for (const [every, long] of [[2.5, 0.25], [1.2, 0.12], [4, 0.6]]) {
      const pacer = createPacer();
      let t = 0, next = 1, lowest = 0;
      while (t < 90) {
        const frame = t > next ? long : 1 / 60;
        if (t > next) next += every;
        pacer.tick(frame);
        lowest = Math.max(lowest, pacer.at);
        t += frame;
      }
      expect(lowest).toBe(0);
    }
  });

  it("still sees a phone that is really too slow within a few seconds", () => {
    const r = run(fill(34), 12);
    expect(r.lowest).toBeGreaterThan(0);
  });

  /** A phone draws ahead: a card that needs a little too long shows most frames in time and drops one now and then. */
  function drawnAhead(work: (scale: number, t: number) => number, seconds: number, pacer = createPacer()) {
    let t = 0, ready = 0, shown = 0, late = 0, frames = 0;
    const from: number[] = [];
    while (t < seconds) {
      ready = Math.max(ready, t - 1 / 60) + work(pacer.scale, t);
      let next = shown + 1;
      while (next / 60 < ready - 1e-9) next++;
      const frame = (next - shown) / 60;
      shown = next; t += frame;
      if (t > seconds - 10) { frames++; if (frame > 0.02) late++; }
      if (pacer.tick(frame)) from.push(+t.toFixed(1));
    }
    return { pacer, late: late / frames, from };
  }

  it("sees a phone that has become hot and drops one picture in six", () => {
    // 12 ms when cool, 19 ms when hot: 52 a second, and yet the typical frame is a good one.
    const r = drawnAhead((s, t) => (2 + (t < 20 ? 10 : 17) * s * s) / 1000, 60);
    expect(r.from[0]).toBeGreaterThan(20); expect(r.from[0]).toBeLessThan(28);
    expect(r.pacer.at).toBe(1);
    expect(r.late).toBeLessThan(0.02);
    // It stays there: a try at more pixels now and then, and rarer each time.
    const on = drawnAhead((s) => (2 + 17 * s * s) / 1000, 600, r.pacer);
    expect(on.from.length).toBeLessThan(14);
  });

  it("leaves a phone alone that just makes it", () => {
    const r = drawnAhead((s) => (2 + 14.2 * s * s) / 1000, 300);
    expect(r.from.length).toBe(0);
  });

  it("does not take the saving of power for a slow card", () => {
    // 30 pictures a second whatever is drawn, by a card that took 9 ms for one behind the loading screen.
    const p = createPacer(() => true, (frame) => blamed(frame, 9));
    let blurred = 0, lower = 0;
    for (let t = 0; t < 600; t += 1 / 30) { p.tick(1 / 30); if (p.at > 0) blurred += 1 / 30; if (tooMuch(p)) lower++; }
    expect(blurred).toBeLessThan(20);
    expect(lower).toBe(0);
    // The same card, hot, is still found out. And one that nobody has measured is judged as before.
    expect(blamed(1 / 48, 9)).toBe(true); expect(blamed(1 / 30, 0)).toBe(true); expect(blamed(1 / 30, 1)).toBe(true);
  });

  it("never begins a lower level with more pixels than before", () => {
    for (const [now, full] of [[1.5, 2.5], [2.16, 2.5], [1.0, 2], [2.55, 2.5], [0.9, 1.5]]) {
      const step = stepFor(now, full);
      expect(full * SCALES[step]).toBeLessThanOrEqual(now * 1.01 + (step === SCALES.length - 1 ? 9 : 0));
      if (step > 0) expect(full * SCALES[step - 1]).toBeGreaterThan(now);
    }
  });

  it("comes down to a level it can hold without a detour", () => {
    // As in stage.ts: four levels, and a phone for which the highest was far too much.
    const full = [1.5, 2, 2.5, 3];
    let level = 3, worst = 0, before = Infinity;
    const p = createPacer(() => full[level] * p.scale > 0.8);
    for (let t = 0, shown = 0; t < 120;) {
      const pixels = (full[level] * p.scale) ** 2, frame = Math.max(1, Math.ceil((4 + level + pixels * 9) / 1000 * 60)) / 60;
      if (t > 10 && level < 3) worst = Math.max(worst, frame);
      p.tick(frame); t += frame; shown++;
      if (tooMuch(p) && level > 0) { const now = full[level] * p.scale; level--; p.restart(3, stepFor(now, full[level])); expect(full[level] * p.scale).toBeLessThanOrEqual(before); before = now; }
    }
    expect(worst).toBeLessThan(0.045);
  });
});

describe("a phone that has slowed down", () => {
  // As recorded on an iPhone 17: from second 37 on this share of the pictures came late, at each step of the resolution.
  const LATE = [0.2, 0.1, 0.08, 0, 0], TIRED = 37;
  const fly = (bold: boolean, seconds: number) => {
    const pacer = createPacer(() => true, () => true, bold);
    let t = 0, owed = 0, settled = 0, late = 0, changes = 0;
    while (t < seconds) {
      owed += t > TIRED ? LATE[pacer.at] : 0;
      const slow = owed >= 1; if (slow) { owed--; late++; settled = t; }
      const real = slow ? 2 / 60 : 1 / 60;
      if (pacer.tick(real)) changes++;
      t += real;
    }
    return { at: pacer.at, stutters: settled - TIRED, late, changes };
  };
  it("is smooth again within ten seconds, not half a minute", () => {
    const now = fly(true, 100), before = fly(false, 100);
    expect(now.stutters).toBeLessThan(10); expect(now.late).toBeLessThan(before.late * 0.6);
    expect(now.at).toBe(3); expect(now.changes).toBe(2);
  });
  it("leaves the resolution alone while the phone keeps up", () => { expect(fly(true, 36)).toMatchObject({ at: 0, changes: 0 }); });
  it("does not give its sharpness away for late frames that have nothing to do with it", () => {
    // Bursts of them, every quarter of a minute for some seconds, whatever is drawn.
    const pacer = createPacer(() => true, () => true, true); let t = 0, owed = 0, blurred = 0, changes = 0;
    while (t < 240) {
      owed += t > 15 && t % 15 < 5 ? 0.10 : 0; const late = owed >= 1; if (late) owed--;
      const real = late ? 2 / 60 : 1 / 60; if (pacer.tick(real)) changes++;
      t += real; if (pacer.at > 0) blurred += real;
    }
    expect(pacer.at).toBe(0); expect(blurred).toBeLessThan(40); expect(changes).toBeLessThan(7);
  });
  it("still comes down when the drawing is what is slow, also right after that", () => {
    const pacer = createPacer(() => true, () => true, true); let t = 0;
    while (t < 60) { const real = t < 15 ? 1 / 60 : [2 / 60, 2 / 60, 1.2 / 60, 1 / 60, 1 / 60][pacer.at]; pacer.tick(real); t += real; }
    expect(pacer.at).toBeGreaterThanOrEqual(2);
  });
});

describe("a level the player holds", () => {
  /** A computer that would need `ms` for a picture at `full` pixels to a CSS pixel, on a screen of 60 a second. */
  const fly = (p: ReturnType<typeof createPacer>, ms: number, seconds: number, full: number, least: number): number => {
    let coarsest = Infinity;
    for (let t = 0; t < seconds;) { const now = Math.max(Math.min(full, least), full * p.scale), frame = Math.max(1, Math.ceil((2 + (ms - 2) * (now / full) ** 2) * 0.06 - 1e-6)) / 60; p.tick(frame); t += frame; coarsest = Math.min(coarsest, now); }
    return coarsest;
  };
  it("gives way in sharpness on a screen with one pixel to a CSS pixel, down to six tenths, and gets it back", () => {
    const least = leastOf(1, false, true), p = createPacer(() => p.scale > least);
    expect(least).toBeCloseTo(0.6);
    // 34 ms with all pixels: twelve and a half with six tenths of them along each side.
    expect(fly(p, 34, 40, 1, least)).toBeLessThan(0.75); expect(p.avg).toBeLessThan(1 / 55);
    fly(p, 9, 200, 1, least); expect(p.scale).toBe(1);
    // However slow it is, it never gets coarser than that.
    expect(fly(p, 300, 60, 1, least)).toBeCloseTo(0.6); expect(p.scale).toBeGreaterThanOrEqual(0.6);
  });
  it("keeps one pixel at least where the screen has more, and a phone what it had", () => {
    expect(leastOf(2, false, true)).toBe(1); expect(leastOf(2.6, false, true)).toBe(1); expect(leastOf(1.25, false, true)).toBeCloseTo(0.75);
    expect(leastOf(0.8, false, true)).toBeCloseTo(0.6);
    for (const full of [1.5, 2.6, 3]) for (const held of [true, false]) expect(leastOf(full, true, held)).toBe(1.2);
  });
  it("is what gives way: where the game chooses, the level does, and the picture stays sharp", () => {
    const least = leastOf(1, false, false), p = createPacer(() => p.scale > least);
    expect(fly(p, 60, 60, 1, least)).toBe(1); expect(p.spent).toBe(true); expect(SCALES[p.at]).toBe(1);
  });
});
