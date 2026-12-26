import { describe, expect, it } from "vitest";

/** Microsoft's shader compiler gives up ("invalid access of unbound variable") where a function that returns in many places stands inside the brackets of
 * another function's call. Browsers on Windows notice it only with the first picture, and then they have no graphics any more: 1.1 did not start there. */
const files = Object.entries((import.meta as unknown as { glob(p: string, o: object): Record<string, string> }).glob("../src/**/*.ts", { query: "?raw", import: "default", eager: true }));
function nested(text: string): string[] {
  const out: string[] = [];
  for (const m of text.matchAll(/\n\s*(?:float|vec[234]|bool|int) (\w+)\([^)]*\)\s*\{/g)) {
    const from = m.index + m[0].length; let depth = 1, k = from;
    while (depth && k < text.length) { if (text[k] === "{") depth++; else if (text[k] === "}") depth--; k++; }
    if ((text.slice(from, k).match(/\breturn\b/g) ?? []).length < 3) continue;
    for (const c of text.matchAll(new RegExp("\\b(?!if\\b|for\\b|while\\b|return\\b)[A-Za-z_]\\w*\\((?:[^;()\\n]*,\\s*)?" + m[1] + "\\(", "g"))) if (c.index < m.index || c.index > k) out.push(m[1] + ": " + c[0]);
  }
  return out;
}

describe("shaders that Windows can build", () => {
  it("finds the pattern that broke it", () => {
    const f = "\nvec3 made(vec3 V) {\n  if (a) return b;\n  if (c) return d;\n  return e;\n}\nvoid main() {\n";
    expect(nested(f + "  o = vec4(through(made(V), p), 1.0);\n}")).toHaveLength(1); expect(nested(f + "  vec3 seen = made(V);\n  o = vec4(through(seen, p), 1.0);\n}")).toHaveLength(0);
  });
  it("no function that returns in many places is called inside another call", () => { expect(files.length).toBeGreaterThan(100); expect(files.flatMap(([f, t]) => nested(t).map((n) => f + " " + n))).toEqual([]); });
});
