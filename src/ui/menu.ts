// The menu: one engraved button in the upper left corner, on the title and in every flight. Time stands still while it is open.
// It holds what one can set, how one flies with whatever one has in hand, and the way back to the title.
import { highest, type Settings } from "./settings";
import { T, type Texts } from "./texts";

export interface Menu {
  readonly isOpen: boolean;
  open(): void; close(): void;
  /** Whether there is a button at all (not in photo mode, not on the map). */
  offer(on: boolean): void;
  /** Where one is: a flight can be left, and leaving a journey is asked twice. */
  where(place: "title" | "flight" | "journey"): void;
  /** One is inside a haven: from here one gets straight back to the aircraft. */
  within(on: boolean): void;
  /** The level of quality that is drawn just now, and whether it is less sharp than it would be because the device cannot keep up. */
  level(now: number, softer?: boolean): void;
  /** Once a picture, also while time stands still: the gamepad. */
  frame(source: string): void;
  onOpen: () => void; onClose: () => void; onTitle: () => void; onAboard: () => void;
}

const el = (tag: string, cls: string, text = ""): HTMLElement => { const e = document.createElement(tag); e.className = cls; e.textContent = text; return e; };

/** What stands beside "Quality": the level, whether the game has chosen it (`own` is -1 then), and whether its sharpness has given way. */
export function wordOf(t: Texts, own: number, drawn: number, softer: boolean): string {
  const name = [t.level0, t.level1, t.level2, t.level3, t.level4][own < 0 ? drawn : own], word = own < 0 ? t.auto + " · " + name : name;
  return softer ? t.softer.replace("*", word) : word;
}
/** So long a finger rests on the highest level before it is drawn (ms): whoever only passes it on the way to another does not want all that it takes. */
const RESTS = 600;

