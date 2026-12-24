// Choosing on the title, an aircraft or a lesson: a plate with its name and one line about it, and every way to go on
// to the next one. A swipe never starts the flight, a tap always does.
import { CRAFTS, SPECS, type Craft } from "../flight/spec";
import { progress, type Deeds } from "../run/deeds";
import { T } from "./texts";

/** From how far on a finger is moving and no longer tapping, and how far or how fast (px, px/ms) it has to go for the next one. */
const MOVES = 10, FAR = 44, FAST = 0.35;

/** What stands on the plate: a name, a line, the word on the button, and which of how many it is. */
export interface Plate { name: string; line: string; go: string; many: number; at: number; /** It has to be earned first. */ locked?: boolean;
  /** Instead of `at`: so many of the marks are full (tries that are left), and there is nothing beside it to go to. */ full?: number }
/** An aircraft. `open`: it can be flown; `other`: the one that flies instead. */
export function plateOf(craft: Craft, open: boolean, other: Craft, deeds: Deeds): Plate {
  const [now, all] = progress(craft, deeds);
  return {
    name: SPECS[craft].name, many: CRAFTS.length, at: CRAFTS.indexOf(craft), locked: !open, go: open ? T.start : T.flyThe.replace("*", SPECS[other].name),
    line: open || craft === "heron" ? T[`${craft}Line`] : T[`${craft}Deed`] + (now ? `, ${Math.min(now, all - 1)} ${T.soFar}` : ""),
  };
}

export interface Chooser {
  /** Where it goes on the plate, the button to start in its middle. */
  readonly plate: HTMLElement;
  /** Whether the title is there and listens. */
  on: boolean;
  /** -1 or 1: on to the one beside it. */
  onStep: (by: -1 | 1) => void;
  /** A finger pulls at the picture (px to the right); 0 once it lets go. */
  onDrag: (dx: number) => void;
  onTap: () => void;
  show(p: Plate): void;
  /** Asks the gamepads, once a picture. `instead`: what a shoulder button does while the title is not there. */
  frame(instead?: () => void): void;
}

function el(tag: string, cls: string, text = ""): HTMLElement { const e = document.createElement(tag); e.className = cls; e.textContent = text; return e; }

