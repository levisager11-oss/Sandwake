// The cracks and the front of the black land are worked out twice: in the look and in the height. What both must have in common stands here.
import { describe, expect, it } from "vitest";
import { BLACK_FRAGMENT } from "../src/render/black.glsl";
import { FRONT_GLSL } from "../src/render/front.glsl";
import { landGlsl } from "../src/render/lands.glsl";
import { LOBES } from "../src/world/front";

const plain = (s: string): string => s.replace(/\/\/.*$/gm, "");
describe("the look of the black land", () => {
  it("knows the same front as the ground, and nothing glows in either where there is still sand", () => {
    expect(BLACK_FRAGMENT).toContain(FRONT_GLSL); expect(landGlsl("black")).toContain(FRONT_GLSL); expect(landGlsl("canyon")).not.toContain("frontAt");
    for (const [size, seed, reach] of LOBES) expect(FRONT_GLSL).toContain(`vec3(${size}.0, ${reach}.0, ${seed}.0)`);
    for (const s of [BLACK_FRAGMENT, landGlsl("black")]) expect(plain(s)).toMatch(/smoothstep\(0\.70, 0\.95, /);
  });
});
