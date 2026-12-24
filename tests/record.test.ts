import { describe, expect, it } from "vitest";
import { BUSY, createRecorder } from "../src/render/record";

describe("the flight recorder", () => {
  it("tells late pictures by the second and by what was going on", () => {
    const r = createRecorder(600);
    expect(r.summary()).toBe("");
    for (let i = 0; i < 900; i++) { const late = i >= 780 && i % 10 === 0; r.add(late ? 33 : 16.7, late ? 9 : 3, late ? BUSY.light : i % 3 === 0 ? BUSY.ground : 0); }
    const s = r.summary();
    expect(s).toContain("late 12 of 600");
    expect(s).toContain("light 12/12");
    expect(s).toContain("own work when late 9.0");
    expect(s.split("each second ")[1].split("\n")[0].split(" ").slice(0, 7)).toEqual(["0", "0", "0", "0", "0", "0", "0"]);
  });
});
