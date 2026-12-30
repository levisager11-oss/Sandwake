// Where somebody is stranded on 300 legs through all lands: beside the way, on ground that bears, not in rock, not at a haven, and where any aircraft can set down with the helping hand and get away again.
import { describe, expect, it } from "vitest";
import { CRAFTS } from "../src/flight/spec";
import { callOn, CALLS, goesUp, TRAPPED } from "../src/run/flares";
import { along, campAt, FAR, landingBy, lineOf, NEAR, rescueAt, right, type Camp } from "../src/run/rescue";
import { goTo } from "../src/run/stranded";
import { newWalker } from "../src/walk/walker";
import { height } from "../src/world/dunes";
import { havensNear } from "../src/world/havens";
import { crackAt, crustAt, floorAt, landAt } from "../src/world/lands";
import { nearestStone, placesNear, reachOf } from "../src/world/places";
import type { Near } from "../src/world/rocks";
import { waterAt } from "../src/world/tide";
import { fetches } from "./fetching";
import { legs, type Leg } from "./legs";

const near: Near = { d: 0, nx: 0, ny: 0, nz: 0, rock: null }, all: Leg[] = [...legs(300)], camps = new Map<Leg, Camp | null>();
const campOf = (l: Leg): Camp | null => { if (!camps.has(l)) camps.set(l, rescueAt(l.seed, l.leg, l.from, l.to, l.danger)); return camps.get(l)!; };

describe("somebody stranded beside the way", () => {
  it("is on nearly every leg there is, and most often beside something hidden", () => {
    const by: Record<string, number> = {}; let none = 0; for (const l of all) { const c = campOf(l); if (!c) { none++; expect(l.land === "coast" || l.land === "salt", JSON.stringify(l)).toBe(true); } else by[c.by] = (by[c.by] ?? 0) + 1; }
    expect(none).toBeLessThan(12); const hidden = by.cave + by.giant + by.wreck + by.rim, dunes = all.filter((l) => l.land === "dunes" && campOf(l)); expect(hidden).toBeGreaterThan(120); expect(dunes.filter((l) => campOf(l)!.by !== "sand").length / dunes.length).toBeGreaterThan(0.6);
    for (const k of ["cave", "giant", "wreck", "rim"]) expect(by[k], k).toBeGreaterThan(10);
  }, 120000);
  it("lies beside the way, far from both havens, on ground that bears, and clear of rock and water", () => {
    for (const l of all) {
      const c = campOf(l); if (!c) continue; const w = lineOf(l.from, l.to), off = Math.abs(right(w, c)), u = along(w, c), what = JSON.stringify(c), ground = landingBy(c)!;
      expect(off, what).toBeGreaterThanOrEqual(l.land === "coast" || l.land === "salt" ? 200 : 300); expect(off, what).toBeLessThanOrEqual(l.land === "coast" || l.land === "salt" ? 2000 : 900); expect(Math.min(u, w.l - u), what).toBeGreaterThan(1490); expect(havensNear(c.x, c.z, 1100).length, what).toBe(0);
      expect(ground, what).not.toBeNull(); const far = Math.hypot(ground.x - c.x, ground.z - c.z); expect(far).toBeGreaterThan(NEAR - 2); expect(far).toBeLessThan(FAR + 2);
      for (const [x, z, room] of [[c.x, c.z, 2], [ground.x, ground.z, 24]] as const) {
        const y = height(x, z), { land } = landAt(x, z), floor = floorAt(x, z, y); expect(floor === "sea" || floor === "water", what).toBe(false); expect(waterAt(x, z), what).toBe(-Infinity);
        if (land === "salt") expect(crustAt(x, z).thin, what).toBe(0); if (land === "black") { const k = crackAt(x, z); expect(k.hot <= 0.12 || k.far > 10, what).toBe(true); }
        nearestStone(x, y + 3, z, near); expect(near.d > room || Math.hypot(near.nx, near.nz) < 0.7, what + " " + near.d).toBe(true); for (const p of placesNear(x, z, 150)) if (room > 9) expect(Math.hypot(p.x - x, p.z - z), what).toBeGreaterThan(reachOf(p) + 20);
      }
    }
  }, 120000);
  it("can walk from the fire to where one sets down, wherever that is: no wall, no gorge and no water lies between", () => {
    const far: string[] = []; for (const l of all) {
      const c = campOf(l); if (!c) continue; const g = landingBy(c)!, w = newWalker(c.x, c.z, 0, { ground: height }); let t = 0, d = Infinity; for (; t < 45 && d > 1.5; t += 1 / 30) { d = goTo(w, g.x, g.z, true, { ground: height }, [], 1 / 30); w.steps.length = 0; }
      if (d > 1.5) far.push([l.land, c.by, l.danger, c.x, c.z, "still", d.toFixed(0), "m off, camp", height(c.x, c.z).toFixed(0), "ground", g.top.toFixed(0)].join(" "));
    }
    expect(far).toEqual([]);
  }, 120000);
  it("can be fetched from there with every aircraft: it is helped down beside them, and gets away again", () => {
    // (All five on all 300 legs take four minutes: of 1455 such flights nine did not come to stand near by, four of them because this pilot flew into the same rock, and 23 did not get away.)
    const missed: string[] = []; let many = 0;
    all.forEach((l, i) => { const c = campOf(l); if (i % 4 || !c) return; const kind = CRAFTS[many++ % CRAFTS.length], q = fetches(kind, landingBy(c)!, l.from, l.to); if (!q.stands || q.off > 90 || !q.away) missed.push([kind, l.seed, l.leg, c.by, q.stands, Math.round(q.off), q.away].join(" ")); });
    expect(many).toBeGreaterThan(65); expect(missed.length, missed.join("\n")).toBeLessThanOrEqual(3);
  }, 180000);
  it("is the same for everybody who reckons it, whatever they have seen before, and another one on the next leg", () => {
    for (const l of all.slice(40, 60)) { const c = campOf(l); for (let k = 0; k < 70; k++) campAt(k, 1, l.from, l.to, 1, [300, 900], 5); expect(rescueAt(l.seed, l.leg, l.from, l.to, l.danger)).toEqual(c); }
    const [l] = all, others = new Set([2, 3, 4, 5, 6, 7].map((leg) => JSON.stringify(rescueAt(l.seed, leg, l.from, l.to, 1)))); expect(others.size).toBeGreaterThan(2);
  }, 120000);
});

