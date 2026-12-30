import { beforeAll, describe, expect, it } from "vitest";
import { aim, become, lay, move, newMind, seekBed, think, type Heard, type Mind, type Waters } from "../src/run/whale";
import { MIDDLE } from "../src/world/bones-form";
import { height } from "../src/world/dunes";
import { havensNear } from "../src/world/havens";
import { atHome } from "../src/world/lands";
import { rand2 } from "../src/world/noise";
import { islandsNear } from "../src/world/rocks";
import { newSwell, swellAt } from "../src/world/swell";
import { newBody } from "../src/world/whale-body";
import { BEFORE, clear, deepSand, GRAVEYARD, homeOn, known, MEETS, wayKnown, YARD } from "../src/world/whale-way";

const RANGE = 4300, waters: Waters = { land: height, clear, deep: deepSand }, home = { x: GRAVEYARD.x, z: GRAVEYARD.z, far: RANGE, yard: YARD, gate: BEFORE, sun: true };
beforeAll(() => { while (!known(GRAVEYARD.x, GRAVEYARD.z, RANGE + 1500, 1e5)); });
/** What must never be shaken: haven, rock, another land. Metres to the nearest. */
const rock = (x: number, z: number): number => { let d = atHome(x, z, 300) ? 1e9 : 0; for (const h of havensNear(x, z, 4000)) d = Math.min(d, Math.hypot(h.x - x, h.z - z) - 1200); for (const is of islandsNear(x, z, 2200)) d = Math.min(d, Math.hypot(is.x - x, is.z - z) - is.size); return d; };
/** So high the sand is lifted at the most, over all places about (m). */
function shakes(m: Mind, places: [number, number][]): number { const s = newSwell(); lay(m, 0, newBody(), s, height, null); let most = 0; for (const [x, z] of places) most = Math.max(most, Math.abs(swellAt(x, z, s))); return most; }

