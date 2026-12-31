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
  it("the mouse points: space beats without taking the stick from it, keys that steer do take it, and a mouse that is let go by somebody else is told of", async () => {
    const on: Record<string, ((e: object) => void)[]> = {}, stage: Record<string, ((e: object) => void)[]> = {}, to = (map: typeof on) => (t: string, f: (e: object) => void): void => { (map[t] ??= []).push(f); }, g = globalThis as Record<string, unknown>, names = ["HTMLInputElement", "HTMLButtonElement", "matchMedia", "addEventListener", "document", "window"], kept = Object.fromEntries(names.map((k) => [k, g[k]]));
    const doc = { hasFocus: () => true, addEventListener: to(on), documentElement: { addEventListener() {} }, pointerLockElement: null as unknown, hidden: false, exitPointerLock() { doc.pointerLockElement = null; happens(on, "pointerlockchange"); } }, el = { addEventListener: to(stage), setPointerCapture() {}, getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 400 }), async requestPointerLock() { doc.pointerLockElement = el; happens(on, "pointerlockchange"); } };
    const happens = (map: typeof on, t: string, e: object = {}): void => { for (const f of map[t] ?? []) f({ pointerType: "mouse", target: null, preventDefault() {}, repeat: false, clientX: 400, clientY: 200, movementX: 0, movementY: 0, buttons: 0, button: 0, pointerId: 1, ...e }); };
    Object.assign(g, { HTMLInputElement: class {}, HTMLButtonElement: class {}, matchMedia: () => ({ matches: false }), addEventListener: to(on), window: { focus() {} }, document: doc });
    try {
      const { createInput } = await import("../src/input/index"), input = createInput(el as unknown as HTMLElement); let lost = 0; input.onLost = () => { lost++; };
      happens(stage, "pointermove", { movementX: 50 }); expect(input.aim.yaw, "nobody flies yet").toBe(0); input.aims = true; happens(stage, "pointermove", { movementX: 50 }); expect(input.aim.yaw).toBeGreaterThan(0.05); input.update(1 / 60); expect(input.aiming).toBe(true); expect(input.controls.x, "it is no stick").toBe(0);
      happens(on, "keydown", { code: "Space" }); input.update(1 / 60); expect(input.controls.beat).toBe(1); expect(input.aiming).toBe(true); happens(on, "keydown", { code: "KeyA" }); input.update(1 / 60); expect(input.aiming).toBe(false); expect(input.controls.x).toBeLessThan(0); happens(on, "keyup", { code: "KeyA" }); for (let i = 0; i < 60; i++) input.update(1 / 60); happens(stage, "pointermove", { movementX: 5 }); expect(input.aiming).toBe(true);
      happens(stage, "pointerdown", { buttons: 1 }); expect(doc.pointerLockElement, "the first press catches it").toBe(el); await new Promise((r) => setTimeout(r, 180)); const was = input.aim.yaw; happens(stage, "pointermove", { movementX: 30 }); expect(input.aim.yaw).toBeGreaterThan(was); input.aims = false; expect(doc.pointerLockElement, "let go when nobody flies any more").toBe(null); expect(lost).toBe(0);
      // (Catching the mouse takes it away from whoever held it: the browser says so, with no button in its hand. The button is still down.)
      for (const code of ["Space", "KeyA"]) happens(on, "keyup", { code });
      input.mouse = "aim"; doc.exitPointerLock(); lost = 0; input.aims = true; happens(stage, "pointerdown", { buttons: 1 }); expect(doc.pointerLockElement).toBe(el); happens(stage, "lostpointercapture"); input.update(1 / 60); expect(input.controls.beat, "still beating").toBe(1); happens(stage, "pointerup", { type: "pointerup" }); input.update(1 / 60); expect(input.controls.beat).toBe(0);
      doc.exitPointerLock(); lost = 0; happens(stage, "pointerdown", { buttons: 1 }); doc.exitPointerLock(); happens(stage, "lostpointercapture"); input.update(1 / 60); expect(input.controls.beat, "and let go of when it is lost for good").toBe(0); lost = 0;
      input.aims = true; happens(stage, "pointerdown", { buttons: 1 }); doc.exitPointerLock(); expect(lost, "Esc").toBe(1); input.mouse = "stick"; expect(input.aiming).toBe(false); happens(stage, "pointermove", { clientX: 700, movementX: 9 }); input.update(1 / 60); expect(input.controls.x, "as it was before").toBeGreaterThan(0.5);
    } finally { Object.assign(g, kept); }
  });
});
