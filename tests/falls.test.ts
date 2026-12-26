import { describe, expect, it } from "vitest";
import { createFlight } from "../src/flight/flight";
import { SPECS } from "../src/flight/spec";
import { freeRun, runStep } from "../src/run/run";
import { raiseFalls as build } from "../src/render/places/falls";
import { BIRD, Mould, POINTS } from "../src/render/places/mould";
import { flock } from "../src/render/places/raise";
import { fillPatch, KINDS, newPatch, PATCH, STRIDE } from "../src/render/scatter/place";
import { EYES, newWalker, walk, type Underfoot, type Walker } from "../src/walk/walker";
import { wallNear } from "../src/world/canyon";
import { out } from "../src/world/couriers";
import { height } from "../src/world/dunes";
import { isFalls, LIP, REACH, type FallsPlace } from "../src/world/falls";
import { brookAt, BROOK, brookOver, FACE, fallIn, FALLS, FAR, LEDGE, ownOf, POOL, worldOf, type Fall } from "../src/world/falls-site";
import { HALL, ROOM } from "../src/world/falls-form";
import { depthOf, FLOOR, floorAt, landAt, rimAt } from "../src/world/lands";
import { rand2 } from "../src/world/noise";
import { nearestStone, NET, placeIn, placesNear } from "../src/world/places";
import { islandsNear, type Near } from "../src/world/rocks";

const near = placesNear(0, -58000, 14000).filter(isFalls), LEVEL = FLOOR + LEDGE;
/** The ground as the game has it for somebody who walks. */
const under = (p: FallsPlace, w: { y: number } | null): Underfoot => ({ ground: (x, z) => { const on = Math.hypot(p.x - x, p.z - z) < REACH ? p.floor!(x, z, w?.y) : -Infinity; return on > -Infinity ? on : height(x, z); }, firm: (x, z) => p.firm!(x, z, w?.y) });
const toward = (w: Walker, x: number, z: number): number => { const a = Math.atan2(x - w.x, -(z - w.z)) - w.yaw; return Math.atan2(Math.sin(a), Math.cos(a)); };
type Way = readonly (readonly [number, number])[];
/** Walks from spot to spot (in the space of the fall); gives back how long it took, or Infinity. */
function go(p: FallsPlace, w: Walker, way: Way, seen?: () => void): number {
  const g = under(p, w); let t = 0;
  for (const [x, z] of way) { const to = out(p, x, z), from = t; for (; Math.hypot(w.x - to.x, w.z - to.z) > 0.45; t += 1 / 30) { if (t - from > 45) return Infinity; walk(w, { x: 0, y: 1, run: false, turn: toward(w, to.x, to.z) * 0.25, tilt: 0 }, g, [p.solid], 1 / 30); seen?.(); } }
  return t;
}
const start = (p: FallsPlace, x: number, z: number): Walker => { const a = out(p, x, z); return newWalker(a.x, a.z, 0, under(p, null)); };
const LEFT = [[23, -21], [18.5, -18.2], [12.5, -13.6], [3, -12.6]] as const, RIGHT = [[-23, -21], [-18.5, -18.2], [-12.5, -13.6], [-2, -12.6]] as const, IN = [[0.3, -8], [0.8, -4], [HALL[0], HALL[1]]] as const, ON = [[-3.2, 5.6], [-5.2, 9.4], [-4.0, 13.0], [ROOM[0], ROOM[1]]] as const;

