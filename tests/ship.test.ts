import { describe, expect, it } from "vitest";
import { createFlight } from "../src/flight/flight";
import { HERON } from "../src/flight/spec";
import { newRun, runStep } from "../src/run/run";
import { BIRD, Mould, POINTS } from "../src/render/places/mould";
import { flock } from "../src/render/places/raise";
import { looms, raiseShip } from "../src/render/places/ship";
import { EYES, newWalker, walk, type Underfoot, type Walker } from "../src/walk/walker";
import { out } from "../src/world/couriers";
import { height } from "../src/world/dunes";
import { isBoat, REACH as BOAT } from "../src/world/boat";
import { raiseBoat } from "../src/render/places/boat";
import { firm } from "../src/world/firm";
import { hull, lies } from "../src/world/giant-ground";
import { havensNear } from "../src/world/havens";
import { crustAt, landAt, SALT } from "../src/world/lands";
import { rand2 } from "../src/world/noise";
import { nearestStone, NET, placeIn, placesNear } from "../src/world/places";
import type { Near } from "../src/world/rocks";
import { isShip, REACH, type ShipPlace } from "../src/world/ship";
import { BREACH_AT, BULK, CLIMB, deckAt, FALLEN, FRONT, half, INNER, MAIN, mastAt, OUTER, poopAt, roomAt, SUNK, YARDS } from "../src/world/ship-form";
import { solidAt } from "../src/world/ship-ground";

const all = placesNear(-82000, 2000, 27000).filter((p) => landAt(p.x, p.z).land === "salt"), ships = all.filter(isShip);
/** The ground as the game has it for somebody who walks: the floor under their feet. */
const under = (p: ShipPlace, w: { y: number } | null): Underfoot => ({ ground: (x, z) => Math.max(height(x, z), p.floor!(x, z, w?.y)), firm: (x, z) => p.firm!(x, z, w?.y) });
const own = (p: ShipPlace, x: number, z: number): [number, number] => { const c = Math.cos(p.turn), s = Math.sin(p.turn), dx = x - p.x, dz = z - p.z; return [(c * dx + s * dz) * (p.mirror ? -1 : 1), c * dz - s * dx]; };
/** A spot of the ship in the world: along it, across, up from the old water line. */
const at = (p: ShipPlace, s: number, x: number, y = -SUNK): { x: number; y: number; z: number } => { const [X, Y, Z] = lies(p.ship.h, s, x, y), w = out(p, X, Z); return { x: w.x, y: Y, z: w.z }; };
/** Whether something of it is in somebody's way who stands there. */
function blocked(p: ShipPlace, x: number, y: number, z: number): boolean { const [a, b] = own(p, x, z); return [0.6, 1.1, 1.7].some((up) => solidAt(p.ship.form, ...hull(p.ship.h, a, y + up, b))); }
const toward = (w: Walker, x: number, z: number): number => { const a = Math.atan2(x - w.x, -(z - w.z)) - w.yaw; return Math.atan2(Math.sin(a), Math.cos(a)); };
/** Walks from spot to spot (s, x); gives back how long it took, or Infinity. */
type Way = readonly (readonly [number, number])[];
function go(p: ShipPlace, w: Walker, way: Way, seen?: (w: Walker) => void): number {
  const g = under(p, w); let t = 0;
  for (const [s, x] of way) {
    const to = at(p, s, x, w.y - p.ship.level - SUNK), from = t;
    for (; Math.hypot(w.x - to.x, w.z - to.z) > 0.45; t += 1 / 30) { if (t - from > 40) return Infinity; walk(w, { x: 0, y: 1, run: false, turn: toward(w, to.x, to.z) * 0.25, tilt: 0 }, g, [p.solid], 1 / 30); seen?.(w); }
  }
  return t;
}
const HOLD = [[BREACH_AT, 9.5], [BREACH_AT, 3.0]] as const, UPSTAIRS = [[30.4, -2.6], [INNER.s0 - 0.6, -2.7], [INNER.s1 + 1.0, -2.7]] as const, CABIN = [[43.0, -2.3], [45.4, -2.3], [48.6, 1.9], [52.4, 1.9], [53.0, 2.6], [59.6, 3.0]] as const, POOP = [[38.6, 3.9], [OUTER.s1 + 1.2, 3.9], [58, 2.6]] as const;

