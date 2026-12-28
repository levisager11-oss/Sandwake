import { describe, expect, it } from "vitest";

describe("the keyboard", () => {
  it("keys 1 to 4 give the four signals", async () => {
    const on: Record<string, ((e: object) => void)[]> = {}, add = (t: string, f: (e: object) => void): void => { (on[t] ??= []).push(f); }, g = globalThis as Record<string, unknown>, kept = Object.fromEntries(["HTMLInputElement", "HTMLButtonElement", "matchMedia", "addEventListener", "document"].map((k) => [k, g[k]]));
    Object.assign(g, { HTMLInputElement: class {}, HTMLButtonElement: class {}, matchMedia: () => ({ matches: false }), addEventListener: add, document: { addEventListener: add, documentElement: { addEventListener() {} }, pointerLockElement: null, hidden: false } });
    try {
      const { createInput } = await import("../src/input/index"), input = createInput({ addEventListener() {} } as unknown as HTMLElement), got: number[] = []; let views = 0; input.onSign = (w) => { got.push(w); }; input.onView = () => { views++; };
      const press = (code: string, more: object = {}): void => { for (const f of on.keydown) f({ code, preventDefault() {}, target: null, repeat: false, ...more }); };
      for (const code of ["Digit1", "Digit2", "Digit3", "Digit4", "Numpad1", "Digit5", "KeyV"]) press(code); press("Digit1", { ctrlKey: true }); press("Digit2", { repeat: true }); expect(got).toEqual([0, 1, 2, 3, 0]); expect(views).toBe(1);
    } finally { Object.assign(g, kept); }
  });
});
