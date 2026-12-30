import { describe, expect, it } from "vitest";
import { HERON } from "../src/flight/spec";
import { Vector3 } from "three";
import { paleAt, sunAt } from "../src/render/light";
import { choices, firstWay, fitted, GAINS, gap, newJourney, pays, plainWays, shake, take, ways } from "../src/run/journey";
import { DARES } from "../src/run/dares";
import { placeAt, STARTS } from "../src/world/day";
import { height } from "../src/world/dunes";
import { havenIn, havensNear } from "../src/world/havens";
import { nearest, type Near } from "../src/world/rocks";

const near: Near = { d: 0, nx: 0, ny: 0, nz: 0, rock: null };
const all = havensNear(0, 0, 42000);

describe("the havens", () => {
  it("are plenty, of every temper, each at a wall with free air before it", () => {
    expect(all.length).toBeGreaterThan(25);
    for (const t of ["warm", "cold", "left"]) expect(all.filter((h) => h.temper === t).length).toBeGreaterThan(3);
    for (const h of all) {
      const d = nearest(h.x, h.table.top + 4, h.z, near).d;
      expect(d).toBeGreaterThan(70);
      expect(d).toBeLessThan(116);
      expect(h.table.top - height(h.x, h.z)).toBeGreaterThan(15);
    }
  }, 60000);
  it("have names that do not repeat near by, and stay where they are", () => {
    for (const a of all) for (const b of all) if (a !== b && Math.hypot(a.x - b.x, a.z - b.z) < 25000) expect(a.name).not.toBe(b.name);
    const h = all[3], again = havenIn(h.i, h.j)!;
    expect([again.x, again.z, again.name]).toEqual([h.x, h.z, h.name]);
  });
});

describe("a journey", () => {
  it("begins at every hour in free air, with a haven about eight kilometres ahead", () => {
    const sun = new Vector3();
    for (const h of STARTS) {
      (h > 5.9 && h < 18.1 ? sunAt : paleAt)(h, sun);
      // (As the title has it: see ACROSS and ASIDE in app.ts.)
      const { x, z } = placeAt(h), heading = Math.atan2(sun.x, -sun.z) + 1.65, w = firstWay(x, z, heading)!;
      const a = Math.atan2(w.to.x - x, -(w.to.z - z));
      expect(nearest(x, height(x, z) + 38, z, near).d, "at " + h).toBeGreaterThan(60);
      expect(w.far, "at " + h).toBeGreaterThan(6500);
      expect(w.far, "at " + h).toBeLessThan(10500);
      expect(Math.abs(Math.atan2(Math.sin(a - heading), Math.cos(a - heading))), "at " + h).toBeLessThan(0.3);
    }
  }, 60000);

  it("always finds a way on, for ten legs in many directions: one of each danger, and as many havens as there are", () => {
    let short = 0, long = 0, one = 0;
    for (let k = 0; k < 4; k++) {
      const j = newJourney(k + 1, all[k * 5]);
      let heading = k * 1.7;
      for (let leg = 0; leg < 10; leg++) {
        const w = ways(j, j.at!.x, j.at!.z, heading);
        const before = plainWays(j, j.at!.x, j.at!.z, heading), many = new Set(w.map((x) => x.to)).size;
        expect(w.map((x) => [x.n, x.danger])).toEqual([[0, 0], [1, 1], [2, 2]]);
        expect(before.length).toBeGreaterThanOrEqual(2); expect(new Set(before.map((x) => x.to)).size).toBe(before.length); expect(many).toBeGreaterThanOrEqual(2); if (many < 3) one++;
        for (const x of w) { expect(x.cargo.worth).toBeGreaterThan(150); if (x.far < 9000) short++; if (x.far > 13000) long++; }
        const c = choices(j);
        expect(c.length).toBe(3);
        expect(new Set(c.map((x) => x.type === "gain" ? x.id : "repair")).size).toBe(3);
        take(j, c[leg % 3]);
        const go = w[(leg + k) % w.length], a = j.at!;
        heading = Math.atan2(go.to.x - a.x, -(go.to.z - a.z));
        j.at = go.to; j.legs++;
      }
    }
    expect(one).toBeLessThan(20); expect(short).toBeGreaterThan(5);
    expect(long).toBeGreaterThan(5);
  }, 90000);

  it("offers a repair when the aircraft is badly worn", () => {
    const j = newJourney(3); j.hull = 0.4;
    const c = choices(j);
    expect(c.some((x) => x.type === "repair")).toBe(true);
    take(j, { type: "repair" });
    expect(j.hull).toBe(1);
  });

  it("makes the Heron a little better, never strong, and leaves the original alone", () => {
    const j = newJourney(1), before = JSON.stringify(HERON);
    for (const id of Object.keys(GAINS) as (keyof typeof GAINS)[]) for (let i = 0; i < GAINS[id].times; i++) j.gains.push(id);
    const s = fitted(HERON, j);
    expect(s.power).toBe(HERON.power);
    expect(s.tire).toBeLessThan(HERON.tire);
    expect(s.turn / HERON.turn).toBeLessThan(1.25);
    expect(JSON.stringify(HERON)).toBe(before);
  });

  it("pays for cargo by its state, and for urgent cargo by the lead", () => {
    const glass = { what: "glass", kind: "fragile", worth: 1000, state: 1 } as const, g = { ...glass }, l = { ...glass, kind: "light" as const };
    shake(g, 0.2); shake(l, 0.2);
    expect(pays(g, 500)).toBeLessThan(pays(l, 500));
    const m = { what: "medicine", kind: "urgent", worth: 1000, state: 1 } as const;
    expect(pays({ ...m }, 2000)).toBeGreaterThan(pays({ ...m }, 300) * 1.8);
  });

  it("pays whoever carries everything with darts on board half as much", () => {
    const at = havensNear(0, 0, 20000)[0], j = newJourney(4, at), all = ways(j, at.x, at.z, 0.4, "all"), half = ways(j, at.x, at.z, 0.4, "half");
    expect(half.map((w) => w.cargo.what)).toEqual(all.map((w) => w.cargo.what));
    // (All is paid in tens, and what a dangerous way brings is a multiple of that.)
    half.forEach((w, i) => expect(Math.abs(w.cargo.worth - all[i].cargo.worth / 2)).toBeLessThan(5 * DARES[w.danger].pays + 8));
  });

  it("brings the storm closer at every start, but never on top of one", () => {
    for (let i = 1; i < 20; i++) expect(gap(i, 900)).toBeLessThanOrEqual(gap(i - 1, 900));
    expect(gap(30, 0)).toBeGreaterThan(300);
  });
});
