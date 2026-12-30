import { describe, expect, it } from "vitest";
import type { Controls, World } from "../src/core/types";
import { autopilot } from "../src/flight/autopilot";
import { createFlight, step, type Flight } from "../src/flight/flight";
import { help } from "../src/flight/landing";
import { touchRock, type Nearest, type Touch } from "../src/flight/solids";
import { CRAFTS, FULMAR, HERON, LAMMER, RAIDER, SHRIKE, SPECS, SWIFT, type Spec } from "../src/flight/spec";
import { newPose, poseWings } from "../src/flight/wings";
import { choices, fitted, firstWay, gap, haste, KIND, launch, newJourney, rough, take, toughness, plainWays, withLetters } from "../src/run/journey";
import { newRun, runStep, type Run } from "../src/run/run";
import { count, newScore } from "../src/run/score";
import { windAt } from "../src/world/air";
import { placeAt, STARTS } from "../src/world/day";
import { height } from "../src/world/dunes";
import { havensNear } from "../src/world/havens";
import { nearest, type Near } from "../src/world/rocks";
import { lead } from "../src/world/storm";

const calm: World = { ground: () => 0, wind: (_x, _y, _z, _t, o) => { o.x = o.y = o.z = 0; return o; } };
const real: World = { ground: height, wind: windAt };
const DT = 1 / 120;
const hands = (c: Partial<Controls> = {}): Controls => ({ x: 0, y: 0, beat: 0, fold: 0, ...c });
const up = (s: Spec, speed = 40, y = 900): Flight => createFlight(s, { x: 0, y, z: 0, heading: 0, speed });
/** Flies until something is true; gives back how long that took. */
function fly(f: Flight, seconds: number, c: Partial<Controls> | ((f: Flight) => Partial<Controls>) = {}, until?: (f: Flight) => boolean, world = calm): number {
  let t = 0;
  for (; t < seconds; t += DT) { step(f, hands(typeof c === "function" ? c(f) : c), world, DT); f.events.length = 0; if (until?.(f)) break; }
  return t;
}
const sink = (s: Spec): number => { const f = up(s); fly(f, 40); const y = f.y; fly(f, 20); return (y - f.y) / 20; };
/** Metres across a half turn at full stick. */
const turn = (s: Spec): { wide: number; time: number; lost: number } => { const f = up(s, 45), time = fly(f, 30, { x: 1, y: 0.3 }, (f) => f.heading > Math.PI); return { wide: Math.abs(f.x), time, lost: 45 - f.speed }; };

