// Friends who have come down: all five aircraft, laid down at once, with smoke over them for two minutes. (What holds for the
// wrecks of the daily run is told in fallen-wrecks.test.ts and stays as it is there.)
import { PerspectiveCamera, Texture, Vector3, type LOD, type Mesh } from "three";
import { afterEach, describe, expect, it } from "vitest";
import { CRAFTS, type Craft } from "../src/flight/spec";
import { createPlaces, type PlacesModel } from "../src/render/places";
import { raiseDown } from "../src/render/places/fallen";
import { CORNERS, FIFTH, HULL, Mould, NAMED, POINTS, type Parts } from "../src/render/places/mould";
import { createSignal } from "../src/render/places/signal";
import { planks } from "../src/render/places/wreck";
import { STRAKES } from "../src/render/craft/fulmar/hull";
import { EYES } from "../src/walk/walker";
import { height } from "../src/world/dunes";
import { isFallen, REACH, SMOKES, WAYS, type Downed, type FallenPlace } from "../src/world/fallen";
import { havensNear } from "../src/world/havens";
import { fallenHere, friendsDown, lookAhead, placesNear, reachOf } from "../src/world/places";
import { drifted } from "../src/world/rocks";

const sand = (x: number, z: number): number => drifted(x, z, height(x, z));
const friend = (x: number, z: number, craft: Craft = "fulmar", fell = 0, turn = 0.7): Downed => ({ x, z, turn, craft, leg: 1, name: "", fell });
const wreckOf = (d: Downed): FallenPlace | undefined => placesNear(d.x, d.z, 160).filter(isFallen).sort((a, b) => Math.hypot(a.x - d.x, a.z - d.z) - Math.hypot(b.x - d.x, b.z - d.z))[0];
const lay = (d: Downed): FallenPlace | undefined => { fallenHere([d]); return wreckOf(d); };
afterEach(() => { fallenHere(null); });

function built(p: FallenPlace): { m: Mould; parts: Parts; steps: number } {
  const g = (x: number, z: number): number => sand(p.x + x, p.z + z), zero = g(0, 0) + p.mound(p.x, p.z), m = new Mould();
  m.clear(p.turn, p.mirror); m.lie((x, z) => g(x, z) + p.mound(p.x + x, p.z + z) - zero, (x, z) => g(x, z));
  const work = raiseDown(m, p, zero); let r = work.next(), steps = 0; while (!r.done) { r = work.next(); steps++; }
  return { m, parts: r.value, steps };
}
/** The Fulmar in both ways to lie, and as in a mirror. */
function each(): FallenPlace[] {
  const all = new Map<string, FallenPlace>();
  for (let k = 0; all.size < 4 && k < 90; k++) { const p = lay(friend(1500 + k * 61, 900 + (k % 7) * 40, "fulmar", 0, k % 6 - 3)); if (p) all.set(p.way.name + p.mirror, p); }
  return [...all.values()];
}
const model = (): PlacesModel => createPlaces({ uLamp: { value: new Vector3(0.6, 0.45, 0.66).normalize() } });
const origin = { x: 0, z: 0 };

describe("a friend's wreck", () => {
  it("can be any of the five, and is laid down before all else that is not known there", () => {
    for (const [k, craft] of CRAFTS.entries()) {
      const at = friend(300000 + k * 9000, 200000, craft); fallenHere([at]);
      // (Nobody has ever been there: everything around would have to be found first.)
      let steps = 0; while (!placesNear(at.x, at.z, 160, true).some(isFallen) && steps < 60000) { lookAhead(at.x + 90, at.z, 5200, 0); steps++; }
      const p = placesNear(at.x, at.z, 160, true).find(isFallen); if (!p) continue;
      expect(p.craft).toBe(craft); expect(p.fell).toBe(0); expect(friendsDown()).toEqual([{ fell: 0, x: p.x, z: p.z, lies: true }]);
      expect(lookAhead(at.x + 90, at.z, 5200, 0), "the rest is still to be found").toBe(false);
    }
  }, 60000);
  it("lies a little nearer to a haven than those of the daily run, but never where one lands", () => {
    let there = 0;
    for (const h of havensNear(0, 0, 26000)) for (const a of [0, 2, 4]) {
      const d = friend(h.x + Math.cos(a) * 90, h.z + Math.sin(a) * 90), p = lay(d); if (!p) continue;
      there++; expect(Math.hypot(p.x - h.x, p.z - h.z)).toBeGreaterThan(109); expect(Math.hypot(p.x - d.x, p.z - d.z)).toBeLessThan(150.1);
      const { fell: _, ...stranger } = d, q = lay(stranger); if (q) expect(Math.hypot(q.x - h.x, q.z - h.z)).toBeGreaterThan(189);
    }
    expect(there).toBeGreaterThan(10);
  }, 60000);
});