export function createChooser(title: HTMLElement, go: HTMLButtonElement): Chooser {
  const plate = el("div", "pick"), name = el("b", "who"), line = el("p", "line"), dots = el("span", "dots");
  dots.setAttribute("aria-hidden", "true");
  name.setAttribute("aria-live", "polite");
  plate.append(name, dots, go, line);
  const side = (by: -1 | 1): HTMLButtonElement => {
    const b = el("button", "beside " + (by < 0 ? "left" : "right")) as HTMLButtonElement;
    b.type = "button"; b.setAttribute("aria-label", by < 0 ? T.former : T.next);
    b.innerHTML = `<svg viewBox="-12 -20 24 40" aria-hidden="true"><path d="${by < 0 ? "M6 -14L-6 0L6 14" : "M-6 -14L6 0L-6 14"}"/></svg>`;
    b.addEventListener("click", () => { if (c.on && !swiped()) c.onStep(by); b.blur(); });
    return b;
  };
  const before = side(-1), after = side(1);
  title.append(before, after);

  const c: Chooser = {
    plate, on: true, onStep: () => {}, onDrag: () => {}, onTap: () => {},
    show(p) {
      name.textContent = p.name; line.textContent = p.line; go.textContent = p.go;
      plate.classList.toggle("locked", !!p.locked);
      while (dots.childElementCount < p.many) dots.append(el("i", ""));
      while (dots.childElementCount > p.many) dots.lastElementChild!.remove();
      [...dots.children].forEach((s, k) => s.classList.toggle("here", p.full === undefined ? k === p.at : k < p.full)); dots.classList.toggle("one", p.many < 2);
      before.disabled = p.full !== undefined || p.at <= 0; after.disabled = p.full !== undefined || p.at >= p.many - 1;
    },
    frame,
  };

  // --- Fingers and the mouse -------------------------------------------------------------------
  let id = -1, x0 = 0, y0 = 0, x = 0, since = 0, moving: "" | "aside" | "else" = "", ended = -1e9;
  /** The click that comes after a swipe belongs to it. */
  const swiped = (): boolean => performance.now() - ended < 350;
  title.addEventListener("pointerdown", (e) => { if (id >= 0 || !c.on) return; id = e.pointerId; x = x0 = e.clientX; y0 = e.clientY; since = performance.now(); moving = ""; });
  title.addEventListener("pointermove", (e) => {
    if (e.pointerId !== id) return;
    x = e.clientX;
    const dx = Math.abs(x - x0), dy = Math.abs(e.clientY - y0);
    if (!moving && Math.max(dx, dy) > MOVES) moving = dx > dy ? "aside" : "else";
    if (moving === "aside") c.onDrag(x - x0);
  });
  const up = (e: PointerEvent): void => {
    if (e.pointerId !== id) return;
    id = -1;
    // (A quick finger may come up without a single move in between.)
    if (e.type === "pointerup") { x = e.clientX; const dx = Math.abs(x - x0), dy = Math.abs(e.clientY - y0); if (!moving && Math.max(dx, dy) > MOVES) moving = dx > dy ? "aside" : "else"; }
    const far = x - x0, took = Math.max(1, performance.now() - since);
    if (moving) {
      ended = performance.now();
      c.onDrag(0);
      if (moving === "aside" && (Math.abs(far) > FAR || Math.abs(far) > MOVES && Math.abs(far) / took > FAST)) c.onStep(far < 0 ? 1 : -1);
    } else if (e.type === "pointerup" && c.on && !(e.target instanceof Element && e.target.closest("button"))) c.onTap();
  };
  title.addEventListener("pointerup", up); title.addEventListener("pointercancel", up);
  go.addEventListener("click", () => { if (!swiped()) c.onTap(); });

  // --- The wheel: one turn, one step --------------------------------------------------------------
  let turned = 0, lastTurn = -1e9, lastStep = -1e9;
  title.addEventListener("wheel", (e) => {
    const now = performance.now(), by = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if (now - lastTurn > 180) turned = 0;
    lastTurn = now; turned += by * (e.deltaMode ? 30 : 1);
    if (!c.on || Math.abs(turned) < 40 || now - lastStep < 500) return;
    lastStep = now; c.onStep(turned > 0 ? 1 : -1); turned = 0;
  }, { passive: true });

  // --- Keys: caught before they start the flight ---------------------------------------------------
  addEventListener("keydown", (e) => {
    const by = e.code === "ArrowLeft" || e.code === "KeyA" ? -1 : e.code === "ArrowRight" || e.code === "KeyD" ? 1 : 0;
    if (!by || !c.on || e.metaKey || e.ctrlKey || e.altKey || e.target instanceof HTMLInputElement) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (!e.repeat) c.onStep(by);
  }, { capture: true });

  // --- Shoulder buttons, or the cross ---------------------------------------------------------------
  let allowed = typeof navigator.getGamepads === "function", held = 0;
  function frame(instead?: () => void): void {
    if (!allowed || !c.on && !instead) return;
    let now = 0;
    // (Inside a frame that may not see gamepads the question itself is an error.)
    try { for (const p of navigator.getGamepads()) if (p?.connected && p.mapping === "standard") now ||= p.buttons[4]?.pressed || p.buttons[14]?.pressed ? -1 : p.buttons[5]?.pressed || p.buttons[15]?.pressed ? 1 : 0; } catch { allowed = false; }
    if (now && now !== held) { if (instead) instead(); else c.onStep(now as -1 | 1); }
    held = now;
  }
  return c;
}