describe("three aircraft that are very different", () => {
  it("sink: the Lammer hardly at all, the Swift most", () => {
    expect(sink(LAMMER)).toBeLessThan(0.6 * sink(HERON));
    expect(sink(SWIFT)).toBeGreaterThan(1.1 * sink(HERON));
  });
  it("turn: the Swift on a wingtip and at the price of its speed, the Lammer only with room", () => {
    const [s, h, l] = [SWIFT, HERON, LAMMER].map(turn);
    expect(s.wide).toBeLessThan(0.7 * h.wide); expect(s.time).toBeLessThan(0.7 * h.time); expect(s.lost).toBeGreaterThan(14);
    expect(l.wide).toBeGreaterThan(1.7 * h.wide); expect(l.time).toBeLessThan(12);
  });
  it("lean: at once, soon, and slowly", () => {
    const lean = (s: Spec): number => fly(up(s, 45), 6, { x: 1 }, (f) => f.roll > 0.7);
    expect(lean(SWIFT)).toBeLessThan(0.4); expect(lean(SWIFT)).toBeGreaterThan(0.2); // (quick, and still no twitch)
    expect(lean(LAMMER)).toBeGreaterThan(1); expect(lean(LAMMER)).toBeLessThan(2);
  });
  it("tire and recover: the Swift both quickly, the Lammer quickly and slowly", () => {
    const tires = (s: Spec): number => fly(up(s), 60, { beat: 1 }, (f) => f.seized), rests = (s: Spec): number => { const f = up(s); f.strain = 0.8; return fly(f, 60, {}, (f) => f.strain < 0.2); };
    expect(tires(SWIFT)).toBeLessThan(9); expect(tires(LAMMER)).toBeLessThan(10); expect(tires(HERON)).toBeGreaterThan(12);
    expect(rests(SWIFT)).toBeLessThan(4); expect(rests(HERON)).toBeCloseTo(6, 0); expect(rests(LAMMER)).toBeGreaterThan(12);
  });
  it("beat: a flutter, a beat, a slow stroke", () => {
    const beats = (s: Spec): number => { const f = up(s); let n = 0; for (let i = 0; i < 600; i++) { step(f, hands({ beat: 1 }), calm, DT); n += f.events.filter((e) => e.type === "beat").length; f.events.length = 0; } return n / 5; };
    expect(beats(SWIFT)).toBeGreaterThan(3.5); expect(beats(LAMMER)).toBeLessThan(1.4);
  });
  it("dive: the Swift faster than all others, and high up again", () => {
    const dive = (s: Spec): [number, number] => { const f = up(s, 40, 1500); fly(f, 6, { fold: 1 }); const v = f.speed, y = f.y; let low = y, top = 0; fly(f, 14, { y: 0.7 }, (f) => { if (f.y < low) low = f.y; else top = Math.max(top, f.y); return false; }); return [v, top - low]; };
    const [s, h, l] = [SWIFT, HERON, LAMMER].map(dive);
    expect(s[0]).toBeGreaterThan(h[0] + 3); expect(l[0]).toBeLessThan(h[0] - 5);
    expect(s[1]).toBeGreaterThan(150);
  });
  it("rise in warm air: the Lammer catches more of it", () => {
    const rising: World = { ...calm, wind: (_x, _y, _z, _t, o) => { o.x = o.z = 0; o.y = 5; return o; } };
    const won = (s: Spec): number => { const f = up(s); fly(f, 20, {}, undefined, rising); return f.y - 900; };
    expect(won(LAMMER)).toBeGreaterThan(won(HERON) + 40);
    expect(won(SWIFT)).toBeLessThan(won(HERON));
  });
});

describe("the Shrike and those it is made for", () => {
  const lean = (s: Spec): number => fly(up(s, 45), 6, { x: 1 }, (f) => f.roll > 0.7);
  /** Metres a second it keeps up while it beats as long as it can and rests. */
  const pace = (s: Spec): number => { const f = up(s, 45); let rests = false; const x = f.z; fly(f, 60, (f) => { if (f.strain > 0.75) rests = true; else if (f.strain < 0.3) rests = false; return { beat: rests ? 0 : 1, y: -0.1 }; }); return (x - f.z) / 60; };
  it("is quick and strong, and restless: neither a Heron nor a Swift", () => {
    expect(lean(SHRIKE)).toBeLessThan(0.75 * lean(HERON)); expect(lean(SHRIKE)).toBeGreaterThan(lean(SWIFT));
    const h = turn(HERON), s = turn(SHRIKE), w = turn(SWIFT);
    // Round sooner than the Heron and still with more speed, though not on a wingtip like the Swift.
    expect(s.time).toBeLessThan(0.87 * h.time); expect(s.wide).toBeLessThan(0.92 * h.wide); expect(s.wide).toBeGreaterThan(1.3 * w.wide);
    expect(s.lost).toBeLessThan(h.lost); expect(s.lost).toBeLessThan(w.lost);
    // It lives by its beat: whoever lets the wings rest goes down.
    expect(sink(SHRIKE)).toBeGreaterThan(1.5 * sink(HERON));
    expect(pace(SHRIKE)).toBeGreaterThan(pace(HERON) + 3);
    expect(SHRIKE.darts).toBe(2); expect(SHRIKE.takes).toBe("half"); for (const c of [HERON, SWIFT, LAMMER]) expect(c.darts).toBe(0);
  });
  it("turns inside a raider, which is faster than the Heron and needs more room", () => {
    // Each at the pace it flies at, and beating.
    const wide = (s: Spec): number => { const f = up(s, pace(s)); fly(f, 30, { x: 1, y: 0.2, beat: 1 }, (f) => f.heading > Math.PI); return Math.abs(f.x); };
    expect(wide(RAIDER)).toBeGreaterThan(1.5 * wide(HERON)); expect(wide(SHRIKE)).toBeLessThan(0.7 * wide(RAIDER));
    expect(pace(RAIDER)).toBeGreaterThan(pace(HERON) + 5);
  });
});