describe("the Fulmar as a wreck", () => {
  it("has its two ways to lie, with something beside it that one can reach", () => {
    expect(WAYS.fulmar.map((w) => w.name)).toEqual(["slid", "rolled"]);
    for (const way of WAYS.fulmar) for (const kind of ["part", "cargo"] as const) { const [x, z, up] = way.finds[kind]; expect(up).toBeLessThan(0.3); for (const [sx, sz, , long, wide] of way.solids) expect(Math.hypot((x - sx) / (wide + 0.35), (z - sz) / (long + 0.35))).toBeGreaterThan(1); }
    for (const p of each()) { for (const h of p.heaps) expect(Math.hypot(h.x - p.x, h.z - p.z) + h.swept).toBeLessThan(REACH); const in_ = { x: p.x, z: p.z }; p.solid(in_, 0); expect(Math.hypot(in_.x - p.x, in_.z - p.z)).toBeGreaterThan(0.1); expect(reachOf(p)).toBe(REACH); }
  }, 60000);
  it("is sound and within the budget, in its own paint, and its plate can be read from three metres", () => {
    const all = each(); expect(all.length).toBe(4);
    for (const p of all) {
      const name = p.way.name + (p.mirror ? " mirrored" : ""), { m, parts: { near: [from, to], far, cast }, steps } = built(p), many = (a: readonly [number, number]): number => (a[1] - a[0]) / 3, what = (k: number): number => m.how[k * 4] & 15;
      expect(m.lost, name).toBe(0); expect(m.points, name).toBeLessThan(POINTS); expect(m.corners, name).toBeLessThan(CORNERS); expect(steps, name).toBeGreaterThan(400);
      expect(many([from, to]), name).toBeLessThan(48000); expect(many(far), name).toBeLessThan(15000); expect(many(cast), name).toBeLessThan(15000); expect(m.first?.corners, name).toBe(far[1]);
      for (let k = 0; k < m.points * 3; k++) if (!Number.isFinite(m.at[k])) throw new Error(name + ": a place that is no number");
      let hull = 0, top = 0, low = 0; const plate: number[] = [];
      for (let k = 0; k < m.points; k++) { /* (What lies about is cut from the first sheet.) */ if (what(k) === HULL && m.how[k * 4] >> 4) { hull++; expect(m.how[k * 4] >> 4).toBe(FIFTH); } if (what(k) === NAMED) plate.push(k); top = Math.max(top, m.at[k * 3 + 1]); low = Math.min(low, m.on[k * 4 + 3]); }
      expect(hull, name).toBeGreaterThan(1500); expect(plate, name).toHaveLength(100);
      // One wing stands up against the sky; and nothing worth drawing lies under the sand.
      expect(top, name).toBeGreaterThan(3.8); expect(low, name).toBeGreaterThan(-3);
      const before: number[] = [];
      for (let i = from; i < to; i += 3) {
        const k = [m.index[i], m.index[i + 1], m.index[i + 2]]; if (what(k[0]) === NAMED || k.every((q) => m.on[q * 4 + 2] < 0.02)) continue;
        for (const s of k.some((q) => m.normal[q * 4 + 3] > 8) ? [0, 0.45, -0.45] : [0]) for (const q of k) for (let c = 0; c < 3; c++) before.push(m.at[q * 3 + c] + m.normal[q * 4 + c] / 127 * s * m.normal[q * 4 + 3] / 127);
      }
      const at = (k: number): Vector3 => new Vector3().fromArray(m.at, k * 3), a = new Vector3(), e1 = new Vector3(), e2 = new Vector3(), h = new Vector3(), s = new Vector3(), q = new Vector3();
      const blocked = (eye: Vector3, goal: Vector3): boolean => {
        const d = goal.clone().sub(eye);
        for (let i = 0; i < before.length; i += 9) {
          a.fromArray(before, i); e1.fromArray(before, i + 3).sub(a); e2.fromArray(before, i + 6).sub(a); h.crossVectors(d, e2); const det = e1.dot(h); if (Math.abs(det) < 1e-9) continue;
          s.copy(eye).sub(a); const u = s.dot(h) / det; if (u < 0 || u > 1) continue; q.crossVectors(s, e1); const v = d.dot(q) / det; if (v < 0 || u + v > 1) continue; const t = e2.dot(q) / det; if (t > 0.01 && t < 0.998) return true;
        }
        return false;
      };
      for (const first of [50, 75]) {
        const mid = at(plate[first + 12]), n = new Vector3(m.normal[plate[first + 12] * 4], m.normal[plate[first + 12] * 4 + 1], m.normal[plate[first + 12] * 4 + 2]).normalize(), l = Math.hypot(n.x, n.z), eye = new Vector3(mid.x + n.x / l * 3, 0, mid.z + n.z / l * 3), c = Math.cos(p.turn), w = Math.sin(p.turn);
        eye.y = m.ground((c * eye.x + w * eye.z) * (p.mirror ? -1 : 1), c * eye.z - w * eye.x) + EYES;
        expect(eye.clone().sub(mid).normalize().dot(n), `${name}, plate ${first / 25 - 1}`).toBeGreaterThan(0.75);
        let free = 0; for (let k = 0; k < 25; k++) if (!blocked(eye, at(plate[first + k]))) free++; expect(free, `${name}, plate ${first / 25 - 1}`).toBeGreaterThan(20);
      }
    }
  }, 110000);
  it("loses whole planks between two scarfs, and what is left of them ends in splinters", () => {
    const left = planks(0.37, STRAKES, -2.62, 3.36, 0.15); let gone = 0, whole = 0, split = 0;
    for (let z = -2.6; z < 3.3; z += 0.05) for (let a = -3.1; a < 3.1; a += 0.05) { const l = left(z, a); if (l < 0) gone++; else if (l > 1) whole++; else split++; }
    expect(gone / (gone + whole + split)).toBeGreaterThan(0.05); expect(gone / (gone + whole + split)).toBeLessThan(0.3); expect(split).toBeGreaterThan(100); expect(left(-3.5, 0)).toBeGreaterThan(1);
  });
});

