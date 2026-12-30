import { describe, expect, it } from "vitest";
import { BASIN, POOL, POOLS, SALT, SLUICE } from "../src/inside/salt/hall";
import { saltHouse } from "../src/inside/salt/house";
import { DRY, newSluice, stepSluice, TURNS } from "../src/inside/salt/sluice";
import { day, SHELLS } from "../src/inside/salt/shells";
import { keepOut } from "../src/inside/keep";
import { newLife, PATIENCE, ROOM, type Guest, type Life } from "../src/inside/life";
import type { House } from "../src/inside/house";

const DT = 1 / 30, all = (): boolean => true;
interface Walks { x: number; z: number; y: number }
/** Walks straight towards a place in a part for so many seconds, and slides along whatever is in the way; true if they get there. Nobody may be thrown farther than a step. */
function go(h: House, w: Walks, k: number, x: number, z: number, life: Life | null = null, open = all): boolean {
  const o = { x: 0, z: 0 }; h.back(k, x, z, o); const to = { ...o };
  for (let i = 0; i < 60 * 30; i++) {
    const dx = to.x - w.x, dz = to.z - w.z, d = Math.hypot(dx, dz); if (d < 0.16) return true; const was = { x: w.x, z: w.z }, step = Math.min(d, 1.6 * DT), at = { x: w.x + dx / d * step, z: w.z + dz / d * step }; keepOut(h, life, at, was, w.y, open);
    expect(Math.hypot(at.x - was.x, at.z - was.z), `thrown at ${was.x.toFixed(2)} ${was.z.toFixed(2)} (${w.y.toFixed(2)})`).toBeLessThan(0.42); w.x = at.x; w.z = at.z; const y = h.floor(w.x, w.z, w.y); expect(y, `no floor at ${w.x.toFixed(2)} ${w.z.toFixed(2)}`).toBeGreaterThan(-4); expect(Math.abs(y - w.y), `a step of ${(y - w.y).toFixed(2)} at ${w.x.toFixed(2)} ${w.z.toFixed(2)}`).toBeLessThan(0.62); w.y = y;
  }
  return false;
}
const start = (): Walks => ({ x: 0, z: SALT.z1 + 0.5, y: 0 }), at = (h: House, name: string): number => h.parts.findIndex((p) => p.name === name);

