// The ways up to the havens for somebody on foot: hundreds of havens in all lands, and people who run there.
import { describe, expect, it } from "vitest";
import { CORNERS, Kit, POINTS } from "../src/render/havens/kit";
import { ladder } from "../src/render/havens/ladder";
import { plan } from "../src/render/havens/plan";
import { survey } from "../src/render/havens/site";
import { Soft } from "../src/render/havens/soft";
import { brink } from "../src/walk/edges";
import { newWalker, walk, type Solid } from "../src/walk/walker";
import { WIND } from "../src/world/dunes";
import { seekFront } from "../src/world/facing";
import { havenIn, havensNear, nearStilts, type Haven } from "../src/world/havens";
import { clearance, footing, ladderAhead, ladderOf, placeOf, seekLadder, solidOf, type Ladder } from "../src/world/ladders";
import { floorAt } from "../src/world/lands";
import { nearest, nearRock, type Near } from "../src/world/rocks";

const run = <T>(g: Generator<unknown, T>): T => { for (;;) { const r = g.next(); if (r.done) return r.value; } };
const off = (a: number, b: number): number => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
const near: Near = { d: 0, nx: 0, ny: 0, nz: 0, rock: null };
const lands: Record<string, Haven[]> = {
  dunes: havensNear(0, 0, 90000).filter((h) => !h.land), salt: havensNear(-90000, 0, 60000).filter((h) => h.land === "salt"), coast: havensNear(0, 80000, 110000).filter((h) => h.land === "coast"),
  black: havensNear(90000, 0, 60000).filter((h) => h.land === "black"), canyon: havensNear(0, -90000, 60000).filter((h) => h.land === "canyon"),
};
// (Only so many are remembered, and only those stand in anybody's way: these once more, until all of them are there.)
for (let n = 0, gone = true; gone && n < 12; n++) { gone = false; for (const list of Object.values(lands)) list.forEach((h, k) => { const now = havenIn(h.i, h.j)!; if (now !== h) { gone = true; list[k] = now; } }); }
const all = Object.values(lands).flat(), name = (h: Haven): string => `${h.name} (${h.land ?? "dunes"}, ${h.temper}, ${h.i},${h.j})`;
const found = new Map<Haven, Ladder | null>(all.map((h) => [h, run(seekLadder(h))]));
const each = (f: (h: Haven, l: Ladder) => void, of: readonly Haven[] = all): void => { for (const h of of) { const l = found.get(h); if (l) f(h, l); } };