describe("how it is found", () => {
  const there = (m: PlacesModel, p: FallenPlace, x: number, z: number): boolean => { const eye = new PerspectiveCamera(60, 1.8, 0.3, 9000); eye.position.set(x, sand(x, z) + 1.7, z); eye.lookAt(p.x, sand(p.x, p.z) + 1, p.z); eye.updateMatrixWorld(); (m.group as LOD).update(eye); return m.group.children.some((o) => o.visible && Math.abs(o.position.x - p.x) < 1e-6 && Math.abs(o.position.z - p.z) < 1e-6 && (o as Mesh).geometry.drawRange.count > 9000 && (o as Mesh).geometry.drawRange.count !== Infinity); };
  it("is there within two seconds for somebody on foot a hundred metres away, though other places had the room", () => {
    const p0 = placesNear(0, 0, 9000).filter((p) => p.kind === "courier")[0], x = p0.x + 160, z = p0.z + 60, places = model(); places.friends = true;
    for (let i = 0; i < 4000 && (i < 200 || places.numbers.waiting); i++) places.update(x, z, sand(x, z) + 1.7, origin, i / 60, 1 / 60);
    const d = friend(x + 95, z + 30, "fulmar", 100); fallenHere([d]);
    let seen = 0, whole = 0, p: FallenPlace | undefined;
    for (let i = 1; i < 600 && !whole; i++) { places.update(x, z, sand(x, z) + 1.7, origin, 100 + i / 60, 1 / 60); p ??= placesNear(d.x, d.z, 160, true).find(isFallen); if (p && !seen && there(places, p, x, z)) seen = i; /* (What one can take is only there with all the rest.) */ if (p && seen && there(places, p, x, z) && places.group.children.some((o) => o.visible && Math.abs(o.position.x - p!.finds[0].x) < 1e-6)) whole = i; }
    expect(p).toBeTruthy(); expect(places.near[0] === p || places.near[1] === p).toBe(true);
    expect(seen, "pictures until it is seen").toBeGreaterThan(0); expect(whole, "until all of it is there").toBeGreaterThan(0);
    // (What is done in one hangs on the clock, and here several tests run at once.)
    expect(seen).toBeLessThan(260); expect(whole).toBeLessThan(420); places.dispose();
  }, 60000);
  it("smoke climbs over it from the moment of the crash, for two minutes, seen from three kilometres; none over those of the daily run", () => {
    const smoke = createSignal({}, new Texture()), d = friend(1500, 900, "swift", 50), p = lay(d)!, at = (t: number, far = 2400): { top: number; strong: number } | undefined => { smoke.update(p.x + far, p.z, origin, t); return smoke.shown[0]; };
    expect(at(50)!.strong).toBe(0); expect(at(53)!.strong).toBeGreaterThan(0.9); expect(at(53)!.top).toBeLessThan(60); expect(at(80)!.top).toBeGreaterThan(150); expect(smoke.mesh.visible).toBe(true);
    expect(at(50 + SMOKES - 10)!.strong).toBeGreaterThan(0.9); expect(at(50 + SMOKES + 20)).toBeUndefined(); expect(smoke.mesh.visible).toBe(false);
    expect(at(100, 3000)!.strong).toBeGreaterThan(0.9); expect(at(100, 5000)).toBeUndefined();
    // It does not wait for the wreck: that lies there a moment later, a little aside perhaps.
    fallenHere([d, friend(1900, 900), friend(1500, 1400, "lammer"), friend(52000, 41500, "heron", 60)]); at(100); expect(smoke.shown).toHaveLength(3);
    const { fell: _, ...stranger } = d; fallenHere([stranger]); expect(friendsDown()).toEqual([]); expect(at(100)).toBeUndefined(); expect(smoke.mesh.visible).toBe(false); smoke.dispose();
  }, 60000);
});
