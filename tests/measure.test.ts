import { Object3D } from "three";
import { describe, expect, it, vi } from "vitest";
import { blames, DAY, heldBy, measure, NIGHT, type Subject, without } from "../src/render/measure";

/** A device that needs `ms` for a picture, and `less` of that without the steam. */
function device(ms: number, less = 0, shut = false) {
  const over = new Object3D(), sand = new Object3D(), rocks = new Object3D(), away = new Object3D(), seen: string[] = [], hours: (number | null)[] = [];
  away.visible = false; // (what is hidden anyway stays so)
  const stage = { probe: { pace: true }, over, parts: { sand }, still: [rocks, away], rest: false, numbers: { firsts: [] as string[], quality: 1, scale: 1, width: 1500, height: 648, lands: { salt: "ready", black: "ready", canyon: "ready", coast: "ready" } }, setQuality() {}, force() { seen.push("small"); }, near: () => Promise.resolve() };
  const fly = async (): Promise<{ ms: number[]; work: number[] }> => { seen.push([over, sand, rocks].map((o) => +o.visible).join("")); return { ms: Array(20).fill(over.visible ? ms : ms - less), work: [1] }; };
  const visit = async (h: { name: string }): Promise<unknown> => { const f = await fly(); return shut ? null : { ready: 1234, making: f, walks: f, up: f, rooms: [["hearth", f], ["storm over the roof", f]], name: h.name }; };
  return { subject: { stage, put() {}, fly, visit, hour(h: number | null) { hours.push(h); return 20.5; }, insides: () => [{ name: "Ashkeld", land: "dunes", temper: "warm" }] } as unknown as Subject, parts: [over, sand, rocks], away, seen, hours };
}

