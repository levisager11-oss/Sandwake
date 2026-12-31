// Everything the pilot can hold: a phone, a mouse, a keyboard, a gamepad. Whatever was used last steers.
import type { Controls } from "../core/types";
import type { Legs } from "../walk/walker";
import { createTouch, curve, type Finger, type Touch } from "./stick";
import { createAim, type Aim } from "./aim";
import { createStroll } from "./stroll";

export type Source = "touch" | "mouse" | "keys" | "pad";
export interface Input {
  readonly controls: Controls;
  readonly source: Source;
  readonly touch: Touch;
  /** Where the mouse points, -1 to 1 from the middle, for its mark. */
  readonly pointer: { x: number; y: number; on: boolean };
  /** One flies or walks: then the keys belong to the game, even if somebody has just pressed a button of the page around it. */
  busy: boolean;
  /** What the mouse does in flight: one flies where it points, or it is a stick that stands as far over as it is from the middle. */
  mouse: "aim" | "stick";
  /** The aircraft is in the pilot's hands now: only then does the mouse point, and may it be caught. */
  aims: boolean;
  /** Where it points; and whether that steers at the moment (not while the keys do, and not in anybody else's hands). */
  readonly aim: Aim; readonly aiming: boolean;
  /** The mouse was let go in flight without the game having asked for it (Esc, another window). */
  onLost: (() => void) | null;
  /** Nose down when pulling up, for those who learned it that way. */
  invert: boolean;
  /** On glass the middle of the stick comes along with a thumb that wanders too far; otherwise it stays where it was first touched. */
  trails: boolean;
  /** Something was used for the first time or again after a pause. */
  onUse: ((s: Source) => void) | null;
  /** A dart is let go of (a key, the middle button of the mouse, a button of the gamepad; a phone has a button on the screen). */
  onRelease: (() => void) | null;
  /** A signal for one's friends (1 to 4, or the cross of a gamepad; phones have a button on the screen): 0 to 3. */
  onSign: ((which: number) => void) | null;
  /** Out of the cabin, or into it (V, or Y on a gamepad). */
  onView: (() => void) | null;
  /** Climb out where one stands, or into it again (E, or down on a gamepad's cross; phones have a button on the screen). */
  onFoot: (() => void) | null;
  /** On foot: what legs and eyes do in this picture, and whether one holds on to something. */
  readonly legs: Legs; readonly holds: boolean;
  readonly walking: boolean;
  /** From flying to walking and back. */
  walk(on: boolean): void;
  /** The left thumb's stick, whichever of the two one does. */
  readonly stick: Finger | null;
  update(dt: number): void;
  /** Takes where the mouse is now as the middle; the true middle comes back as it moves. */
  center(): void;
  /** Lets go of everything. */
  clear(): void;
  dispose(): void;
}

const LEFT = ["ArrowLeft", "KeyA"], RIGHT = ["ArrowRight", "KeyD"], UP = ["ArrowUp", "KeyW"], DOWN = ["ArrowDown", "KeyS"];
const BEAT = ["Space"], FOLD = ["ShiftLeft", "ShiftRight", "KeyC"], RELEASE = ["KeyF", "Enter"], VIEW = ["KeyV"], FOOT = ["KeyE"], HOLD = ["KeyE", "Space"], RUN = ["ShiftLeft", "ShiftRight"];
const STEERS = new Set([...LEFT, ...RIGHT, ...UP, ...DOWN]);
/** So far the aim turns for every pixel the mouse moves (radians). */
const PER = 0.0017;
const OURS = new Set([...LEFT, ...RIGHT, ...UP, ...DOWN, ...BEAT, ...FOLD, ...RELEASE, ...VIEW, ...FOOT]);

