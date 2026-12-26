// The ways into the desert, as words under the name; and the one question whoever comes for the first time is asked.
import { C } from "./crew-texts";
import { T } from "./texts";

export type Mode = "journey" | "together" | "today" | "school" | "free";
/** Those that can be flown. */
export const MODES: readonly Mode[] = ["journey", "together", "today", "school", "free"];

export interface Ways {
  onPick: (mode: Mode) => void;
  /** Shows which one is chosen. */
  set(mode: Mode): void;
  /** Asks whether to learn first, instead of everything else on the title. Null: no question. */
  ask(answer: ((learn: boolean) => void) | null): void;
  readonly asking: boolean;
  /** Without a mouse or a finger: the other answer, and the one that is chosen. */
  turn(): void; press(): void;
}

const word = (m: Mode): string => ({ journey: T.journey, together: C.together, today: T.today, school: T.school, free: T.freeFlight })[m];

export function createWays(title: HTMLElement): Ways {
  const row = document.createElement("div"), first = document.createElement("div");
  row.className = "ways"; row.setAttribute("role", "radiogroup"); first.className = "first"; first.hidden = true;
  const each = MODES.map((m) => {
    const b = document.createElement("button"); b.type = "button"; b.textContent = word(m); b.setAttribute("role", "radio");
    b.addEventListener("click", () => { b.blur(); if (at !== m) ways.onPick(m); });
    row.append(b); return b;
  });
  const [learn, fly] = [T.learnToFly, T.flyNow].map((text, k) => {
    const b = document.createElement("button"); b.type = "button"; b.className = "go"; b.textContent = text;
    b.addEventListener("click", () => { const said = answer; ways.ask(null); said?.(k === 0); });
    first.append(b); return b;
  });
  title.append(row, first);
  let at: Mode = "journey", answer: ((learn: boolean) => void) | null = null;
  const ways: Ways = {
    onPick: () => {},
    set(m) { at = m; each.forEach((b, i) => { const on = MODES[i] === m; b.classList.toggle("here", on); b.setAttribute("aria-checked", String(on)); }); },
    ask(fn) { answer = fn; first.hidden = !fn; title.classList.toggle("asks", !!fn); if (fn) fly.blur(); },
    get asking() { return answer !== null; },
    turn() { (document.activeElement === learn ? fly : learn).focus(); },
    press() { const at = document.activeElement; if (at === learn || at === fly) (at as HTMLButtonElement).click(); else learn.focus(); },
  };
  ways.set(at);
  // Up and down on the keyboard, as left and right go from aircraft to aircraft. Caught before they start the flight.
  addEventListener("keydown", (e) => {
    const by = e.code === "ArrowUp" || e.code === "KeyW" ? -1 : e.code === "ArrowDown" || e.code === "KeyS" ? 1 : 0;
    if (!by || title.classList.contains("gone") || e.metaKey || e.ctrlKey || e.altKey || e.target instanceof HTMLInputElement) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (answer) { ways.turn(); return; }
    const next = MODES[MODES.indexOf(at) + by];
    if (!e.repeat && next) ways.onPick(next);
  }, { capture: true });
  return ways;
}
