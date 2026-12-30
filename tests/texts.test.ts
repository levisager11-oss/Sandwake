import { afterEach, describe, expect, it, vi } from "vitest";
import { wordOf } from "../src/ui/menu";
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
  afterEach(() => { vi.unstubAllGlobals(); });
  const at = (quality: number, coarse: boolean): number => { vi.stubGlobal("matchMedia", (q: string) => ({ matches: coarse && q.includes("coarse") })); return load(JSON.stringify({ quality })).quality; };
  it("may be the fifth on a computer, and is the fourth on a phone", () => {
    expect(at(4, false)).toBe(4); expect(at(4, true)).toBe(3); expect(at(3, true)).toBe(3); expect(at(2, true)).toBe(2); expect(at(-1, true)).toBe(-1);
    expect(at(5, false)).toBe(-1); expect(fresh().quality).toBe(-1);
  });
});

describe("the word for it in the menu", () => {
  it("names the level, who has chosen it, and says so when it is less sharp", () => {
    const { en, de } = all;
    expect(wordOf(en, 4, 4, false)).toBe("Extreme"); expect(wordOf(en, 3, 3, true)).toBe("Ultra, a little less sharp"); expect(wordOf(de, 3, 3, true)).toBe("Ultra, etwas weniger scharf");
    expect(wordOf(en, -1, 2, false)).toBe("Auto · High"); expect(wordOf(de, -1, 2, true)).toBe("Auto · Hoch, etwas weniger scharf"); expect(wordOf(de, 4, 4, false)).toBe("Extrem");
  });
});