describe("the ship in the salt", () => {
  it("stands on firm, dry crust with room to land beside it, rare, and far from havens and its like", () => {
    expect(ships.length).toBeGreaterThan(25);
    for (const p of all) expect(["ship", "boat"]).toContain(p.kind);
    let dry = 0, salt = 0; for (let k = 0; k < 4000; k++) { const x = -82000 + (rand2(k, 1, 700) - 0.5) * 54000, z = 2000 + (rand2(k, 2, 700) - 0.5) * 54000; if (Math.hypot(x + 82000, z - 2000) < 27000 && landAt(x, z).land === "salt") salt++; dry++; }
    const area = salt / dry * 54 * 54, each = area / ships.length;
    expect(each).toBeGreaterThan(25); expect(each).toBeLessThan(52);
    for (const p of ships) {
      expect(firm(p.x, p.z)).toBe(true); expect(height(p.x, p.z)).toBe(SALT); expect(p.ship.level).toBe(SALT);
      for (let q = 0; q < 40; q++) { const r = 112 * Math.sqrt(q / 40), c = crustAt(p.x + Math.cos(q * 2.4) * r, p.z + Math.sin(q * 2.4) * r); expect(c.water).toBe(0); expect(c.thin).toBeLessThan(0.5); }
      for (const o of ships) if (o !== p) expect(Math.hypot(o.x - p.x, o.z - p.z)).toBeGreaterThan(NET);
      for (const h of havensNear(p.x, p.z, 3000)) expect(Math.hypot(h.x - p.x, h.z - p.z)).toBeGreaterThan(1499);
    }
    // Whoever comes out of the dunes can find one.
    expect(Math.min(...ships.map((p) => Math.hypot(p.x + 60000, p.z - 2000)))).toBeLessThan(9000);
    // At home nothing of it is ever found.
    expect(placesNear(0, 0, 9000).some(isShip)).toBe(false);
  }, 60000);

  it("can be explored from the salt to the high deck, over the hold, the stairs and the cabin", () => {
    for (const p of ships.slice(0, 8)) {
      const name = `${p.i},${p.j}`, from = at(p, ...HOLD[0]), w = newWalker(from.x, from.z, 0, under(p, null));
      expect(p.shelter!(w.x, w.z, w.y), name).toBe(0); expect(p.dark!(w.x, w.z, w.y), name).toBe(0);
      expect(go(p, w, HOLD), name + ": in").toBeLessThan(12); expect(p.shelter!(w.x, w.z, w.y), name).toBeGreaterThan(0.2);
      const low = w.y;
      expect(go(p, w, UPSTAIRS), name + ": up").toBeLessThan(40); expect(w.y - low, name).toBeGreaterThan(4); expect(p.shelter!(w.x, w.z, w.y), name).toBe(0); expect(p.dark!(w.x, w.z, w.y), name).toBe(0);
      expect(go(p, w, CABIN), name + ": the cabin").toBeLessThan(40); expect(p.shelter!(w.x, w.z, w.y), name).toBeGreaterThan(0.95);
      expect(go(p, w, [...CABIN].reverse()), name + ": out again").toBeLessThan(40);
      expect(go(p, w, POOP), name + ": the high deck").toBeLessThan(40); expect(w.y - low, name).toBeGreaterThan(7.5); expect(p.shelter!(w.x, w.z, w.y), name).toBe(0);
      expect(go(p, w, [...POOP].reverse()), name + ": down").toBeLessThan(40);
      // And over the salt on the side of the wind down to the ground again.
      expect(go(p, w, [[36, 0.8], [35.6, -4.6], [30, -4.4], [CLIMB, -4.6], [CLIMB, -9], [CLIMB, -21]]), name + ": over the side").toBeLessThan(60); expect(w.y, name).toBeCloseTo(SALT, 1);
    }
  }, 60000);

  it("up over the salt one gets aboard as well, and into the crystals before the bow", () => {
    for (const p of ships.slice(0, 8)) {
      const name = `${p.i},${p.j}`, a = at(p, CLIMB, -21), w = newWalker(a.x, a.z, 0, under(p, null));
      expect(go(p, w, [[CLIMB, -9], [CLIMB, -4.6]]), name).toBeLessThan(40); expect(w.y - SALT, name).toBeGreaterThan(4.5);
      const b = at(p, ...HOLD[0]), v = newWalker(b.x, b.z, 0, under(p, null));
      expect(go(p, v, [...HOLD, [14.4, 1.3], [BULK, 0.55], [9.4, 0.4]]), name).toBeLessThan(40); expect(p.shelter!(v.x, v.z, v.y), name).toBe(1); expect(p.dark!(v.x, v.z, v.y), name).toBeGreaterThan(0.9);
    }
  }, 60000);

  it("nobody gets stuck on it, through a wall or off its decks, however they walk", () => {
    for (const [n, p] of ships.slice(0, 5).entries()) for (const [m, start] of ([[[BREACH_AT, 9.5]], HOLD, [...HOLD, ...UPSTAIRS], [...HOLD, ...UPSTAIRS, ...CABIN], [...HOLD, ...UPSTAIRS, ...POOP]] as Way[]).entries()) for (let who = 0; who < 2; who++) {
      const dice = (k: number): number => rand2(n * 97 + m * 13 + who, k, 777), a = at(p, ...HOLD[0]), w = newWalker(a.x, a.z, 0, under(p, null)), g = under(p, w), name = `${p.i},${p.j}: ${m} ${who}`;
      expect(go(p, w, start), name).toBeLessThan(200);
      let heading = 0, held = 0, last = { x: w.x, z: w.z }, high = w.y;
      for (let t = 0; t < 45; t += 1 / 30) {
        const beat = Math.floor(t / 2.5); heading = beat * 2.4 + dice(2 + beat) * 6.28; const turn = heading - w.yaw;
        walk(w, { x: 0, y: 1, run: dice(100 + beat) < 0.5, turn: Math.atan2(Math.sin(turn), Math.cos(turn)) * 0.25, tilt: 0 }, g, [p.solid], 1 / 30);
        const [X, Z] = own(p, w.x, w.z), where = `${name} at ${t.toFixed(1)} s: s ${(Z + 32).toFixed(2)}, x ${X.toFixed(2)}, ${(w.y - SALT).toFixed(2)} up`;
        if (Math.hypot(w.x - p.x, w.z - p.z) > REACH + 5) break;
        expect(blocked(p, w.x, g.ground(w.x, w.z), w.z), where).toBe(false);
        // Nor does the floor jump under one's feet: nobody falls from one deck to the next.
        expect(Math.abs(w.y - high), where).toBeLessThan(0.24); high = w.y;
        if (t - held > 4) {
          let free = 0;
          if (Math.hypot(w.x - last.x, w.z - last.z) < 0.5) { for (let q = 0; q < 12; q++) { const b = { x: w.x + Math.sin(q / 12 * 6.28) * 0.5, z: w.z - Math.cos(q / 12 * 6.28) * 0.5 }, to = { ...b }; p.solid(to, w.y); if (Math.hypot(to.x - b.x, to.z - b.z) < 0.1) free++; } expect(free, where).toBeGreaterThan(1); }
          held = t; last = { x: w.x, z: w.z };
        }
      }
    }
  }, 110000);

  it("stairs bear, and one neither slides on them nor creeps", () => {
    const p = ships[0], a = at(p, ...HOLD[0]), w = newWalker(a.x, a.z, 0, under(p, null)); go(p, w, [...HOLD, UPSTAIRS[0], UPSTAIRS[1]]);
    let most = 0, slow = 9; const t = go(p, w, [UPSTAIRS[2]], (v) => { most = Math.max(most, v.slide); if (v.y - SALT > 1 && v.y - SALT < 4) slow = Math.min(slow, v.pace); });
    expect(most).toBeLessThan(0.01); expect(slow).toBeGreaterThan(0.7); expect(t).toBeLessThan(12);
  });

  it("is light at the hatch and dark before the bow, and neither ever leaps", () => {
    for (const p of ships.slice(0, 8)) {
      const name = `${p.i},${p.j}`, floor = SALT + 0.3, dark = (s: number, x: number, y: number): number => { const q = at(p, s, x, y - SALT - SUNK); return p.dark!(q.x, q.z, y); }, deep = (s: number, x: number, y: number): number => { const q = at(p, s, x, y - SALT - SUNK); return p.shelter!(q.x, q.z, y); };
      expect(dark(20, 0.5, floor), name).toBeLessThan(0.6); expect(dark(8, 0.4, floor), name).toBeGreaterThan(0.9); expect(dark(20, 3, SALT + 5.4), name).toBe(0); expect(deep(33, 2, floor), name).toBeGreaterThan(0.8); expect(deep(30, -3.5, SALT + 5.4), name).toBe(0);
      for (let s = 13; s < 42; s += 0.2) { expect(Math.abs(dark(s, 1.4, floor) - dark(s + 0.2, 1.4, floor)), `${name} at ${s.toFixed(1)}`).toBeLessThan(0.25); expect(Math.abs(deep(s, 1.4, floor) - deep(s + 0.2, 1.4, floor)), `${name} at ${s.toFixed(1)}`).toBeLessThan(0.2); }
    }
  }, 60000);

  it("keeps three to five things within reach, the rare one where it is darkest", () => {
    let rare = 0;
    for (const p of ships) {
      expect(p.finds.length).toBeGreaterThan(2); expect(p.finds.length).toBeLessThan(6);
      if (p.finds.some((f) => f.kind === "rare")) rare++;
      if (ships.indexOf(p) > 7) continue;
      for (const f of p.finds) {
        const name = `${p.i},${p.j}: ${f.kind}`, on = p.floor!(f.x, f.z, f.y), to = { x: f.x, z: f.z };
        expect(f.y - on, name).toBeGreaterThan(0.03); expect(f.y - on, name).toBeLessThan(0.3);
        p.solid(to, on); expect(Math.hypot(Math.hypot(to.x - f.x, to.z - f.z), EYES), name).toBeLessThan(2.1);
        if (f.kind === "rare") expect(p.dark!(f.x, f.z, on), name).toBeGreaterThan(0.9);
      }
    }
    expect(rare / ships.length).toBeGreaterThan(0.35); expect(rare / ships.length).toBeLessThan(0.85);
  }, 60000);

  it("is as solid as rock for whoever flies, its masts and yards as well", () => {
    const o: Near = { d: 0, nx: 0, ny: 0, nz: 0, rock: null };
    for (const p of ships.slice(0, 8)) {
      const name = `${p.i},${p.j}`, near = (s: number, x: number, y: number): number => { const q = at(p, s, x, y); return p.stone!(q.x, q.y, q.z); };
      for (const s of [10, 22, 40, 55]) for (const side of [1, -1]) for (const y of [0, 2.5]) { expect(Math.abs(near(s, side * half(s, y), y)), `${name} at ${s}`).toBeLessThan(0.7); expect(near(s, side * half(s, y) * 0.4, y), name).toBeLessThan(-0.8); expect(near(s, side * (half(s, y) + 9), y), name).toBeGreaterThan(s === 10 && side > 0 ? 1 : 6); }
      for (const y of [12, 22, 33]) { const m = mastAt(MAIN, y); expect(near(m[2], 0, y), name).toBeLessThan(0); expect(near(m[2] - 8, 5, y), name).toBeGreaterThan(3); }
      for (const q of YARDS) for (const t of [0.05, 0.4, 0.95]) expect(near(q.low[2] + (q.high[2] - q.low[2]) * t, q.low[0], q.low[1] + (q.high[1] - q.low[1]) * t), name).toBeLessThan(0);
      expect(near(FALLEN[1][2], FALLEN[1][0], FALLEN[1][1]), name).toBeLessThan(0);
      // It never leaps, never says there is more room than there is, and points away from what is near.
      for (let k = 0; k < 500; k++) {
        const x = p.x + (rand2(k, 1, 781) - 0.5) * 110, z = p.z + (rand2(k, 2, 781) - 0.5) * 110, y = SALT + rand2(k, 3, 781) * 44, d = p.stone!(x, y, z), e = 0.3;
        for (const [a, b, c] of [[e, 0, 0], [0, e, 0], [0, 0, e]]) expect(Math.abs(p.stone!(x + a, y + b, z + c) - d), `${name}: ${own(p, x, z)} ${y}`).toBeLessThan(d > 12 ? 3 : d > 0 ? 0.75 : 1.6);
        if (Math.hypot(x - p.x, z - p.z) < REACH) { placeIn(p.i, p.j); nearestStone(x, y, z, o); if (d < 6) { expect(o.d).toBeLessThanOrEqual(d); expect(Math.hypot(o.nx, o.ny, o.nz)).toBeCloseTo(1, 3); } }
      }
    }
  }, 60000);

  it("whoever flies into its side is broken by it, and does not come out on the other side", () => {
    for (const p of ships.slice(0, 5)) {
      placeIn(p.i, p.j);
      const from = at(p, 33, -90, 1), to = at(p, 33, 0, 1), f = createFlight(HERON, { x: from.x, z: from.z, y: to.y, heading: Math.atan2(to.x - from.x, -(to.z - from.z)), speed: 45 }), run = newRun(f, f.heading, 1, 5000);
      let least = 1, through = false;
      for (let i = 0; i < 700 && !run.end; i++) { runStep(run, f, { x: 0, y: 0, beat: 0, fold: 0 }, 1 / 120); if (least > 0.99) f.y = to.y; least = Math.min(least, run.hull); if (own(p, f.x, f.z)[0] > 9 && least > 0.99) through = true; }
      expect(through, `${p.i},${p.j}`).toBe(false); expect(run.end === "crashed" || least < 0.99, `${p.i},${p.j}`).toBe(true);
    }
  }, 60000);

  it("is built within its budget, whole and sound, its plainest form first", () => {
    for (const p of ships.slice(0, 12)) {
      const name = `${p.i},${p.j}`, m = new Mould();
      m.clear(p.turn, p.mirror); m.lie(() => 0, () => 0);
      const work = raiseShip(m, p, SALT, flock); let steps = 0, early = Infinity, r = work.next();
      for (; !r.done; r = work.next()) { steps++; if (m.first && early === Infinity) early = steps; }
      const { near, middle, far, birds, cast } = r.value, many = (a: readonly [number, number]): number => (a[1] - a[0]) / 3;
      expect(m.lost, name).toBe(0); expect(m.points, name).toBeLessThan(POINTS - 600);
      expect(many(near), name).toBeLessThan(60000); expect(many(near), name).toBeGreaterThan(30000); expect(many(middle!), name).toBeLessThan(12000); expect(many(far), name).toBeLessThan(5000);
      expect(early / steps, name).toBeLessThan(0.15); expect(m.first!.corners).toBe(far[1]);
      for (let i = far[0]; i < far[1]; i++) expect(m.index[i]).toBeLessThan(m.first!.points);
      const flying = (a: readonly [number, number]): number => { let n = 0; for (let i = a[0]; i < a[1]; i++) if ((m.how[m.index[i] * 4] & 15) === BIRD) n++; return n; };
      for (const form of [near, middle!, far]) expect(flying(form), name).toBe(birds[1] - birds[0]);
      expect(flying(cast), name).toBe(0);
      for (let k = 0; k < m.points; k++) {
        for (let c = 0; c < 3; c++) if (!Number.isFinite(m.at[k * 3 + c])) throw new Error(name + ": a place that is no number");
        for (let c = 0; c < 4; c++) if (!Number.isFinite(m.on[k * 4 + c])) throw new Error(name + ": a point without its numbers");
        // (Nothing of it lies farther out than it says, and hardly anything in the ground.)
        if ((m.how[k * 4] & 15) !== BIRD && Math.hypot(m.at[k * 3], m.at[k * 3 + 2]) > REACH) throw new Error(`${name}: ${m.own(k)}`);
      }
    }
  }, 60000);

  it("only ever grows as one comes nearer, and is itself where one could land", () => {
    for (let d = 4580; d > 20; d -= 20) for (const c of [0, 1]) expect(looms(d - 20)[c] / (d - 20), String(d)).toBeGreaterThan(looms(d)[c] / d);
    expect(looms(600)).toEqual([1, 1]);
  });

  it("is worked out in small steps", () => {
    const far = placesNear(-95000, 12000, 12000).find(isShip)!; let steps = 0;
    for (const _ of far.ship.ready()) steps++;
    expect(steps).toBeGreaterThan(150);
    expect(roomAt(20, 0, 0)).toBe("hold"); expect(roomAt(20, 0, deckAt(20) + 1)).toBeNull(); expect(roomAt(56, 0, deckAt(56) + 1)).toBe("cabin"); expect(roomAt(FRONT + 2, 0, poopAt(FRONT + 2) + 1)).toBeNull();
  }, 60000);
});

