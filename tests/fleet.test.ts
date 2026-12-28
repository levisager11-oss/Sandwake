// Friends on the last sea: each in a boat of their own, that goes as it is told and never jumps, lies where its seat says, and is not rowed through.
import { describe, expect, it } from "vitest";
import { BERTHS, seaCaveSolid } from "../src/inside/sea/cave";
import { MINE } from "../src/inside/sea/boats";
import { landing, moor, newFerry, pushOff, reaches, row, under, type Ferry } from "../src/inside/sea/ferry";
import { BOARDS, clear, createFleet, gripAt, outOf, sayBoat, THWART, type Rower } from "../src/inside/sea/others";
import { LAKE, roomFor } from "../src/inside/sea/plan";
import { sayWithin, takeWithin, type Rowed } from "../src/net/within";
import { createStroller, sayAfoot, type OnFoot } from "../src/net/stroller";
import { newOne, step, type PilotPose } from "../src/render/pilot";
import { EACH, FINGERS, HAND, HEAD } from "../src/render/pilot/form";

const quiet = (): void => {}, DT = 1 / 60;
describe("where the boats lie", () => {
  it("there is one for each seat, in shallow water, free of each other, and one can push it off and row it out", () => {
    expect(BERTHS).toHaveLength(4);
    BERTHS.forEach((b, n) => {
      const f = newFerry(0, 0, 0); moor(f, n); expect(f).toMatchObject({ x: b.x, z: b.z, yaw: b.turn }); expect(under(f)).toBeGreaterThan(0.14); expect(under(f)).toBeLessThan(0.24); expect(roomFor(b.x, b.z)).toBeGreaterThan(2.3);
      for (const [m, o] of BERTHS.entries()) if (m !== n) expect(Math.hypot(o.x - b.x, o.z - b.z)).toBeGreaterThan(MINE.wide + 0.9);
      // Somebody on the sand beside its stern can reach it.
      const p = { x: b.x, z: b.z + MINE.long / 2 + 0.6 }; seaCaveSolid(p, 0); expect(reaches(f, p.x, p.z), "berth " + n).toBe(true); expect(landing(f)).not.toBeNull();
      pushOff(f); for (let i = 0; i < 60 * 40; i++) row(f, { x: 0, y: 1 }, DT, quiet); expect(f.z).toBeLessThan(b.z - 25);
    });
  });
  it("whoever has no place in a group has the first one", () => { const f = newFerry(3, 3, 3); moor(f); expect(f.x).toBe(BERTHS[0].x); moor(f, 9); expect(f.x).toBe(BERTHS[0].x); });
});
describe("a friend's boat", () => {
  /** Two games: in the one somebody rows, in the other one sees them, over a line that is late and loses every seventh word. */
  function both(seconds: number, push: (t: number) => { x: number; y: number }, each: (mine: Ferry, seen: Ferry, t: number) => void): { ins: number; heard: number; mine: Ferry; seen: Ferry } {
    const mine = newFerry(0, 0, 0); moor(mine, 1); pushOff(mine); const s = createStroller(), fleet = createFleet(); let ins = 0, heard = 0, told: Rowed | undefined; const line: { at: number; foot: OnFoot; boat: Rowed }[] = [], late = 90;
    for (let i = 0; i < seconds * 60; i++) {
      const t = i / 60, now = 1000 + t * 1000; row(mine, push(t), DT, (what) => { if (what === "in") ins++; });
      if (i % 6 === 0 && i % 42 !== 0) line.push({ at: now + late + 25 * Math.sin(i), foot: sayAfoot({ x: mine.x, y: -3, z: mine.z, vx: Math.sin(mine.yaw) * mine.speed, vz: -Math.cos(mine.yaw) * mine.speed, yaw: mine.yaw, pitch: 0, gait: 0, slide: 0 } as never, "sit", 1), boat: takeWithin(JSON.parse(JSON.stringify(sayWithin({ at: "sea", boat: sayBoat(mine) }))))!.boat! });
      while (line.length && line[0].at <= now) { const w = line.shift()!; s.hear(w.foot, late, now); told = w.boat; } s.step(now, null);
      const here: Rower[] = told && s.there ? [{ colour: 1, x: s.x, z: s.z, deed: s.deed, told: { boat: told } }] : []; fleet.step(here, DT, (_b, what) => { if (what === "in") heard++; }); const seen = fleet.boats[1]; if (seen) each(mine, seen, t);
    } return { ins, heard, mine, seen: fleet.boats[1]! };
  }
  it("goes where theirs goes, without a jump, stroke for stroke", () => {
    let was: Ferry | null = null, most = 0, spin = 0, off = 0, back = 0; const { ins, heard } = both(40, (t) => ({ x: Math.sin(t * 0.3) * 0.5, y: t < 30 ? 1 : 0 }), (mine, seen, t) => { if (was && t > 2) { most = Math.max(most, Math.hypot(seen.x - was.x, seen.z - was.z)); spin = Math.max(spin, Math.abs(seen.yaw - was.yaw)); const d = seen.stroke - was.stroke; if (d < 0 && d > -0.5) back++; off = Math.max(off, Math.hypot(seen.x - mine.x, seen.z - mine.z)); } was = { ...seen, oars: [...seen.oars] }; });
    expect(most * 60).toBeLessThan(3.4); expect(spin * 60).toBeLessThan(1.2); expect(back).toBe(0); expect(off).toBeLessThan(1.5); expect(Math.abs(ins - heard)).toBeLessThanOrEqual(4); expect(ins).toBeGreaterThan(15);
  });
  it("lies at its place until they get in, stays where they got out, and is gone with them", () => {
    const fleet = createFleet(), at = { colour: 2, x: 0, z: -30, deed: "none", told: {} }; fleet.step([at], DT, quiet); expect(fleet.boats[2]).toMatchObject({ x: BERTHS[2].x, z: BERTHS[2].z, on: false }); expect(fleet.boats[1]).toBeNull();
    // (That they sit in it is known before one sees them get in: until then it does not move.)
    fleet.step([{ ...at, told: { boat: [0, 1, 0, 1, 1] } }], DT, quiet); expect(fleet.boats[2]).toMatchObject({ x: BERTHS[2].x, on: false });
    fleet.step([{ ...at, x: 4, z: -80, deed: "sit", told: { boat: [0, 1, 0, 1, 1] } }], DT, quiet); expect(fleet.boats[2]).toMatchObject({ x: 4, z: -80, on: true });
    // (And that they are out of it again: until one sees that, they sit in it.)
    fleet.step([{ ...at, x: 4, z: -81, deed: "sit" }], DT, quiet); expect(fleet.boats[2]).toMatchObject({ z: -81, on: true });
    fleet.step([{ ...at, x: 1, z: -70 }], DT, quiet); expect(fleet.boats[2]).toMatchObject({ x: 4, z: -81, on: false }); fleet.step([], DT, quiet); expect(fleet.boats[2]).toBeNull();
  });
  it("is not rowed through, and nobody is caught between two", () => {
    const f = newFerry(0, -90, 0), o = newFerry(0.4, -100, Math.PI / 2); f.on = true; let least = 9; for (let i = 0; i < 60 * 30; i++) { row(f, { x: 0, y: 1 }, DT, quiet); const x0 = f.x, z0 = f.z; clear(f, [o, null], DT); expect(Math.hypot(f.x - x0, f.z - z0)).toBeLessThan(0.03); for (const a of [-2, 0, 2]) for (const b of [-2, 0, 2]) least = Math.min(least, Math.hypot(f.x + Math.sin(f.yaw) * a - o.x - b, f.z - Math.cos(f.yaw) * a - o.z)); } expect(least).toBeGreaterThan(0.55);
    const g = newFerry(0, -90, 0); clear(g, [newFerry(0, -90, 0)], DT); expect(g.x).toBe(0); // (nobody sits in it: it lies)
  });
});
describe("whoever rows", () => {
  it("sits on the thwart, feet on the boards, a fist at each oar all through a stroke, and never jerks", () => {
    const f = newFerry(5, -90, 0.7); f.on = true; f.aboard = 1; const o = newOne(1), at = (j: number): [number, number, number] => { const s = o.bones.spots, T = o.turn, x = s[j * 3], y = s[j * 3 + 1], z = s[j * 3 + 2]; return [o.x + T[0] * x + T[3] * y + T[6] * z, o.y + T[1] * x + T[4] * y + T[7] * z, o.z + T[2] * x + T[5] * y + T[8] * z]; }, far = (a: readonly number[], b: readonly number[]): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); let worst = 0, last: number[] | null = null, jerk = 0, low = 9;
    for (let i = 0; i < 60 * 14; i++) {
      row(f, { x: i > 480 ? 1 : 0, y: i > 480 ? 0 : 1 }, DT, quiet); const [x, y, z] = outOf(f, THWART), r = outOf(f, gripAt(f, 1)), l = outOf(f, gripAt(f, 0)), p: PilotPose = { x, y, z, yaw: f.yaw, pitch: 0, pace: 0, gait: 0, slide: 0, wind: { x: 0, z: 0 }, deed: "sit", done: 1, faces: f.yaw, seat: THWART[1] - BOARDS, up: f.pitch, roll: -f.roll, at: { x: r[0], y: r[1], z: r[2] }, also: { x: l[0], y: l[1], z: l[2] } }; step(o, p, 0, () => y - THWART[1] + BOARDS, DT, true);
      if (i < 120) continue; const mid = (e: number): number[] => { const a = at(HAND + e), b = at(FINGERS + e); return a.map((v, k) => (v + b[k]) / 2); }; worst = Math.max(worst, far(mid(0), r), far(mid(EACH), l)); const head = at(HEAD); low = Math.min(low, head[1]); const h = [head[0] - f.x, head[1], head[2] - f.z]; if (last) jerk = Math.max(jerk, far(h, last)); last = h;
    }
    expect(worst).toBeLessThan(0.10); expect(jerk).toBeLessThan(0.03); expect(low).toBeGreaterThan(LAKE.water + 0.75);
  });
});
