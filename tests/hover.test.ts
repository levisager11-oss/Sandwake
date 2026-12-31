// Whoever hangs in the air stays there, whatever hand holds it, wherever that is and however the wind blows; and is let down, goes over to what lies close by, and flies off only when that is what they want.
import { describe, expect, it } from "vitest";
import type { Vec3 } from "../src/core/types";
import { turnTo } from "../src/flight/guide";
import { KESTREL } from "../src/flight/spec";
import { createShip } from "../src/run/aboard";
import { height } from "../src/world/dunes";
import { havensNear } from "../src/world/havens";
import { nearestStone } from "../src/world/places";
import { islandsNear } from "../src/world/rocks";
import { HANDS, hovers, type Hand, type Sim } from "./hovering";

const HANGS = KESTREL.hangs!, X = 2600, Z = -32000, pace = (s: Sim): number => Math.hypot(s.f.vx, s.f.vz);
/** The strongest wind it holds out against, from one side, up and down with every gust. */
const from = (way: number, much = HANGS.wind) => (_x: number, _y: number, _z: number, t: number, o: Vec3): Vec3 => { const v = much * (0.9 + 0.1 * Math.sin(t * 2.1)); o.x = Math.sin(way) * v; o.z = -Math.cos(way) * v; o.y = 1.6 * Math.sin(t * 0.9); return o; };
/** One that hangs there, with that hand on it and nothing but the beat held; the ring stands `pitch` over the horizon. */
async function hung(hand: Hand, at: { x: number; z: number; y: number; heading?: number }, o: Parameters<typeof hovers>[2] = {}, pitch = 0.1): Promise<Sim> {
  const s = await hovers(hand, { heading: 0.3, speed: 4, ...at }, o); s.points(at.heading ?? 0.3, 0.8, 0.1); s.holds({ y: hand === "mouse" ? 0 : 1, beat: true }); s.go(0.8); s.holds({ beat: true }); s.go(0.7); s.points(at.heading ?? 0.3, pitch, 0.3); s.go(1.2); s.f.strain = 0; return s;
}
const sites = (): Record<string, { x: number; z: number; y: number; heading: number }> => {
  const h = havensNear(X, Z, 30000).find((q) => !q.table.timber)!, { x, z, top, r } = h.table, near = { d: 0, nx: 0, ny: 0, nz: 0, rock: null }, rock = islandsNear(X, Z, 9000).flatMap((is) => is.rocks).find((k) => k.kind === "cliff" && k.top - height(k.x, k.z) > 60)!; let far = 0; for (; far < 900; far++) if (nearestStone(rock.x + far, rock.top - 30, rock.z, near).d > 8) break;
  return { dune: { x: X, z: Z, y: height(X, Z) + KESTREL.stand + 14, heading: 0.3 }, low: { x: X + 300, z: Z + 80, y: height(X + 300, Z + 80) + KESTREL.stand + 2.5, heading: 2 }, table: { x: x + 0.3 * r, z, y: top + KESTREL.stand + 9, heading: 1 }, rim: { x: x + r + 1, z, y: top + KESTREL.stand + 6, heading: 4.7 }, rock: { x: rock.x + far, z: rock.z, y: rock.top - 30, heading: 4.7 } };
};
describe("hanging still", () => {
  const at = sites();
  for (const hand of HANDS) for (const [where, site] of Object.entries(at)) it(`${hand}, ${where}: with nothing but the beat it stands on the very spot, in the strongest wind from every side, though the hand trembles`, async () => {
    for (let k = 0; k < 8; k++) {
      const s = await hung(hand, site, { blows: from(k * Math.PI / 4) }), { f } = s, { x, y, z } = f; s.trembles = 5; let far = 0; s.go(5, null, () => { far = Math.max(far, Math.hypot(f.x - x, f.y - y, f.z - z)); });
      expect(f.crashed).toBe(false); expect(far, `${k * 45}°`).toBeLessThan(0.6); expect(f.hang).toBeGreaterThan(0.99); expect(s.harm).toBe(0); s.end();
    }
  });
});

