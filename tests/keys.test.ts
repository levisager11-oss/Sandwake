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
  it("come back to the game when somebody has pressed a button of the page around it", async () => {
    const on: Record<string, ((e: object) => void)[]> = {}, add = (t: string, f: (e: object) => void): void => { (on[t] ??= []).push(f); }, g = globalThis as Record<string, unknown>, names = ["HTMLInputElement", "HTMLButtonElement", "matchMedia", "addEventListener", "document", "window"], kept = Object.fromEntries(names.map((k) => [k, g[k]])); let has = true, asked = 0;
    Object.assign(g, { HTMLInputElement: class {}, HTMLButtonElement: class {}, matchMedia: () => ({ matches: false }), addEventListener: add, window: { focus() { asked++; has = true; } }, document: { hasFocus: () => has, addEventListener: add, documentElement: { addEventListener() {} }, pointerLockElement: null, hidden: false } });
    try {
      const { createInput } = await import("../src/input/index"), input = createInput({ addEventListener() {}, getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 400 }) } as unknown as HTMLElement), happens = (t: string, e: object = {}): void => { for (const f of on[t] ?? []) f({ pointerType: "mouse", target: null, ...e }); };
      happens("pointerdown"); expect(asked, "nothing is asked for that one has").toBe(0); has = false; happens("pointermove"); expect(asked, "on the title a mouse that passes by takes nothing away").toBe(0); happens("pointerdown"); expect(asked).toBe(1);
      input.busy = true; has = false; happens("pointermove"); expect(asked).toBe(2); has = false; happens("resize"); expect(asked).toBe(3);
    } finally { Object.assign(g, kept); }
  });
});
