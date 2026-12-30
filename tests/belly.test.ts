// The belly of the whale (a proof so far): that one can walk about in it beside any aircraft and never comes near its walls though they move, that the light of the aircraft is the light of the room, that being swallowed and thrown out leaves everything as it was, five times in a row, and that one flies on from there.
import { Color, Group, PerspectiveCamera, Scene, Texture, Vector3, type IUniform, type Mesh, type WebGLRenderer } from "three";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CraftModel } from "../src/craft";
import { createFlight, step, type Flight } from "../src/flight/flight";
import { CRAFTS, SPECS, type Craft } from "../src/flight/spec";
import type { House } from "../src/inside/house";
import { behind, type Swallowed } from "../src/inside/kinds";
import { whaleHall } from "../src/inside/whale/hall";
import { whaleHouse } from "../src/inside/whale/house";
import { beatAt, BEAT_GLSL, BELLY, dayAt, floorAt, GIVES, push, skinAt, WAKES } from "../src/inside/whale/shape";
import { footprint } from "../src/render/craft";
import { lampOf } from "../src/render/inside/guests";
import { BALL, underUniforms } from "../src/render/inside/guests.glsl";
import { FAST, HIGH, throwOut } from "../src/run/thrown";
import { EYES, newWalker, walk, type Legs } from "../src/walk/walker";

const none: Legs = { x: 0, y: 0, run: false, turn: 0, tilt: 0 };
const with_ = (h: House, c: Craft): House => { Object.assign(h.berth!, footprint(c)); return h; };
const dice = (seed: number) => { let s = seed; return (): number => (s = (s * 16807) % 2147483647) / 2147483647; };

describe("the room", () => {
  it("one walks round every aircraft in it, and is never in its hull nor near its walls", () => {
    for (const c of CRAFTS) {
      const h = with_(whaleHouse(), c), { berth } = h, p = footprint(c), s = Math.sin(berth!.yaw), k = Math.cos(berth!.yaw), rnd = dice(7), sides = new Set<string>();
      for (let n = 0; n < 6; n++) { const w = newWalker(WAKES.x, WAKES.z, WAKES.yaw, { ground: h.floor.bind(h) as never }); w.y = h.floor(w.x, w.z, 0);
        /* (Beside the largest of them one is moved a step aside, while it is still dark.) */ { const q = { x: w.x, z: w.z }; h.solid(q, 0, () => true); expect(Math.hypot(q.x - w.x, q.z - w.z), c + ": one stands in something").toBeLessThan(c === "lammer" ? 0.5 : 0.02); w.x = q.x; w.z = q.z; }
        for (let i = 0; i < 60 * 40; i++) {
          if (i % 40 === 0) w.yaw += (rnd() - 0.5) * 3; const y = w.y; walk(w, { ...none, y: 1, run: rnd() < 0.5 }, { ground: (x, z) => h.floor(x, z, w.y), firm: () => 1 }, [(at, y) => h.solid(at, y, () => true)], 1 / 60); expect(Math.abs(w.y - y)).toBeLessThan(0.09);
          // (Its walls lean out: at the height of one's eyes, and pushed in as far as they ever are.)
          const wall = skinAt(Math.atan2(1, (w.y + EYES - BELLY.middle) / BELLY.wide), w.z)[0] - 0.4 - GIVES.breath - 1.6 * GIVES.beat; expect(wall - Math.abs(w.x), c).toBeGreaterThan(0.35); expect(Math.abs(w.z)).toBeLessThan(BELLY.half - 3);
          const dx = w.x - berth!.x, dz = w.z - berth!.z, a = dx * s - dz * k, b = dx * k + dz * s; expect((a / p.long) ** 2 + (b / p.wide) ** 2, c + ": in its hull").toBeGreaterThan(1); sides.add((a > 0 ? "nose" : "tail") + (b > 0 ? " right" : " left"));
        } }
      expect(sides.size, c + ": there is no way round it").toBe(4);
    }
  });
  it("its floor is where one sees one, and does not move; its walls do, a few centimetres, and slowly", () => {
    const room = whaleHall(); for (const s of room.surfaces) if (s.name.startsWith("floor")) { expect(s.hangs).toBe(undefined); for (const [u, v] of [[0.2, 0.3], [0.7, 0.9]]) { const [x, y, z] = s.at(u, v); expect(y).toBeCloseTo(floorAt(x, z), 6); } } else if (!s.name.endsWith("floor")) expect(s.hangs, s.name).toBe(5);
    let most = 0, quick = 0, was = 0; for (let t = 0; t < 60; t += 1 / 60) { const { breath, since } = beatAt(t), off = GIVES.breath * breath - GIVES.beat * push(since); most = Math.max(most, Math.abs(off)); if (t) quick = Math.max(quick, Math.abs(off - was) * 60); was = off; } expect(most).toBeGreaterThan(0.03); expect(most).toBeLessThan(0.09); expect(quick).toBeLessThan(0.5);
    for (let s = 0; s < 60; s += 0.1) { expect(dayAt(s)).toBeGreaterThan(0.05); expect(dayAt(s)).toBeLessThanOrEqual(1); }
  });
  it("whoever draws it lets it beat as told here", () => {
    const body = /float push\(float s\) \{(.*?)\}\n/s.exec(BEAT_GLSL)![1].replace("float a", "let a").replaceAll("exp(", "Math.exp("), drawn = new Function("s", body) as (s: number) => number; for (let s = -0.6; s < 2.6; s += 0.01) expect(drawn(s)).toBeCloseTo(push(s), 6);
  });
});

