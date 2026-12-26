import { Vector3 } from "three";
import { afterEach, describe, expect, it } from "vitest";
import { FIRST } from "../src/flight/spec";
import type { Fallen } from "../src/net/fallen";
import { createPlaces } from "../src/render/places";
import { createBlockers } from "../src/render/blockers";
import { raiseDown } from "../src/render/places/fallen";
import { CORNERS, Mould, NAMED, POINTS, type Parts } from "../src/render/places/mould";
import { setName } from "../src/render/places/plaque";
import { EYES } from "../src/walk/walker";
import { height } from "../src/world/dunes";
import { isFallen, REACH, type FallenPlace } from "../src/world/fallen";
import { havensNear } from "../src/world/havens";
import { AWAY } from "../src/run/day";
import { firstWay } from "../src/run/journey";
import { floorAt } from "../src/world/lands";
import { rand2 } from "../src/world/noise";
import { fallenHere, lookAhead, moundAt, placesNear, reachOf } from "../src/world/places";
import { drifted, islandsNear, nearest, type Near } from "../src/world/rocks";

const sand = (x: number, z: number): number => drifted(x, z, height(x, z)), some = (k: number, x: number, z: number): Fallen => ({ x, z, turn: rand2(k, 1, 901) * 6 - 3, craft: FIRST[k % 4], leg: 1 + k % 9, name: k % 5 ? "Mira " + k : "" });
const here = (f: Fallen, far = 160): FallenPlace | undefined => placesNear(f.x, f.z, far, true).filter(isFallen).sort((a, b) => Math.hypot(a.x - f.x, a.z - f.z) - Math.hypot(b.x - f.x, b.z - f.z))[0];
const lay = (list: readonly Fallen[]): FallenPlace[] => { fallenHere(list); return list.flatMap((f) => placesNear(f.x, f.z, 160).filter(isFallen).filter((p) => p.name === f.name && p.craft === f.craft && Math.hypot(p.x - f.x, p.z - f.z) < 151)); };
const near: Near = { d: 0, nx: 0, ny: 0, nz: 0, rock: null };
afterEach(() => { fallenHere(null); });

/** Everything of one, built on the sand it lies on; and that sand, round its zero. */
function built(p: FallenPlace): { m: Mould; parts: Parts; steps: number } {
  const g = (x: number, z: number): number => sand(p.x + x, p.z + z), zero = g(0, 0) + p.mound(p.x, p.z), m = new Mould();
  m.clear(p.turn, p.mirror); m.lie((x, z) => g(x, z) + p.mound(p.x + x, p.z + z) - zero, (x, z) => g(x, z));
  const it_ = raiseDown(m, p, zero); let r = it_.next(), steps = 0; while (!r.done) { r = it_.next(); steps++; }
  return { m, parts: r.value, steps };
}
/** One of each aircraft in each of the two ways to lie. */
function each(): FallenPlace[] {
  const all = new Map<string, FallenPlace>();
  for (let k = 0; all.size < 8 && k < 90; k++) for (const p of lay([some(k, 1500 + k * 61, 900 + (k % 7) * 40)])) if (!all.has(p.craft + p.way.name)) all.set(p.craft + p.way.name, p);
  return [...all.values()];
}