describe("the mouse only turns it", () => {
  const at = sites();
  for (const [where, site] of Object.entries(at)) it(where + ": wherever one points that is not on the ground close by, it turns there and stays where it is, as long as the wings beat", async () => {
    for (const [n, pitch] of [0.7, 0.45, 0.26, 0.07, 0, -0.07, -0.16].entries()) for (const yaw of n % 2 ? [0.5, 3.1] : [1.6, -1.6]) {
      const s = await hung("mouse", site, { blows: from(yaw * 2) }), { f } = s, { x, y, z, heading } = f; s.trembles = 6; s.points(heading + yaw, pitch, 0.5); let far = 0; s.go(4, null, () => { far = Math.max(far, Math.hypot(f.x - x, f.y - y, f.z - z)); });
      const near = where === "low" || where === "rim" || where === "table" || pitch < -0.1; // (where the sand rises before one it may lie close by after all)
      expect(f.crashed).toBe(false); expect(f.leaps).toBe(false); expect(s.harm).toBe(0); if (!near || pitch > 0) expect(far, `${pitch}, ${yaw}`).toBeLessThan(0.7); expect(Math.abs(turnTo(f.heading, heading + yaw)), `${pitch}, ${yaw}`).toBeLessThan(0.08); s.end();
    }
  });
  it("a mouse that stands at the edge of the window turns it round and round, and carries it nowhere", async () => {
    for (const edge of [{ x: 1, y: 0 }, { x: -1, y: 0.3 }, { x: 0.2, y: 1 }, { x: 1, y: 1 }]) { const s = await hung("mouse", at.dune, { blows: from(1) }), { f } = s, { x, z } = f; s.edge(edge); let far = 0; s.go(9, null, () => { far = Math.max(far, Math.hypot(f.x - x, f.z - z)); }); expect(f.crashed).toBe(false); expect(far, JSON.stringify(edge)).toBeLessThan(0.7); expect(f.hang).toBeGreaterThan(0.95); s.end(); }
    // At the lower edge it comes to point at the ground close by: then it goes over there, slowly, and no farther.
    const s = await hung("mouse", at.dune), { f } = s, { x, z } = f; s.edge({ x: 0, y: -1 }); let fast = 0; s.go(9, null, () => { fast = Math.max(fast, pace(s)); }); expect(f.crashed).toBe(false); expect(Math.hypot(f.x - x, f.z - z)).toBeLessThan(34); expect(fast).toBeLessThan(3.6); s.end();
  });
});

/** Where the ring lies on the ground. */
function ringOn(s: Sim): { x: number; z: number } { const { aim } = s.input, e = s.chase; let d = 0; for (; d < 200 && e.y + Math.sin(aim.pitch) * d > s.run.world.ground(e.x + Math.sin(aim.yaw) * Math.cos(aim.pitch) * d, e.z - Math.cos(aim.yaw) * Math.cos(aim.pitch) * d); d += 0.2); return { x: e.x + Math.sin(aim.yaw) * Math.cos(aim.pitch) * d, z: e.z - Math.cos(aim.yaw) * Math.cos(aim.pitch) * d }; }
describe("a place on the ground close by", () => {
  const at = sites();
  for (const [where, site] of Object.entries(at)) it(where + ": it goes over there slowly, stands over it as long as the wings beat, and comes down on it when they rest", async () => {
    const told: string[] = [];
    for (const pitch of [-0.5, -0.7, -0.9, -1.1]) for (const yaw of [0, -2.4]) for (const beats of [true, false]) {
      const s = await hung("mouse", site, { blows: from(yaw + 1) }), { f } = s, from0 = { x: f.x, z: f.z }; s.trembles = 4; s.points(f.heading + yaw, pitch, 0.5); s.go(0.78); let fast = 0; const spot = ringOn(s); s.go(0.9); s.holds({ beat: beats }); const way = Math.hypot(spot.x - from0.x, spot.z - from0.z), ahead = (spot.x - from0.x) * Math.sin(f.heading) - (spot.z - from0.z) * Math.cos(f.heading);
      s.go(beats ? 11 : 25, () => f.onSand, () => { fast = Math.max(fast, pace(s)); f.strain = Math.min(f.strain, 0.5); }); const off = Math.hypot(f.x - spot.x, f.z - spot.z); told.push(`${pitch} ${yaw} ${beats}: ${way.toFixed(0)} m, went ${Math.hypot(f.x - from0.x, f.z - from0.z).toFixed(0)}, ${off.toFixed(1)} off, at most ${fast.toFixed(1)} m/s, touch ${s.hard.toFixed(1)}, harm ${s.harm.toFixed(2)}, scrapes ${s.scrapes}, down ${f.onSand}`);
      expect(f.crashed, told.at(-1)).toBe(false); expect(s.harm, told.at(-1)).toBe(0); expect(s.hard, told.at(-1)).toBeLessThan(2.5);
      // (Down the side of a rock it feels its way.)
      if (where !== "rock") { expect(fast, told.at(-1)).toBeLessThan(3.6); if (way < 24 && ahead > -1) expect(off, told.at(-1)).toBeLessThan(beats ? 2 : where === "low" ? 13 : 4); if (!beats) expect(f.onSand, told.at(-1)).toBe(true); } s.end();
    }
  });
});

