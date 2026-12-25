import { describe, expect, it } from "vitest";
import { fresh, load } from "../src/ui/settings";
import { all } from "../src/ui/texts";

describe("the texts", () => {
  it("are all there in both languages, written the Swiss way", () => {
    expect(Object.keys(all.de).sort()).toEqual(Object.keys(all.en).sort());
    for (const t of [...Object.values(all.de), ...Object.values(all.en)]) {
      expect(t.trim().length).toBeGreaterThan(0);
      expect(t).not.toMatch(/[ß–—]/);
    }
  });
});

describe("the level of quality", () => {
  it("is left to the game at first, is kept, and nonsense never breaks it", () => {
    expect(fresh().quality).toBe(-1);
    expect(load(JSON.stringify({ quality: 3 })).quality).toBe(3);
    for (const bad of [7, -2, "high", null]) expect(load(JSON.stringify({ quality: bad })).quality).toBe(-1);
  });
});