describe("the white house", () => {
  for (const kind of [0, 1, 2]) it("one gets from the gate into every room and out again: order " + kind, () => {
    const h = saltHouse(kind), w = start(); expect(go(h, w, 0, 3.7, 14.4)).toBe(true);
    for (const name of ["salt-garden", "salt-pan", "salt-rest"]) {
      const k = at(h, name), door = { x: 0, z: 0 }; h.back(k, 0, 11.2, door); const L = Math.sign(door.x) * 3.75; if (Math.sign(w.x) !== Math.sign(L)) { expect(go(h, w, 0, w.x, -1.65)).toBe(true); expect(go(h, w, 0, L, -1.65)).toBe(true); } expect(go(h, w, 0, L, door.z)).toBe(true); expect(go(h, w, k, 0, 11.6)).toBe(true); expect(go(h, w, k, 0, 15.1)).toBe(true); expect(h.part(w.x, w.z)).toBe(k); expect(go(h, w, k, 0, 11.2)).toBe(true); expect(h.part(w.x, w.z)).toBe(0); expect(go(h, w, 0, L, door.z)).toBe(true);
    }
    expect(go(h, w, 0, w.x, 14.4)).toBe(true); expect(go(h, w, 0, 0, 16.2)).toBe(true);
  });
  it("nobody walks into the water, wherever they push", () => {
    const h = saltHouse(0), o = { x: 0, z: 0 }; let s = 7; const dice = (): number => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let n = 0; n < 400; n++) { const p = { x: (dice() - 0.5) * 11, z: SALT.z0 + 0.4 + dice() * 33 }; h.solid(p, 0, all); h.solid(p, 0, all); for (const q of POOLS) expect(Math.abs(p.x) < POOL && p.z > q.z0 && p.z < q.z1, `${p.x.toFixed(2)} ${p.z.toFixed(2)}`).toBe(false); expect(Number.isFinite(h.floor(p.x, p.z, 0))).toBe(true); } void o;
  });
  it("the hatch is shut while water stands in the basin; then one gets down the steps, to the shells, and up again", () => {
    const h = saltHouse(1), w = start(), H = at(h, "salt-shells"); h.opened = 1; expect(go(h, w, 0, 3.75, 14)).toBe(true); expect(go(h, w, 0, 3.75, -6.9)).toBe(true); expect(go(h, w, 0, 1.5, -6.65)).toBe(true); expect(go(h, w, 0, 0, -7.7)).toBe(true); expect(go(h, w, 0, 0, -13.6)).toBe(true); expect(w.y).toBeCloseTo(BASIN.floor, 1); expect(go(h, w, H, 0, 17.4)).toBe(true); expect(h.part(w.x, w.z)).toBe(H); expect(go(h, w, H, 1.6, 19.8)).toBe(true); expect(go(h, w, H, 0.55, SHELLS.z + 1.35)).toBe(true);
    expect(go(h, w, H, 0, 16.6)).toBe(true); expect(go(h, w, 0, 0, -13.0)).toBe(true); expect(go(h, w, 0, 0, -7.6)).toBe(true); expect(w.y).toBe(0); expect(go(h, w, 0, 0, -6.7)).toBe(true);
    const u = { x: 0, z: -14.2, y: BASIN.floor }; h.opened = 0.5; expect(go(h, u, H, 0, 17)).toBe(false); expect(h.part(u.x, u.z)).toBe(0);
  });
  it("one sees no more of it than one can", () => {
    const h = saltHouse(0), H = at(h, "salt-shells"); expect(h.seen(H, 0, -8)).toBe(false); h.opened = 1; expect(h.seen(H, 0, -8)).toBe(true); expect(h.seen(H, 0, 10)).toBe(false); for (const k of [1, 2, 3]) { const o = { x: 0, z: 0 }; h.back(k, 0, 10, o); expect(h.seen(k, o.x, o.z)).toBe(true); h.back(k, 0, 16, o); expect(h.part(o.x, o.z)).toBe(k); expect(h.seen(0, o.x, o.z)).toBe(true); expect(h.seen(H, o.x, o.z)).toBe(false); }
  });
});
describe("the garden", () => {
  it("nowhere hangs a bough so low that somebody has it in their face, least of all where one works", () => {
    const h = saltHouse(0), { room } = h.parts[at(h, "salt-garden")], hangs = room.surfaces.filter((s) => /^(bough|crust|blossom)/.test(s.name)); let low = 9, beside = 9; expect(hangs.length).toBeGreaterThan(20);
    for (const s of hangs) for (let i = 0; i <= s.nu; i++) for (let j = 0; j <= s.nv; j++) { const [x, y, z] = s.at(i / s.nu, j / s.nv), p = { x, z }; room.solid(p, 0); if (Math.hypot(p.x - x, p.z - z) < 0.3) low = Math.min(low, y); for (const [wx, wz] of [[1.73, 17.35], [-1.73, 18.4]]) if (Math.hypot(x - wx, z - wz) < 0.45) beside = Math.min(beside, y); } expect(low).toBeGreaterThan(1.93); expect(beside).toBeGreaterThan(2.2);
  });
});
describe("the sluices", () => {
  it("one turns the wheel for a while; then the pools run, the basin runs dry, and the hatch opens", () => {
    const s = newSluice(), what: (string | null)[] = []; let t = 0; for (; t < TURNS + 1.2; t += DT) what.push(stepSluice(s, true, DT)); expect(s.up).toBe(1); expect(s.runs).toBeGreaterThan(0.5); const before = [...s.levels]; for (; t < 30; t += DT) what.push(stepSluice(s, false, DT));
    expect(before[4]).toBeGreaterThan(-1.8); expect(s.levels[4]).toBeCloseTo(DRY, 2); expect(s.hatch).toBe(1); expect(what.filter((q) => q === "knocks").length).toBe(1); expect(what.filter((q) => q === "opens").length).toBe(1); POOLS.forEach((p, k) => { expect(s.levels[k]).toBeLessThan(p.level); expect(s.levels[k]).toBeGreaterThan(p.level - 0.1); });
  });
  it("whoever lets go too early sees the boards sink back", () => { const s = newSluice(); for (let t = 0; t < 2; t += DT) stepSluice(s, true, DT); const up = s.up; expect(up).toBeGreaterThan(0.15); for (let t = 0; t < 14; t += DT) stepSluice(s, false, DT); expect(s.up).toBe(0); expect(s.levels[4]).toBe(BASIN.level); });
});
describe("the calendar", () => { it("has a shell for every day, larger from ring to ring, none on another", () => { const all_ = Array.from({ length: 364 }, (_, n) => day(n)); expect(all_.filter((d) => d.moon).length).toBe(13); for (let n = 28; n < 364; n++) expect(all_[n].size).toBeGreaterThan(all_[n - 28].size); for (let n = 1; n < 364; n++) { const a = all_[n], b = all_[n - 1], d = Math.hypot(Math.cos(a.a) * a.r - Math.cos(b.a) * b.r, Math.sin(a.a) * a.r - Math.sin(b.a) * b.r); if (n % 28) expect(d).toBeGreaterThan(a.size * 1.2); } }); });