describe("wings that rest", () => {
  it("let it down like a feather from any height, with every hand, on the spot over which it hung, and so do wings that have seized", async () => {
    for (const hand of HANDS) for (const high of [3, 9, 20, 45, 90, 160]) for (const tired of [false, true]) {
      const s = await hung(hand, { x: X, z: Z, y: height(X, Z) + KESTREL.stand + high }, { blows: from(high) }, 0.5), { f } = s, { x, z } = f; if (tired) f.strain = 1; else s.holds({}); const t = s.go(60, () => f.onSand), what = `${hand}, ${high} m${tired ? ", tired" : ""}: ${t.toFixed(1)} s, touch ${s.hard.toFixed(1)}`;
      expect(f.crashed, what).toBe(false); expect(f.onSand, what).toBe(true); expect(s.hard, what).toBeLessThan(2.6); expect(s.harm, what).toBe(0); expect(Math.hypot(f.x - x, f.z - z), what).toBeLessThan(1.5); if (!tired) expect(t, what).toBeLessThan(6 + high / 5.2); s.end();
    }
  });
  it("folded low down they only let it down faster; high up it throws itself down and flies", async () => {
    for (const hand of HANDS) for (const high of [4, 12, 25]) { const s = await hung(hand, { x: X, z: Z, y: height(X, Z) + KESTREL.stand + high }, {}, -1.2), { f } = s; s.holds({ fold: true }); const t = s.go(12, () => f.onSand); expect(f.crashed, `${hand}, ${high}`).toBe(false); expect(f.onSand, `${hand}, ${high}`).toBe(true); expect(s.harm).toBe(0); expect(t).toBeLessThan(10); s.end(); }
    for (const hand of HANDS) { const s = await hung(hand, { x: X, z: Z, y: height(X, Z) + 180 }), { f } = s; s.holds({ fold: true }); s.go(3); expect(f.hang).toBe(0); expect(f.speed).toBeGreaterThan(20); s.holds({}); s.go(2); expect(f.crashed).toBe(false); s.end(); }
  });
});

describe("off it flies", () => {
  it("with the mouse when one points far ahead and lets the wings rest, with every other hand when the stick is all the way down; from as low as eight metres, without touching the ground", async () => {
    for (const hand of HANDS) for (const high of [9, 15, 40, 120]) for (const beats of hand === "mouse" ? [false] : [true, false]) {
      const s = await hung(hand, { x: X, z: Z, y: height(X, Z) + KESTREL.stand + high, heading: 2.2 }, {}, 0.02), { f } = s, y = f.y; let low = 99; if (hand === "mouse") { s.holds({}); s.go(0.9); s.holds({ beat: true }); } else s.holds({ y: -1, beat: beats });
      const t = s.go(6, () => f.speed > (beats || hand === "mouse" ? 26 : 19) && f.hang < 0.05, () => { low = Math.min(low, f.above); }), what = `${hand}, ${high} m, ${beats}: ${t.toFixed(1)} s, least ${low.toFixed(1)} m, lost ${(y - f.y).toFixed(0)} m`; expect(f.crashed, what).toBe(false); expect(t, what).toBeLessThan(5); expect(low, what).toBeGreaterThan(1); expect(s.harm).toBe(0); s.end();
    }
  });
  it("and by nothing else: not while the wings beat, nor by a glance far ahead, nor by a tap on the stick", async () => {
    const s = await hung("mouse", { x: X, z: Z, y: height(X, Z) + 40 }), { f } = s; for (const pitch of [0, -0.4, -0.05, 0.3, 0.02]) { s.points(1, pitch, 0.2); s.go(2); expect(f.hang).toBeGreaterThan(0.95); } s.holds({}); s.go(0.2); s.holds({ beat: true }); s.go(2); expect(f.hang).toBeGreaterThan(0.95); s.end();
    for (const hand of ["keys", "touch", "pad"] as const) { const q = await hung(hand, { x: X, z: Z, y: height(X, Z) + 40 }), { x, z } = q.f; for (const y of [1, -1]) { q.holds({ y, beat: true }); q.go(0.12); q.holds({ beat: true }); q.go(2); } expect(q.f.hang).toBeGreaterThan(0.95); expect(Math.hypot(q.f.x - x, q.f.z - z), hand).toBeLessThan(4); q.end(); }
  });
});