describe("a flare on the way", () => {
  it("goes up on about every third leg, never on the first, and is a trap only far out on dangerous ways", () => {
    const by: Record<string, number> = {}; let many = 0;
    for (const l of all) {
      expect(callOn(l.seed, 1, l.from, l.to, 2)).toBeNull(); const c = callOn(l.seed, l.leg, l.from, l.to, l.danger); if (!c) continue; many++; by[c.kind] = (by[c.kind] ?? 0) + 1;
      const w = lineOf(l.from, l.to); expect(Math.abs(right(w, c))).toBeLessThanOrEqual(1500); expect(goesUp(c, w, l.from)).toBe(false); expect(goesUp(c, w, { x: l.from.x + w.ux * (along(w, c) - 600), z: l.from.z + w.uz * (along(w, c) - 600) })).toBe(true);
      const safe = callOn(l.seed, l.leg, l.from, l.to, 0); expect(safe?.kind).not.toBe("trap");
      if (c.kind === "trap") { expect(l.leg).toBeGreaterThanOrEqual(TRAPPED); expect(placesNear(c.x, c.z, 5).some((p) => p.kind === "courier")).toBe(true); }
      const camp = campOf(l), busy = camp && callOn(l.seed, l.leg, l.from, l.to, l.danger, camp); if (busy) { expect(busy.kind).not.toBe("stranded"); expect(Math.hypot(busy.x - camp.x, busy.z - camp.z)).toBeGreaterThan(1000); }
    }
    expect(many / all.length).toBeGreaterThan(CALLS - 0.09); expect(many / all.length).toBeLessThan(CALLS + 0.06); expect(by.stranded).toBeGreaterThan(by.trap); expect(by.stranded).toBeGreaterThan(by.load); expect(by.trap).toBeGreaterThan(8); expect(by.load).toBeGreaterThan(8);
  }, 120000);
});
