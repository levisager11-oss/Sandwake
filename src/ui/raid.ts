// What one has to see of the raiders: a mark at the edge that points to where they are, the marks that close
// round one while the Shrike locks on to it, and the button that lets go of a dart.
import type { Raid, Raider } from "../run/raiders";
import { T } from "./texts";

const DART = `<svg viewBox="-16 -16 32 32" aria-hidden="true"><path d="M-12.5 12.5 L6 -6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><path d="M13.5 -13.5 L9.6 -0.6 L6.6 -4.2 L4.2 -6.6 L0.6 -9.6 Z"/><path d="M-13.8 7.2 L-8.4 8.4 L-7.2 13.8" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v;
/** From how near one can help a friend (m). */
const HELPS = 1100;

/** Where something is on the screen: 0 to 1 across and down, and whether it lies before the eye. */
export interface Spot { x: number; y: number; front: boolean }
export interface RaidUi {
  onRelease: () => void;
  frame(raid: Raid | null, spot: (r: Raider, out: Spot) => Spot, dt: number): void;
}

export function createRaidUi(root: HTMLElement): RaidUi {
  const make = (cls: string, inner = ""): HTMLElement => { const e = document.createElement("div"); e.className = cls; e.innerHTML = inner; root.append(e); return e; };
  // (Two raiders at most.)
  const threats = [0, 1].map(() => make("threat", `<svg viewBox="-30 -16 60 32" aria-hidden="true"><path class="arc" d="M-26 9 Q0 -11 26 9"/><path class="tip" d="M-7 -6 L0 -14 L7 -6"/></svg>`));
  const lock = make("lock", `<i></i><i></i><i></i><i></i>`);
  const button = document.createElement("button");
  button.type = "button"; button.className = "darts"; button.innerHTML = DART + DART; button.setAttribute("aria-label", T.release);
  root.append(button);
  const ui: RaidUi = { onRelease: () => {}, frame };
  // (At once, not when the finger is lifted; and the finger does not become a thumb on the stick.)
  button.addEventListener("pointerdown", (e) => { e.preventDefault(); e.stopPropagation(); ui.onRelease(); });
  button.addEventListener("click", (e) => { e.stopPropagation(); if (e.detail === 0) ui.onRelease(); });

  const placed = new Map<HTMLElement, string>(), at: Spot = { x: 0, y: 0, front: true };
  const put = (e: HTMLElement, transform: string): void => { if (placed.get(e) !== transform) { placed.set(e, transform); e.style.transform = transform; } };
  const px = (v: number): string => (Math.round(v * 4) / 4) + "px";
  let W = 0, H = 0, sized = 0, shownLeft = -1, near = 0;
  function frame(raid: Raid | null, spot: (r: Raider, out: Spot) => Spot, dt: number): void {
    if (--sized <= 0) { sized = 30; W = root.clientWidth; H = root.clientHeight; }
    let any = false;
    for (let i = 0; i < threats.length; i++) {
      const e = threats[i], r = raid?.raiders[i], hunts = !!r && !r.done && (r.mood === "comes" || r.mood === "hunts" || r.mood === "aims" || r.mood === "searches");
      // (The button is there too for one that is after a friend; the mark is not.)
      any ||= hunts && (!r!.other || r!.far < HELPS);
      let on = false;
      if (hunts && r && !r.other) {
        spot(r, at);
        // Out of the picture: on an oval near the edge, towards it.
        on = !at.front || at.x < 0.04 || at.x > 0.96 || at.y < 0.04 || at.y > 0.96;
        if (on) {
          let dx = (at.x - 0.5) * W, dy = (at.y - 0.5) * H;
          if (!at.front) { dx = -dx; dy = Math.abs(dy) * 0.4 + H * 0.5; } // (behind: it lies below, on its side)
          const long = Math.hypot(dx, dy) || 1, a = Math.atan2(dy, dx), rx = W * 0.5 - 40, ry = H * 0.5 - 46;
          const reach = 1 / Math.hypot(dx / long / Math.max(30, rx), dy / long / Math.max(30, ry));
          const much = r.mood === "aims" ? 1.15 + 0.5 * r.ready : clamp(1.12 - r.far / 3200, 0.55, 1);
          put(e, `translate3d(${px(W / 2 + Math.cos(a) * reach)}, ${px(H / 2 + Math.sin(a) * reach)}, 0) rotate(${(a * 57.29578 + 90).toFixed(0)}deg) scale(${much.toFixed(2)})`);
        }
      }
      e.classList.toggle("on", on); e.classList.toggle("aims", on && r!.mood === "aims"); e.classList.toggle("blind", on && r!.mood === "searches");
    }
    // The four corners close in until it is held.
    const { on: held, share } = raid?.lock ?? { on: null, share: 0 }, seen = !!held && share > 0.02 && spot(held, at).front;
    lock.classList.toggle("on", seen); lock.classList.toggle("full", seen && share >= 1);
    if (seen) put(lock, `translate3d(${px(at.x * W)}, ${px(at.y * H)}, 0) scale(${(2.3 - 1.3 * share).toFixed(2)})`);
    // The button is there while there is something to use it on, and a moment longer.
    near = any ? 2.5 : Math.max(0, near - dt);
    const left = raid?.left ?? 0;
    button.classList.toggle("on", near > 0 && left > 0); button.classList.toggle("full", seen && share >= 1);
    if (left !== shownLeft) { shownLeft = left; button.dataset.left = String(left); }
  }
  return ui;
}