describe("the Fulmar, which lives on the wind", () => {
  /** Metres forwards for each metre down, hands off, once it has found its own pace. */
  const glide = (s: Spec): { far: number; speed: number } => { const f = up(s, 40, 2000); fly(f, 60); const y = f.y, z = f.z; fly(f, 40); return { far: (z - f.z) / (y - f.y), speed: (z - f.z) / 40 }; };
  /** Seconds and metres for a half turn while it leans no more than this (radians). */
  const round = (s: Spec, lean: number): { time: number; lost: number } => { const f = up(s, glide(s).speed), y = f.y, time = fly(f, 90, () => ({ x: lean / s.maxBank }), (f) => f.heading > Math.PI); return { time, lost: y - f.y }; };
  it("glides about twice as far as the Heron, farther than the Lammer, and faster", () => {
    const [h, l, f] = [HERON, LAMMER, FULMAR].map(glide);
    expect(f.far / h.far).toBeGreaterThan(1.8); expect(f.far / h.far).toBeLessThan(2.3);
    expect(f.far).toBeGreaterThan(1.03 * l.far); expect(f.speed).toBeGreaterThan(l.speed + 5);
  });
  it("comes round sooner than the Lammer in a gentle bank, and needs more room than any when one pulls hard", () => {
    const [l, f] = [round(LAMMER, 0.3), round(FULMAR, 0.3)];
    expect(f.time).toBeLessThan(0.9 * l.time); expect(f.lost).toBeLessThan(1.1 * l.lost);
    for (const c of CRAFTS) if (c !== "fulmar") expect(turn(FULMAR).wide, c).toBeGreaterThan(turn(SPECS[c]).wide);
    // It leans later than any other, and never far.
    const lean = (s: Spec): number => fly(up(s, 45), 6, { x: 1 }, (f) => f.roll > 0.6);
    for (const c of CRAFTS) if (c !== "fulmar") { expect(lean(FULMAR), c).toBeGreaterThan(lean(SPECS[c])); expect(FULMAR.maxBank).toBeLessThan(SPECS[c].maxBank); }
  });
  it("leans no farther than its wingtips have room when it skims, and stands on a table with both wings clear of it", () => {
    for (const above of [0.5, 2, 4]) {
      const f = up(FULMAR, 46, FULMAR.stand + above);
      for (let i = 0; i < 4 * 120; i++) { f.y = FULMAR.stand + above; f.vy = 0; step(f, hands({ x: 1, y: 0.1 }), calm, DT); expect(0.5 * FULMAR.span * Math.sin(f.roll)).toBeLessThan(FULMAR.stand + above + 0.6); }
      expect(f.roll).toBeGreaterThan(0.18);
    }
    // Higher up it leans as it likes, and the others know nothing of this.
    const f = up(FULMAR); fly(f, 5, { x: 1 }); expect(f.roll).toBeCloseTo(FULMAR.maxBank, 1);
  });
  it("beats slowly and wins little by it: no other takes as long to gain height", () => {
    const gains = (s: Spec): number => { const f = up(s); let rests = false; fly(f, 90, (f) => { if (f.strain > 0.75) rests = true; else if (f.strain < 0.3) rests = false; return { beat: rests ? 0 : 1, y: 0.15 }; }); return f.y - 900; };
    const won = gains(FULMAR); expect(won).toBeGreaterThan(120);
    for (const c of CRAFTS) if (c !== "fulmar") expect(gains(SPECS[c]), c).toBeGreaterThanOrEqual(won);
  });
  it("is carried by rising air like no other", () => {
    const rising: World = { ...calm, wind: (_x, _y, _z, _t, o) => { o.x = o.z = 0; o.y = 3; return o; } }, won = (s: Spec): number => { const f = up(s); fly(f, 30, {}, undefined, rising); return f.y - 900; };
    for (const c of CRAFTS) if (c !== "fulmar") expect(won(FULMAR), c).toBeGreaterThan(won(SPECS[c]));
  });
  it("is light and frail, and carries nothing heavy", () => { expect(FULMAR.sturdy).toBeLessThan(HERON.sturdy); expect(FULMAR.crash).toBeLessThan(HERON.crash); expect(FULMAR.takes).toBe("light"); expect(FULMAR.darts).toBe(0); });
});

