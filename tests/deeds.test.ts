import { afterEach, describe, expect, it, vi } from "vitest";
import { earned, note, noteSea, noteShaken, progress } from "../src/run/deeds";
import { fresh, keeps, load, save } from "../src/ui/settings";

describe("what is earned", () => {
  it("the Swift at the third haven of one journey, the Lammer after ten loads in all", () => {
    const d = { farthest: 0, loads: 0, shaken: 0, sea: 0, saved: 0 };
    expect(earned("heron", d)).toBe(true); expect(earned("swift", d)).toBe(false); expect(earned("lammer", d)).toBe(false);
    expect(note(d, 1, true)).toEqual([]); expect(note(d, 2, true)).toEqual([]); expect(note(d, 1, true)).toEqual([]);
    expect(note(d, 3, true)).toEqual(["swift"]); // told once
    expect(note(d, 4, false)).toEqual([]);
    for (let i = 4; i < 9; i++) expect(note(d, 1, true)).toEqual([]);
    expect(note(d, 1, true)).toEqual(["lammer"]);
    expect(note(d, 9, true)).toEqual([]);
  });
  it("the Shrike when three raiders have been shaken off in all, and one can see how far one is", () => {
    const d = { farthest: 0, loads: 0, shaken: 0, sea: 0, saved: 0 };
    expect(noteShaken(d, 1)).toEqual([]); expect(progress("shrike", d)).toEqual([1, 3]); expect(earned("shrike", d)).toBe(false);
    expect(noteShaken(d, 2)).toEqual(["shrike"]); // two at once
    expect(noteShaken(d, 1)).toEqual([]); expect(note(d, 1, true)).toEqual([]);
    expect(progress("swift", { ...d, farthest: 2 })).toEqual([2, 3]); expect(progress("lammer", { ...d, loads: 7 })).toEqual([7, 10]);
  });
  it("the Fulmar with the first landing out at sea, however far one has come otherwise", () => {
    const d = { farthest: 30, loads: 99, shaken: 9, sea: 0, saved: 0 };
    expect(earned("fulmar", d)).toBe(false); expect(progress("fulmar", d)).toEqual([0, 1]);
    expect(noteSea(d)).toEqual(["fulmar"]); expect(noteSea(d)).toEqual([]); expect(d.sea).toBe(2); expect(earned("fulmar", d)).toBe(true);
  });
});

describe("what is kept of it", () => {
  afterEach(() => { vi.unstubAllGlobals(); });
  it("nothing that is only yes or no is forgotten", () => {
    for (const [k, v] of Object.entries(fresh())) if (typeof v === "boolean") expect((load(JSON.stringify({ ...fresh(), [k]: !v })) as unknown as Record<string, unknown>)[k], k).toBe(!v);
  });
  it("comes back as it was", () => {
    const s = fresh(); s.deeds = { farthest: 4, loads: 12, shaken: 2, sea: 1, saved: 3 }; s.craft = "swift"; s.raiders = true;
    const back = load(JSON.stringify(s));
    expect(back.deeds).toEqual({ farthest: 4, loads: 12, shaken: 2, sea: 1, saved: 3 }); expect(back.craft).toBe("swift"); expect(back.raiders).toBe(true);
  });
  it("survives what older visits or a broken store left behind", () => {
    for (const text of [null, "", "{", "null", "[]", '{"record":300}', '{"deeds":null,"craft":7}', '{"deeds":{"farthest":"3","loads":-2},"craft":"dragon"}', '{"deeds":{"farthest":1e99,"loads":null}}']) {
      const s = load(text);
      expect(s.deeds).toEqual({ farthest: 0, loads: 0, shaken: 0, sea: 0, saved: 0 }); expect(s.craft).toBe("heron"); expect(s.raiders).toBe(false);
    }
    expect(load('{"record":300}').record).toBe(300);
    // From before there were raiders, or havens at sea: nothing that was earned is lost.
    expect(load('{"deeds":{"farthest":5,"loads":11},"craft":"lammer"}').deeds).toEqual({ farthest: 5, loads: 11, shaken: 0, sea: 0, saved: 0 });
    expect(load('{"deeds":{"farthest":5,"loads":11,"shaken":3,"sea":"many"},"craft":"fulmar"}')).toMatchObject({ deeds: { farthest: 5, loads: 11, shaken: 3, sea: 0, saved: 0 }, craft: "fulmar" });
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
