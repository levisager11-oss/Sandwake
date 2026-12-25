// A phone's graphics card answers `atan(0, 0)` with no number, and the picture gets black holes.
import { describe, expect, it } from "vitest";
import { CLIFF_GLSL, FREE_CLIFF_GLSL, NET_GLSL } from "../src/render/cliff.glsl";

const all = import.meta.glob<string>("../src/render/**/*.ts", { query: "?raw", import: "default", eager: true });

describe("the shaders", () => {
  it("never ask for the direction of a point themselves", () => {
    expect(Object.keys(all).length).toBeGreaterThan(40);
    const bad = Object.entries(all).filter(([p]) => !p.endsWith("sure.glsl.ts")).flatMap(([p, text]) => text.split("\n").flatMap((line, i) => /(?<![.\w])atan\(/.test(line) ? [p + ":" + (i + 1)] : []));
    expect(bad, "use turnOf() from sure.glsl.ts").toEqual([]);
  });
  it("share only what everybody has: free-standing rock knows nothing of the ground's net", () => {
    // (The bridges of the canyon were invisible for an hour because of that: each part had worked on its own.)
    const code = CLIFF_GLSL.replace(/\/\/.*$/gm, "");
    expect(code.match(/\bv[A-Z]\w*/g) ?? []).toEqual([]); expect(FREE_CLIFF_GLSL.match(/float wideNet\(\)/g)).toHaveLength(1); expect(NET_GLSL.match(/float wideNet\(\)/g)).toHaveLength(1);
  });
});
