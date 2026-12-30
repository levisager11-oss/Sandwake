// The old chart one can have from the trader: it shows what lies hidden near one's way, a small cross where a cave, a wreck or something larger is, as long as one is not there yet. And what the trader hands over: it comes up before one's eyes for a moment.
import type { Flight } from "../flight/flight";
import type { WareId } from "../run/trade";
import { lookAhead, placesNear, type Place, type PlaceKind } from "../world/places";
import { sign } from "./signs";
import { T } from "./texts";

/** What a chart knows of; from so far off (m), how many at once, and so near one sees for oneself. */
const KNOWS: ReadonlySet<PlaceKind> = new Set<PlaceKind>(["cave", "courier", "giant", "ship", "falls", "observatory", "village"]), FAR = 4200, MANY = 3, NEAR = 260;

export interface Hidden {
  /** Every picture; `f` null: one has no chart for this leg. */
  frame(dt: number, f: Flight | null, project: (x: number, y: number, z: number) => { x: number; y: number; front: boolean }): void;
  hands(id: WareId): void;
}
export function createHidden(root: HTMLElement): Hidden {
  const marks = Array.from({ length: MANY }, () => { const e = document.createElement("div"); e.className = "hides"; e.hidden = true; e.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5.500l14 13.500M19 5l-14 14M3 21c3-1 5 0 7-.5"/></svg><span></span>`; root.append(e); return { e, word: e.querySelector("span")!, said: "" }; }), gift = document.createElement("div"); gift.className = "gift"; gift.hidden = true; gift.setAttribute("aria-hidden", "true"); root.append(gift);
  let next = 0, list: Place[] = [], left = 0; const hide = (): void => { for (const m of marks) if (!m.e.hidden) m.e.hidden = true; };
  return {
    hands(id) { gift.innerHTML = sign(id); gift.hidden = false; gift.classList.remove("on"); void gift.offsetWidth; gift.classList.add("on"); left = 2.6; },
    frame(dt, f, project) {
      if (left > 0 && (left -= dt) <= 0) { gift.hidden = true; gift.classList.remove("on"); }
      if (!f) { if (list.length) { list = []; hide(); } return; }
      lookAhead(f.x + Math.sin(f.heading) * 1500, f.z - Math.cos(f.heading) * 1500, FAR, 0.5);
      if ((next -= dt) < 0) { next = 1; const far = (p: Place): number => Math.hypot(p.x - f.x, p.z - f.z), before = (p: Place): number => ((p.x - f.x) * Math.sin(f.heading) - (p.z - f.z) * Math.cos(f.heading)) / Math.max(1, far(p)); list = placesNear(f.x, f.z, FAR, true).filter((p) => KNOWS.has(p.kind) && far(p) > NEAR && before(p) > -0.2).sort((a, b) => far(a) - far(b)).slice(0, MANY); }
      marks.forEach((m, k) => {
        const p = list[k], on = p && project(p.x, (p as { y?: number }).y ?? f.y - f.above, p.z), seen = !!p && !!on && on.front && on.x > 0.03 && on.x < 0.97 && on.y > 0.05 && on.y < 0.95; if (m.e.hidden === seen) m.e.hidden = !seen; if (!seen || !on || !p) return;
        m.e.style.transform = `translate(${(on.x * root.clientWidth).toFixed(1)}px, ${(on.y * root.clientHeight).toFixed(1)}px)`; const d = Math.hypot(p.x - f.x, p.z - f.z), says = (d / 1000).toFixed(1) + " " + T.km; if (says !== m.said) m.word.textContent = m.said = says;
      });
    },
  };
}
