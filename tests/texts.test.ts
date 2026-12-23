import { describe, expect, it } from "vitest";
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
