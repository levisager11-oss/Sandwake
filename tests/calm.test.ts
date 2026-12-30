import { Quaternion, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { AGAIN, createCalm, PATIENCE } from "../src/render/calm";

const UP = new Vector3(0, 1, 0);
describe("what holds up the picture is done while it stands still", () => {
  /** Sixty pictures a second: what the eyes do in each, and in which of them something is done that takes `took` ms. */
  function goes(seconds: number, walk: (t: number) => number, turn: (t: number) => number, took = 600, large = true): number[] { let t = 0; const calm = createCalm(() => t), at = new Vector3(), way = new Quaternion(), done: number[] = []; for (let n = 0; t < seconds * 1000; n++) { at.x = walk(t / 1000); way.setFromAxisAngle(UP, turn(t / 1000)); calm.step(at, way); if (calm.may(0, large)) { done.push(t); t += took; calm.did(took, large); } t += 1000 / 60; } return done; }
  it("one after the other as soon as one stands, with a moment between them for whoever wants to go on", () => { const all = goes(4, (t) => 2 * Math.min(t, 1), () => 0); expect(all[0]).toBeGreaterThan(1100); expect(all[0]).toBeLessThan(1400); expect(all.length).toBeGreaterThan(2); for (let k = 1; k < all.length; k++) expect(all[k] - all[k - 1]).toBeGreaterThan(600 + 150); });
  it("not while one walks or looks about, but for those who never stop", () => { for (const [walk, turn] of [[(t: number) => 1.4 * t, () => 0], [() => 0, (t: number) => 0.4 * t]] as const) { const all = goes(PATIENCE / 1000 + 6, walk, turn); expect(all[0]).toBeGreaterThan(PATIENCE); for (let k = 1; k < all.length; k++) expect(all[k] - all[k - 1]).toBeGreaterThan(AGAIN); } });
  it("breathing and a swaying boat are no walking; what takes no time is done in every picture", () => { expect(goes(1, (t) => 0.006 * Math.sin(t * 1.5), (t) => 0.004 * Math.sin(t * 1.1))[0]).toBeLessThan(400); expect(goes(1, () => 0, () => 0, 0).length).toBeGreaterThan(40); });
  it("whoever has a quick device, or one that knows it all from the last time, waits for nothing after the first; and small shaders wait only once one of them was slow", () => {
    const walk = (t: number): number => 1.4 * t, still = (): number => 0; const quick = goes(PATIENCE / 1000 + 1, walk, still, 8); expect(quick[0]).toBeGreaterThan(PATIENCE); expect(quick.length).toBeGreaterThan(20); expect(quick[1] - quick[0]).toBeLessThan(40);
    expect(goes(1, walk, still, 5, false)[0]).toBeLessThan(20); const slow = goes(PATIENCE / 1000 + 1, walk, still, 200, false); expect(slow[0]).toBeLessThan(20); expect(slow[1]).toBeGreaterThan(PATIENCE);
  });
});