describe("the boat in the salt", () => {
  const boats = all.filter(isBoat);
  it("lies here and there where no ship stands, on ground that bears", () => {
    expect(boats.length).toBeGreaterThan(12); expect(boats.length).toBeLessThan(ships.length * 1.6);
    for (const p of boats) { expect(firm(p.x, p.z)).toBe(true); for (const h of havensNear(p.x, p.z, 3000)) expect(Math.hypot(h.x - p.x, h.z - p.z)).toBeGreaterThan(1499); }
  });
  it("can be walked round, not through, and what lies there can be reached", () => {
    for (const p of boats) {
      const name = `${p.i},${p.j}`, in_ = { x: p.x + 0.1, z: p.z }; p.solid(in_, SALT); expect(Math.hypot(in_.x - p.x, in_.z - p.z), name).toBeGreaterThan(1);
      expect(p.finds.length, name).toBeGreaterThan(0);
      for (const f of p.finds) { const to = { x: f.x, z: f.z }; p.solid(to, SALT); expect(Math.hypot(to.x - f.x, to.z - f.z, EYES + SALT - f.y), `${name}: ${f.kind}`).toBeLessThan(2.4); expect(f.y - SALT, name).toBeGreaterThan(0.05); expect(f.y - SALT, name).toBeLessThan(1.1); }
    }
  });
  it("is built small and sound", () => {
    for (const p of boats.slice(0, 8)) {
      const m = new Mould(); m.clear(p.turn, p.mirror); m.lie(() => 0, () => 0); const work = raiseBoat(m, p, SALT, flock); let r = work.next(); while (!r.done) r = work.next();
      expect((r.value.near[1] - r.value.near[0]) / 3).toBeLessThan(6000); expect((r.value.far[1] - r.value.far[0]) / 3).toBeLessThan(1500);
      for (let k = 0; k < m.points; k++) { expect(Number.isFinite(m.at[k * 3] + m.at[k * 3 + 1] + m.at[k * 3 + 2] + m.on[k * 4] + m.on[k * 4 + 2])).toBe(true); if ((m.how[k * 4] & 15) !== BIRD) expect(Math.hypot(m.at[k * 3], m.at[k * 3 + 2])).toBeLessThan(BOAT); }
    }
  });
});
