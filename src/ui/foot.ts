// What one sees on foot: a thin ring in the middle where something can be done, one word under it, and a button that leads out
// of the aircraft and in again. Nothing else.
import type { Deed, DeedKind } from "../run/afoot";
import { ROPES } from "../run/moor";
import { T } from "./texts";

export interface FootUi {
  onButton: () => void;
  /** `can`: the button is there, and leads out or in. `keyed`: there is a keyboard, so it says which key does the same. */
  button(can: "out" | "in" | { says: string; /** Not yet: it only says so. */ waits?: boolean } | null, keyed: boolean): void;
  /** A second, smaller one beside it: something one can do instead. */
  other(says: string | null): void; onOther: () => void;
  /** `deed`: what lies in the ring, `done` how much of it. `spares`: bundles left to mend with. `fast`: ropes that hold already. */
  /** `deed`: what one could do there; or the word for it, for all that is no work on the aircraft. */
  ring(on: boolean, deed: Deed | string | null, done: number, spares: number, fast?: number): void;
}

const ROUND = 2 * Math.PI * 19;
const word = (k: DeedKind): string => ({ cloth: T.sew, rib: T.splint, cable: T.tighten, take: T.takeIt, stow: T.stow, tie: T.tie, dig: T.dig })[k];

export function createFootUi(root: HTMLElement): FootUi {
  const ring = document.createElement("div"), way = document.createElement("button"), second = document.createElement("button"); let said: string | null = null;
  second.type = "button"; second.className = "way-out second"; second.hidden = true; second.addEventListener("click", () => { second.blur(); ui.onOther(); });
  ring.className = "ring"; way.className = "way-out"; way.hidden = true;
  ring.innerHTML = `<svg viewBox="-24 -24 48 48" aria-hidden="true"><circle class="dot" r="1.6"/><circle class="round" r="19"/><circle class="full" r="19" transform="rotate(-90)" stroke-dasharray="0 ${ROUND}"/></svg><span role="status"></span>`;
  root.append(ring, way, second);
  const full = ring.querySelector<SVGCircleElement>(".full")!, line = ring.querySelector("span")!;
  let shown = "", share = -1, on = false, now = "";
  const ui: FootUi = {
    onButton: () => {}, onOther: () => {},
    other(says) { if (says === said) return; said = says; second.hidden = !says; if (says) second.textContent = says; },
    button(can, keyed) {
      const waits = !!can && typeof can === "object" && !!can.waits; if (waits !== way.disabled) { way.disabled = waits; way.classList.toggle("waits", waits); }
      const says = can ? (typeof can === "object" ? can.says : can === "out" ? T.climbOut : T.climbIn) + (keyed && !waits ? " · E" : "") : "";
      if (says === now) return;
      now = says; way.hidden = !can;
      if (can) way.textContent = says;
    },
    ring(visible, what, done, spares, fast = 0) {
      const deed = typeof what === "string" ? null : what;
      if (visible !== on) ring.classList.toggle("on", on = visible);
      if (!visible) return;
      const mends = deed && (deed.kind === "cloth" || deed.kind === "rib" || deed.kind === "cable");
      const text = typeof what === "string" ? what : !deed ? "" : !deed.able ? T.noSpares : word(deed.kind) + (mends && spares > 1 ? " · " + spares : deed.kind === "tie" ? ` ${Math.min(ROPES, fast + 1)}/${ROPES}` : "");
      if (text !== shown) { line.textContent = shown = text; ring.classList.toggle("near", !!what); ring.classList.toggle("lacks", !!deed && !deed.able); }
      const p = Math.round(done * 100) / 100;
      if (p !== share) { share = p; full.style.strokeDasharray = `${p * ROUND} ${ROUND}`; }
    },
  };
  way.addEventListener("click", () => { way.blur(); ui.onButton(); });
  return ui;
}