describe("the waterfalls of the canyon", () => {
  const all: Fall[] = []; let area = 0;
  for (let a = -9; a <= 8; a++) for (let b = -23; b <= -10; b++) { const f = fallIn(a, b); if (f) all.push(f); for (let q = 0; q < 16; q++) if (landAt((a + (q % 4 + 0.5) / 4) * FALLS, (b + (Math.floor(q / 4) + 0.5) / 4) * FALLS).land === "canyon") area += (FALLS / 1000) ** 2 / 16; }

  it("there is one in 25 to 40 km², and one is easily found from the dunes", () => {
    expect(all.length).toBeGreaterThan(100); expect(area / all.length).toBeGreaterThan(25); expect(area / all.length).toBeLessThan(40);
    expect(near.some((p) => Math.hypot(p.x, p.z + 52500) < 9000)).toBe(true);
    // Each is a place of the net, and at home there is none.
    for (const f of all.filter((o) => Math.hypot(o.x, o.z + 58000) < 13000)) { const j = Math.floor(f.z / NET), i = Math.floor(f.x / NET - (j & 1) * 0.5), edge = Math.min(((f.x / NET - (j & 1) * 0.5) % 1 + 1) % 1, ((f.z / NET) % 1 + 1) % 1); if (edge * NET > REACH + 12 && (1 - edge) * NET > REACH + 12) { const p = placeIn(i, j); if (p) { expect(p.kind).toBe("falls"); expect(p.x).toBe(f.x); } } }
    expect(placesNear(0, 0, 9000).some(isFalls)).toBe(false);
  }, 60000);

  it("each comes down where the river runs, into water, with a level bank beside it, from a bed on the plateau", () => {
    for (const f of all) {
      const name = `${Math.round(f.x)}, ${Math.round(f.z)}`, on = (x: number, z: number): number => height(...worldOf(f, x, z));
      expect(depthOf("canyon", f.x, f.z), name).toBeGreaterThan(3000);
      expect(on(0, POOL.z), name).toBeCloseTo(FLOOR, 1); expect(floorAt(...worldOf(f, 0, POOL.z), FLOOR), name).toBe("water");
      // The water gets from the pool to the river.
      { let z = POOL.z, x = 0, wet = true; for (; z > -76; z -= 1) { let low = 99; for (let u = x - 3; u <= x + 3; u += 0.5) { const y = on(u, z); if (y < low - 1e-6) { low = y; } } wet &&= low < FLOOR + 0.05; let best = x, least = 99; for (let u = x - 3; u <= x + 3; u += 0.25) { const y = on(u, z) + Math.abs(u - x) * 1e-4; if (y < least) { least = y; best = u; } } x = best; } expect(wet, name).toBe(true); }
      // Somewhere on the bank an aircraft can stand: level over 14 m all round, dry.
      let room = 0;
      for (const x of [-46, -36, -28, 28, 36, 46]) for (const z of [-60, -52, -44]) { const mid = on(x, z); let off = 0; for (let q = 0; q < 12; q++) off = Math.max(off, Math.abs(on(x + Math.cos(q * 0.5236) * 12, z + Math.sin(q * 0.5236) * 12) - mid)); if (off < 1.6 && mid > FLOOR + 0.3) room++; }
      expect(room, name).toBeGreaterThan(1);
      // The wall stands upright behind the water, up to the plateau, and over its edge runs the bed of the brook.
      expect(on(0, FACE - 1), name).toBeLessThan(LEVEL + 1); expect(on(3, FACE + 10), name).toBeGreaterThan(f.top - 12);
      expect(on(0, 0) - Math.max(on(9, 0), on(-9, 0)), name).toBeLessThan(-1.4); expect(rimAt(...worldOf(f, 0, 0)) - on(0, 0), name).toBeLessThan(3.5); expect(floorAt(...worldOf(f, 0, 0), on(0, 0)), name).toBe("water"); expect(floorAt(...worldOf(f, 20, 0), on(20, 0)), name).toBe("sand");
    }
  }, 60000);

  it("the ground it changes ends where it says, and nowhere leaps", () => {
    for (const f of all.slice(0, 30)) for (let q = 0; q < 200; q++) {
      const a = rand2(q, 1, 1101) * 6.283, r = FAR - 3 + 6 * rand2(q, 2, 1101), x = f.x + Math.cos(a) * r, z = f.z + Math.sin(a) * r, y = height(x, z);
      expect(Math.abs(height(x + Math.cos(a) * 0.2, z + Math.sin(a) * 0.2) - y)).toBeLessThan(2.2); // (the wall of a narrow gorge rises nine metres in one)
    }
  });

  it("its wall stops an aircraft where it is seen, and nowhere else", () => {
    const o: Near = { d: 0, nx: 0, ny: 0, nz: 0, rock: null }; let free = 0, rock = 0, wrong = 0;
    for (const f of all.slice(0, 40)) for (let q = 0; q < 60; q++) {
      const x = (rand2(q, 3, 1102) - 0.5) * 160, z = -70 + 85 * rand2(q, 4, 1102), y = 60 + 140 * rand2(q, 5, 1102), [wx, wz] = worldOf(f, x, z);
      if (!wallNear(wx, y, wz, o)) continue;
      const g = height(wx, wz);
      if (o.d > 7) { free++; if (g > y) wrong++; } else if (o.d < -7) { rock++; if (g < y) wrong++; }
      if (Math.abs(o.d) < 12) { const s = height(wx + o.nx * (8 - o.d) * 1.25, wz + o.nz * (8 - o.d) * 1.25); if (Math.abs(x) < 45) expect(s, `${Math.round(f.x)}, ${Math.round(f.z)}: ${x.toFixed(0)}, ${y.toFixed(0)}, ${z.toFixed(0)}`).toBeLessThan(y + 25); }
    }
    expect(free).toBeGreaterThan(400); expect(rock).toBeGreaterThan(200); expect(wrong / (free + rock)).toBeLessThan(0.03);
  });

  it("the spur of rock it comes over is as solid as it looks, its flanks too, and so is the wall beside it", () => {
    const o: Near = { d: 0, nx: 0, ny: 0, nz: 0, rock: null }; let asked = 0;
    for (const f of all) for (let q = 0; q < 90; q++) {
      const x = (rand2(q, 6, 1102) - 0.5) * 380, z = -80 + 150 * rand2(q, 7, 1102), y = 45 + 175 * rand2(q, 8, 1102), [wx, wz] = worldOf(f, x, z);
      if (!wallNear(wx, y, wz, o) || Math.abs(o.d) < 3) continue;
      asked++; expect(height(wx, wz) < y, `${Math.round(f.x)}, ${Math.round(f.z)}: ${x.toFixed(0)}, ${y.toFixed(0)}, ${z.toFixed(0)}: ${o.d.toFixed(1)}`).toBe(o.d > 0);
    }
    expect(asked).toBeGreaterThan(5000);
  });

  it("its brook runs over level rock: no bench of the plateau crosses it, and no mesa stands there", () => {
    for (const f of all) {
      const name = `${Math.round(f.x)}, ${Math.round(f.z)}`, [mx, mz] = worldOf(f, 0, 120), mesas = islandsNear(mx, mz, 1500).flatMap((is) => is.rocks);
      for (let z = 0; z <= BROOK; z += 5) for (const side of [-12, 12]) {
        const [x, y] = worldOf(f, brookAt(z) + side, z); expect(Math.abs(height(x, y) - rimAt(x, y)), `${name} at ${z}`).toBeLessThan(0.5);
        for (const k of mesas) expect(Math.hypot(k.x - x, k.z - y) - k.r * k.long, name).toBeGreaterThan(80);
      }
    }
  });

  it("nothing grows in the brook, nor in the water that runs from the pool", () => {
    const patch = newPatch(); let many = 0;
    for (const f of all.slice(0, 40)) for (const [x, z] of [[0, 10], [0, 90], [0, 170], [0, -60]] as const) {
      const [wx, wz] = worldOf(f, x, z), i = Math.floor(wx / PATCH), j = Math.floor(wz / PATCH); fillPatch(patch, i, j);
      for (const k of KINDS) for (let n = 0; n < patch.count[k]; n++) {
        const X = patch.data[k][n * STRIDE], Z = patch.data[k][n * STRIDE + 2], own = ownOf(f, X, Z); many++;
        expect(brookOver(X, Z) || Math.abs(own[0]) < 60 && own[1] > -80 && own[1] < 0 && height(X, Z) < FLOOR + 0.3, `${k} at ${X.toFixed(0)}, ${Z.toFixed(0)}`).toBe(false);
      }
    }
    expect(many).toBeGreaterThan(300);
  });

  it("can be explored from the bank to the small room, from either side", () => {
    expect(near.length).toBeGreaterThan(6);
    for (const p of near) for (const side of [LEFT, RIGHT]) {
      const name = `${p.i},${p.j}`, w = start(p, side[0][0] * 1.2, -34);
      expect(p.shelter!(w.x, w.z, w.y), name).toBe(0); expect(p.dark!(w.x, w.z, w.y), name).toBe(0);
      expect(go(p, w, side), name + ": the ledge").toBeLessThan(45); expect(Math.abs(w.y - LEVEL), name).toBeLessThan(0.35); expect(p.shelter!(w.x, w.z, w.y), name).toBeGreaterThan(0.05); expect(p.dark!(w.x, w.z, w.y), name).toBeLessThan(0.4);
      expect(go(p, w, IN), name + ": in").toBeLessThan(25); expect(p.shelter!(w.x, w.z, w.y), name).toBeGreaterThan(0.9); expect(p.dark!(w.x, w.z, w.y), name).toBeGreaterThan(0.4);
      expect(go(p, w, ON), name + ": the small room").toBeLessThan(35); expect(p.dark!(w.x, w.z, w.y), name).toBeGreaterThan(0.9);
      expect(go(p, w, [...ON].reverse()), name + ": back").toBeLessThan(35); expect(go(p, w, [...IN].reverse()), name + ": out").toBeLessThan(25);
      expect(go(p, w, [...side].reverse()), name + ": and down").toBeLessThan(45); expect(p.shelter!(w.x, w.z, w.y), name).toBe(0);
    }
  }, 110000);

  it("nobody gets into the rock, off the ledge into the pool or up from there, however they walk", () => {
    for (const [n, p] of near.slice(0, 5).entries()) for (const [m, way] of ([[[24, -23]], LEFT, [...LEFT, ...IN], [...RIGHT, ...IN, ...ON], [[2, -30]]] as Way[]).entries()) for (let who = 0; who < 2; who++) {
      const dice = (k: number): number => rand2(n * 97 + m * 13 + who, k, 1103), w = start(p, way[0][0], Math.min(-26, way[0][1])), g = under(p, w), name = `${p.i},${p.j}: ${m} ${who}`; go(p, w, way);
      let heading = 0, held = 0, last = { x: w.x, z: w.z }, high = w.y;
      for (let t = 0; t < 40; t += 1 / 30) {
        const beat = Math.floor(t / 2.5); heading = beat * 2.4 + dice(2 + beat) * 6.28; const turn = heading - w.yaw;
        walk(w, { x: 0, y: 1, run: dice(100 + beat) < 0.5, turn: Math.atan2(Math.sin(turn), Math.cos(turn)) * 0.25, tilt: 0 }, g, [p.solid], 1 / 30);
        const [x, z] = ownOf(p.fall, w.x, w.z), where = `${name} at ${t.toFixed(1)} s: ${x.toFixed(2)}, ${z.toFixed(2)}, ${(w.y - LEVEL).toFixed(2)} up`;
        if (Math.abs(x) > 24.5 || z < -24.5) break;
        for (const up of [0.6, 1.1, 1.7]) expect(p.cave.form.rock(x, w.y - LEVEL + up, z), where).toBeGreaterThan(0);
        expect(Math.abs(w.y - high), where).toBeLessThan(0.30); high = w.y;
        if (t - held > 4) { let free = 0; if (Math.hypot(w.x - last.x, w.z - last.z) < 0.5) { for (let q = 0; q < 12; q++) { const b = { x: w.x + Math.sin(q / 12 * 6.28) * 0.5, z: w.z - Math.cos(q / 12 * 6.28) * 0.5 }, to = { ...b }; p.solid(to, w.y); if (Math.hypot(to.x - b.x, to.z - b.z) < 0.1) free++; } expect(free, where).toBeGreaterThan(1); } held = t; last = { x: w.x, z: w.z }; }
      }
    }
  }, 110000);

  it("whoever stands on the plateau over it knows nothing of the cave", () => {
    for (const p of near.slice(0, 5)) for (let q = 0; q < 40; q++) {
      const a = out(p, (rand2(q, 1, 1104) - 0.5) * 40, 25 * rand2(q, 2, 1104) - 2), y = height(a.x, a.z), at = { ...a };
      expect(y).toBeGreaterThan(200); expect(p.floor!(a.x, a.z, y)).toBe(-Infinity); expect(p.floor!(a.x, a.z)).toBe(-Infinity); expect(p.dark!(a.x, a.z, y)).toBe(0); expect(p.shelter!(a.x, a.z, y)).toBe(0); p.solid(at, y); expect(at).toEqual(a);
    }
  });

  it("neither the dark nor the shelter ever leaps on the way in", () => {
    for (const p of near) { const way = [...LEFT, ...IN, ...ON]; for (let k = 1; k < way.length; k++) for (let t = 0; t < 1; t += 0.02) { const x = way[k - 1][0] + (way[k][0] - way[k - 1][0]) * t, z = way[k - 1][1] + (way[k][1] - way[k - 1][1]) * t, a = out(p, x, z), b = out(p, x + 0.1, z + 0.1); for (const what of ["dark", "shelter"] as const) expect(Math.abs(p[what]!(a.x, a.z, LEVEL) - p[what]!(b.x, b.z, LEVEL)), `${p.i},${p.j} at ${x.toFixed(1)}, ${z.toFixed(1)}`).toBeLessThan(0.2); } }
  }, 60000);

  it("keeps one to three things within reach, the rare one on the table in the small room", () => {
    let rare = 0;
    for (const p of near) {
      expect(p.finds.length).toBeGreaterThan(0); expect(p.finds.length).toBeLessThan(4);
      for (const f of p.finds) {
        const name = `${p.i},${p.j}: ${f.kind}`, on = p.floor!(f.x, f.z, LEVEL), to = { x: f.x, z: f.z }, [x, z] = ownOf(p.fall, f.x, f.z);
        expect(p.cave.form.rock(x, f.y - LEVEL + 0.1, z), name).toBeGreaterThan(0.05); expect(f.y - on, name).toBeGreaterThan(0.03); expect(f.y - on, name).toBeLessThan(0.9);
        p.solid(to, on); expect(Math.hypot(to.x - f.x, to.z - f.z, EYES - (f.y - on)), name).toBeLessThan(2.1);
        if (f.kind === "rare") { rare++; expect(z, name).toBeGreaterThan(ROOM[1]); expect(p.dark!(f.x, f.z, on), name).toBeGreaterThan(0.7); }
      }
    }
    expect(rare).toBeGreaterThan(near.length * 0.3);
  }, 60000);

  it("the slab over which the water comes is rock for whoever flies", () => {
    const o: Near = { d: 0, nx: 0, ny: 0, nz: 0, rock: null };
    for (const p of near.slice(0, 5)) {
      placeIn(p.i, p.j);
      const at = (x: number, y: number, z: number): number => { const [a, b] = worldOf(p.fall, x, z); return nearestStone(a, y, b, o).d; };
      expect(at(3, p.fall.top - 2, (LIP.from + LIP.to) / 2)).toBeLessThan(0); expect(at(3, p.fall.top - 2, LIP.from - 9)).toBeGreaterThan(3); expect(at(3, 150, LIP.from - 9)).toBeGreaterThan(3); expect(at(0, LEVEL + 9, FACE + 1)).toBeLessThan(0);
      // Nobody flies into the wall behind the water and through.
      const [x, z] = worldOf(p.fall, 2, -130), f = createFlight(SPECS.heron, { x, z, y: 110, heading: Math.atan2(-p.fall.s, -p.fall.c) , speed: 45 }), run = freeRun(f, false); let deepest = -1e9, hull = 1;
      for (let i = 0; i < 120 * 6 && !f.crashed; i++) { runStep(run, f, { x: 0, y: 0, beat: 0.4, fold: 0 }, 1 / 120); deepest = Math.max(deepest, ownOf(p.fall, f.x, f.z)[1]); hull = Math.min(hull, run.hull); if (f.y > 200) break; }
      expect(deepest, `${p.i},${p.j}`).toBeLessThan(FACE + 12); expect(f.crashed || hull < 1, `${p.i},${p.j}`).toBe(true);
    }
  }, 60000);

  it("is built within its budget, whole and sound, its plainest form first", () => {
    for (const p of near.slice(0, 6)) {
      const name = `${p.i},${p.j}`, m = new Mould(), zero = p.under!(p.x, p.z);
      m.clear(p.turn, p.mirror); m.lie(() => 0, () => 0);
      const work = build(m, p, zero, flock); let steps = 0, r = work.next(); for (; !r.done; r = work.next()) steps++;
      const { near: full, middle, far, birds, cast } = r.value, many = (a: readonly [number, number]): number => (a[1] - a[0]) / 3;
      expect(m.lost, name).toBe(0); expect(m.points, name).toBeLessThan(POINTS - 3000); expect(many(full), name).toBeLessThan(60000); expect(many(middle), name).toBeLessThan(18000); expect(many(far), name).toBeLessThan(7000); expect(m.first!.points, name).toBeLessThan(7000); expect(steps, name).toBeGreaterThan(200);
      const flying = (a: readonly [number, number]): number => { let n = 0; for (let i = a[0]; i < a[1]; i++) if ((m.how[m.index[i] * 4] & 15) === BIRD) n++; return n; };
      expect(flying(birds), name).toBeGreaterThan(0); for (const form of [full, middle, far]) expect(flying(form), name).toBe(flying(birds)); expect(flying(cast), name).toBe(0);
      for (let k = 0; k < m.points; k++) {
        for (let c = 0; c < 3; c++) if (!Number.isFinite(m.at[k * 3 + c])) throw new Error(name + ": a place that is no number");
        for (let c = 0; c < 4; c++) if (!Number.isFinite(m.on[k * 4 + c])) throw new Error(name + ": a point without its numbers");
      }
    }
  }, 110000);
});