describe("the Swift's stall", () => {
  const fall = (c: (f: Flight) => Partial<Controls>): { roll: number; time: number; lost: number } => {
    const f = up(SWIFT, 38, 600); fly(f, 9, { y: 1 }, (f) => f.stalled > 0.45);
    let roll = 0; const y = f.y, time = fly(f, 12, c, (f) => { roll = Math.max(roll, Math.abs(f.roll)); return f.speed > 27 && f.stalled < 0.1 && Math.abs(f.roll) < 0.2; });
    return { roll, time, lost: y - f.y };
  };
  it("throws it over one wing, and can be caught", () => {
    const left = fall(() => ({ y: 1 })), caught = fall((f) => ({ y: -0.5, x: -0.8 * f.dropped }));
    expect(left.roll).toBeGreaterThan(0.8);
    expect(caught.roll).toBeLessThan(0.65);
    expect(caught.time).toBeLessThan(4.5); expect(caught.lost).toBeLessThan(60);
  });
  it("ends by itself when one lets go", () => { expect(fall(() => ({})).time).toBeLessThan(6); });
  it("does not happen to the others", () => {
    for (const s of [HERON, LAMMER]) { const f = up(s, 38, 600); fly(f, 9, { y: 1 }); expect(Math.abs(f.roll)).toBe(0); }
  });
});