const guestAt = (x: number, z: number, y = 0): Guest => ({ x, y, z, yaw: 0, pace: 0 }), run = (l: Life, g: Guest, s: number, each: (t: number) => void = () => {}): void => { for (let t = 0; t < s; t += DT) { l.step(DT, g); each(t); } };
describe("who lives there", () => {
  for (const kind of [0, 1, 2]) it("everybody stands on a floor, in nothing and on nobody, for ten minutes: order " + kind, () => {
    const h = saltHouse(kind), l = newLife(h, 40 + kind, 13), g = guestAt(0, 40); expect(l.people.filter(Boolean).length).toBeGreaterThan(8);
    run(l, g, 600, (t) => { if (Math.round(t / DT) % 15) return; for (const [i, p] of l.people.entries()) { if (!p) continue; const k = h.part(p.x, p.z); if (k === 0 && !p.seat) { for (const q of POOLS) expect(Math.abs(p.x) < POOL + 0.1 && p.z > q.z0 && p.z < q.z1, `${i} in the water at ${p.x.toFixed(2)} ${p.z.toFixed(2)}`).toBe(false); expect(Math.abs(p.x)).toBeLessThan(SALT.w + 0.9); } for (const [j, q] of l.people.entries()) if (q && j > i && Math.hypot(p.x - q.x, p.z - q.z) < 0.34 && Math.abs(p.y - q.y) < 1) throw new Error(`${i} and ${j} stand in each other at ${p.x.toFixed(2)} ${p.z.toFixed(2)}`); } });
  });
  for (const kind of [0, 1, 2]) it("somebody shows the way to the wheel, and then down the steps: order " + kind, () => {
    const h = saltHouse(kind), l = newLife(h, 11 + kind, 14), g = guestAt(3.0, 6); let led = -1, wheel = 1e9, met = false; run(l, g, PATIENCE + 150, () => { if (l.leads >= 0) { led = l.leads; const p = l.people[led]!, d = Math.hypot(p.x - g.x, p.z - g.z); /* (Whoever sees somebody coming over waits for them.) */ met ||= p.does === "beckons" && d < 7; if (met && d > 2.2) { const a = { x: g.x + (p.x - g.x) / d * 1.4 * DT, z: g.z + (p.z - g.z) / d * 1.4 * DT }; h.solid(a, 0, all); g.x = a.x; g.z = a.z; } if (p.does === "points") wheel = Math.min(wheel, Math.hypot(p.x - SLUICE.x, p.z - SLUICE.z)); } }); expect(led).toBeGreaterThanOrEqual(0); expect(wheel).toBeLessThan(1.8);
  });
  it("one never gets into anybody", () => { const h = saltHouse(2), l = newLife(h, 5, 12), g = guestAt(0, 40); run(l, g, 1); for (const p of l.people) { if (!p || p.does === "sleeps") continue; const w = { x: p.x + 0.2, z: p.z + 0.1 }; l.solid(w, p.y); expect(Math.hypot(w.x - p.x, w.z - p.z)).toBeGreaterThan(ROOM - 0.2); } });
});