describe("where somebody came down today", () => {
  it("lie on land, never on the open sea, though that is where most flights along the coast end", () => {
    const list: Fallen[] = AWAY.filter(([l]) => l === "coast").flatMap(([, x, z, a], n) => { const to = firstWay(x, z, a)!.to; return [0.1, 0.25, 0.4, 0.55, 0.7, 0.85].map((u, k) => some(n * 6 + k, x + (to.x - x) * u, z + (to.z - z) * u)); });
    const fell = list.filter((f) => floorAt(f.x, f.z, sand(f.x, f.z)) === "sea").length; expect(fell).toBeGreaterThan(8);
    const down = lay(list); expect(down.length).toBeGreaterThan(8);
    expect(down.filter((p) => floorAt(p.x, p.z, sand(p.x, p.z)) === "sea").map((p) => `${p.x.toFixed(0)} ${p.z.toFixed(0)}`)).toEqual([]);
  }, 60000);
  it("they lie where they fell, or as near to it as there is room, or nowhere", () => {
    let exact = 0, moved = 0, none = 0;
    for (let k = 0; k < 160; k++) {
      const f = some(k, (rand2(k, 2, 902) - 0.5) * 26000, (rand2(k, 3, 902) - 0.5) * 26000), [p] = lay([f]);
      if (!p) { none++; continue; }
      const far = Math.hypot(p.x - f.x, p.z - f.z); if (far < 0.01) exact++; else moved++;
      expect(far).toBeLessThanOrEqual(150.01); expect(p.turn).toBe(f.turn); expect(p.finds).toHaveLength(1); expect(p.finds[0].kind).not.toBe("rare");
      expect(Math.hypot(sand(p.x + 5, p.z) - sand(p.x - 5, p.z), sand(p.x, p.z + 5) - sand(p.x, p.z - 5)) / 10).toBeLessThan(0.34);
      expect(nearest(p.x, sand(p.x, p.z) + 2, p.z, near).d).toBeGreaterThan(13); expect(havensNear(p.x, p.z, 189)).toEqual([]);
      for (const o of placesNear(p.x, p.z, 140)) if (o !== p) expect(Math.hypot(o.x - p.x, o.z - p.z)).toBeGreaterThan(reachOf(o) + 15);
    }
    expect(exact).toBeGreaterThan(70); expect(moved).toBeGreaterThan(10); expect(none).toBeLessThan(40);
  }, 60000);

  it("whoever flew into rock, into a haven or into the giant lies beside it, not in it", () => {
    let there = 0, all = 0;
    for (const is of islandsNear(0, 0, 9000).slice(0, 14)) { const a = is.x * 0.01, f = some(all++, is.x + Math.cos(a) * is.size * 0.9, is.z + Math.sin(a) * is.size * 0.9), [p] = lay([f]); if (p) { there++; expect(nearest(p.x, sand(p.x, p.z) + 2, p.z, near).d).toBeGreaterThan(13); } }
    expect(there / all).toBeGreaterThan(0.5);
    const [h] = havensNear(0, 0, 30000); expect(lay([some(1, h.x, h.z)])).toEqual([]);
    const giant = placesNear(0, 0, 9000).find((p) => p.kind === "giant")!, [p] = lay([some(2, giant.x + 20, giant.z)]);
    if (p) expect(Math.hypot(p.x - giant.x, p.z - giant.z)).toBeGreaterThan(reachOf(giant) + 15);
  }, 60000);

  it("a new list leaves alone what is on both, and takes away the rest; nothing is worked out before somebody comes near", () => {
    const a = some(1, 1500, 900), b = some(2, 2600, 1500), far = some(3, 90000, 40000);
    placesNear(2000, 1200, 6000); fallenHere([a, b, far]);
    expect(placesNear(2000, 1200, 6000, true).some(isFallen)).toBe(false);
    let steps = 0; while (!lookAhead(2000, 1200, 5200, 0)) steps++;
    expect(steps).toBeGreaterThan(8); const first = here(a)!, second = here(b)!; expect(first && second).toBeTruthy(); expect(here(far)).toBeUndefined();
    expect(moundAt(first.heaps[0].x, first.heaps[0].z)).toBeGreaterThan(0.3);
    fallenHere([{ ...b }]); expect(here(b)).toBe(second); expect(here(a)).toBeUndefined(); expect(moundAt(first.heaps[0].x, first.heaps[0].z)).toBe(0);
    fallenHere(null); expect(placesNear(2000, 1200, 6000).some(isFallen)).toBe(false);
  }, 60000);
});