describe("over the deck of a ship that flies", () => {
  it("it hangs there as over any table, turns, goes over to a place on it, and is let down; nothing of that harms it", async () => {
    const line = { seed: 5, x: 3000, z: -8000, way: 0.7 };
    for (const hand of HANDS) for (const [ahead, right] of [[0, 0], [7, -5], [-6, 6]]) for (const high of [3, 6]) {
      const ship = createShip(line, 100), at = ship.to(140), sn = Math.sin(at.way), cs = Math.cos(at.way), s = await hovers(hand, { x: at.x + sn * ahead + cs * right, z: at.z - cs * ahead + sn * right, y: at.y + KESTREL.stand + high, heading: at.way, speed: 0, t: 140 }, { ship }), { f } = s, o = { x: 0, y: 0, z: 0 }; Object.assign(f, { vx: at.vx, vy: at.vy, vz: at.vz });
      s.points(at.way, 0.8, 0.1); s.holds({ y: hand === "mouse" ? 0 : 1, beat: true }); s.go(0.8); s.holds({ beat: true }); s.go(0.7); s.points(at.way, 0.1, 0.3); s.go(1); ship.to(f.t); const { x, z } = { ...ship.into(f.x, f.y, f.z, o) }; s.trembles = 4; let far = 0; s.go(5, null, () => { ship.to(f.t); ship.into(f.x, f.y, f.z, o); far = Math.max(far, Math.hypot(o.x - x, o.z - z)); });
      const what = `${hand}, ${ahead}/${right}, ${high} m`; expect(f.crashed, what).toBe(false); expect(far, what).toBeLessThan(0.7); s.points(at.way + 0.6, -1.2, 0.4); s.go(1); s.holds({}); const t = s.go(20, () => f.onSand && f.rest > 0.4); ship.to(f.t); ship.into(f.x, f.y - f.spec.stand, f.z, o); expect(f.crashed, what).toBe(false); expect(f.onSand, `${what}, ${t}`).toBe(true); expect(Math.abs(o.y), what).toBeLessThan(0.05); expect(s.hard, what).toBeLessThan(3); expect(s.harm, what).toBe(0); s.end();
    }
  });
});

describe("whatever one does while it hangs", () => {
  for (const hand of HANDS) it(hand + ": hands that turn, drift, point and let go as they like never break it, over dunes, over a table and its rim, and beside a rock, however the wind blows", async () => {
    let seed = 77; const rnd = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647; let hangs = 0, all = 0;
    for (const site of Object.values(sites())) for (let k = 0; k < 6; k++) {
      const s = await hung(hand, site, { blows: from(rnd() * 6.28) }, 0.1), { f } = s; s.trembles = 5;
      // (Until they set off: from then on it is an aircraft like any other.)
      for (let n = 0; n < 14 && !(f.leaps && !f.onSand); n++) {
        const beat = rnd() > 0.3; s.points(f.heading + (rnd() * 2 - 1) * 2, beat ? rnd() * 1.7 - 1.1 : -0.3 - rnd() * 0.8, 0.1 + rnd() * 0.6); s.holds(hand === "mouse" || rnd() > 0.6 ? { beat } : { x: rnd() * 2 - 1, y: rnd() * 1.4 - 0.5, beat }); s.go(0.4 + rnd() * 2.5, () => f.leaps && !f.onSand, () => { all++; if (f.hang > 0.5) hangs++; });
        expect(f.crashed, `site ${k}, ${n}: ${JSON.stringify({ x: f.x, z: f.z, above: f.above })}`).toBe(false); expect(s.run.hull, `site ${k}, ${n}: ${JSON.stringify({ x: f.x, z: f.z, above: f.above, v: pace(s), leaps: f.leaps, hang: f.hang, hard: s.hard, harm: s.harm })}`).toBe(1); f.strain = Math.min(f.strain, 0.7);
      }
      s.end();
    }
    expect(hangs / all).toBeGreaterThan(0.6);
  });
});