describe("the ladder of a haven", () => {
  it("is there at every haven one can walk up to, of a kind that suits the land, and none on the stacks at sea", () => {
    expect(all.length).toBeGreaterThan(200); for (const h of all) expect(havenIn(h.i, h.j)).toBe(h); for (const list of Object.values(lands)) expect(list.length).toBeGreaterThan(25);
    for (const h of all) expect(!!found.get(h), name(h)).toBe(!h.sea);
    each((h, l) => expect(l.kind, name(h)).toBe(h.land === "canyon" ? "basket" : h.land === "salt" || h.land === "coast" ? "stair" : h.land === "black" || h.temper === "cold" ? "iron" : "rope"));
    for (const h of all.filter((_, k) => k % 9 === 0)) { expect(run(seekLadder(h)), name(h)).toEqual(found.get(h)); expect(ladderOf(h), name(h)).toEqual(found.get(h)); expect(ladderOf(h)).toBe(run(ladderAhead(h))); }
  }, 120000);
  it("goes from the ground beside the table up onto it, and one looks at it from its foot", () => {
    each((h, l) => {
      expect(l.y, name(h)).toBeCloseTo(footing(h, l.x, l.z), 6); expect(floorAt(l.x, l.z, l.y), name(h)).not.toBe("sea");
      const out = Math.hypot(l.x - h.x, l.z - h.z), up = Math.hypot(l.top.x - h.x, l.top.z - h.z), tall = h.table.top - l.y; expect(out, name(h)).toBeGreaterThan(31.5); expect(out, name(h)).toBeLessThan(42); expect(l.top.y).toBe(h.table.top); expect(up, name(h)).toBeLessThan(31); expect(up, name(h)).toBeGreaterThan(28);
      expect(tall, name(h)).toBeGreaterThan(10); expect(tall, name(h)).toBeLessThan(h.land === "canyon" ? 170 : 60);
      const dx = l.top.x - l.x, dz = l.top.z - l.z, ahead = (dx * Math.sin(l.turn) - dz * Math.cos(l.turn)) / Math.hypot(dx, dz); expect(ahead, name(h)).toBeGreaterThan(l.kind === "stair" ? 0.4 : 0.99);
    });
  });
  it("never where aircraft land or take off, nor under the bridge, nor between masts and fire", () => {
    const lee = Math.atan2(WIND.z, WIND.x);
    each((h, l) => {
      const face = h.land ? h.wall : run(seekFront(h)).face, from = off(l.way, Math.atan2(-Math.cos(face), Math.sin(face)));
      if (h.land === "canyon") expect(from, name(h)).toBeGreaterThan(2.3); else { expect(from, name(h)).toBeGreaterThan(0.59); expect(from, name(h)).toBeLessThan(2.26); }
      for (const [a, r, room] of [[-1.25, 28.6, 1.6], [-0.68, 28.6, 1.6], [0.16, 28.6, 1.6], [0.74, 28.6, 1.6], [1.32, 28.6, 1.6], [0, 25.5, 3.3]]) expect(Math.hypot(h.x + Math.cos(lee + a) * r - l.top.x, h.z + Math.sin(lee + a) * r - l.top.z), name(h)).toBeGreaterThan(room);
    });
  });
  it("never runs through rock or through what stands there", () => {
    each((h, l) => {
      expect(clearance(h, l.x, l.y, l.z), name(h) + " foot").toBeGreaterThan(0.7);
      if (l.kind === "rope" || l.kind === "iron") for (const [y, r] of l.line) { const p = placeOf(h, l.way, [0, y, r]); near.d = 99; if (!h.land) nearRock(h.table, p.x, p.y, p.z, near); else { near.d = 99; if (y < -2) nearStilts(p.x, p.y, p.z, near); } expect(near.d, `${name(h)} at ${y}`).toBeGreaterThan(0.12); }
      if (l.kind === "basket") for (let y = -4; y > l.line[1][0] + 2; y -= 3) { const p = placeOf(h, l.way, [0, y, l.line[0][1]]); expect(footing(h, p.x, p.z), name(h)).toBeLessThan(p.y); near.d = 99; nearStilts(p.x, p.y, p.z, near); expect(near.d, `${name(h)} at ${y}`).toBeGreaterThan(1.5); }
      // (Asked before the stair itself stands there: `seekLadder` does not build it.)
      for (const f of l.flights) for (let t = 0.1; t < 1; t += 0.2) { const p = placeOf(h, l.way, [f.a[0] + (f.b[0] - f.a[0]) * t, f.a[1] + (f.b[1] - f.a[1]) * t + 0.6, f.a[2]]); expect(p.y + 0.1, name(h)).toBeGreaterThan(footing(h, p.x, p.z)); }
      for (const { at, posts } of l.rests) { const p = placeOf(h, l.way, at); expect(p.y, name(h)).toBeGreaterThan(footing(h, p.x, p.z) + 2.5); for (const q of posts) expect(q[1], name(h)).toBeCloseTo(footing(h, placeOf(h, l.way, q).x, placeOf(h, l.way, q).z) - h.table.top, 5); }
    });
  }, 60000);
  it("can be reached on foot from all over the open side, sixty metres and more around", () => {
    const some = Object.values(lands).flatMap((list) => list.filter((h) => !h.sea).filter((_, k, own) => k % Math.ceil(own.length / 14) === 0)); let ways = 0, there = 0; const few: string[] = []; expect(some.length).toBeGreaterThan(50);
    each((h, l) => {
      ladderOf(h); const ground = (x: number, z: number): number => footing(h, x, z), edge = brink(ground), found_: Near = { ...near };
      const rock: Solid = (at, y) => { nearStilts(at.x, y + 1, at.z, nearest(at.x, y + 1, at.z, found_, [h.table])); const n = Math.hypot(found_.nx, found_.nz); if (found_.d < 0.7 && n > 0.05) { at.x += found_.nx / n * (0.7 - found_.d); at.z += found_.nz / n * (0.7 - found_.d); } };
      let came = 0;
      for (let k = 0; k < 7; k++) {
        const a = l.way + (k / 3 - 1) * 1.25, w = newWalker(l.x + Math.cos(a) * 62, l.z + Math.sin(a) * 62, 0, { ground }); let least = Infinity;
        // They run straight at it, as somebody does with the storm behind them; whom something stops goes round it for a moment.
        for (let t = 0, round = 0; t < 45 && least > 1; t += 0.05) { const to = Math.atan2(l.x - w.x, -(l.z - w.z)); if (w.pace < 0.5 && t > 1) round = 1.2; round -= 0.05; const aim = to + (round > 0 ? 1.1 : 0); walk(w, { x: 0, y: 1, run: true, turn: aim - w.yaw, tilt: 0 }, { ground }, [rock, edge], 0.05); w.steps.length = 0; least = Math.min(least, Math.hypot(w.x - l.x, w.z - l.z)); }
        ways++; if (least <= 1) { came++; there++; }
      }
      if (came < 5) few.push(`${name(h)} ${came}`);
    }, some);
    // (One stands among dunes so steep that nobody gets there from every side.)
    expect(few.length, few.join("; ")).toBeLessThan(2); expect(there / ways).toBeGreaterThan(0.93);
  }, 120000);
  it("a stair stops whoever flies or walks into it; ropes, rungs and the basket give way", () => {
    for (const h of [lands.salt[2], lands.coast.find((q) => !q.sea)!]) {
      const l = ladderOf(h)!, f = l.flights[1], p = placeOf(h, l.way, [(f.a[0] + f.b[0]) / 2, (f.a[1] + f.b[1]) / 2 - 0.1, f.a[2]]); near.d = 50; nearStilts(p.x, p.y, p.z, near); expect(near.d, name(h)).toBeLessThan(0);
      // Out of it one is led in the way in which it is nearest: up or down here.
      expect(Math.abs(near.ny)).toBeGreaterThan(0.5); const q = placeOf(h, l.way, [0, f.a[1], f.a[2] + 6]); near.d = 50; nearStilts(q.x, q.y, q.z, near); expect(near.d).toBeGreaterThan(1); expect(near.nx * Math.cos(l.way) + near.nz * Math.sin(l.way)).toBeGreaterThan(0.3);
    }
    each((h, l) => { if (l.kind !== "stair") expect(solidOf(l), name(h)).toBeNull(); });
  });
});

