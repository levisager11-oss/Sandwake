import { describe, expect, it } from "vitest";
import { HIDDEN } from "../src/inside/dunes/hidden";
import { LOFT } from "../src/inside/dunes/loft";
import { WEAVE } from "../src/inside/dunes/folk";
import { dunesHouse } from "../src/inside/dunes/house";
import type { House } from "../src/inside/house";
import { HOUSES } from "../src/inside/kinds";
import { newLife, PATIENCE, type Guest, type Life } from "../src/inside/life";

const DT = 1 / 30, guestAt = (x: number, z: number, y = 0): Guest => ({ x, y, z, yaw: 0, pace: 0 });
const run = (l: Life, g: Guest, seconds: number, each?: (t: number) => void): void => { for (let i = 0; i < seconds / DT; i++) { l.step(DT, g); each?.(i * DT); } };
/** Is that place inside of anything? */
function stuck(h: House, x: number, z: number, y: number): number { const at = { x, z }; h.solid(at, y, () => true); return Math.hypot(at.x - x, at.z - z); }

describe("the people of a haven", () => {
  it("everybody has a place, by day more of them than at night, and always the same in the same haven", () => {
    for (const kind of [0, 1, 2]) {
      const h = dunesHouse(kind), day = newLife(h, 77 + kind, 13), night = newLife(h, 77 + kind, 1), many = (l: Life): number => l.people.filter(Boolean).length; expect(many(day)).toBeGreaterThan(9); expect(many(day)).toBeLessThan(15); expect(many(night)).toBeLessThan(many(day)); expect(newLife(h, 77 + kind, 13).people).toEqual(day.people);
      for (const p of day.people) if (p && p.pace === 0 && !["sits", "sleeps", "squats", "sews", "tends"].includes(p.does)) expect(stuck(h, p.x, p.z, p.y), JSON.stringify(p)).toBeLessThan(0.25);
    }
  });
  it("the one with the green mask is in about every third haven", () => { let n = 0; for (let k = 0; k < 300; k++) if (newLife(dunesHouse(0), 1000 + k * 37, 12).people.some((p) => p?.mask === "green")) n++; expect(n).toBeGreaterThan(65); expect(n).toBeLessThan(135); });
  it("whoever goes about does not go through walls, does not jump, and gets round", () => {
    for (const kind of [0, 1, 2]) {
      const h = dunesHouse(kind), l = newLife(h, 5 + kind, 11), g = guestAt(0, -40), was = l.people.map((p) => p && { ...p }); let went = 0; const rooms = new Set<number>();
      run(l, g, 150, () => l.people.forEach((p, n) => { const b = was[n]; if (!p || !b) return; const d = Math.hypot(p.x - b.x, p.z - b.z); expect(d).toBeLessThan(0.12); if (p.pace > 0.1) { went += d; rooms.add(h.part(p.x, p.z)); expect(stuck(h, p.x, p.z, p.y), `${n} at ${p.x} ${p.z}`).toBeLessThan(0.3); } Object.assign(b, p); })); expect(went).toBeGreaterThan(40); expect(rooms.size).toBeGreaterThan(1);
    }
  });
  it("beckons after two minutes, leads whoever follows to the last sail, and goes back to work", () => {
    for (const kind of [0, 1, 2]) {
      const h = dunesHouse(kind), l = newLife(h, 3 + kind, 14), LO = h.parts.findIndex((p) => p.name === "loft"), g = guestAt(0, 0), o = { x: 0, z: 0 }; const them = l.people.findIndex((p) => p?.does === "sits"), home = { ...l.people[them]! }; expect(home.x || home.z).toBeTruthy();
      // One stands about in the hall, some metres from somebody who sits there.
      const r = Math.hypot(home.x, home.z); g.x = home.x / r * 7; g.z = home.z / r * 7; run(l, g, PATIENCE - 2); expect(l.leads).toBe(-1); run(l, g, 4); expect(l.leads).toBeGreaterThanOrEqual(0); const n = l.leads; let pointed = false, far = 0;
      run(l, g, 190, () => { const p = l.people[n]!; if (l.leads < 0) return; const d = Math.hypot(p.x - g.x, p.z - g.z); far = Math.max(far, d); if (d > 2.2) { g.x += (p.x - g.x) / d * 1.6 * DT; g.z += (p.z - g.z) / d * 1.6 * DT; } if (p.does === "points") { pointed = true; h.back(LO, HIDDEN.x, HIDDEN.z - 1, o); g.x = o.x; g.z = o.z; } });
      expect(pointed).toBe(true); expect(far).toBeLessThan(9.5); expect(l.found).toBe(true); expect(l.leads).toBe(-1); const p = l.people[n]!; run(l, g, 5); expect(Math.hypot(p.x - l.people[n]!.x, p.z - l.people[n]!.z)).toBeLessThan(0.05);
    }
  });
  it("whoever pays no heed is left alone; whoever has found it, or is about to, is never beckoned", () => {
    const h = dunesHouse(1), l = newLife(h, 9, 14), s = l.people.find((p) => p?.does === "sits")!, r = Math.hypot(s.x, s.z), g = guestAt(s.x / r * 6, s.z / r * 6); let calls = 0; run(l, g, 215, () => { calls += l.said.filter((q) => q.mood === "calls").length; }); expect(calls).toBe(1); expect(l.leads).toBe(-1);
    const m = newLife(h, 9, 14), o = { x: 0, z: 0 }; h.back(4, HIDDEN.x, HIDDEN.z, o); run(m, guestAt(o.x, o.z), 3); expect(m.found).toBe(true); g.x = s.x / r * 6; g.z = s.z / r * 6; let any = 0; run(m, g, 400, () => { any += +(m.leads >= 0); }); expect(any).toBe(0);
    const k = newLife(h, 9, 14); h.back(1, 1.6, LOFT.z1 - 0.7, o); any = 0; run(k, guestAt(o.x, o.z), 200, () => { any += +(k.leads >= 0); }); expect(any).toBe(0);
  });
  it("leaves the ways free on which one walks, and looks up when one comes near", () => {
    const h = dunesHouse(0), l = newLife(h, 21, 12), still = l.people.filter((p) => p && p.does !== "carries").map((p) => p!), o = { x: 0, z: 0 }; for (let i = 1; i < WEAVE.length; i++) for (let t = 0; t <= 1; t += 0.1) { h.back(1, WEAVE[i - 1][0] + (WEAVE[i][0] - WEAVE[i - 1][0]) * t, WEAVE[i - 1][1] + (WEAVE[i][1] - WEAVE[i - 1][1]) * t, o); for (const p of still) expect(Math.hypot(p.x - o.x, p.z - o.z)).toBeGreaterThan(0.7); }
    for (let k = 0; k < 40; k++) for (const [n, p] of still.entries()) if (Math.abs(p.y) < 1) { const a = k / 40 * Math.PI * 2, x = Math.sin(a) * 6.3, z = Math.cos(a) * 6.3; expect(Math.hypot(p.x - x, p.z - z), `person ${n}`).toBeGreaterThan(0.75); }
    const p = l.people.find((q) => q?.does === "stands" && h.part(q.x, q.z) === 0 && q.y === 0)!; let looked = false; run(l, guestAt(p.x * 0.7, p.z * 0.7), 3, () => { looked ||= !!p.looks && Math.abs(p.looks[0] - p.x * 0.7) < 1; }); expect(looked).toBe(true);
  });
  it("whoever leads walks round a guest who stands in their way", () => {
    const h = dunesHouse(0), l = newLife(h, 3, 14), s = l.people.find((p) => p?.does === "sits")!, r = Math.hypot(s.x, s.z), g = guestAt(s.x / r * 6, s.z / r * 6); run(l, g, PATIENCE + 4); const n = l.leads; expect(n).toBeGreaterThanOrEqual(0); let least = 9, moved = 0; const from = { ...l.people[n]! };
    // One steps right before them again and again, and stands there.
    run(l, g, 60, (t) => { const p = l.people[n]!; if (l.leads < 0) return; if (t % 8 < DT) { g.x = p.x + Math.sin(p.yaw) * 0.85; g.z = p.z - Math.cos(p.yaw) * 0.85; } l.solid(g, 0); least = Math.min(least, Math.hypot(p.x - g.x, p.z - g.z)); moved = Math.max(moved, Math.hypot(p.x - from.x, p.z - from.z)); }); expect(moved).toBeGreaterThan(8); expect(least).toBeGreaterThan(0.38);
  });
  it("speaks now and then, never all at once", () => { const l = newLife(dunesHouse(2), 31, 12), g = guestAt(0, 6); let said = 0, most = 0; run(l, g, 120, () => { said += l.said.length; most = Math.max(most, l.said.length); }); expect(said).toBeGreaterThan(4); expect(said).toBeLessThan(60); expect(most).toBeLessThan(4); });
  it("nobody stays stuck before a guest who stands in their way, wherever that is, or comes too near", () => {
    const house = dunesHouse(0), free = newLife(house, 17, 11), way: [number, number][] = []; for (let t = 0; t < 60; t += 1 / 30) { free.step(1 / 30, { x: 0, y: 5.2, z: 11.9, yaw: 0, pace: 0 }); const c = free.people[8]!; if (c.pace > 0.3 && house.part(c.x, c.z) === 0 && Math.hypot(c.x, c.z) < 10) way.push([c.x, c.z]); }
    for (const k of [0.15, 0.3, 0.45, 0.6, 0.8]) {
      const [x, z] = way[Math.floor(way.length * k)], life = newLife(house, 17, 11), guest = { x, y: 0, z, yaw: 0, pace: 0 }; let still = 0, longest = 0, nearest = 9, walked = 0, last = life.people[8]!, px = last.x, pz = last.z;
      for (let t = 0; t < 110; t += 1 / 30) { life.step(1 / 30, guest); last = life.people[8]!; const d = Math.hypot(last.x - px, last.z - pz); walked += d; px = last.x; pz = last.z; const g = Math.hypot(last.x - x, last.z - z); if (t > 2) nearest = Math.min(nearest, g); if (g < 1.6 && last.pace < 0.1) { still += 1 / 30; longest = Math.max(longest, still); } else still = 0; }
      expect(longest, "stands before the guest").toBeLessThan(9); expect(nearest, "comes near").toBeGreaterThan(0.7); expect(walked).toBeGreaterThan(35);
    }
  });
  it("whoever gets up from a seat stands before it, not in it, and sits down on it again", () => {
    const house = dunesHouse(0), life = newLife(house, 17, 11), s0 = { ...life.people[11]! }, r = Math.hypot(s0.x, s0.z), guest = { x: s0.x * (r - 3.4) / r, y: 0, z: s0.z * (r - 3.4) / r, yaw: 0, pace: 0 }; let up = 0, t = 0;
    for (; t < 400; t += 1 / 30) { life.step(1 / 30, guest); const p = life.people[11]!; if (p.does !== "sits" && p.pace < 0.05 && life.leads === 11) { up++; if (up > 45) expect(Math.hypot(p.x - s0.x, p.z - s0.z)).toBeGreaterThan(0.4); } if (up && life.leads < 0) break; }
    expect(up).toBeGreaterThan(60); for (let k = 0; k < 90; k++) life.step(1 / 30, guest); const p = life.people[11]!; expect(p.does).toBe("sits"); expect(Math.hypot(p.x - s0.x, p.z - s0.z)).toBeLessThan(0.05);
  });
  it("a guest who walks after whoever beckons gets to the hidden room in every house, and nobody walks through anybody", () => {
    for (const kind of [0, 1, 2]) for (const seed of [17, 48, 203]) {
      const h = dunesHouse(kind), L = newLife(h, seed, 13.5), q = L.people[11]!, r = Math.hypot(q.x, q.z), w = { x: q.x * (r - 4) / r, y: 0, z: q.z * (r - 4) / r, yaw: 0, pace: 0 }, way: [number, number][] = []; let there = false, close = 9, whom = "", leader = -1;
      for (let i = 0; i < 30 * 260 && !there; i++) {
        const m = L.leads >= 0 ? L.people[L.leads]! : null; if (m) leader = L.leads;
        if (m) { const l = way[way.length - 1]; if (!l || Math.hypot(l[0] - m.x, l[1] - m.z) > 0.15) way.push([m.x, m.z]); if (Math.hypot(m.x - w.x, m.z - w.z) > 2.2) { while (way.length > 1 && Math.hypot(way[0][0] - w.x, way[0][1] - w.z) < 0.7) way.shift(); const [gx, gz] = way[0], d = Math.hypot(gx - w.x, gz - w.z), s = Math.min(d, 1.6 / 30); if (d > 0.01) { w.x += (gx - w.x) / d * s; w.z += (gz - w.z) / d * s; } } h.solid(w, 0, () => true); L.solid(w, 0); there = m.does === "points"; }
        L.step(1 / 30, w);
        if (i > 60) for (let a = 0; a < 14; a++) for (let b = a + 1; b < 14; b++) { const p = L.people[a], o = L.people[b]; if (!p || !o || Math.abs(p.y - o.y) > 1 || p.pace < 0.05 && o.pace < 0.05) continue; const d = Math.hypot(p.x - o.x, p.z - o.z); if (d < close) { close = d; whom = a + " and " + b; } }
      }
      expect(there, "gets there: house " + kind + ", seed " + seed + ", led by " + leader).toBe(true); expect(close, "house " + kind + ", seed " + seed + ": " + whom).toBeGreaterThan(0.42);
    }
  });
});

