// A phone's graphics card answers `atan(0, 0)` with no number, and the picture gets black holes.
import { describe, expect, it } from "vitest";

const all = import.meta.glob<string>("../src/render/**/*.ts", { query: "?raw", import: "default", eager: true });

describe("the shaders", () => {
  it("never ask for the direction of a point themselves", () => {
    expect(Object.keys(all).length).toBeGreaterThan(40);
    const bad = Object.entries(all).filter(([p]) => !p.endsWith("sure.glsl.ts")).flatMap(([p, text]) => text.split("\n").flatMap((line, i) => /(?<![.\w])atan\(/.test(line) ? [p + ":" + (i + 1)] : []));
    expect(bad, "use turnOf() from sure.glsl.ts").toEqual([]);
  });
});