describe("each of them", () => {
  it("never breaks, whatever the hands do", () => {
    const world: World = { ground: (x, z) => 20 * Math.sin(x / 60) * Math.cos(z / 45), wind: (x, _y, _z, t, o) => { o.x = 8 * Math.sin(t); o.y = 9 * Math.cos(x / 50); o.z = -6; return o; } };
    for (const s of [SWIFT, LAMMER, SHRIKE, FULMAR]) {
      const f = up(s, 38, 200), pose = newPose();
      let c = hands(), seed = 7;
      const rnd = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < 300 * 120; i++) {
        if (i % 40 === 0) c = { x: rnd() * 2 - 1, y: rnd() * 2 - 1, beat: rnd() > 0.5 ? 1 : 0, fold: rnd() > 0.75 ? 1 : 0 };
        step(f, c, world, DT); f.events.length = 0;
        if (i % 2) { poseWings(f, c, pose, 2 * DT); for (const w of [pose.left, pose.right]) for (const v of Object.values(w)) if (!(Math.abs(v) < 1.4)) throw new Error(s.name + ": wing at " + v); }
        if (f.crashed) { f.crashed = false; f.y = world.ground(f.x, f.z) + 80; f.vy = 0; }
        if (!Number.isFinite(f.x + f.y + f.z + f.vx + f.vy + f.vz + f.roll + f.pitch + f.heading + f.strain)) throw new Error(s.name + " broke at step " + i);
        if (Math.hypot(f.vx, f.vy, f.vz) > 200) throw new Error(s.name + " too fast at step " + i);
      }
    }
  });
  it("flies the same at 60 and at 120 steps a second", () => {
    const plan = (t: number): Partial<Controls> => t < 2 ? { beat: 1 } : t < 4 ? { x: 0.7 } : t < 6 ? { fold: 1 } : { y: 0.5, x: -0.4 };
    for (const s of [SWIFT, LAMMER, SHRIKE, FULMAR]) {
      const [a, b] = [1, 2].map((n) => { const f = up(s); for (let i = 0; i < 9 * 120 / n; i++) step(f, hands(plan(i * n * DT)), calm, n * DT); return f; });
      expect(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) / Math.hypot(a.x, a.z), s.name).toBeLessThan(0.05);
    }
  });
  it("lifts off from the sand and is flying before its wings give up", () => {
    for (const s of [SWIFT, LAMMER, SHRIKE, FULMAR]) {
      const f = createFlight(s, { x: 0, y: s.stand, z: 0, heading: 0, speed: 0 });
      fly(f, 1); expect(f.onSand).toBe(true);
      const t = fly(f, 12, { beat: 1, y: 0.1 }, (f) => f.speed > 30);
      expect(t, s.name).toBeLessThan(6); expect(f.strain, s.name).toBeLessThan(0.9); expect(f.y - s.stand, s.name).toBeGreaterThan(6);
    }
  });
  it("breaks as easily as it is built", () => {
    const wall: Nearest = (x, _y, _z, out) => { out.d = 60 - x; out.nx = -1; out.ny = out.nz = 0; out.rock = null; return out; };
    const blow = (s: Spec): number => {
      const f = createFlight(s, { x: 40, y: 300, z: 0, heading: 0.12, speed: 45 }), touch: Touch = { harm: 0, near: 0, side: 0 };
      let harm = 0;
      for (let i = 0; i < 4 * 120; i++) { step(f, hands(), calm, DT); touchRock(f, wall, touch); harm += touch.harm / s.sturdy; }
      expect(f.crashed, s.name).toBe(false);
      return harm;
    };
    expect(blow(SWIFT)).toBeGreaterThan(1.2 * blow(HERON)); expect(blow(LAMMER)).toBeLessThan(0.9 * blow(HERON));
    const hard = (s: Spec, down: number): boolean => { const f = createFlight(s, { x: 0, y: s.stand + 0.3, z: 0, heading: 0, speed: 30 }); f.vy = -down; fly(f, 1); return f.crashed; };
    expect(hard(SWIFT, 11)).toBe(true); expect(hard(HERON, 11)).toBe(false); expect(hard(LAMMER, 13)).toBe(false); expect(hard(SWIFT, 6)).toBe(false);
  });
  it("is daring by its wingtips, not by its middle", () => {
    const dare = (s: Spec, rock: number): number => { const f = up(s, 45), score = newScore(); f.above = 100; count(score, f, rock, 9999, 0, DT); return score.rock; };
    expect(dare(LAMMER, 25)).toBeCloseTo(dare(HERON, 19.5), 6); expect(dare(SWIFT, 18)).toBeCloseTo(dare(HERON, 20), 6);
  });
  it("flies by itself behind the title, low and round rocks", () => {
    let met = 0;
    for (const s of [SWIFT, LAMMER, SHRIKE, FULMAR]) for (const hour of STARTS) {
      const { x, z } = placeAt(hour), f = createFlight(s, { x, z, y: height(x, z) + s.stand + 38, heading: hour, speed: 40 }), c = hands();
      let high = 0;
      for (let i = 0; i < 90 * 120 && !f.crashed; i++) { step(f, autopilot(f, real, c, nearest), real, DT); f.events.length = 0; high = Math.max(high, f.above); const at: Near = { d: 0, nx: 0, ny: 0, nz: 0, rock: null }; if (i % 20 === 0 && nearest(f.x, f.y, f.z, at).d < 2) { met++; break; } }
      expect(f.crashed, s.name + " at " + hour).toBe(false); expect(high).toBeLessThan(260);
    }
    // (Sixteen flights of a minute and a half, without anybody saying where to.)
    expect(met).toBeLessThanOrEqual(1);
  }, 240000);
});