describe("a device that measures itself", () => {
  it("says only what is needed where all is smooth", async () => {
    vi.stubGlobal("requestAnimationFrame", (f: (t: number) => void) => setTimeout(() => f(0)));
    const d = device(16.7), said = await measure(d.subject, () => {});
    expect(said).not.toContain("without"); expect(said).toContain("salt: ready>ready"); expect(new Set(d.seen)).toEqual(new Set(["111"])); for (const l of ["dunes", "salt", "black", "canyon", "coast"]) expect(said).toContain(l + " haven 16.7");
  });
  it("finds out which part it is where it is not, and puts everything back", async () => {
    const d = device(25, 9), said = await measure(d.subject, () => {});
    for (const land of ["salt", "black", "canyon", "coast"]) expect(said.split("\n").find((l) => l.startsWith(land))).toMatch(/inside 25\.0.*without steam 16\.0.*without ground 25\.0.*without things 25\.0/);
    expect(new Set(d.seen)).toEqual(new Set(["111", "011", "101", "110", "small"])); expect(said).toMatch(/canyon haven 25\.0.*without things 25\.0.*a quarter of the pixels 25\.0/);
    expect(d.parts.every((o) => o.visible)).toBe(true); expect(d.away.visible).toBe(false);
  });
  it("learns what a slow place costs from one still picture, without each of its parts by turns, and leaves everything as it was", async () => {
    const heap = new Object3D(), grain = new Object3D(), rest = new Object3D(); heap.add(grain); grain.layers.set(3); let warm = 0; const seen = (o: Object3D): boolean => o.layers.mask !== 0;
    // (It grows warmer all the while, as a phone does; and what is set visible anew with every picture stays left out.)
    const hold = async (): Promise<{ ms: number[]; work: number[] }> => { heap.visible = grain.visible = true; warm += 0.05; return { ms: Array(9).fill(20 + warm + (seen(heap) && seen(grain) ? 14 : 0)), work: [1] }; };
    const said = await blames(hold, [without("heap", () => [heap, null]), without("rest", () => [rest])]); expect(said).toMatch(/^held still 34\.1, between 34\.1 and 34\.5; without heap 20\.2, rest 34\.4$/); expect([heap.layers.mask, grain.layers.mask, rest.layers.mask]).toEqual([1, 8, 1]);
    expect(await blames(async () => ({ ms: [16.7], work: [1] }), [without("heap", () => { throw new Error("nobody asks where it is smooth"); })])).toBe("held still 16.7");
  });
  it("walks through hall and rooms of a haven, and says so if its gate stays shut", async () => {
    expect(await measure(device(16.7).subject, () => {})).toMatch(/hall: open after 1234 ms, making 16\.7.*walking 16\.7.*looking up 16\.7[^]*hearth: 16\.7[^]*storm over the roof: 16\.7/); expect(await measure(device(16.7, 0, true).subject, () => {})).toContain("hall: stayed shut");
  });
  it("is always done at the same two hours, and puts one's own back; whatever was slow is done once more at the end", async () => {
    const d = device(16.7), good = await measure(d.subject, () => {}); expect(d.hours[0]).toBe(DAY); expect(d.hours.at(-1)).toBe(null); expect(d.hours).toContain(NIGHT); expect(good).toMatch(/^at 13 and 21\.2 o'clock \(it was 20\.5\)/); expect(good).toContain("coast haven 16.7/17/17 0% w1.0, by night"); expect(good).not.toContain("once more");
    const bad = await measure(device(25).subject, () => {}); expect(bad).toMatch(/dunes at the end[^]*once more: dunes haven 25\.0[^]*once more: coast haven 25\.0[^]*once more: dunes hall 25\.0/);
  });
  it("does slow rooms and lands once more as well, and tells only of those", async () => {
    const d = device(16.7), all = d.subject.visit; let goes = 0; d.subject.visit = async (...x) => { const v = (await all(...x))!; goes++; v.rooms = [["loft", { ms: Array(20).fill(23), work: [1] }], ["forge-b", v.walks]]; return v; };
    const said = await measure(d.subject, () => {}); expect(goes).toBe(2); expect(said).toMatch(/once more: dunes rooms loft 23\.0/); expect(said.split("once more")[1]).not.toContain("forge-b"); expect(said).not.toContain("once more: dunes hall");
    expect(await measure(device(25).subject, () => {})).toMatch(/once more: coast, inside 25\.0/);
  });
  it("goes onto the ship that flies at the very end, and tells all the rest as without it", async () => {
    const without = await measure(device(25, 9).subject, () => {}), d = device(25, 9), names: string[] = []; let after = -1; d.subject.ship = async () => { after = d.seen.length; return "ship: landing 25.0"; };
    const said = await measure(d.subject, (n) => names.push(n)); expect(said).toBe(without + "\nship: landing 25.0"); expect(after).toBe(d.seen.length); expect(names.at(-1)).toMatch(/ship$/); expect(d.hours.at(-1)).toBe(null);
  });
  it("tells only the dunes and what is new if one has no ten minutes", async () => {
    const d = device(25, 9), names: string[] = []; Object.assign(d.subject, { yard: async () => "bones: 25.0", ship: async () => "ship: 25.0", whale: async () => { throw new Error("gone"); }, belly: async () => "belly: 25.0" });
    const said = await measure(d.subject, (n) => names.push(n), true); expect(said.split("\n").map((l) => l.split(/[ :]/)[0])).toEqual(["at", "L1", "dunes", "bones", "ship", "whale", "belly"]); expect(said).toContain("whale: Error: gone"); expect(names.at(-1)).toBe("6 / 6  belly"); expect(d.hours.at(-1)).toBe(null);
  });
  it("says what was new in a picture that stood still, and nothing about the rest", () => {
    const was = { programs: 60, geometries: 200, textures: 40, strips: 0, work: 2 };
    expect(heldBy(3.25, 128.4, was, { ...was, programs: 62, textures: 39, work: 71.6 })).toBe("3.3s 128ms (work 72, programs +2, textures -1)");
    expect(heldBy(0.5, 60, was, { ...was, strips: 3 })).toBe("0.5s 60ms (work 2, strips 3)");
  });
});