export function createMenu(root: HTMLElement, s: Settings, on: { change(): void; quality(level: number): void }): Menu {
  const button = el("button", "menu-button") as HTMLButtonElement, veil = el("div", "menu-veil"), box = el("div", "menu");
  button.type = "button"; button.setAttribute("aria-label", T.menu); button.innerHTML = `<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M6 10H26M6 16H26M6 22H26"/></svg><span class="key" aria-hidden="true">Tab</span>`;
  veil.hidden = true; box.setAttribute("role", "dialog"); box.setAttribute("aria-label", T.menu);
  const act = (says: string, cls: string, then: () => void): HTMLButtonElement => { const b = el("button", "act " + cls, says) as HTMLButtonElement; b.type = "button"; b.addEventListener("click", then); return b; };
  const go = act(T.close, "strong", () => menu.close()), away = act(T.endToTitle, "", () => {
    // (A journey cannot be taken up again: that is asked once more.)
    if (place === "journey" && !sure) { sure = true; away.textContent = T.endSure; away.classList.add("sure"); return; }
    menu.close(); menu.onTitle();
  });
  const acts = el("div", "acts"), rows = el("div", "rows"), keys = el("dl", "keys");
  const aboard = act(T.toAircraft, "", () => { menu.close(); menu.onAboard(); }); aboard.hidden = true;
  acts.append(go, aboard, away); let inside = false;

  // --- What one can set ---------------------------------------------------------------------------
  const showing: (() => void)[] = [];
  /** A row that goes on to the next choice with every touch. */
  const row = (label: string, now: () => string, next: () => void): HTMLElement => {
    const b = el("button", "set") as HTMLButtonElement, value = el("b", ""); b.type = "button"; b.append(el("span", "", label), value);
    const show = (): void => { value.textContent = now(); }; showing.push(show); show();
    b.addEventListener("click", () => { next(); show(); });
    rows.append(b); return b;
  };
  const flag = (label: string, k: "sound" | "music" | "invert" | "calm" | "trails"): HTMLElement => row(label, () => s[k] ? T.on : T.off, () => { s[k] = !s[k]; on.change(); });
  const FAR = [0.8, 1, 1.25, 1.5];
  let drawn = s.quality < 0 ? 1 : s.quality, softer = false, later = 0;
  flag(T.sound, "sound"); flag(T.music, "music");
  row(T.picture, () => wordOf(T, s.quality, drawn, softer), () => {
    s.quality = s.quality < 0 ? highest() : s.quality - 1; softer = false; clearTimeout(later);
    if (s.quality > 3) later = window.setTimeout(() => on.quality(s.quality), RESTS); else on.quality(s.quality);
  }).classList.add("long");
  row(T.distance, () => Math.round(s.distance * 100) + " %", () => { s.distance = FAR.find((f) => f > s.distance + 0.01) ?? FAR[0]; on.change(); });
  flag(T.invert, "invert"); flag(T.calm, "calm");
  const trails = flag(T.trails, "trails"); // (only for thumbs on glass)
  const mouse = row(T.mouse, () => s.mouse === "aim" ? T.mouseAim : T.mouseStick, () => { s.mouse = s.mouse === "aim" ? "stick" : "aim"; on.change(); }); // (only where there is one)

  // --- How one flies -------------------------------------------------------------------------------
  let told = "";
  function tell(source: string): void {
    const which = source === "pad" ? T.keysPad : source === "touch" ? T.keysTouch : T.keysKeys;
    if (which === told) return;
    told = which; trails.hidden = source !== "touch"; mouse.hidden = source === "touch" || source === "pad"; keys.replaceChildren(...which.split("|").flatMap((line) => { const [what, how] = line.split("="); return [el("dt", "", what), el("dd", "", how)]; }));
  }

  box.append(acts, rows, keys); veil.append(box); root.append(button, veil);
  let shows = false; // the key is written beside it: only where there are keys
  let isOpen = false, sure = false, place: "title" | "flight" | "journey" = "title", held = 0, since = 0;
  button.addEventListener("click", () => { button.blur(); if (isOpen) menu.close(); else menu.open(); });
  // A touch beside it closes it. (Not the one that has just opened it.)
  veil.addEventListener("click", (e) => { if (e.target === veil) menu.close(); });
  // What happens on it is no steering.
  for (const type of ["pointerdown", "pointermove", "pointerup", "touchstart", "touchmove", "touchend", "wheel"]) veil.addEventListener(type, (e) => e.stopPropagation(), { passive: true });

  const all = (): HTMLButtonElement[] => [...box.querySelectorAll("button")].filter((b) => !b.hidden);
  const step = (by: number): void => { const list = all(), at = list.indexOf(document.activeElement as HTMLButtonElement); list[at < 0 ? 0 : (at + by + list.length) % list.length].focus(); };
  addEventListener("keydown", (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    // (Esc also leaves the full screen of the page around the game, so there is a second key. On the title it goes from button to button, as everywhere.)
    if ((e.code === "Escape" || e.code === "Tab" && place !== "title" && !e.shiftKey && !(e.target instanceof HTMLInputElement)) && !e.repeat && (isOpen || !button.hidden)) { e.preventDefault(); e.stopImmediatePropagation(); if (isOpen) menu.close(); else menu.open(); return; }
    if (!isOpen) return;
    e.stopImmediatePropagation(); // (nothing flies on)
    if (e.code === "ArrowDown" || e.code === "ArrowRight" || e.code === "KeyS") { e.preventDefault(); step(1); } else if (e.code === "ArrowUp" || e.code === "ArrowLeft" || e.code === "KeyW") { e.preventDefault(); step(-1); }
  }, { capture: true });

  const menu: Menu = {
    onOpen: () => {}, onClose: () => {}, onTitle: () => {}, onAboard: () => {},
    get isOpen() { return isOpen; },
    open() {
      if (isOpen) return;
      isOpen = true; sure = false; since = performance.now(); away.textContent = T.endToTitle; away.classList.remove("sure");
      away.hidden = place === "title"; aboard.hidden = !inside; go.textContent = place === "title" ? T.done : inside ? T.stay : T.close;
      for (const show of showing) show();
      veil.hidden = false; root.classList.add("menued"); button.setAttribute("aria-expanded", "true"); box.scrollTop = 0;
      menu.onOpen();
    },
    close() {
      if (!isOpen || performance.now() - since < 120) return;
      isOpen = false; veil.hidden = true; root.classList.remove("menued"); button.setAttribute("aria-expanded", "false");
      if (box.contains(document.activeElement)) (document.activeElement as HTMLElement).blur();
      menu.onClose();
    },
    offer(there) { if (button.hidden === there) button.hidden = !there; },
    where(now) { place = now; },
    within(yes) { inside = yes; },
    level(now, less = false) {
      if (now === drawn && less === softer) return;
      // (The highest level was too much for this computer. It is not tried again with every start, and the menu names what one sees.)
      if (drawn > 3 && now < drawn && s.quality > now) { s.quality = now; on.change(); }
      drawn = now; softer = less; if (isOpen) for (const show of showing) show();
    },
    frame(source) {
      if (isOpen) tell(source);
      const keyed = place !== "title" && (source === "keys" || source === "mouse"); if (keyed !== shows) { shows = keyed; button.classList.toggle("keyed", keyed); }
      if (typeof navigator.getGamepads !== "function") return;
      let now = 0;
      // (Inside a frame that may not see gamepads the question itself is an error.)
      try { for (const p of navigator.getGamepads()) if (p?.connected && p.mapping === "standard") now ||= p.buttons[9]?.pressed ? 9 : !isOpen ? 0 : p.buttons[12]?.pressed || p.buttons[14]?.pressed ? 12 : p.buttons[13]?.pressed || p.buttons[15]?.pressed ? 13 : p.buttons[0]?.pressed ? 1 : p.buttons[1]?.pressed ? 2 : 0; } catch { return; }
      if (now && now !== held) {
        if (now === 9) { if (isOpen) menu.close(); else if (!button.hidden) menu.open(); }
        else if (now === 12) step(-1); else if (now === 13) step(1); else if (now === 2) menu.close();
        else { const at = document.activeElement; if (at instanceof HTMLButtonElement && box.contains(at)) at.click(); else step(1); }
      }
      held = now;
    },
  };
  return menu;
}