/** Someone who has flown each for a while: goes round rock in time, rests the wings, comes in on a slope. */
function careful(s: Spec) {
  const at: Near = { d: 0, nx: 0, ny: 0, nz: 0, rock: null }, clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v)), wide = Math.max(0, (s.span - 15) / 2), k = wide ? 1.7 : 1;
  let turn = 0, resting = false, side = 0, until = 0;
  return (f: Flight, run: Run): Controls => {
    const dx = run.goal.x - f.x, dz = run.goal.z - f.z, far = Math.hypot(dx, dz), sn = Math.sin(f.heading), cs = Math.cos(f.heading);
    let to = Math.atan2(dx, -dz), seen = false;
    for (const l of [60, 130, 220, 320, 430]) if (far > l * k * 0.8 && nearest(f.x + sn * l * k, f.y, f.z - cs * l * k, at).d < 28 + 2 * wide) { seen = true; side ||= at.nx * cs + at.nz * sn >= 0 ? 1 : -1; until = f.t + 0.9; to = f.heading + 0.9 * side; break; }
    // Along a wall that stands before the goal: beside it, not into it.
    if (!seen && far > 200 && nearest(f.x, f.y, f.z, at).d < 60 + 1.5 * wide) {
      const l = Math.hypot(at.nx, at.nz) || 1, nx = at.nx / l, nz = at.nz / l, into = (dx * nx + dz * nz) / far;
      if (into < 0.1) { to = Math.atan2(dx / far + (0.3 - into) * nx, -(dz / far + (0.3 - into) * nz)); seen = true; }
    }
    if (!seen && side) { if (f.t > until) side = 0; else to = f.heading + 0.25 * side; }
    const off = Math.atan2(Math.sin(to - f.heading), Math.cos(to - f.heading));
    turn += (clamp(off * 1.6 - (wide ? 1.2 * f.headingRate : 0), -1, 1) - turn) * 0.0125;
    if (f.strain > 0.75) resting = true; else if (f.strain < 0.3) resting = false;
    const cruise = far > 600 * Math.sqrt(k), over = cruise ? f.above : f.y - run.goal.top, want = cruise ? 55 + 2.2 * wide : (far - 45) * 0.1, low = over < want, high = clamp((over - want - 12 * k) / 90, 0, 1);
    return { x: turn, y: low ? 0.25 : f.onSand ? 0 : -0.12 - 0.4 * high, beat: !resting && low ? 1 : 0, fold: 0 };
  };
}
describe("a first leg", () => {
  it("is won in every aircraft from all eight places, whole and softly", () => {
    for (const c of CRAFTS) {
      const s = SPECS[c], told: string[] = []; let won = 0, hull = 0;
      for (const hour of STARTS) {
        const { x, z } = placeAt(hour), way = firstWay(x, z, hour * 0.9)!, a = Math.atan2(way.to.x - x, -(way.to.z - z)), f = createFlight(s, { x, z, y: height(x, z) + 40, heading: a, speed: 40 }), run = newRun(f, a, 1, undefined, null, 1, way.to.table), pilot = careful(s);
        for (let i = 0; i < 420 * 120 && !run.end; i++) { runStep(run, f, pilot(f, run), DT); f.events.length = 0; }
        told.push(`${hour}: ${run.end} ${run.time.toFixed(0)} s, hull ${run.hull.toFixed(2)}, touch ${run.touch.toFixed(1)}, left ${run.left.toFixed(0)}`);
        if (run.end === "landed") { won++; hull += run.hull; }
      }
      if (won < 7) console.log(s.name + "\n" + told.join("\n"));
      expect(won, s.name).toBeGreaterThanOrEqual(7);
      expect(hull / won, s.name).toBeGreaterThan(0.85);
    }
  }, 240000);
  it("ends on the table also for one who comes in too fast or a little beside it", () => {
    for (const s of [SWIFT, LAMMER, SHRIKE, FULMAR]) for (const [aside, high, speed] of [[0, 40, 55], [60, 30, 40], [-60, 55, 45], [0, 15, 38]]) {
      const place = { x: 0, z: 0, top: 44, r: 34 }, world: World = { ground: (x, z) => Math.hypot(x, z) < 34 ? 44 : 18, wind: calm.wind }, f = createFlight(s, { x: aside, y: 44 + high, z: 420, heading: 0, speed });
      let t = 0;
      for (; t < 40 && f.rest < 0.4 && !f.crashed; t += DT) {
        const far = Math.hypot(f.x, f.z), off = Math.atan2(-f.x, f.z) - f.heading, over = f.y - 44 - s.stand, c = hands({ x: Math.max(-1, Math.min(1, 1.4 * Math.atan2(Math.sin(off), Math.cos(off)))), y: over < far * 0.1 ? 0.25 : -0.2, beat: over < far * 0.08 && !f.onSand && !f.seized ? 1 : 0 });
        help(f, place, c, DT); step(f, c, world, DT); f.events.length = 0;
      }
      expect(f.crashed, `${s.name} ${aside} ${high} ${speed}`).toBe(false);
      expect(f.y - s.stand, `${s.name} ${aside} ${high} ${speed}`).toBeCloseTo(44, 0);
    }
  });
});

