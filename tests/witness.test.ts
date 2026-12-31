// When the camera looks on, and when it does not: never with the storm or raiders near, never while somebody holds the stick, and not again once they have turned away from it.
import { Euler, Quaternion, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import type { Course } from "../src/course";
import { createFlight } from "../src/flight/flight";
import { HERON } from "../src/flight/spec";
import type { Chase } from "../src/render/camera";
import { footprint } from "../src/render/craft";
import { landingBy, rescueAt } from "../src/run/rescue";
import { strandedAt, strandedStep, type Hull } from "../src/run/stranded";
import { basketBy } from "../src/run/welcome";
import { createWitness, type View } from "../src/witness";
import type { Scene } from "../src/render/onlooker";
import { height } from "../src/world/dunes";
import { havensNear } from "../src/world/havens";

const DT = 1 / 60, camp = rescueAt(5, 3, { x: 2579, z: -30152 }, { x: 4753, z: -37824 }, 1)!, ground = landingBy(camp)!;
function game(ahead = 1200) {
  const f = createFlight(HERON, { x: ground.x, z: ground.z, y: ground.top + HERON.stand, heading: 0.6, speed: 0 }); Object.assign(f, { onSand: true, rest: 2, above: 0 });
  const run = { end: null, storms: true, calm: 0, inside: 0, ahead }, course = { run, raid: null as { raiders: object[] } | null, world: { ground: height }, tables: [] }, controls = { x: 0, y: 0, beat: 0, fold: 0 }, sn = Math.sin(f.heading), cs = Math.cos(f.heading);
  const hull = (): Hull => ({ x: f.x, z: f.z, heading: f.heading, ...footprint("heron"), hip: { x: f.x - sn * 0.6, z: f.z + cs * 0.6 }, vx: 0, vz: 0, above: 0, stands: true }), s = strandedAt(camp, ground, { ground: height }); s.mood = "stands"; s.lit = 3;
  const w = createWitness({ course: course as unknown as Course, seen: () => f, solids: [], sun: () => ({ x: 0.6, y: 0.5, z: 0.6 }), input: { controls, source: "keys" } }), at = new Vector3(f.x - sn * 18, f.y + 5.5, f.z + cs * 18), look = new Quaternion().setFromEuler(new Euler(-0.2, -f.heading, 0, "YXZ")), v: View = { eye: new Vector3(), turn: new Quaternion(), fov: 62, width: 844, height: 390, inside: false, calm: false, free: true, dt: DT };
  return { f, course, controls, s, w, v, hull, /** So many seconds; gives back how far the camera has gone from its place at most, and at the end. */ plays(seconds: number, each?: (t: number) => void) {
    let most = 0, end = 0; for (let t = 0; t < seconds; t += DT) { each?.(t); strandedStep(s, hull(), f.y, { ground: height }, [], DT); s.w.steps.length = 0; v.eye.copy(at); v.turn.copy(look); w.films(v, { s, home: null, hull, seat: () => f.y + 0.5, figure: null }); end = v.eye.distanceTo(at); most = Math.max(most, end); } return { most, end };
  } };
}

describe("what the camera that looks on is told", () => {
  it("goes to whoever runs to one's aircraft, stays for the climb, and comes back when they sit; buttons step aside meanwhile", () => {
    const g = game(); let on = 0; expect(g.plays(4, () => { on += g.w.on ? 1 : 0; }).most).toBeGreaterThan(6); expect(on).toBeGreaterThan(200); expect(g.w.at).not.toBeNull();
    for (let k = 0; k < 40 && g.s.mood !== "rides"; k++) g.plays(1); expect(g.s.mood).toBe("rides"); expect(g.w.on).toBe(false); expect(g.plays(3.5).end).toBe(0);
  });
  it("waits until the hands are still, and is over for good as soon as they are not", () => {
    const g = game(); g.controls.y = 1; expect(g.plays(2).most).toBe(0); g.controls.y = 0; expect(g.plays(3).most).toBeGreaterThan(6);
    g.controls.beat = 1; expect(g.plays(1.5).end).toBe(0); g.controls.beat = 0; expect(g.plays(3).most).toBe(0); expect(g.w.on).toBe(false);
  });
  it("does not go with the storm or raiders near, nor when somebody else has the picture, and comes back when they come", () => {
    expect(game(300).plays(3).most).toBe(0); const r = game(); r.course.raid = { raiders: [{ done: false, mood: "comes", far: 900 }] }; expect(r.plays(3).most).toBe(0);
    r.course.raid.raiders = [{ done: true, mood: "circles", far: 1e9 }]; expect(r.plays(3).most).toBeGreaterThan(6); r.course.run.ahead = 200; expect(r.plays(3.2).end).toBe(0); const m = game(); m.v.free = false; expect(m.plays(3).most).toBe(0);
  });
  it("turns the head to them in the cabin, not farther than over the shoulder, and leaves the camera alone", () => {
    const g = game(); g.v.inside = true; expect(g.plays(2).most).toBe(0); const chase = { glanceX: 0, glanceY: 0, leans: 0, gentle: false, calm: false, look: 0, heading: g.f.heading } as Chase; g.w.glance(chase, true);
    const aside = Math.atan2(g.s.w.x - g.f.x, g.f.z - g.s.w.z) - g.f.heading, to = Math.atan2(Math.sin(aside), Math.cos(aside)); expect(chase.gentle).toBe(true); expect(Math.sign(chase.glanceX)).toBe(Math.sign(to)); expect(Math.abs(chase.glanceX * 1.9 - Math.max(-2.05, Math.min(2.05, to)))).toBeLessThan(0.05);
    chase.calm = true; g.w.glance(chase, true); expect(Math.abs(chase.glanceX * 1.9)).toBeLessThanOrEqual(0.5); g.controls.x = 1; g.plays(0.1); g.w.glance(chase, true); expect(chase.gentle).toBe(false);
  });
  it("shows something else of that kind at a haven, if there is nothing of theirs", () => {
    const g = game(), h = havensNear(0, 0, 20000)[0]; Object.assign(g.f, { x: h.x + 4, z: h.z - 3, y: h.table.top + g.f.spec.stand }); const y = g.f.y - g.f.spec.stand, b = g.hull(), by = basketBy(b, 1, 0.5), who = { x: by.atX, y, z: by.atZ }, q: Scene = { of: {}, act: "climbs", craft: { x: g.f.x, y, z: g.f.z, heading: g.f.heading, long: b.long, wide: b.wide, back: b.back, high: 2 }, side: 1, pivot: who, seat: { x: by.x, y: y + 1.4, z: by.z }, who, from: { ...who, x: who.x + 20 }, also: null };
    const films = (seconds: number): number => { let far = 0; for (let t = 0; t < seconds; t += DT) { g.v.eye.set(g.f.x, g.f.y + 5.5, g.f.z + 18); g.w.films(g.v, { s: null, home: null, hull: g.hull, seat: () => g.f.y + 0.5, figure: null, more: { q, h } }); far = Math.hypot(g.v.eye.x - who.x, g.v.eye.z - who.z); } return far; };
    expect(films(5)).toBeLessThan(8); expect(g.w.on).toBe(true); expect(g.w.at).not.toBeNull();
  });
});
