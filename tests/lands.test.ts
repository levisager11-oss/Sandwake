import { describe, expect, it } from "vitest";
import { groundAt, height } from "../src/world/dunes";
import { atHome, crustAt, depthOf, FLOOR, HOME, landAt, LANDS, leastDepth, SALT, SEA, seaward, STEEPEST, type Land } from "../src/world/lands";
import { rand2 } from "../src/world/noise";
import { columnsNear } from "../src/world/air";
import { placeIn } from "../src/world/places";
import { heapAt, islandsNear } from "../src/world/rocks";
import old from "./dunes-of-1.0.json";

const at = (k: number, wide: number, seed: number): [number, number] => [(rand2(k, 1, seed) - 0.5) * wide, (rand2(k, 2, seed) - 0.5) * wide];
/** Places inside each land. */
const inside: Record<Land, [number, number]> = { salt: [-78000, 3000], black: [71000, -9000], canyon: [4000, -78000], coast: [2000, 53000] };

describe("the lands", () => {
  it("leave the dunes at home as they were in 1.0, to the last digit", () => {
    let sum = 0; const some: number[] = [], lie = { y: 0, floor: 0, pan: 0 };
    for (let k = 0; k < 20000; k++) { const [x, z] = at(k, 76000, 991), h = height(x, z); groundAt(x, z, lie); sum += h * (1 + (k % 7)) + lie.floor + lie.pan * 3; if (k % 400 === 0) some.push(Math.round(h * 1000) / 1000); }
    expect(some).toEqual(old.some); expect(sum).toBeCloseTo(old.sum, 3);
  });
  it("lie one in each direction, begin some fifty kilometres out, and are all there further in", () => {
    for (const land of LANDS) { const [x, z] = inside[land]; expect(landAt(x, z)).toMatchObject({ land, share: 1 }); }
    for (let a = 0; a < 360; a++) { const s = Math.sin(a * Math.PI / 180), c = Math.cos(a * Math.PI / 180); expect(landAt(s * 41000, c * 41000).land, String(a)).toBeNull(); }
    let first = 1e9; for (let r = 40000; r < 60000; r += 100) for (const [x, z] of [[-r, 0], [r, 0], [0, -r], [0, r]]) if (landAt(x, z).land) first = Math.min(first, r); expect(first).toBeGreaterThan(42000);
  });
  it("never touch each other: dunes lie between any two of them, a kilometre at the least", () => {
    for (let k = 0; k < 40000; k++) { const [x, z] = at(k, 300000, 992), deep = LANDS.filter((l) => depthOf(l, x, z) > -500); expect(deep.length, `${Math.round(x)}, ${Math.round(z)}`).toBeLessThan(2); }
  });
  it("know how deep one is in them: never changing faster than told", () => {
    let most = 0; for (let k = 0; k < 30000; k++) { const [x, z] = at(k, 260000, 993), a = rand2(k, 3, 993) * 7; for (const l of LANDS) most = Math.max(most, Math.abs(depthOf(l, x, z) - depthOf(l, x + Math.cos(a) * 20, z + Math.sin(a) * 20)) / 20); }
    expect(most).toBeLessThan(STEEPEST); expect(most).toBeGreaterThan(1);
    for (let k = 0; k < 4000; k++) { const [x, z] = at(k, 260000, 994); if (atHome(x, z, 900)) for (let q = 0; q < 8; q++) expect(landAt(x + Math.cos(q) * 899, z + Math.sin(q) * 899).land).toBeNull(); }
  });
  it("have no step anywhere, also where the dunes run out into them", () => {
    for (const land of LANDS) {
      let steps = 0, walls = 0;
      for (let k = 0; k < 12000; k++) {
        const [ox, oz] = at(k, land === "coast" ? 60000 : 90000, 995 + LANDS.indexOf(land)), x = inside[land][0] + ox, z = inside[land][1] + oz, a = k; if (landAt(x, z).land !== land) continue;
        const d = Math.abs(height(x, z) - height(x + 0.1 * Math.cos(a), z + 0.1 * Math.sin(a))); if (d > 0.2) walls++; if (d > 3) steps++;
      }
      expect(steps, land).toBe(0); expect(walls, land).toBeLessThan(land === "canyon" ? 1200 : 120);
    }
  });
  it("salt is as flat as water", () => { for (let k = 0; k < 500; k++) { const [ox, oz] = at(k, 60000, 1001); if (landAt(inside.salt[0] + ox, oz).share >= 1) expect(height(inside.salt[0] + ox, oz)).toBe(SALT); } });
  it("two thirds of the salt are water; the crust between holds for the most part, and where it does not lies mostly along the shores", () => {
    let water = 0, thin = 0, firm = 0; const N = 40000;
    for (let k = 0; k < N; k++) { const [ox, oz] = at(k, 60000, 1004), c = crustAt(inside.salt[0] + ox, oz); expect(c.water >= 0 && c.water <= 1 && c.thin >= 0 && c.thin <= 1).toBe(true); if (c.water > 0.5) { water++; expect(c.thin).toBeLessThan(0.5); } else if (c.thin > 0.5) thin++; else firm++; }
    expect(water / N).toBeGreaterThan(0.58); expect(water / N).toBeLessThan(0.72); expect(thin / N).toBeGreaterThan(0.05); expect(firm / N).toBeGreaterThan(0.14);
  });
  it("the canyon has a floor one can fly along: from wherever one is in it, one gets on for kilometres", () => {
    let deep = 0, high = 0; for (let k = 0; k < 20000; k++) { const [ox, oz] = at(k, 40000, 1002), h = height(inside.canyon[0] + ox, inside.canyon[1] + oz); if (h < FLOOR + 40) deep++; if (h > 200) high++; }
    expect(deep / 20000).toBeGreaterThan(0.04); expect(deep / 20000).toBeLessThan(0.3); expect(high / 20000).toBeGreaterThan(0.5);
    // Water let in at one place runs through a good part of it: the gorges are joined.
    const N = 700, cell = 24, wet = new Uint8Array(N * N), low = (i: number, j: number): boolean => height(inside.canyon[0] + (i - N / 2) * cell, inside.canyon[1] + (j - N / 2) * cell) < FLOOR + 60;
    const open = new Uint8Array(N * N); let all = 0; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (low(i, j)) { open[j * N + i] = 1; all++; }
    let best = 0; for (let k = 0; k < N * N; k++) if (open[k] && !wet[k]) { let n = 0; const go = [k]; wet[k] = 1; while (go.length) { const q = go.pop()!; n++; const i = q % N, j = (q - i) / N; for (const [a, b] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) if (a >= 0 && b >= 0 && a < N && b < N && open[b * N + a] && !wet[b * N + a]) { wet[b * N + a] = 1; go.push(b * N + a); } } best = Math.max(best, n); }
    expect(best / all).toBeGreaterThan(0.6);
  });
  it("the desert breaks off at the sea, higher than any aircraft would like to fall", () => {
    let cliffs = 0; for (let x = -30000; x <= 30000; x += 500) { let was = 1e9, z = 46000; for (; z < 62000; z += 10) { const h = height(x, z); if (h === SEA) break; was = h; } expect(z, String(x)).toBeLessThan(62000); void was; let top = 0; for (let q = 60; q < 400; q += 10) top = Math.max(top, height(x, z - q)); if (top > 110) cliffs++; }
    expect(cliffs).toBeGreaterThan(110); expect(height(0, 90000)).toBe(SEA); expect(height(0, 400000)).toBe(SEA); expect(seaward(0, 90000, depthOf("coast", 0, 90000))).toBeGreaterThan(20000);
  });
  it("between the last dunes the salt stands like water: never higher, and their crests are islands in it", () => {
    let white = 0, sand = 0; for (let k = 0; k < 30000; k++) { const [ox, oz] = at(k, 60000, 1003), x = inside.salt[0] + ox * 1.1, z = oz, l = landAt(x, z); if (l.land !== "salt" || l.share >= 1) continue; const h = height(x, z); expect(h).toBeGreaterThanOrEqual(SALT); if (h === SALT) white++; else if (l.share > 0.3) sand++; }
    expect(white).toBeGreaterThan(300); expect(sand).toBeGreaterThan(60);
  });
  it("nothing that belongs to the dunes stands in them", () => {
    for (const land of LANDS) { const x = inside[land][0], z = inside[land][1] + (land === "coast" ? 12000 : 0); if (land !== "salt" && land !== "canyon") expect(islandsNear(x, z, 9000), land).toEqual([]); expect(columnsNear(x, z, 9000), land).toEqual([]); expect(placeIn(Math.floor(x / 2450), Math.floor(z / 2450)), land).toBeNull(); }
  });
  it("a few rocks stand in the salt, far apart, and no sand lies against them", () => {
    const all = islandsNear(-80000, 0, 26000); expect(all.length).toBeGreaterThan(6); expect(all.length).toBeLessThan(40);
    for (const is of all) { expect(is.kind).not.toBe("wreck"); for (const k of is.rocks) { expect(k.foot).toBeLessThanOrEqual(SALT); for (let a = 0; a < 7; a++) expect(heapAt(k, Math.cos(a) * k.r * 1.3, Math.sin(a) * k.r * 1.3)).toBe(0); } }
  });
  it("mesas stand on the plateau of the canyon, far apart, and never near a gorge", () => {
    const all = islandsNear(0, -80000, 14000); expect(all.length).toBeGreaterThan(4); expect(all.length).toBeLessThan(24);
    for (const is of all) { expect(is.kind).not.toBe("wreck"); for (const k of is.rocks) for (let a = 0; a < 6; a++) expect(height(k.x + Math.cos(a) * k.r, k.z + Math.sin(a) * k.r), `${is.x} ${is.z}`).toBeGreaterThan(195); for (const o of all) if (o !== is) expect(Math.hypot(o.x - is.x, o.z - is.z)).toBeGreaterThan(1200); }
  });
  it("costs the dunes nothing", () => {
    const time = (x0: number): number => { let q = 0; const t = performance.now(); for (let k = 0; k < 60000; k++) q += height(x0 + k * 0.17, k * 0.11); expect(q).not.toBe(1); return (performance.now() - t) / 60000 * 1e6; };
    time(0); const home = Math.min(time(0), time(500), time(900)); expect(home).toBeLessThan(6000); expect(HOME).toBe(40000);
  });
  it("knows how far inside a land a whole square lies: never too much, and not much too little", () => {
    let near = 0, all = 0;
    for (let k = 0; k < 900; k++) {
      const land = LANDS[k % 4], wide = [60, 400, 1500, 5000, 12000][k % 5], x = -110000 + rand2(k, 1, 9) * 220000, z = -110000 + rand2(k, 2, 9) * 220000, told = leastDepth(land, x, z, wide);
      let least = Infinity; for (let a = 0; a <= 12; a++) for (let b = 0; b <= 12; b++) least = Math.min(least, depthOf(land, x + wide * a / 12, z + wide * b / 12));
      expect(told).toBeLessThanOrEqual(least + 1e-6); all++; if (least - told < 0.13 * wide + 1) near++;
    }
    expect(near / all).toBeGreaterThan(0.75);
  });
});