describe("a whole journey", () => {
  it("goes on over several havens, always before the storm", () => {
    for (const s of [SWIFT, LAMMER, SHRIKE, FULMAR]) {
      const reached: number[] = [];
      for (let k = 0; k < 3; k++) {
        const { x, z } = placeAt(STARTS[k * 2]), j = newJourney(k + 5); let way = withLetters(firstWay(x, z, k * 1.6)!), a = Math.atan2(way.to.x - x, -(way.to.z - z));
        const f = createFlight(s, { x, z, y: height(x, z) + 50, heading: a, speed: 40 });
        let run = newRun(f, a, 1, undefined, null, 1, way.to.table);
        for (;;) {
          const pilot = careful(s);
          for (let i = 0; i < 600 * 120 && !run.end; i++) { runStep(run, f, pilot(f, run), DT); f.events.length = 0; }
          if (run.end !== "landed") break;
          const won = lead(run.storm, f.x, f.z);
          j.at = way.to; j.legs++; j.hull = Math.min(1, run.hull + 0.25);
          if (j.legs >= 4) break;
          const offers = choices(j); take(j, offers.find((o) => o.type === "repair") ?? offers[0]);
          const list = plainWays(j, f.x, f.z, run.storm.heading, s.takes); way = list[(k + j.legs) % list.length]; j.cargo = way.cargo;
          a = Math.atan2(way.to.x - f.x, -(way.to.z - f.z)); f.spec = fitted(s, j); f.heading = launch(f.x, f.y, f.z, a);
          run = newRun(f, a, j.legs + 1, gap(j.legs, won), run.goal, j.hull, way.to.table, { tough: toughness(j), dare: 1, surf: 1, rough: rough(j.legs), haste: haste(j.legs) });
        }
        reached.push(j.legs);
      }
      const mean = reached.reduce((p, q) => p + q, 0) / reached.length;
      expect(mean, `${s.name}: ${reached.join(" ")}`).toBeGreaterThanOrEqual(2.5);
    }
  }, 240000);
});

describe("what they carry", () => {
  it("is light in the Swift, and heavy and well paid in the Lammer", () => {
    const heavy = { count: 0, worth: 0 }, plain = { count: 0, worth: 0 };
    for (const at of havensNear(0, 0, 30000).slice(0, 8)) for (const h of [0, 1.6, 3.1, 4.7]) {
      const j = newJourney(3, at), of = (t: Spec["takes"]) => plainWays(j, at.x, at.z, h, t);
      const s = of("light"); expect(s.length).toBeGreaterThanOrEqual(2);
      for (const w of s) expect(w.cargo.kind).toBe("light");
      expect(of("light").map((w) => w.cargo.what)).toEqual(s.map((w) => w.cargo.what));
      for (const [t, sum] of [["all", plain], ["heavy", heavy]] as const) for (const w of of(t)) if (w.cargo.kind === "heavy") { sum.count++; sum.worth += w.cargo.worth / w.far; }
    }
    expect(heavy.count).toBeGreaterThan(plain.count);
    expect(heavy.worth / heavy.count).toBeGreaterThan(1.25 * plain.worth / plain.count);
    expect(KIND.water).toBe("heavy");
  }, 240000);
  it("troubles the Heron and not the Lammer", () => {
    const j = newJourney(1); j.cargo = { what: "ore", kind: "heavy", worth: 100, state: 1 };
    expect(fitted(HERON, j).power).toBeLessThan(HERON.power);
    expect(fitted(LAMMER, j)).toEqual(LAMMER);
  });
});