export function createInput(el: HTMLElement): Input {
  const controls: Controls = { x: 0, y: 0, beat: 0, fold: 0 };
  const touch = createTouch(), stroll = createStroll(), legs: Legs = { x: 0, y: 0, run: false, turn: 0, tilt: 0 };
  let walking = false, holds = false, gazed = 0, dx = 0, dy = 0; // on foot; how far up a mouse without a lock looks; and how far one with it has moved
  /** Some systems report a leap across the whole screen now and then, always at the moment they catch the mouse. */
  let caught = 0;
  const leap = (v: number): number => Math.abs(v) > 260 ? 0 : v;
  /** The mouse belongs to the eyes: it has no place on the screen any more. Not every page is allowed to do that. */
  const locked = (): boolean => document.pointerLockElement === el;
  const lock = (): void => { if (source === "mouse" && !locked()) try { void Promise.resolve(el.requestPointerLock?.()).catch(() => {}); } catch { /* then it turns one by where it stands */ } };
  const held = new Set<string>();
  const pointer = { x: 0, y: 0, on: false };
  let source: Source = matchMedia("(pointer: coarse)").matches ? "touch" : "mouse";
  let buttons = 0, kx = 0, ky = 0;
  let mx = 0, my = 0, ox = 0, oy = 0; // where the mouse is, and how far its middle is still off
  const off = new AbortController();
  const opts = { signal: off.signal } as const;

  let untouched = true; // nothing has been used since the flight began
  const use = (s: Source): void => { source = s; untouched = false; input.onUse?.(s); };
  const any = (list: string[]): number => list.some((k) => held.has(k)) ? 1 : 0;

  // On Toki the game is a page inside a page. Whoever presses a button of the outer one takes the keys away from here, and gets them back only when this one asks: a click on the picture does not do it, because the picture keeps its clicks for itself.
  const asks = (): void => { if (!document.hasFocus()) try { window.focus(); } catch { /* the page around it does not want that */ } };
  addEventListener("pointerdown", asks, { ...opts, capture: true });
  // (In flight it is enough to come back to the picture with the mouse. Not on the title: somebody may be writing something out there.)
  addEventListener("pointermove", (e) => { if (input.busy && e.pointerType === "mouse") asks(); }, { ...opts, capture: true });
  addEventListener("resize", () => { if (input.busy) asks(); }, opts); // (full screen, on or off)
  let aims = false, keysTurn = false, edgeX = 0, edgeY = 0; const aim = createAim(), points = (): boolean => aims && !walking && input.mouse === "aim";
  document.addEventListener("pointerlockchange", () => { caught = performance.now(); dx = dy = 0; if (!locked() && points() && !freed) input.onLost?.(); freed = false; }, opts);
  let freed = false; const free = (): void => { if (locked()) { freed = true; document.exitPointerLock(); } };
  el.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    if (e.pointerType === "mouse") { buttons = e.buttons; point(e); use("mouse"); if (e.button === 1) input.onRelease?.(); if (walking || points()) lock(); }
    else {
      const r = el.getBoundingClientRect();
      (walking ? stroll : touch).down(e.pointerId, e.clientX - r.left, e.clientY - r.top, r.width);
      use("touch");
    }
    try { el.setPointerCapture(e.pointerId); } catch { /* the finger is gone already */ }
  }, opts);
  el.addEventListener("pointermove", (e) => {
    if (e.pointerType === "mouse") { buttons = e.buttons; if (locked()) { if (performance.now() - caught > 160) { if (points()) { aim.move(leap(e.movementX), leap(e.movementY), PER); if (source !== "mouse" && Math.hypot(e.movementX, e.movementY) > 2) use("mouse"); } else { dx += leap(e.movementX); dy += leap(e.movementY); } } return; } point(e); if (points()) aim.move(leap(e.movementX), leap(e.movementY), PER); if ((source !== "mouse" || untouched) && Math.hypot(e.movementX, e.movementY) > 2) use("mouse"); }
    else {
      const r = el.getBoundingClientRect();
      const t = walking ? stroll : touch;
      for (const m of e.getCoalescedEvents?.() ?? []) t.move(e.pointerId, m.clientX - r.left, m.clientY - r.top);
      t.move(e.pointerId, e.clientX - r.left, e.clientY - r.top);
    }
  }, opts);
  const lift = (e: PointerEvent): void => { if (e.pointerType === "mouse") buttons = e.type === "pointerup" ? e.buttons : /* (Catching the mouse also takes it from whoever held it: the button is still down.) */ locked() ? buttons : 0; else { touch.up(e.pointerId); stroll.up(e.pointerId); } };
  el.addEventListener("pointerup", lift, opts);
  el.addEventListener("pointercancel", lift, opts);
  el.addEventListener("lostpointercapture", lift, opts);
  el.addEventListener("contextmenu", (e) => e.preventDefault(), opts);
  // A phone takes a resting thumb for someone selecting text: it shows its magnifying glass, marks
  // things or zooms. Only refusing the touch itself stops that. Buttons and sliders keep theirs.
  const ours = (e: Event): void => {
    if (e.target instanceof Element && e.target.closest("button, input, label, .sheet, .note")) return;
    if (e.cancelable) e.preventDefault();
  };
  for (const type of ["touchstart", "touchmove", "touchend", "gesturestart", "dblclick", "selectstart"]) document.addEventListener(type, ours, { passive: false, signal: off.signal });

  function point(e: PointerEvent): void {
    const r = el.getBoundingClientRect(), half = Math.min(r.width, r.height) * 0.42;
    const x = (e.clientX - r.left - r.width / 2) / half, y = -(e.clientY - r.top - r.height / 2) / half; edgeX = x * half / (r.width / 2); edgeY = y * half / (r.height / 2);
    const off = Math.hypot(ox, oy);
    if (off > 0) { const k = Math.max(0, 1 - 0.7 * Math.hypot(x - mx, y - my) / off); ox *= k; oy *= k; }
    mx = x; my = y;
    stands();
    pointer.on = true;
  }
  function stands(): void {
    const x = mx - ox, y = my - oy, d = Math.max(1, Math.hypot(x, y));
    pointer.x = x / d; pointer.y = y / d;
  }
  // Over the title and the buttons the mouse is followed too, so that it is known when the flight begins.
  addEventListener("pointermove", (e) => { if (e.pointerType === "mouse" && e.target !== el && !locked()) { point(e); buttons = 0; if (points()) aim.move(leap(e.movementX), leap(e.movementY), PER); /* (over a button, too: one does not know where they lie) */ } }, opts);
  document.documentElement.addEventListener("mouseleave", () => { pointer.on = false; }, opts);

  addEventListener("keydown", (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.target instanceof HTMLInputElement) return;
    if (!e.repeat && /^(Digit|Numpad)[1-4]$/.test(e.code)) { input.onSign?.(Number(e.code.slice(-1)) - 1); return; }
    if (!OURS.has(e.code)) return;
    // (Enter and the space bar press a button that has been chosen with the keys.)
    if ((e.code === "Enter" || e.code === "Space") && e.target instanceof HTMLButtonElement && e.target.offsetParent) return;
    e.preventDefault();
    if (e.repeat) return;
    // (It does not take the stick from a mouse.)
    if (RELEASE.includes(e.code)) { input.onRelease?.(); return; }
    if (VIEW.includes(e.code)) { input.onView?.(); return; }
    // (On foot the same key also holds on to things.)
    if (FOOT.includes(e.code)) { const out = !walking; input.onFoot?.(); if (out) return; }
    // (Whoever points with the mouse may beat and fold with the keys: only those that steer take the stick.)
    held.add(e.code); if (!(points() && source === "mouse" && !STEERS.has(e.code))) use("keys");
  }, opts);
  addEventListener("keyup", (e) => { held.delete(e.code); }, opts);
  const clear = (): void => {
    held.clear(); buttons = 0; touch.clear(); stroll.clear(); kx = ky = 0; holds = false; dx = dy = 0;
    legs.x = legs.y = legs.turn = legs.tilt = 0; legs.run = false; owes.turn = owes.tilt = spins = 0;
    controls.x = controls.y = controls.beat = controls.fold = 0;
  };
  // A call, another tab, another window: nobody holds anything any more.
  addEventListener("blur", clear, opts);
  document.addEventListener("visibilitychange", () => { if (document.hidden) clear(); }, opts);

  let passed = 0; // seconds in this picture
  let padsAllowed = true, pressed = false, viewed = false, stepped = false, signed = -1;
  function pad(): boolean {
    let used = false;
    if (!padsAllowed) return false;
    let pads: (Gamepad | null)[] = [];
    // Inside a frame that may not see gamepads the question itself is an error: ask once, then never again.
    try { pads = navigator.getGamepads?.() ?? []; } catch { padsAllowed = false; }
    for (const p of pads) {
      if (!p || !p.connected || p.mapping !== "standard") continue;
      const x = curve(p.axes[0] ?? 0), y = curve(-(p.axes[1] ?? 0));
      const beat = Math.max(p.buttons[7]?.value ?? 0, p.buttons[0]?.value ?? 0), fold = Math.max(p.buttons[6]?.value ?? 0, p.buttons[1]?.value ?? 0);
      const let0 = !!p.buttons[2]?.pressed || !!p.buttons[5]?.pressed;
      if (let0 && !pressed) input.onRelease?.();
      pressed = let0;
      const view = !!p.buttons[3]?.pressed;
      if (view && !viewed) input.onView?.();
      viewed = view;
      const down = !!p.buttons[13]?.pressed;
      if (down && !stepped) input.onFoot?.();
      stepped = down;
      // (Down on the cross climbs out; so help is called with the left shoulder.)
      const sign = [12, 14, 4, 15].findIndex((k) => p.buttons[k]?.pressed);
      if (sign >= 0 && sign !== signed) input.onSign?.(sign);
      signed = sign;
      if (walking) {
        const lx = curve(p.axes[2] ?? 0), ly = curve(-(p.axes[3] ?? 0)), on = !!p.buttons[0]?.pressed;
        if (x || y || lx || ly || on) { if (source !== "pad") use("pad"); }
        if (source !== "pad") continue;
        legs.x = x; legs.y = y; legs.run = Math.hypot(p.axes[0] ?? 0, p.axes[1] ?? 0) > 0.93 || fold > 0.3; legs.turn = lx * 2.7 * passed; legs.tilt = ly * 1.8 * passed; holds = on;
        return true;
      }
      if (x || y || beat > 0.1 || fold > 0.1) { if (source !== "pad") use("pad"); used = true; }
      if (source === "pad") { controls.x = x; controls.y = y; controls.beat = fold > 0.35 ? 0 : beat > 0.1 ? beat : 0; controls.fold = fold > 0.35 ? 1 : 0; return true; }
    }
    return used;
  }

  /** The head follows a thumb so far behind (s); what it has still to turn; and how fast the keys turn it now (rad/s). */
  const FOLLOWS = 0.04, owes = { turn: 0, tilt: 0 }; let spins = 0;
  /** What fingers, mouse and keys ask of the legs. */
  function onLegs(dt: number): void {
    if (source === "touch") {
      stroll.tick(dt);
      legs.x = stroll.x; legs.y = stroll.y; legs.run = stroll.run; holds = stroll.holds;
      // (A finger is heard of now twice and now not at all between two pictures. The head follows it within a few of them, or it would twitch.)
      owes.turn += stroll.turn; owes.tilt += stroll.tilt; stroll.turn = stroll.tilt = 0;
      const now = 1 - Math.exp(-dt / FOLLOWS); legs.turn = owes.turn * now; legs.tilt = owes.tilt * now; owes.turn -= legs.turn; owes.tilt -= legs.tilt;
      return;
    }
    legs.x = any(["KeyD"]) - any(["KeyA"]); legs.y = any(UP) - any(DOWN); legs.run = any(RUN) > 0;
    spins += ((any(["ArrowRight"]) - any(["ArrowLeft"])) * 1.9 - spins) * (1 - Math.exp(-14 * dt)); legs.turn = spins * dt; legs.tilt = 0;
    if (locked()) { legs.turn += dx * 0.0023; legs.tilt -= dy * 0.0021; }
    else if (pointer.on && source === "mouse") {
      // Where it stands says how fast one turns, as in flight; how high it stands is how far up one looks.
      const x = Math.abs(pointer.x) < 0.16 ? 0 : pointer.x - Math.sign(pointer.x) * 0.16;
      legs.turn += x * Math.abs(x) * 3.4 * dt + x * 0.7 * dt;
      const to = pointer.y * 0.95, by = (to - gazed) * (1 - Math.exp(-9 * dt)); gazed += by; legs.tilt += by;
    }
    dx = dy = 0;
    holds = any(HOLD) > 0 || !!(buttons & 1);
  }

  const input: Input = {
    controls, touch, pointer, invert: false, busy: false, mouse: "aim", aim, onLost: null,
    get aims() { return aims; }, set aims(on) { if (on === aims) return; aims = on; if (!on && !walking) free(); },
    get aiming() { return points() && source === "mouse" && !keysTurn; },
    get trails() { return touch.trails; }, set trails(on) { touch.trails = stroll.trails = on; }, onUse: null, onSign: null, onRelease: null, onView: null, onFoot: null,
    legs, get holds() { return holds; }, get walking() { return walking; }, get stick() { return walking ? stroll.steer : touch.steer; },
    walk(on) { if (on === walking) return; clear(); walking = on; gazed = 0; if (on) lock(); else free(); },
    get source() { return source; },
    update(dt) {
      passed = dt;
      if (walking) { controls.x = controls.y = controls.beat = controls.fold = 0; if (!pad()) onLegs(dt); return; }
      if (pad()) { /* done */ }
      else if (source === "touch") Object.assign(controls, touch.controls);
      else {
        // Keys are on or off: ease them in, so that a tap is a small correction.
        const tx = any(RIGHT) - any(LEFT), ty = any(UP) - any(DOWN);
        const go = (v: number, to: number): number => { const r = (to === 0 || to * v < 0 ? 7 : 3.4) * dt; return v < to ? Math.min(to, v + r) : Math.max(to, v - r); };
        kx = go(kx, tx); ky = go(ky, ty);
        keysTurn = !!(tx || ty) || Math.abs(kx) > 0.01 || Math.abs(ky) > 0.01;
        if (points() && source === "mouse" && !locked()) aim.edge(pointer.on ? { x: edgeX, y: edgeY } : null, dt);
        const mouse = source === "mouse" && pointer.on && !points();
        controls.x = keysTurn ? kx : mouse ? curve(pointer.x) : 0;
        controls.y = keysTurn ? ky : mouse ? curve(pointer.y) : 0;
        controls.fold = any(FOLD) || buttons & 2 ? 1 : 0;
        controls.beat = !controls.fold && (any(BEAT) || buttons & 1) ? 1 : 0;
      }
      if (input.invert) controls.y = -controls.y;
    },
    center() { ox = mx; oy = my; stands(); untouched = true; },
    clear,
    dispose() { off.abort(); },
  };
  return input;
}