describe("where a whale swims", () => {
  it("is deep free sand round the graveyard, and there is enough of it", () => { let free = 0, n = 0; for (let k = 0; k < 4000; k++) { const a = 6.28 * rand2(k, 1, 9), r = RANGE * Math.sqrt(rand2(k, 2, 9)), x = GRAVEYARD.x + Math.sin(a) * r, z = GRAVEYARD.z - Math.cos(a) * r; n++; if (clear(x, z) > 60) { free++; expect(rock(x, z)).toBeGreaterThan(60); expect(Math.hypot(x - MIDDLE.x, z - MIDDLE.z)).toBeGreaterThan(YARD); } } expect(free / n).toBeGreaterThan(0.4); });
  for (const seed of [3, 11, 58]) it("is nowhere else: an hour of wandering, and no wave under rock, havens or bones (" + seed + ")", () => {
    const a = 6.28 * rand2(seed, 5, 9); let x = 0, z = 0; for (let r = 1500; r < 4200; r += 60) { x = GRAVEYARD.x + Math.sin(a) * r; z = GRAVEYARD.z - Math.cos(a) * r; if (clear(x, z) > 160) break; } const m = newMind(home, seed, x, z, seed); let least = Infinity, far = 0, came = 0, high = 0; const been = new Set<string>();
    for (let t = 0; t < 3600; t += 0.1) { think(m, [], waters, 9, 0.1); move(m, waters, 0.1); m.events.length = 0; if (Math.round(t * 10) % 10 === 0) { const s = newSwell(); lay(m, 0, newBody(), s, height, null); if (s.high > 1) least = Math.min(least, rock(s.x, s.z)); high = Math.max(high, s.high); far = Math.max(far, Math.hypot(m.x - MIDDLE.x, m.z - MIDDLE.z)); been.add(Math.round(m.x / 800) + "," + Math.round(m.z / 800)); const bones: [number, number][] = []; if (Math.hypot(m.x - MIDDLE.x, m.z - MIDDLE.z) < 900) { came++; for (let k = 0; k < 40; k++) { const q = k / 40 * 6.283; bones.push([MIDDLE.x + Math.cos(q) * 350, MIDDLE.z + Math.sin(q) * 350]); } expect(shakes(m, bones)).toBeLessThan(0.35); } } }
    expect(least, "its wave and the nearest rock or haven").toBeGreaterThan(20); expect(high).toBeGreaterThan(11); expect(far).toBeLessThan(RANGE + 900); expect(been.size, "it gets about").toBeGreaterThan(20);
  });
  it("never breaks out near rock, a haven, bones, or through the bare floor between two dunes", () => {
    const m = newMind(home, 5, 0, 0, 0); let yes = 0; become(m, "below");
    for (let k = 0; k < 6000; k++) { const a = 6.28 * rand2(k, 3, 9), r = 6000 * Math.sqrt(rand2(k, 4, 9)), x = GRAVEYARD.x + Math.sin(a) * r, z = GRAVEYARD.z - Math.cos(a) * r, w = 6.28 * rand2(k, 5, 9), v = 30 + 30 * rand2(k, 6, 9), h: Heard = { who: "a", x, z, y: height(x, z) + 20, vx: Math.sin(w) * v, vy: 0, vz: -Math.cos(w) * v, above: 20, loud: 1, quiet: 1, sort: k % 5 ? "flies" : "stands" }; const p = aim(m, h, waters); if (!p) continue; yes++;
      for (const on of [-40, 0, 40, 80, 130, 180]) { const px = p.x + Math.sin(p.way) * on, pz = p.z - Math.cos(p.way) * on; expect(rock(px, pz)).toBeGreaterThan(20); expect(Math.hypot(px - MIDDLE.x, pz - MIDDLE.z)).toBeGreaterThan(YARD); } expect(deepSand(p.x, p.z)).toBe(true); }
    expect(yes).toBeGreaterThan(1200);
  });
  it("leads whoever glides behind it to the gate, round the hollow, and turns away there", () => {
    for (const a of [0.4, 2.2, 3.6, 5.2]) {
      let x = 0, z = 0; for (let r = 3600; r > 1200; r -= 60) { x = GRAVEYARD.x + Math.sin(a) * r; z = GRAVEYARD.z - Math.cos(a) * r; if (clear(x, z) > 160) break; } const m = newMind(home, 9, x, z, a + 1), h: Heard = { who: "a", x, z, y: 0, vx: 0, vy: 0, vz: 0, above: 60, loud: 0, quiet: 1, sort: "flies" }; let near = Infinity, home_ = -1, yard = Infinity, led = -1;
      for (let t = 0; t < 700 && home_ < 0; t += 0.1) { h.x = m.x - Math.sin(m.way) * 260; h.z = m.z + Math.cos(m.way) * 260; h.y = height(h.x, h.z) + 60; think(m, [h], waters, 9, 0.1); move(m, waters, 0.1); for (const e of m.events) { if (e === "leads") led = t; if (e === "home") { home_ = t; near = Math.hypot(m.x - BEFORE.x, m.z - BEFORE.z); } } m.events.length = 0; yard = Math.min(yard, Math.hypot(m.x - MIDDLE.x, m.z - MIDDLE.z)); }
      expect(led).toBeGreaterThan(5); expect(home_, "from " + a).toBeGreaterThan(led + 20); expect(near).toBeLessThan(110); expect(yard).toBeGreaterThan(YARD - 15);
      for (let t = 0; t < 60; t += 0.1) { think(m, [], waters, 9, 0.1); move(m, waters, 0.1); } expect(Math.hypot(m.x - MIDDLE.x, m.z - MIDDLE.z), "it has turned away").toBeGreaterThan(700);
    }
  });
  it("lies down at noon where nobody sees it come, and only at noon", () => { const at = (hour: number, near: boolean): string => { const m = newMind(home, 4, -4700, -33300, 1), h: Heard = { who: "a", x: m.x + (near ? 300 : 3000), z: m.z, y: 100, vx: 0, vy: 0, vz: 0, above: 200, loud: 0, quiet: 1, sort: "flies" }; for (let t = 0; t < 40; t += 0.1) { seekBed(m, waters); think(m, [h], waters, hour, 0.1); move(m, waters, 0.1); h.x = m.x + (near ? 300 : 3000); h.z = m.z; } return m.mood; }; expect(at(12, false)).toBe("sleeps"); expect(at(12, true)).not.toBe("sleeps"); expect(at(9, false)).toBe("roams"); expect(at(16, false)).toBe("roams"); });
});
describe("on a journey", () => {
  it("one lives beside some of the crazy ways, always at the same place for the same dice, on free sand not far off the way", () => {
    let yes = 0, asked = 0; const from = { x: -17000, z: -22000 };
    for (let seed = 1; seed <= 60; seed++) { const to = { x: from.x + 10500 * Math.sin(seed), z: from.z - 10500 * Math.cos(seed) }; while (!wayKnown(from, to, 1e5)); const a = homeOn(seed, 3, from, to); expect(homeOn(seed, 3, from, to)).toEqual(a); asked++; if (!a) continue; yes++; expect(clear(a.x, a.z, false)).toBeGreaterThan(200); expect(rock(a.x, a.z)).toBeGreaterThan(200); const l = 10500, off = Math.abs((a.x - from.x) * (to.z - from.z) - (a.z - from.z) * (to.x - from.x)) / l; expect(off).toBeLessThan(760); for (const p of [from, to]) expect(Math.hypot(a.x - p.x, a.z - p.z)).toBeGreaterThan(2900); }
    expect(yes / asked).toBeGreaterThan(MEETS * 0.5); expect(yes / asked).toBeLessThan(MEETS + 0.15);
  });
});