describe("the people of a cold haven", () => {
  const cold = (h: House): House => Object.assign(h, { cold: true }), LIVED = Object.entries(HOUSES).filter(([kind]) => kind !== "left" && kind !== "sea" && kind !== "whale");
  it("are few, always the same ones, and somebody is there who plays", () => {
    for (const [kind, make] of LIVED) for (const hour of [12, 23]) {
      const l = newLife(cold(make!(1)), 77, hour), many = l.people.filter(Boolean).length, all = newLife(make!(1), 77, hour).people.filter(Boolean).length;
      expect(many, kind).toBeGreaterThanOrEqual(2); expect(many, kind).toBeLessThanOrEqual(5); expect(many, kind).toBeLessThan(all); expect(newLife(cold(make!(1)), 77, hour).people.map((p) => p?.id)).toEqual(l.people.map((p) => p?.id)); if (newLife(make!(1), 77, hour).people[l.player]) expect(l.people[l.player], kind).toBeTruthy();
    }
  });
  it("watch, and hardly say a word", () => {
    for (const [kind, make] of LIVED) {
      const h = cold(make!(0)), l = newLife(h, 5, 12), p = l.people.find((q) => q && q.does !== "sleeps" && h.part(q.x, q.z) === 0) ?? l.people.find((q) => q && q.does !== "sleeps")!, g = guestAt(p.x + 2.6, p.z, p.y); let looks = 0, all = 0; const said: string[] = [];
      run(l, g, 90, () => { g.x = p.x + 2.6; g.y = p.y; g.z = p.z; all++; if (p.looks) looks++; for (const q of l.said) said.push(q.mood); }); expect(looks / all, kind).toBeGreaterThan(0.6); expect(said.length, kind).toBeLessThan(5); for (const mood of ["greets", "laughs", "hums", "agrees", "calls"]) expect(said, kind).not.toContain(mood);
    }
  });
  it("still show the way to whoever has not found it, without a word", () => {
    for (const [kind, make] of LIVED) {
      const h = cold(make!(0)), l = newLife(h, 5, 12); let led = false; const { gate } = h.parts[0].room; run(l, guestAt(gate.x, gate.z - 1, h.floor(gate.x, gate.z - 1, 9)), PATIENCE + 2, () => { if (l.leads >= 0) led = true; }); // (Who it is that knows the way is not said: so one goes to everybody.)
      for (const p of l.people) { if (!p || led) continue; const g = guestAt(p.x + 1.8, p.z, p.y); run(l, g, 3, () => { if (l.leads >= 0) led = true; expect(l.said.map((q) => q.mood)).not.toContain("calls"); }); } expect(led, kind).toBe(true);
    }
  });
});