describe("what one finds there", () => {
  it("one thing beside each, within reach and not in the wreck; and sand scraped up in low walls the desert draws itself", () => {
    const all = each(); expect(all).toHaveLength(8);
    for (const p of all) {
      const name = p.craft + " " + p.way.name;
      for (const kind of ["part", "cargo"] as const) {
        const [x, z, up] = p.way.finds[kind]; expect(up).toBeLessThan(0.3);
        // (Both kinds, whichever the dice have chosen here.)
        for (const [sx, sz, , long, wide] of p.way.solids) expect(Math.hypot((x - sx) / (wide + 0.35), (z - sz) / (long + 0.35)), `${name}: ${kind}`).toBeGreaterThan(1);
      }
      const [f] = p.finds, on = f.y - sand(f.x, f.z) - p.mound(f.x, f.z); expect(on, name).toBeGreaterThan(0.03); expect(on, name).toBeLessThan(0.3);
      let least = Infinity; for (let q = 0; q < 16; q++) { const at = { x: f.x + Math.cos(q / 8 * Math.PI) * 0.7, z: f.z + Math.sin(q / 8 * Math.PI) * 0.7 }; p.solid(at, 0); least = Math.min(least, Math.hypot(at.x - f.x, at.z - f.z)); }
      expect(Math.hypot(least, EYES), name).toBeLessThan(2.2);
      const in_ = { x: p.x, z: p.z }; p.solid(in_, 0); expect(Math.hypot(in_.x - p.x, in_.z - p.z), name).toBeGreaterThan(0.1);
      for (const h of p.heaps) expect(Math.hypot(h.x - p.x, h.z - p.z) + h.swept, name).toBeLessThan(REACH);
      let most = 0; for (let a = -14; a < 14; a += 0.5) for (let b = -14; b < 14; b += 0.5) most = Math.max(most, p.mound(p.x + a, p.z + b)); expect(most, name).toBeGreaterThan(0.3); expect(most, name).toBeLessThan(0.62);
    }
  }, 60000);

  it("a dozen of them take one group of the table of blown sand, and only close by", () => {
    const list = Array.from({ length: 12 }, (_, k) => some(k, 1500 + (k % 4) * 190, 900 + Math.floor(k / 4) * 190)), b = createBlockers();
    placesNear(1800, 1100, 4000);
    const groups = (): number => { for (let i = 0; i < 5000 && !b.follow(1800, 1100, [], true); i++) { /* until all rock is there */ } return (b.heaps.image.data as Float32Array)[b.heaps.image.width * 4 + 2]; };
    const before = groups(); fallenHere(list); expect(placesNear(1800, 1100, 700).filter(isFallen).length).toBeGreaterThan(7);
    expect(groups()).toBe(before + 1); b.dispose();
  }, 60000);
});

