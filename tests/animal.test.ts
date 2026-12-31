// The whole scene, without a picture: the kid on the back of the aircraft, how it is received at the haven, what the camera that looks on is told of it, and the kids of friends.
import { Group, PerspectiveCamera, Scene, SkinnedMesh, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { createAnimal } from "../src/animal";
import type { Course } from "../src/course";
import { createFlight, type Flight } from "../src/flight/flight";
import { SPECS, type Craft } from "../src/flight/spec";
import { spotOn } from "../src/render/calf/pose";
import type { Craft as Model } from "../src/render/craft";
import { back, frame, place } from "../src/render/craft/frame";
import { Skeleton } from "three";
import type { LandscapeStage } from "../src/render/stage";
import type { Mood } from "../src/run/welcome";
import type { Other } from "../src/stranger";
import { havensNear } from "../src/world/havens";

const DT = 1 / 60, haven = havensNear(304, 188, 20000)[0];
/** An aircraft that is nothing but a back with a basket on it. */
function model(f: () => Flight, k: number, stage: LandscapeStage): Model & { laden: boolean } { const m = { group: new Group(), laden: false, saddle(out: Float64Array | null): boolean { m.laden = !!out; if (!out) return false; const q = f(); out.set(back(place(frame(), q.x - stage.origin.x - Math.sin(q.heading) * 0.9, q.y + 0.4, q.z - stage.origin.z + Math.cos(q.heading) * 0.9), q.heading)); for (let i = 0; i < 9; i++) out[i] *= k; return true; } }; return m as never; }
async function game(kind: Craft = "heron", others: Other[] = []) {
  const stage = { scene: new Scene(), camera: new PerspectiveCamera(), origin: { x: haven.x, z: haven.z }, early: () => Promise.resolve(), light: { dir: new Vector3(0.5, 0.6, 0.6), sun: { r: 1, g: 1, b: 1 }, sky: { r: 1, g: 1, b: 1 }, bounce: { r: 1, g: 1, b: 1 } } } as unknown as LandscapeStage;
  const f = createFlight(SPECS[kind], { x: haven.x + 900, z: haven.z, y: haven.table.top + 80, heading: -Math.PI / 2, speed: 40 }), freight = { task: { type: "animal" }, mood: 0, worst: 0, warns: 0, kicks: 0, side: 1 }, course = { run: { end: null as string | null }, freight: freight as typeof freight | null, way: { to: haven } }, body = model(() => f, 1.2, stage);
  const animal = createAnimal({ stage, sand: {}, course: course as unknown as Course, seen: () => f, body: () => body, kind: () => kind, on: () => true, wind: () => ({ x: 2, z: 1 }), tell() {}, others: () => others }), kids = (): SkinnedMesh[] => stage.scene.children.filter((q): q is SkinnedMesh => q instanceof SkinnedMesh);
  const run = (s: number, each?: () => void): void => { for (let t = 0; t < s; t += DT) { f.t += DT; stage.camera.position.set(f.x - haven.x, f.y + 5, f.z - haven.z + 20); animal.show(DT); each?.(); } };
  run(0.1); for (let k = 0; k < 400 && !animal.ready; k++) { await new Promise((r) => setTimeout(r, 20)); run(DT); }
  const lands = (): void => { Object.assign(f, { x: haven.x + 5, z: haven.z - 4, y: haven.table.top + f.spec.stand, vx: 0, vy: 0, vz: 0, speed: 0, heading: 0.7, above: 0, onSand: true, rest: 1 }); course.run.end = "landed"; };
  return { stage, f, freight, course, body, animal, run, kids, lands };
}
/** Where a joint of it is. */
const at = (kid: SkinnedMesh, j: number, y = 0): number[] => { const m = (kid.skeleton as Skeleton).boneMatrices as Float32Array, q = frame(); for (let r = 0; r < 4; r++) for (let i = 0; i < 3; i++) q[r * 3 + i] = m[j * 16 + r * 4 + i]; return spotOn(q, 0, y, 0, 1, [0, 0, 0]); };

describe("the animal one brings home", () => {
  it("is received at the haven: nothing jumps, the camera is told of it from the first step on until they go, and the basket stays empty", async () => {
    for (const [kind, worst] of [["heron", 0], ["lammer", 0.8]] as const) {
      const g = await game(kind); expect(g.animal.ready).toBe(true); const [kid] = g.kids(); g.run(1); expect(kid.visible).toBe(true); expect(g.body.laden).toBe(true); expect(g.animal.now?.mood).toBe("waits"); expect(g.animal.films(null)).toBeNull();
      g.freight.worst = worst; g.freight.mood = worst / 2; g.lands(); g.run(0.1); const moods: Mood[] = [], acts: string[] = []; let last: number[][] | null = null, most = 0, sits = 0;
      for (let s = 0; s < 60 && g.animal.now?.mood !== "gone"; s += DT) {
        g.run(DT / 2); const c = g.animal.now!, now = [2, 3, 4].map((j) => at(kid, j, 0.5)), film = g.animal.films({ x: g.f.x + 6, y: g.f.y + 1, z: g.f.z + 6 }); if (moods.at(-1) !== c.mood) moods.push(c.mood); if (film && acts.at(-1) !== film.q.act) acts.push(film.q.act); if (c.mood === "bids") expect(film).not.toBeNull();
        if (last && c.mood !== "gone") for (let j = 0; j < 3; j++) { const d = Math.hypot(...now[j].map((v, i) => v - last![j][i])); if (d > most) most = d; } last = c.mood === "gone" ? null : now; if (c.has && c.mood === "home") { sits = Math.hypot(at(kid, 1, 0.5)[0] + haven.x - c.w.x, at(kid, 1, 0.5)[2] + haven.z - c.w.z); expect(sits).toBeLessThan(0.7); expect(at(kid, 2, 0.5)[1] - haven.table.top, String(c.been)).toBeGreaterThan(1.38); }
      }
      expect(moods, kind).toEqual(["runs", "draws", "greets", "lifts", "strokes", "bids", "home", "gone"]); expect(acts).toEqual(["comes", "climbs"]); expect(most, kind).toBeLessThan(0.12); expect(sits).toBeGreaterThan(0); g.run(0.1); expect(kid.visible).toBe(true); expect(Math.hypot(...at(kid, 0).map((v, i) => v - at(kid, 2)[i]))).toBeGreaterThan(0.1);
      // (One flies on: the basket goes with it.)
      g.course.freight = null; g.run(0.1); expect(kid.visible).toBe(false); expect(g.body.laden).toBe(false);
    }
  }, 30000);
  it("is carried on if one flies off while they have it, and goes with one if they do not", async () => {
    const g = await game(), [kid] = g.kids(); g.lands(); for (let s = 0; s < 40 && g.animal.now?.mood !== "strokes"; s += 0.1) g.run(0.1); expect(g.animal.now?.mood).toBe("strokes"); g.course.freight = null; g.run(1); expect(kid.visible).toBe(true); expect(g.animal.now?.mood).toBe("home"); g.run(60); expect(kid.visible).toBe(false);
    const q = await game(), [other] = q.kids(); q.lands(); q.run(1); expect(q.animal.now?.mood).toBe("runs"); q.course.freight = null; q.run(0.1); expect(other.visible).toBe(false);
  }, 30000);
  it("is seen with friends as well, as long as they are near, and only if one brings one oneself", async () => {
    const friend = createFlight(SPECS.swift, { x: haven.x + 940, z: haven.z, y: haven.table.top + 80, heading: 0, speed: 40 }), all: Other[] = [], g = await game("heron", all), body = model(() => friend, 0.9, g.stage); all.push({ id: "p", seat: 1, f: friend, kind: "swift", body, taken: false, guest: false, arrived: false });
    g.run(0.1); for (let k = 0; k < 20; k++) { await new Promise((r) => setTimeout(r, 5)); g.run(DT); } expect(g.kids().filter((q) => q.visible).length).toBe(2); expect(body.laden).toBe(true); friend.x += 400; g.run(0.1); expect(g.kids().filter((q) => q.visible).length).toBe(1); expect(body.laden).toBe(false);
    friend.x -= 400; g.run(0.1); expect(g.kids().length).toBe(2); expect(g.kids().filter((q) => q.visible).length).toBe(2); g.course.freight = null; g.run(0.1); expect(g.kids().filter((q) => q.visible).length).toBe(0); expect(body.laden).toBe(false);
  }, 30000);
});