describe("the light on the aircraft", () => {
  const shone = (n: Vector3, p: readonly number[], o: number, q: number): number => p[o + q] * Math.max(0.12, 1 + 1.7 * (n.x * p[o + 3] + n.y * p[o + 4] + n.z * p[o + 5]));
  it("is that of the room: what its lamp gives and what the ball has are together what anybody else gets there", () => {
    const rnd = dice(3), from = new Vector3(), light = new Vector3(), n = new Vector3(), way = (): number[] => { n.set(rnd() - 0.5, rnd() - 0.2, rnd() - 0.5).normalize().multiplyScalar(0.55 * rnd()); return n.toArray(); }; let given = 0;
    for (let i = 0; i < 400; i++) {
      const p = [rnd(), rnd() * 0.4, rnd() * 0.3, ...way(), rnd() * 0.5, rnd() * 0.4, rnd() * 0.2, ...way()]; lampOf(p, from, light); expect(from.length()).toBeCloseTo(1, 6);
      for (let j = 0; j < 12; j++) { n.set(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize(); for (let q = 0; q < 3; q++) { const all = shone(n, p, 0, q) + shone(n, p, 6, q), lamp = light.getComponent(q) * Math.max(0, n.dot(from)); /* (`matt` in BALL.) */ const ball = Math.max(all - lamp, 0.12 * (p[q] + p[6 + q])); given = Math.max(given, lamp / all); expect(lamp).toBeGreaterThanOrEqual(0); /* (Nowhere brighter than the room but where next to nothing comes from.) */ expect(ball + lamp).toBeLessThan(all + 0.12 * (p[q] + p[6 + q]) + 1e-6); expect(ball + lamp).toBeGreaterThan(all - 1e-6); } }
    } expect(given).toBeGreaterThan(0.2); expect(BALL).toContain("max(mix(sharp, matt, uRough) - uTaken * max(dot(d, uFrom), 0.0), least)");
  });
  it("comes from above where nobody knows from where", () => { const from = new Vector3(), light = new Vector3(); lampOf([1, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0], from, light); expect(from.toArray()).toEqual([0, 1, 0]); expect(light.toArray()).toEqual([0, 0, 0]); });
});

describe("thrown out", () => {
  const world = { ground: () => 12, wind: (_x: number, _y: number, _z: number, _t: number, o: { x: number; y: number; z: number }) => { o.x = 3; o.y = 0; o.z = 0; return o; } };
  for (const c of CRAFTS) it(c + ": high up and on the way up, and one flies on, hands off or not", () => {
    for (const beat of [0, 1]) {
      const f = createFlight(SPECS[c], { x: 40, y: 12 + SPECS[c].stand, z: 9, heading: 1.1, speed: 20 }); Object.assign(f, { onSand: true, rest: 3, strain: 0.9, seized: true, t: 77 }); throwOut(f, 12); expect(f.above).toBe(HIGH); expect(f.y - f.spec.stand - 12).toBeCloseTo(HIGH, 6); expect(Math.hypot(f.vx, f.vy, f.vz)).toBeCloseTo(FAST, 6); expect(f.vy).toBeGreaterThan(15); expect([f.x, f.z, f.heading, f.t, f.onSand, f.seized]).toEqual([40, 9, 1.1, 77, false, false]);
      let low = 1e9; for (let i = 0; i < 120 * 12; i++) { step(f, { x: 0, y: 0, beat, fold: 0 }, world, 1 / 120); low = Math.min(low, f.above); } expect(f.crashed).toBe(false); expect(low, "beat " + beat).toBeGreaterThan(beat ? 100 : 25);
    }
  });
});

// --- Being swallowed, without a picture ------------------------------------------------------------------------------------------------------
const fake = vi.hoisted(() => ({ make: null as null | ((house: unknown) => unknown) }));
vi.mock("../src/render/inside", async (all) => ({ ...await all<object>(), raiseInside: (house: unknown) => fake.make!(house) }));

/** What the graphics card is asked for, without one: which scene has been drawn, and into what. */
function card() {
  const drawn: Scene[] = [], shadows = { enabled: true, autoUpdate: false, needsUpdate: false }; let target: unknown = null;
  const renderer = { autoClear: true, shadowMap: shadows, setRenderTarget(t: unknown) { target = t; }, getRenderTarget: () => target, render(s: Scene) { drawn.push(s); s.traverse((o) => { const l = o as unknown as { isDirectionalLight?: boolean; shadow: { map: unknown; updateMatrices(l: unknown): void } }; if (l.isDirectionalLight && shadows.needsUpdate) { l.shadow.map ??= { depthTexture: new Texture(), dispose() {} }; l.shadow.updateMatrices(l); } }); if (s.children.some((c) => (c as unknown as { isDirectionalLight?: boolean }).isDirectionalLight)) shadows.needsUpdate = false; } };
  return { renderer: renderer as unknown as WebGLRenderer, drawn };
}
/** Its one room, as part.ts raises it. */
function raised(house: House) {
  const own: Record<string, IUniform> = { uSunAt: { value: new Vector3() }, uSunTint_: { value: new Color() }, uSkyTint: { value: new Color(1, 1, 1) }, uLampTint: { value: new Color(0.3, 0.3, 0.3) }, uEyeAt: { value: new Vector3() }, uSeconds: { value: 0 }, uFlare: { value: 1 }, uRoom: { value: null } }, group = new Group(), fresh: Group[] = [], scene = new Scene(); scene.add(group);
  const part = { room: house.parts[0].room, group, fresh, uniforms: own, behind: new Color(), sunlit: "", hang(m: Mesh) { const h = new Group(); h.visible = false; h.add(m); group.add(h); fresh.push(h); }, probe(_x: number, _y: number, _z: number, out: Float32Array) { out.set([0.1, 0.03, 0.02, 0, 0.4, 0, 0.02, 0.02, 0.02, 0, 0.1, 0]); } };
  const inside = { house, scene, others: [new Vector3(), new Vector3()], drawn: [], over: 0, part: (k: number) => k ? null : part, ready: () => true, open: () => true, update: () => house.parts[0].room.eyes[0], probe: (x: number, y: number, z: number, out: Float32Array) => part.probe(x, y, z, out) };
  let given = false; return { get inside() { return given ? inside : null; }, done: true, failed: false, step() { if (given) return null; given = true; return part; }, shows() {}, cancel() { scene.clear(); } };
}

describe("being swallowed", () => {
  let clock = 0; beforeEach(() => { clock = 1000; vi.useFakeTimers(); vi.spyOn(performance, "now").mockImplementation(() => clock); fake.make = raised as never; }); afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });
  const WHALE: Swallowed = { whale: true, i: 0, j: 0, wall: 0.4 };
  async function game() {
    const { createStay } = await import("../src/stay"), { renderer, drawn } = card(), desert = new Scene(), body = { group: new Group(), vacant: vi.fn(), underfoot: vi.fn(), gale: vi.fn(), update: vi.fn() }, waits: (() => void)[] = [], asked: unknown[] = []; desert.add(body.group);
    const f: Flight = createFlight(SPECS.heron, { x: 500, y: 40, z: 700, heading: 0.4, speed: 30 }), numbers = { lost: 0 }, stage = { renderer, scene: desert, camera: new PerspectiveCamera(), light: { dir: new Vector3(0, 1, 0), sun: new Color(), sky: new Color(), bounce: new Color(), direct: 1 }, mood: { eyes: 1, near: 0, cabin: 0, rush: 0, heat: 0, dust: 0 }, room: null as Scene | null, numbers, early: (_o: unknown, _a: boolean, how: unknown) => { asked.push(how); return new Promise<void>((done) => waits.push(done)); }, hurry: vi.fn(() => { for (const w of waits.splice(0)) w(); }) };
    let covered = 0; const veils: number[] = [], thrown = vi.fn(() => { expect(covered).toBe(1); throwOut(f, 3); }), nobody = { near() {}, begin() {}, show() {}, seat: () => null, taken: () => false, held: () => false, plays() {}, bears: () => null, apart() {}, mine: 0, fleet: [], here: [] };
    const input = { walk() {}, legs: { ...none }, holds: false }, stay = createStay({ stage, input, skins: () => new Texture(), calm: () => false, veil: (to: number) => { covered = to; veils.push(to); return Promise.resolve(); }, within() {}, gazes() {}, rests() {}, wall: () => null, ear: { says: () => 1, once() {} }, glass: null, knows: () => 9, learned() {}, has: () => false, keeps() {}, found() {}, beenOut() {}, friends: nobody, own: () => ({ body: body as unknown as CraftModel, f, prints: footprint("heron") }), thrown } as unknown as Parameters<typeof createStay>[0]);
    /** One picture, as app.ts makes it. */
    const picture = async (wanted = true): Promise<void> => { clock += 16; stay.near(wanted || stay.on ? WHALE : null, 13); if (stay.on) stay.frame(1 / 60, 13); if (stage.room) renderer.render(stage.room, stage.camera); for (let k = 0; k < 6; k++) await Promise.resolve(); };
    return { stay, stage, input, desert, body, f, waits, asked, thrown, picture, drawn, veils, get covered() { return covered; } };
  }
  it("begins in the air and ends there, five times in a row, and everything is where it was", async () => {
    const g = await game(), { stay, stage, body, desert } = g;
    for (let n = 1; n <= 5; n++) {
      expect(stay.open(WHALE)).toBe(false); let k = 0; for (; k < 400 && !stay.open(WHALE); k++) await g.picture(); expect(stay.open(WHALE), "it is never ready").toBe(true); expect(body.group.parent).toBe(desert);
      // Nothing that could hold up a picture was drawn in flight.
      expect(new Set(g.asked)).toEqual(new Set(["dark"])); expect(g.waits.length).toBeGreaterThan(0);
      stay.enter(WHALE); await g.picture(); expect(stay.on).toBe(true); expect(stay.dark).toBe(true); expect(stay.walker).toBe(null); expect(g.covered).toBe(1); expect(stage.room!.children).toHaveLength(0);
      for (let i = 0; i < 90; i++) await g.picture(); expect(stay.dark, "it must not open before all has been drawn once").toBe(true); for (const w of g.waits.splice(0)) w(); expect(stage.hurry).not.toHaveBeenCalled();
      for (let i = 0; i < 60 && stay.dark; i++) await g.picture(); expect(stay.dark).toBe(false); expect(g.covered).toBe(0); const { room } = stage, w = stay.walker!; expect(room!.children).toContain(body.group); expect(body.vacant).toHaveBeenLastCalledWith(true); expect(underUniforms.uUnderOf.value.x).toBeGreaterThan(0.5);
      // One stands beside it on the floor, and it stands there as well.
      expect(Math.hypot(w.x - WAKES.x, w.z - WAKES.z)).toBeLessThan(0.05); expect(body.group.position.y - SPECS.heron.stand).toBeCloseTo(floorAt(body.group.position.x, body.group.position.z), 1); expect(stay.offer).toBe(null); for (let i = 0; i < 40; i++) await g.picture(); expect(room!.environmentIntensity).toBeGreaterThan(0.05);
      stay.leave(); await g.picture(false); expect(g.thrown).toHaveBeenCalledTimes(n); expect(stay.on).toBe(false); expect(stage.room).toBe(null); expect(body.group.parent).toBe(desert); expect(body.vacant).toHaveBeenLastCalledWith(false); expect(underUniforms.uUnderOf.value.toArray()).toEqual([0, 0, 0, 0]); expect(g.f.above).toBe(HIGH); expect(g.covered).toBe(0); expect(stage.mood.eyes).toBe(1); await g.picture(false); expect(desert.children).toEqual([body.group]);
    }
  });
  it("after the graphics card has forgotten everything the aircraft gets its light and its shadow anew", async () => {
    const g = await game(), { stay } = g; for (let k = 0; k < 400 && !stay.open(WHALE); k++) await g.picture(); stay.enter(WHALE); for (let i = 0; i < 200 && (stay.dark || !stay.on); i++) { for (const w of g.waits.splice(0)) w(); await g.picture(); } expect(stay.walker).not.toBe(null);
    for (let i = 0; i < 30; i++) await g.picture(); const calls = async (): Promise<number> => { const n = g.drawn.length; await g.picture(); return g.drawn.length - n; }; let quiet = 0; for (let i = 0; i < 9; i++) quiet = Math.max(quiet, await calls()); g.stage.numbers.lost++; const after = await calls(); expect(after).toBeGreaterThan(quiet + 30); /* (Six copies of the ball, six sides each.) */ for (let i = 0; i < 8; i++) await g.picture(); expect(underUniforms.uUnderOf.value.x).toBeGreaterThan(0.5); expect(underUniforms.uUnder.value).not.toBe(null);
  });
  it("whoever holds on to the aircraft gets it free", async () => {
    const g = await game(), { stay } = g; for (let k = 0; k < 400 && !stay.open(WHALE); k++) await g.picture(); stay.enter(WHALE); for (let i = 0; i < 200 && (stay.dark || !stay.on); i++) { for (const w of g.waits.splice(0)) w(); await g.picture(); }
    const w = stay.walker!, { berth } = stay.house!; for (let i = 0; i < 90; i++) { w.yaw = Math.atan2(berth!.x - w.x, -(berth!.z - w.z)); const t = stay.clasp; if (t) break; w.x += (berth!.x - w.x) * 0.03; w.z += (berth!.z - w.z) * 0.03; await g.picture(); } expect(stay.clasp).toEqual({ says: "pullIt", much: 0 });
    g.input.holds = true; for (let i = 0; i < 60 * 3; i++) await g.picture(); expect(stay.clasp!.much).toBeGreaterThan(0.5); expect(g.thrown).not.toHaveBeenCalled(); for (let i = 0; i < 60 * 2; i++) await g.picture(); expect(g.thrown).toHaveBeenCalledTimes(1); expect(g.body.group.parent).toBe(g.desert);
  });
  it("somebody has started something else in the middle of it: all of it is put away", async () => {
    const g = await game(), { stay } = g; for (let k = 0; k < 400 && !stay.open(WHALE); k++) await g.picture(); stay.enter(WHALE); for (let i = 0; i < 5; i++) await g.picture(); expect(stay.dark).toBe(true); stay.drop(); expect(stay.on).toBe(false); expect(stay.dark).toBe(false); expect(g.body.group.parent).toBe(g.desert); await g.picture(false); expect(stay.house).toBe(null); expect(g.thrown).not.toHaveBeenCalled();
  });
});

describe("the proof", () => {
  it("is there in builds for testing", () => { expect(behind(({ whale: true, i: 0, j: 0, wall: 0 }) as Swallowed, 0).kind).toBe("whale"); /* (Tests run as such a build; how to look into a release: docs/inside.md.) */ });
});
