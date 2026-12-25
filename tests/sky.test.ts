import { DataUtils, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { sunAt } from "../src/render/light";
import { createSky, TABLE_H, TABLE_W } from "../src/render/sky";
import { later } from "../src/world/day";

/** Mean brightness of each row of the table that is shown, from below the horizon to straight up. */
function rows(data: Uint16Array): number[] {
  return Array.from({ length: TABLE_H }, (_, j) => {
    let sum = 0;
    for (let i = 0; i < TABLE_W; i++) sum += DataUtils.fromHalfFloat(data[(j * TABLE_W + i) * 4 + 1]);
    return sum / TABLE_W;
  });
}

describe("the sky while the light changes", () => {
  it("changes everywhere at once: no line ever travels through it", () => {
    for (const start of [13.5, 15, 17.6, 6.2]) {
      const sky = createSky(), sun = new Vector3();
      let hour = start, worst = 0, moved = 0;
      sky.update(sunAt(hour, sun), true);
      let before = rows(sky.table.image.data as Uint16Array);
      const first = before;
      for (let n = 0; n < 420; n++) {
        hour = later(hour, 1 / 60);
        sky.update(sunAt(hour, sun));
        const now = rows(sky.table.image.data as Uint16Array);
        // A border shows as a row that has changed next to one that has not.
        for (let j = 1; j < TABLE_H; j++) worst = Math.max(worst, Math.abs((now[j] - before[j]) / before[j] - (now[j - 1] - before[j - 1]) / before[j - 1]));
        before = now;
      }
      for (let j = 0; j < TABLE_H; j++) moved = Math.max(moved, Math.abs(before[j] / first[j] - 1));
      expect(moved).toBeGreaterThan(0.01); // it does change
      expect(worst).toBeLessThan(0.0012);  // but far less than one can see from one row to the next
    }
  }, 30000);

  it("keeps its colours when they are packed for the graphics card", () => {
    const sky = createSky(), sun = new Vector3(), o = [0, 0, 0];
    for (const hour of [15, 18.2, 23]) {
      sky.update(sunAt(hour, sun), true);
      const data = sky.table.image.data as Uint16Array;
      // Straight up is the last row; what `look` says there must be what the card gets.
      sky.look(0, 1, 0, o);
      for (let c = 0; c < 3; c++) {
        const got = DataUtils.fromHalfFloat(data[(TABLE_H - 1) * TABLE_W * 4 + c]) / 64;
        expect(Math.abs(got / o[c] - 1)).toBeLessThan(0.02);
      }
    }
  });

  it("follows the sun closely", () => {
    const sky = createSky(), fresh = createSky(), sun = new Vector3();
    let hour = 16.5;
    sky.update(sunAt(hour, sun), true);
    for (let n = 0; n < 60 * 25; n++) { hour = later(hour, 1 / 60); sky.update(sunAt(hour, sun)); }
    fresh.update(sun, true);
    const a = rows(sky.table.image.data as Uint16Array), b = rows(fresh.table.image.data as Uint16Array);
    for (let j = 0; j < TABLE_H; j++) expect(Math.abs(a[j] / b[j] - 1)).toBeLessThan(0.04);
  });

  it("is new within a second when the hour jumps", () => {
    const sky = createSky(), fresh = createSky(), sun = new Vector3();
    sky.update(sunAt(15, sun), true);
    for (let n = 0; n < 60; n++) sky.update(sunAt(17.7, sun));
    fresh.update(sun, true);
    const a = rows(sky.table.image.data as Uint16Array), b = rows(fresh.table.image.data as Uint16Array);
    for (let j = 0; j < TABLE_H; j++) expect(Math.abs(a[j] / b[j] - 1)).toBeLessThan(0.02);
  });
});