describe("how it looks", () => {
  const some = [...["warm", "cold", "left"].map((t) => lands.dunes.find((h) => h.temper === t)!), ...["salt", "black", "canyon"].flatMap((land) => ["warm", "cold", "left"].map((t) => lands[land].find((h) => h.temper === t)!)), ...lands.coast.filter((h) => !h.sea).slice(0, 3)];
  it("comes after all the rest of a haven and changes nothing of it, not even its dice", () => {
    for (const h of some) {
      const s = run(survey(h)), raise = (more: boolean): { k: Kit; first: number; big: number; soft: Soft; next: number[] } => {
        const k = new Kit(0), soft = new Soft(); k.clear((h.i * 7919 + h.j * 104729) | 0, 1); k.table = s.far - 36; k.use(0, 0, 0.5); run(plan(k, s)); run(k.light()); const first = k.points, big = k.big;
        if (more) { run(k.apart(ladder(k, s, found.get(h)!))); run(k.light(first)); } const small = k.small; k.close(); run(soft.raise(k, s)); expect(k.small).toBe(small); return { k, first, big, soft, next: [k.roll(), k.shake()] };
      };
      const plain = raise(false), full = raise(true), n = plain.first, same = (a: ArrayLike<number>, b: ArrayLike<number>, to: number): boolean => { for (let i = 0; i < to; i++) if (a[i] !== b[i]) return false; return true; };
      expect(full.first, name(h)).toBe(n); expect(same(full.k.places, plain.k.places, n * 3) && same(full.k.on, plain.k.on, n * 4) && same(full.k.faces, plain.k.faces, n * 4) && same(full.k.how, plain.k.how, n * 4) && same(full.k.index, plain.k.index, plain.big), name(h)).toBe(true);
      expect(full.k.small, name(h)).toBe(plain.k.small); expect(full.next, name(h)).toEqual(plain.next); expect(full.k.people).toEqual(plain.k.people); expect(full.k.smokes).toEqual(plain.k.smokes); expect(full.k.lamps.slice(0, -1)).toEqual(plain.k.lamps); expect(full.k.perches).toEqual(plain.k.perches);
      expect(full.soft.points - plain.soft.points, name(h)).toBeLessThan(200); expect(full.soft.points).toBeLessThan(9000);
    }
  }, 120000);
  it("within the limits, on the ground, beside the table, and hardly higher than somebody who stands there", () => {
    for (const h of [...some, ...lands.canyon, ...lands.salt.slice(0, 12)]) {
      const s = run(survey(h)), l = found.get(h)!, k = new Kit(0); k.clear((h.i * 7919 + h.j * 104729) | 0, 1); k.table = s.far - 36; k.use(0, 0, 0.5); run(plan(k, s)); const first = k.points, big = k.big + k.small; run(k.apart(ladder(k, s, l)));
      expect(k.points, name(h)).toBeLessThan(POINTS - 1200); expect(k.big + k.small, name(h)).toBeLessThan(CORNERS - 6); expect(k.points - first, name(h)).toBeLessThan(4200); expect((k.big + k.small - big) / 3, name(h)).toBeLessThan(3200); expect(k.points - first, name(h)).toBeGreaterThan(600);
      for (let i = first; i < k.points; i++) {
        const x = k.places[i * 3], y = k.places[i * 3 + 1], z = k.places[i * 3 + 2]; if (!Number.isFinite(x + y + z)) throw new Error(name(h) + ": a place that is no number");
        const r = Math.hypot(x, z - s.far), high = y - s.deck; if (r < (l.kind === "iron" ? 21 : 28) || r > 45 || high > 2.6 || high < l.y - h.table.top - 4) throw new Error(`${name(h)}: something of it lies ${r.toFixed(1)} m from the middle, ${high.toFixed(1)} m over the table`);
        // (Under the rim there are only the stays of one of iron, as far as to what they hold on to.)
        if (r < 30 && high < -0.4 && l.kind !== "iron") throw new Error(`${name(h)}: something of it is under the table`);
      }
    }
  }, 120000);
});
