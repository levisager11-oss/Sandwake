import { describe, expect, it } from "vitest";
import { behind, HOUSES } from "../src/inside/kinds";
import { keepOut } from "../src/inside/keep";
import { newLife, LOOKED, PATIENCE, type Guest } from "../src/inside/life";
import { FIRST, kindOf } from "../src/inside/trail";
import { choices, newGame, play } from "../src/inside/stones";
import { SITS, seatFor } from "../src/inside/visit";
import { say, take } from "../src/net/word";
import { sayWithin, takeWithin } from "../src/net/within";
import { havensNear } from "../src/world/havens";
import { createFlight } from "../src/flight/flight";
import { HERON } from "../src/flight/spec";

const step = (n: number, f: () => void): void => { for (let i = 0; i < n; i++) f(); };

// What somebody found who had not written 1.3 and read all of it.
describe("faults that were there once", () => {
  it("nobody is offered a seat in which somebody of the house sits, and there is still one to sit on", () => {
    for (const kind of ["dunes", "salt", "iron", "canyon", "coast"] as const) for (const h of havensNear(FIRST[kind].x, FIRST[kind].z, 24000).filter((q) => kindOf(q) === kind).slice(0, 8)) {
      const v = Math.abs(h.i * 7 + h.j * 13), house = behind(h, v), life = newLife(house, v * 31 + 17, 13), guest: Guest = { x: 999, y: 0, z: 999, yaw: 0, pace: 0 }; step(100, () => life.step(0.1, guest)); let free = 0;
      for (const s of house.spots.seats) {
        let got = false; for (let a = 0; a < 6.28; a += 0.3) for (let r = 0; r < s.near; r += 0.15) {
          const at = { x: s.x + Math.sin(a) * r, z: s.z + Math.cos(a) * r }, was = { ...at }; keepOut(house, life, at, was, s.y, () => true); if (Math.hypot(at.x - was.x, at.z - was.z) > 0.005) continue;
          const o = seatFor(house.spots, null, [], false, at.x, s.y, at.z, Math.atan2(s.eye[0] - at.x, -(s.eye[2] - at.z)), life.people); if (!o) continue; got ||= o.seat === s;
          for (const p of life.people) if (p && p.does === "sits") expect(Math.hypot(p.x - o.seat.eye[0], p.z - o.seat.eye[2]) > 0.5 || Math.abs(p.y + SITS - o.seat.eye[1]) > 1, h.name).toBe(true);
        }
        if (got) free++;
      }
      expect(free, h.name).toBeGreaterThan(0);
    }
  });
  it("a game of stones that takes very long still fits into a word", () => {
    // (Both always move the stones that get them on least.)
    let game = newGame(0), moves = ""; const left = (g: typeof game): number => { let s = 0; for (let h = 0; h < 6; h++) s += (g.in[h] + g.in[7 + h]) * (6 - h); return s; };
    while (!game.over) { const k = choices(game).map((c) => ({ c, v: left(play(game, c).after) - 9 * (play(game, c).after.over ? 1 : 0) })).sort((a, b) => b.v - a.v)[0].c; game = play(game, k).after; moves += k; expect(moves.length).toBeLessThan(290); }
    for (const m of [moves, "012345".repeat(36)]) { const told = sayWithin({ at: "-2,14", works: [0.5, 0.5, 0], tile: [1, 0], game: [1, 3, m] }); expect(takeWithin(JSON.parse(JSON.stringify(told)))!.game![2]).toBe(m); const f = createFlight(HERON, { x: 0, y: 0, z: 0, heading: 0, speed: 0 }), w = { ...say("heron", null, f, { x: 0, y: 0, beat: 0, fold: 0 }, 1, 0), i: told }; expect(JSON.stringify(w).length).toBeLessThan(2000); expect(take(JSON.parse(JSON.stringify(w)))).not.toBe(null); }
  });
  it("whoever has looked round and goes back to the gate without having found it is beckoned, and nobody who has only just come", () => {
    for (const kind of ["dunes", "salt", "iron", "canyon", "coast"] as const) {
      const house = HOUSES[kind]!(1), { gate } = house.parts[0].room, at = (x: number, z: number): Guest => ({ x, z, y: house.floor(x, z, gate.y ?? 0), yaw: gate.yaw, pace: 0 }), door = at(gate.x, gate.z - 1), away = house.stroll(9), there = at(away.x, away.z);
      const just = newLife(house, 5, 13); let led = false; step(400, () => { just.step(0.1, door); led ||= just.leads >= 0; }); expect(led, kind + " just come").toBe(false);
      const l = newLife(house, 5, 13); step((LOOKED + 6) * 10, () => { l.step(0.1, there); led ||= l.leads >= 0; }); expect(led, kind + " looks round").toBe(false); step(60, () => { l.step(0.1, door); led ||= l.leads >= 0; }); expect(led, kind + " leaves").toBe(true);
      // Whoever turns round and goes after them is led on, and in the end everybody is where they belong again.
      const n = l.leads, from = { ...l.people[n]! }, g = { ...door }; let far = 0, shown = false; step(2400, () => { const p = l.people[n]!, d = Math.hypot(p.x - g.x, p.z - g.z); shown ||= p.does === "points"; if (shown && p.does !== "points") Object.assign(g, there); else if (d > 2) { g.x += (p.x - g.x) / d * 0.17; g.z += (p.z - g.z) / d * 0.17; g.y = p.y; } l.step(0.1, g); far = Math.max(far, Math.hypot(p.x - from.x, p.z - from.z)); }); expect(far, kind + " is led").toBeGreaterThan(3); expect(shown, kind + " is shown it").toBe(true); expect(l.leads, kind + " at rest").toBe(-1); expect(Math.hypot(l.people[n]!.x - from.x, l.people[n]!.z - from.z), kind + " is home").toBeLessThan(3); expect(LOOKED + 12).toBeLessThan(PATIENCE);
    }
  });
  it("whoever stands about in the great room for two minutes, wherever that is, gets a visit: somebody comes over, beckons and leads them on", () => {
    for (const kind of ["dunes", "salt", "iron", "canyon", "coast"] as const) for (const v of [0, 1]) for (const n of [2, 9, 17]) {
      const house = HOUSES[kind]!(v), { x, z } = house.stroll(n), y = house.floor(x, z, 0), g: Guest = { x, z, y, yaw: 0, pace: 0 }, l = newLife(house, 5 + v, 13), who = `${kind} ${v} at ${x.toFixed(1)} ${z.toFixed(1)}`; if (house.part(x, z) !== 0 || y < -0.5 || Math.abs(y) > 0.5) continue;
      step((PATIENCE - 1) * 10, () => l.step(0.1, g)); expect(l.leads, who).toBe(-1); let near = 99, beckoned = false, shown = false;
      step(420, () => { l.step(0.1, g); const p = l.people[l.leads]; if (!p) return; const d = Math.hypot(p.x - g.x, p.z - g.z); if (p.does === "beckons" && d < 7) { near = Math.min(near, d); beckoned = true; } }); expect(beckoned, who).toBe(true); expect(near, who).toBeGreaterThan(0.95);
      // The same once more, and now they go along.
      const m = newLife(house, 5 + v, 13); step((PATIENCE + 1) * 10, () => m.step(0.1, g)); const f = { ...g }; let called = false; step(2400, () => { const p = m.people[m.leads]; if (p) { const d = Math.hypot(p.x - f.x, p.z - f.z); called ||= p.does === "beckons" && d < 7; /* (And whoever has somebody come up to them in a narrow place takes a step back.) */ if (called && d < 1.2 && !shown) { f.x -= (p.x - f.x) / d * 0.08; f.z -= (p.z - f.z) / d * 0.08; } if (called && d > 2.2 && !shown) { f.x += (p.x - f.x) / d * 0.17; f.z += (p.z - f.z) / d * 0.17; f.y = p.y; } if (shown && p.does !== "points") Object.assign(f, { x: 999, z: 999 }); shown ||= p.does === "points"; } m.step(0.1, f); }); expect(shown, who + ": is led there").toBe(true); expect(m.leads, who).toBe(-1);
    }
  }, 60000);
  it("how the stones are played is shown to whoever sits there, not to an empty cushion; and from the beginning to whoever got up in the middle", async () => {
    const { createMatch } = await import("../src/match"), { Group, PerspectiveCamera, Vector3 } = await import("three"), house = HOUSES.dunes!(0), cam = new PerspectiveCamera(40, 2, 0.1, 50), hears = { addEventListener() {}, removeEventListener() {}, getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 400 }) }; let knows = 0;
    const part = { uniforms: { uEyeAt: { value: new Vector3() } }, sunlit: "", group: new Group(), late() {}, probe: (_x: number, _y: number, _z: number, out: Float32Array) => { out.fill(0.1); } }, m = createMatch({ part, house, seed: 5, input: { controls: { x: 0, y: 0, beat: 0 }, source: "touch" }, glass: hears, knows: () => knows, learned: (n: number) => { knows = Math.max(knows, n); }, hears() {} } as unknown as Parameters<typeof createMatch>[0]); let t = 0;
    const run = (seconds: number): void => { step(Math.round(seconds * 30), () => { m.friends([null, null], false); m.frame(1 / 30, t += 1 / 30, cam, [0, 1.6, 0]); }); }; while (!m.step(50));
    run(90); expect(knows).toBe(0); m.sit(true); run(1); expect(m.says).toBe("stones0"); run(8); expect(m.says).not.toBe("stones0"); m.sit(false); await new Promise((r) => setTimeout(r, 1)); for (let i = 0; i < 400; i++) run(0.1); expect(knows).toBe(0);
    m.sit(true); run(1); expect(m.says).toBe("stones0"); run(60); expect(knows).toBe(1); expect(m.says).toBe("stonesTurn"); m.dispose();
  }, 60000);
  it("the water of the last sea shines where an oar strikes it, by the clock of the cave, however long ago one has left the stair", async () => {
    const { seaWorks } = await import("../src/render/inside/works/sea"), { Mesh, PerspectiveCamera, Vector3, Vector4 } = await import("three"), house = behind({ under: true, x: 0, z: 0, wall: 0 } as never, 0), hung: InstanceType<typeof Mesh>[] = [];
    const shown = (k: number): object => ({ room: house.parts[k].room, uniforms: { uSeconds: { value: 0 }, uLantern: { value: new Vector4() }, uEyeAt: { value: new Vector3() } }, hang(x: InstanceType<typeof Mesh>) { hung.push(x); }, moving: () => { const it = { put() {}, mesh: { visible: true }, twin: () => it }; return it; } }), parts = [shown(0), shown(1)], g = seaWorks({ part: (k: number) => parts[k] ?? null } as never, house); let works = g.next(); while (!works.done) works = g.next(); const w = works.value, cam = new PerspectiveCamera(), none = (): void => {}; let t = 0;
    while (!w.rides!.reaches(w.rides!.x, 0.5, w.rides!.z)) w.show(t += 0.016, 0, cam); /* (The shaft has long been out of sight: its clock stands still.) */ t = 300; w.show(t, 0, cam); w.rides!.board(); step(60 * 12, () => { t += 1 / 60; w.rides!.row({ x: 0, y: 1 }, 1 / 60, none); w.step(false, 1 / 60, none); w.show(t, 0, cam); });
    const spots = hung.map((x) => x.geometry.getAttribute("aSpot")).find(Boolean)!, how = hung.map((x) => x.geometry.getAttribute("aHow")).find(Boolean)!; let bright = 0; for (let i = 0; i < spots.count; i++) if (how.getX(i) > 0 && t - spots.getW(i) >= 0 && t - spots.getW(i) < 7) bright++; expect(bright).toBeGreaterThan(20);
  }, 60000);
  it("the stone of a hall stays the same for its rooms, whatever haven one has come from, and is given back", async () => {
    const g = globalThis as Record<string, unknown>, kept = Object.fromEntries(["fetch", "createImageBitmap", "document"].map((k) => [k, g[k]])), asked: string[] = [], buf = new Uint8ClampedArray(1024 * 2048 * 4);
    Object.assign(g, { fetch: async (u: unknown) => { asked.push(String(u).split("/").pop()!); return { ok: true, arrayBuffer: async () => new ArrayBuffer(8) }; }, createImageBitmap: async () => ({ width: 1024, height: 2048, close() {} }), document: { baseURI: "http://x/", createElement: () => ({ width: 0, height: 0, getContext: () => ({ drawImage() {}, getImageData: () => ({ data: buf }) }) }) } });
    try {
      const { quarry, paints, putAway } = await import("../src/render/inside/stuff"); type T = { addEventListener(t: "dispose", f: () => void): void }; const gone = new Set<T>(), seen = new Set<T>();
      const run = async (gen: Generator<boolean, T>): Promise<T> => { for (;;) { const s = gen.next(); if (s.done) { if (!seen.has(s.value)) { seen.add(s.value); s.value.addEventListener("dispose", () => gone.add(s.value)); } return s.value; } if (s.value) await new Promise((r) => setTimeout(r, 5)); } };
      await run(quarry()); await run(paints()); putAway(); gone.clear(); asked.length = 0; const hall = await run(quarry()); await run(paints("left")); expect(await run(quarry())).toBe(hall); expect(asked.filter((n) => n.startsWith("stone"))).toEqual([]); putAway(); expect(gone.has(hall)).toBe(true);
    } finally { Object.assign(g, kept); }
  });
});
