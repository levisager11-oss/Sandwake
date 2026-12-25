import { Object3D } from "three";
import { describe, expect, it, vi } from "vitest";
import { measure, type Subject } from "../src/render/measure";

/** A device that needs `ms` for a picture, and `less` of that without the steam. */
function device(ms: number, less = 0) {
  const over = new Object3D(), sand = new Object3D(), rocks = new Object3D(), away = new Object3D(), seen: string[] = [];
  away.visible = false; // (what is hidden anyway stays so)
  const stage = { probe: { pace: true }, over, parts: { sand }, still: [rocks, away], numbers: { quality: 1, scale: 1, width: 1500, height: 648, lands: { salt: "ready", black: "ready", canyon: "ready", coast: "ready" } }, setQuality() {}, near: () => Promise.resolve() };
  const fly = async (): Promise<{ ms: number[]; work: number[] }> => { seen.push([over, sand, rocks].map((o) => +o.visible).join("")); return { ms: Array(20).fill(over.visible ? ms : ms - less), work: [1] }; };
  return { subject: { stage, put() {}, fly } as unknown as Subject, parts: [over, sand, rocks], away, seen };
}

describe("a device that measures itself", () => {
  it("says only what is needed where all is smooth", async () => {
    vi.stubGlobal("requestAnimationFrame", (f: (t: number) => void) => setTimeout(() => f(0)));
    const d = device(16.7), said = await measure(d.subject, () => {});
    expect(said).not.toContain("without"); expect(said).toContain("salt: ready>ready"); expect(new Set(d.seen)).toEqual(new Set(["111"]));
  });
  it("finds out which part it is where it is not, and puts everything back", async () => {
    const d = device(25, 9), said = await measure(d.subject, () => {});
    for (const land of ["salt", "black", "canyon", "coast"]) expect(said.split("\n").find((l) => l.startsWith(land))).toMatch(/inside 25\.0.*without steam 16\.0.*without ground 25\.0.*without things 25\.0/);
    expect(new Set(d.seen)).toEqual(new Set(["111", "011", "101", "110"]));
    expect(d.parts.every((o) => o.visible)).toBe(true); expect(d.away.visible).toBe(false);
  });
});
