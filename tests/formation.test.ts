import { Group, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import type { World } from "../src/core/types";
import type { CraftModel, Hangar } from "../src/craft";
import { createFlight } from "../src/flight/flight";
import { SPECS, type Craft } from "../src/flight/spec";
import { newPose } from "../src/flight/wings";
import { createFormation, type Flown } from "../src/formation";
import { windAt } from "../src/world/air";
import { height } from "../src/world/dunes";

const world: World = { ground: height, wind: windAt };
/** The title without a picture: models that only know where they are. */
function setting(built: Craft[]) {
  const model = (): CraftModel => ({ group: new Group(), tips: { left: new Vector3(), right: new Vector3() }, update() {}, dispose() {}, shade() {}, cargo() {}, inside(): void {}, setLevel() {}, textures: [], *sail() {}, sores: [], harm() {}, sore() {}, hitch() {}, vacant() {}, gale() {}, underfoot() {}, foot() {} });
  const models = new Map(built.map((c) => [c, model()])), asked: (Craft | undefined)[] = [];
  const hangar: Hangar = { get: (c) => models.get(c) ?? null, build: (c) => models.get(c) ?? models.set(c, model()).get(c)!, fetch: () => true, fill: (c) => { asked.push(c); }, keep() {}, rig() {}, setLevel() {}, busy: false, took: { swift: 0, heron: 0, lammer: 0, shrike: 0, fulmar: 0, kestrel: 0 } };
  const f = createFlight(SPECS.heron, { x: 2579, z: -30152, y: height(2579, -30152) + 45, heading: 0.4, speed: 40 });
  let now: Flown = { kind: "heron", body: hangar.build("heron"), f, last: { ...f }, pose: newPose(), hands: { x: 0, y: 0, beat: 0, fold: 0 } };
  now.body.group.visible = true;
  const formation = createFormation({ hangar, now: () => now, view: () => 0.1, take(next) { now = next; } });
  /** Where the title looks. */
  const eye = (): Vector3 => new Vector3(now.f.x, now.f.y, now.f.z).add(formation.off);
  const pass = (seconds: number): number => {
    let most = 0;
    for (let i = 0; i < seconds * 60; i++) { const before = eye(); for (const s of [now.f]) { s.x += s.vx / 60; s.y += s.vy / 60; s.z += s.vz / 60; } formation.step(world, 1 / 60); formation.glide(1 / 60, 0.1, 324); most = Math.max(most, eye().distanceTo(before)); }
    return most;
  };
  return { formation, models, asked, hangar, eye, pass, get now() { return now; } };
}

describe("from one aircraft to the next on the title", () => {
  it("the next one flies beside it, as fast, and the view glides over without a jump", () => {
    const s = setting(["swift", "heron", "lammer"]), old = s.now.f, before = s.eye();
    s.formation.choose("lammer");
    expect(s.now.kind).toBe("lammer"); expect(s.now.f.spec.name).toBe("Lammer");
    expect(s.eye().distanceTo(before)).toBeLessThan(1e-6);
    expect(Math.hypot(s.now.f.x - old.x, s.now.f.z - old.z)).toBeGreaterThan(35);
    expect(s.now.f.vx).toBe(old.vx);
    expect(s.pass(3)).toBeLessThan(2.2); // metres a picture, of which the flight itself is 0.7
    expect(s.formation.off.length()).toBeLessThan(0.5);
    expect(s.formation.size).toBeCloseTo(1.32, 2);
    expect(s.models.get("heron")!.group.visible).toBe(true);
    s.pass(1);
    expect(s.models.get("heron")!.group.visible).toBe(false); expect(s.formation.alone).toBe(true);
  });
  it("whoever turns back finds the last one still there, and quick fingers make nothing jump", () => {
    const s = setting(["swift", "heron", "lammer"]), heron = s.now.f;
    s.formation.choose("lammer"); s.pass(0.5);
    let before = s.eye(); s.pass(1 / 60); const pace = s.eye().sub(before);
    before = s.eye(); s.formation.choose("heron");
    expect(s.now.f).toBe(heron); expect(s.eye().distanceTo(before)).toBeLessThan(1e-6);
    // It has turned away in the meantime, and still the view goes on as it went.
    s.pass(1 / 60); expect(s.eye().sub(before).distanceTo(pace)).toBeLessThan(0.12);
    s.pass(0.3); before = s.eye(); s.formation.choose("swift");
    expect(s.eye().distanceTo(before)).toBeLessThan(1e-6);
    s.pass(6);
    expect([...s.models].filter(([, m]) => m.group.visible).map(([c]) => c)).toEqual(["swift"]);
  });
  it("one that is not built yet is asked for and awaited", () => {
    const s = setting(["heron"]);
    s.formation.choose("swift");
    expect(s.now.kind).toBe("heron"); expect(s.formation.awaited).toBe("swift"); expect(s.asked).toEqual(["swift"]);
    s.hangar.build("swift"); s.formation.choose("swift");
    expect(s.now.kind).toBe("swift"); expect(s.formation.awaited).toBe(null);
  });
  it("a finger pulls the view along, softly less the farther it goes", () => {
    const s = setting(["heron"]);
    s.formation.pull(-60); s.pass(1); const near = s.formation.off.length();
    s.formation.pull(-2000); s.pass(1); const far = s.formation.off.length();
    expect(near).toBeGreaterThan(2); expect(far).toBeGreaterThan(near); expect(far).toBeLessThan(15);
    s.formation.pull(0); s.pass(3); expect(s.formation.off.length()).toBeLessThan(0.2);
  });
});
