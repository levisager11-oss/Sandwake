import { afterEach, describe, expect, it, vi } from "vitest";
import { earned, note } from "../src/run/deeds";
import { fresh, keeps, load, save } from "../src/ui/settings";

describe("what is earned", () => {
  it("the Swift at the third haven of one journey, the Lammer after ten loads in all", () => {
    const d = { farthest: 0, loads: 0 };
    expect(earned("heron", d)).toBe(true); expect(earned("swift", d)).toBe(false); expect(earned("lammer", d)).toBe(false);
    expect(note(d, 1, true)).toEqual([]); expect(note(d, 2, true)).toEqual([]); expect(note(d, 1, true)).toEqual([]);
    expect(note(d, 3, true)).toEqual(["swift"]); // told once
    expect(note(d, 4, false)).toEqual([]);
    for (let i = 4; i < 9; i++) expect(note(d, 1, true)).toEqual([]);
    expect(note(d, 1, true)).toEqual(["lammer"]);
    expect(note(d, 9, true)).toEqual([]);
  });
});

describe("what is kept of it", () => {
  afterEach(() => { vi.unstubAllGlobals(); });
  it("comes back as it was", () => {
    const s = fresh(); s.deeds = { farthest: 4, loads: 12 }; s.craft = "swift";
    const back = load(JSON.stringify(s));
    expect(back.deeds).toEqual({ farthest: 4, loads: 12 }); expect(back.craft).toBe("swift");
  });
  it("survives what older visits or a broken store left behind", () => {
    for (const text of [null, "", "{", "null", "[]", '{"record":300}', '{"deeds":null,"craft":7}', '{"deeds":{"farthest":"3","loads":-2},"craft":"dragon"}', '{"deeds":{"farthest":1e99,"loads":null}}']) {
      const s = load(text);
      expect(s.deeds).toEqual({ farthest: 0, loads: 0 }); expect(s.craft).toBe("heron");
    }
    expect(load('{"record":300}').record).toBe(300);
  });
  it("goes on for this visit where the browser refuses to keep anything", () => {
    vi.stubGlobal("localStorage", { getItem() { throw new Error("refused"); }, setItem() { throw new Error("refused"); }, removeItem() { throw new Error("refused"); } });
    const s = load();
    expect(keeps()).toBe(false);
    note(s.deeds, 3, true);
    expect(() => save(s)).not.toThrow();
    expect(earned("swift", s.deeds)).toBe(true);
  });
});