describe("how they look", () => {
  it("sound and within their budget, and every name can be read from three metres, with nothing before it", () => {
    for (const p of each()) {
      const name = p.craft + " " + p.way.name, { m, parts: { near: [from, to], far, cast }, steps } = built(p), many = (a: readonly [number, number]): number => (a[1] - a[0]) / 3;
      expect(m.lost, name).toBe(0); expect(m.points, name).toBeLessThan(POINTS); expect(m.corners, name).toBeLessThan(CORNERS); expect(steps, name).toBeGreaterThan(150);
      expect(many([from, to]), name).toBeLessThan(48000); expect(many(far), name).toBeLessThan(15000); expect(many(cast), name).toBeLessThan(15000);
      for (let k = 0; k < m.points * 3; k++) if (!Number.isFinite(m.at[k])) throw new Error(name + ": a place that is no number");
      // What could stand before a plate, cloth also where the wind takes it to on either side.
      const before: number[] = [], plate: number[] = [], what = (k: number): number => m.how[k * 4] & 15;
      for (let i = from; i < to; i += 3) {
        const k = [m.index[i], m.index[i + 1], m.index[i + 2]]; if (what(k[0]) === NAMED || k.every((q) => m.on[q * 4 + 2] < 0.02)) continue;
        for (const s of k.some((q) => m.normal[q * 4 + 3] > 8) ? [0, 0.45, -0.45] : [0]) for (const q of k) for (let c = 0; c < 3; c++) before.push(m.at[q * 3 + c] + m.normal[q * 4 + c] / 127 * s * m.normal[q * 4 + 3] / 127);
      }
      for (let k = 0; k < m.points; k++) if (what(k) === NAMED) plate.push(k);
      expect(plate, name).toHaveLength(100); // (two of 25 points, in both forms)
      const at = (k: number): Vector3 => new Vector3().fromArray(m.at, k * 3), a = new Vector3(), e1 = new Vector3(), e2 = new Vector3(), h = new Vector3(), s = new Vector3(), q = new Vector3();
      const blocked = (eye: Vector3, goal: Vector3): boolean => {
        const d = goal.clone().sub(eye);
        for (let i = 0; i < before.length; i += 9) {
          a.fromArray(before, i); e1.fromArray(before, i + 3).sub(a); e2.fromArray(before, i + 6).sub(a); h.crossVectors(d, e2);
          const det = e1.dot(h); if (Math.abs(det) < 1e-9) continue;
          s.copy(eye).sub(a); const u = s.dot(h) / det; if (u < 0 || u > 1) continue;
          q.crossVectors(s, e1); const v = d.dot(q) / det; if (v < 0 || u + v > 1) continue;
          const t = e2.dot(q) / det; if (t > 0.01 && t < 0.998) return true;
        }
        return false;
      };
      for (const first of [50, 75]) {
        const mid = at(plate[first + 12]), n = new Vector3(m.normal[plate[first + 12] * 4], m.normal[plate[first + 12] * 4 + 1], m.normal[plate[first + 12] * 4 + 2]).normalize(), l = Math.hypot(n.x, n.z), eye = new Vector3(mid.x + n.x / l * 3, 0, mid.z + n.z / l * 3);
        eye.y = m.ground(...((x: number, z: number): [number, number] => { const c = Math.cos(p.turn), w = Math.sin(p.turn); return [(c * x + w * z) * (p.mirror ? -1 : 1), c * z - w * x]; })(eye.x, eye.z)) + EYES;
        expect(eye.clone().sub(mid).normalize().dot(n), name).toBeGreaterThan(0.75);
        let free = 0; for (let k = 0; k < 25; k++) if (!blocked(eye, at(plate[first + k]))) free++; expect(free, `${name}, plate ${first / 25 - 1}`).toBeGreaterThan(20);
        // Read from there the letters run from left to right, and stand upright.
        const across = at(plate[first + 14]).sub(at(plate[first + 10])), told = m.on[plate[first + 14] * 4] - m.on[plate[first + 10] * 4], right = new Vector3(n.z, 0, -n.x);
        expect(across.dot(right) * told, name).toBeGreaterThan(0);
        expect((at(plate[first + 22]).y - at(plate[first + 2]).y) * (m.on[plate[first + 22] * 4 + 1] - m.on[plate[first + 2] * 4 + 1]), name).toBeGreaterThan(0);
      }
    }
  }, 110000);

  it("sets a name as large as its plate allows, broken where it has a joint", () => {
    const wide = (l: string): number => l.length * 0.52, set = (n: string): string[] => setName(n, wide, 344).lines;
    expect(set("Mira")).toEqual(["Mira"]); expect(set("LongWayFromHome")).toEqual(["LongWay", "FromHome"]); expect(set("dune rider of sand")).toEqual(["dune rider", "of sand"]); expect(set("sandfuchs")).toEqual(["sandfuchs"]);
    expect(set("x".repeat(20))).toHaveLength(2); for (const n of ["A", "Mira", "x".repeat(20), "LongWayFromHome"]) { const { lines, size } = setName(n, wide, 344); for (const l of lines) expect(wide(l) * size).toBeLessThanOrEqual(344.01); expect(size * lines.length).toBeLessThanOrEqual(105); }
  });

  it("comes into sight with its smoke in time, and gives up what is taken", () => {
    placesNear(1500, 900, 7000); const [p] = lay([some(1, 1500, 900)]), places = createPlaces({ uLamp: { value: new Vector3(0.6, 0.45, 0.66).normalize() } }), origin = { x: 0, z: 0 };
    let x = p.x + 3000; for (let i = 0; i < 9000 && (x > p.x + 20 || places.numbers.waiting); i++, x = Math.max(p.x + 20, x - 1.2)) places.update(x, p.z, sand(p.x, p.z) + 40, origin, i / 60, 1 / 60);
    const there = (): number => places.group.children.filter((o) => o.visible && Math.abs(o.position.x - p.x) < 1e-6 && Math.abs(o.position.z - p.z) < 1e-6).length, find = (): number => places.group.children.filter((o) => Math.abs(o.position.x - p.finds[0].x) < 1e-6).length;
    expect(places.near[0]).toBe(p); expect(there()).toBeGreaterThan(0); expect(find()).toBe(1); places.take(p.finds[0]); expect(find()).toBe(0);
    // The next day none of it is there any more.
    fallenHere(null); for (let i = 0; i < 40; i++) places.update(x, p.z, 60, origin, 100, 1 / 60);
    expect(places.near.some(isFallen)).toBe(false); expect(there()).toBe(0); places.dispose();
  }, 60000);
});
