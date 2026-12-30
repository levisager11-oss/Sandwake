import { describe, expect, it } from "vitest";
import { normalOf } from "../src/inside/form";
import { landing, moor, newFerry, pushOff, reaches, row, under, type Ferry } from "../src/inside/sea/ferry";
import { seaHouse } from "../src/inside/sea/house";
import { BERTH, floorAt, PATH, seaCave } from "../src/inside/sea/cave";
import { LAKE, LIGHT, MIDDLE, PILLARS, roomFor, SHAFT, STAIR, stairAt } from "../src/inside/sea/plan";
import { stairShaft } from "../src/inside/sea/stair";
import { newWalker, walk, type Legs } from "../src/walk/walker";

const DT = 1 / 60, none = (): void => {}, legs = (x: number, y: number): Legs => ({ x, y, turn: 0, tilt: 0, run: false, burden: 1 }) as Legs;
const rows = (f: Ferry, x: number, y: number, seconds: number, each?: () => void): void => { for (let i = 0; i < seconds / DT; i++) { row(f, { x, y }, DT, none); each?.(); } };
describe("the last sea", () => {
  it("whatever one walks on looks up", () => { for (const room of [stairShaft(), seaCave()]) for (const s of room.surfaces) if (/^(sand|path|foot|landing$|way floor|gate floor|blue path)/.test(s.name)) { let up = 0; for (const u of [0.25, 0.5, 0.75]) for (const v of [0.25, 0.5, 0.75]) up += normalOf(s, u, v)[1]; expect(up, room.name + ": " + s.name).toBeGreaterThan(3); } });
  it("whoever only walks on gets all the way down the stair and up it again, wherever they look, and is held up nowhere: the stair turns them", () => {
    const house = seaHouse(), near = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a)), go = (a: number, d: number, off: number, down: boolean): { s: number; held: number } => {
      const w = newWalker(Math.sin(a) * d, Math.cos(a) * d, (down ? 1 : -1) * Math.PI / 2 - a + off, { ground: () => stairAt(a) }); let i = 0, held = 0, most = 0; for (; i < 7200 && (down ? w.y > 0.1 : w.y < SHAFT.top - 0.15); i++) {
        const x = w.x, z = w.z; walk(w, { x: 0, y: 1, run: false, turn: 0, tilt: 0 }, { ground: (p, q) => { const y = house.floor(p, q, w.y); return y === -Infinity ? w.y : y; }, firm: () => 1 }, [(p, y) => house.solid(p, y, () => true)], 1 / 60); const b = house.winds!(x, z, w.y), c = house.winds!(w.x, w.z, w.y); if (b !== null && c !== null) w.yaw += near(c - b); held = w.pace < 0.4 ? held + 1 : 0; most = Math.max(most, held); } return { s: i / 60, held: most / 60 }; };
    for (const off of [-0.8, -0.3, 0, 0.3, 0.8]) for (const d of [SHAFT.in_ + 0.45, 3.75, SHAFT.r - 0.4]) { const down = go(STAIR.from + 0.15, d, off, true), up = go(STAIR.to - 0.12, d, off, false), what = off + " " + d + " " + JSON.stringify([down, up]); expect(down.s, what).toBeLessThan(50); expect(up.s, what).toBeLessThan(55); expect(Math.max(down.held, up.held), what).toBeLessThan(0.25); }
    expect(house.winds!(0, 3.75, 31)).toBe(null); expect(house.winds!(0, -20, 0)).toBe(null); expect(house.winds!(0, 0, 0)).toBe(null);
  });
  it("one gets down the stair and up again, and never falls into the shaft", () => {
    const room = stairShaft(), w = newWalker(room.gate.x, room.gate.z, 0, { ground: () => room.gate.y! }); w.y = room.gate.y!; const at = { ground: (x: number, z: number) => { const y = room.floor(x, z, w.y); return y === -Infinity ? w.y : y; }, firm: () => 1 };
    let least = 99, most = 0; const go = (to: (a: number) => number, until: () => boolean, seconds: number): boolean => { for (let i = 0; i < seconds / DT; i++) { const a = Math.atan2(w.x, w.z); w.yaw = to(a); const y0 = w.y; walk(w, legs(0, 1), at, [(p, y) => room.solid(p, y)], DT); most = Math.max(most, Math.abs(w.y - y0)); least = Math.min(least, w.y); if (until()) return true; } return false; };
    // (Straight in, then along the wall: down is towards greater angles.)
    expect(go(() => 0, () => w.z < 3.7, 6)).toBe(true); expect(go((a) => Math.PI / 2 - a - (Math.hypot(w.x, w.z) - 3.75) * 0.8, () => w.y < 0.05, 80), "down: " + [w.x, w.y, w.z].map((q) => q.toFixed(2))).toBe(true); expect(most).toBeLessThan(0.3);
    expect(Math.hypot(w.x, w.z)).toBeLessThan(SHAFT.r); const down = least; expect(down).toBeGreaterThan(-0.3);
    // (And up again; and out of the gate at the top.)
    expect(go((a) => -Math.PI / 2 - a + (Math.hypot(w.x, w.z) - 3.75) * 0.8, () => w.y > SHAFT.top - 0.01, 90), "up: " + [w.x, w.y, w.z].map((q) => q.toFixed(2))).toBe(true); expect(go((a) => -Math.PI / 2 - a + (Math.hypot(w.x, w.z) - 3.75) * 0.8, () => Math.abs(w.x) < 0.4 && w.z > 0, 8)).toBe(true); expect(go(() => Math.PI, () => w.z > room.gate.z - 0.5, 8)).toBe(true);
  });
  it("on the beach one keeps out of the water, of boats and of the rock", () => {
    const room = seaCave(), w = newWalker(PATH.x, -27, 0, { ground: floorAt }); w.y = floorAt(w.x, w.z); let s = 7; const dice = (): number => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 60 * 240; i++) { if (i % 90 === 0) w.yaw = dice() * 7; const x = w.x, z = w.z; walk(w, legs(0, 1), { ground: (a, b) => room.floor(a, b, w.y), firm: () => 1 }, [(p, y) => room.solid(p, y)], DT); expect(Math.hypot(w.x - x, w.z - z)).toBeLessThan(0.5); expect(w.y).toBeGreaterThan(LAKE.water - 0.45); expect(roomFor(w.x, w.z)).toBeGreaterThan(0); }
  });
});
describe("the boat", () => {
  const out = (): Ferry => { const f = newFerry(BERTH.x, BERTH.z, BERTH.turn); pushOff(f); return f; };
  it("lies where one can reach it from the path, and can be pushed off", () => { const f = newFerry(BERTH.x, BERTH.z, BERTH.turn); expect(reaches(f, PATH.x + 0.9, PATH.to + 3.3)).toBe(true); expect(reaches(f, PATH.x, -40)).toBe(false); });
  it("gets out to the middle in about a minute, and glides on between the strokes", () => { const f = out(); let t = 0; while (!f.been && t < 120) { const to = Math.atan2(LIGHT.x - f.x, -(LIGHT.z - f.z)), off = Math.atan2(Math.sin(to - f.yaw), Math.cos(to - f.yaw)); row(f, { x: Math.max(-1, Math.min(1, off * 2)), y: 1 }, DT, none); t += DT; } expect(t).toBeLessThan(75); expect(t).toBeGreaterThan(20); const v = f.speed; rows(f, 0, 0, 3); expect(f.speed).toBeGreaterThan(v * 0.3); expect(Math.hypot(f.x - LIGHT.x, f.z - LIGHT.z)).toBeLessThan(MIDDLE + 3); });
  it("turns on the spot", () => { const f = out(); rows(f, 0, 1, 12); rows(f, 0, 0, 14); const x = f.x, z = f.z, a = f.yaw; rows(f, 1, 0, 12); expect(f.yaw - a).toBeGreaterThan(1.2); expect(Math.hypot(f.x - x, f.z - z)).toBeLessThan(4); });
  it("never gets into rock or a pillar, however one rows, and always comes free again", () => {
    let s = 3; const dice = (): number => (s = (s * 16807) % 2147483647) / 2147483647; for (let k = 0; k < 6; k++) { const f = out(); let x = 0, y = 1; for (let i = 0; i < 60 * 400; i++) { if (i % 240 === 0) { x = dice() * 2 - 1; y = dice() < 0.8 ? 1 : -1; } row(f, { x, y }, DT, none); expect(roomFor(f.x, f.z)).toBeGreaterThan(0.6); expect(under(f)).toBeGreaterThan(-0.4); } for (const p of PILLARS) expect(Math.hypot(f.x - p.x, f.z - p.z)).toBeGreaterThan(p.r); const at = { x: f.x, z: f.z }; let free = 0; for (const [a, b] of [[0, 1], [0, -1], [1, 0.3], [-1, 0.3]]) { rows(f, a, b, 9); free = Math.max(free, Math.hypot(f.x - at.x, f.z - at.z)); } expect(free, `stuck at ${at.x.toFixed(1)}, ${at.z.toFixed(1)}`).toBeGreaterThan(1.5); }
  });
  it("is back at its place for whoever comes again, and can be pushed off once more", () => { const f = out(); rows(f, 0, 1, 30); f.still = 5; moor(f); expect(f).toEqual(newFerry(BERTH.x, BERTH.z, BERTH.turn)); expect(reaches(f, PATH.x + 0.9, PATH.to + 3.3)).toBe(true); pushOff(f); rows(f, 0, 1, 6); expect(f.speed).toBeGreaterThan(0.5); });
  it("lets one out wherever it meets the sand, and never far out", () => { const f = out(); expect(landing({ x: LIGHT.x, z: LIGHT.z })).toBeNull(); rows(f, 0, 1, 8); expect(landing(f)).toBeNull(); f.yaw += Math.PI; f.speed = 0; rows(f, 0, 1, 30); const p = landing(f); expect(p).not.toBeNull(); expect(floorAt(p!.x, p!.z)).toBeGreaterThan(LAKE.water - 0.12); });
});
