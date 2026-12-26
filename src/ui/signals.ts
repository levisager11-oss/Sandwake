// Four signals for one's friends: a button that shows them while it is held, or after a tap; no words. Which one is which stands in SIGNALS.
export const SIGNALS = ["follow", "danger", "help", "thanks"] as const;
/** Follow me, danger, I need help, thanks. */
export const DRAWN: readonly string[] = [
  "M-7 -8L2 0L-7 8M0 -8L9 0L0 8", "M0 -10L10 8H-10ZM0 -4V2.5M0 5.2V5.6", "M0 9V-2M-4 -5A5.6 5.6 0 0 1 4 -5M-7.4 -8.4A10.4 10.4 0 0 1 7.4 -8.4M-4 9H4", "M-10 2C-6 -5 -2 -4 0 0C2 -4 6 -5 10 2M-6 7C-3 3 -1 3 0 5C1 3 3 3 6 7",
];
/** Where each lies round the button, seen from it (px): it sits at the right edge, so they open to the left. */
const WHERE = [[-4, -62], [-52, -36], [-58, 20], [-20, 60]] as const;
export const icon = (k: number): string => `<svg viewBox="-13 -13 26 26" aria-hidden="true"><path d="${DRAWN[k] ?? ""}"/></svg>`;

export interface SignalUi { show(on: boolean): void; onSign: (which: number) => void }
export function createSignalUi(root: HTMLElement, names: readonly string[]): SignalUi {
  const box = document.createElement("div"), knob = document.createElement("button"); box.className = "signals"; box.hidden = true; knob.type = "button"; knob.className = "knob0"; knob.innerHTML = icon(2); knob.setAttribute("aria-label", names[4] ?? "");
  const each = SIGNALS.map((_, k) => { const b = document.createElement("button"); b.type = "button"; b.className = "one"; b.innerHTML = icon(k); b.setAttribute("aria-label", names[k] ?? ""); b.style.setProperty("--x", WHERE[k][0] + "px"); b.style.setProperty("--y", WHERE[k][1] + "px"); box.append(b); return b; });
  box.append(knob); root.append(box);
  let open = false, held: number | null = null, at: readonly [number, number] = [0, 0], marked = -1, closes: ReturnType<typeof setTimeout> | undefined;
  const mark = (k: number): void => { marked = k; each.forEach((b, i) => b.classList.toggle("marked", i === k)); };
  const set = (on: boolean): void => { open = on; box.classList.toggle("open", on); clearTimeout(closes); if (on) closes = setTimeout(() => { if (held === null) set(false); }, 3200); else mark(-1); };
  const send = (k: number): void => { set(false); ui.onSign(k); };
  knob.addEventListener("pointerdown", (e) => { e.preventDefault(); e.stopPropagation(); if (open) { set(false); return; } held = e.pointerId; at = [e.clientX, e.clientY]; knob.setPointerCapture(e.pointerId); set(true); });
  knob.addEventListener("pointermove", (e) => {
    if (e.pointerId !== held) return;
    const x = e.clientX - at[0], y = e.clientY - at[1];
    // (Some way off the button already means one of them.)
    mark(Math.hypot(x, y) < 24 ? -1 : WHERE.reduce((best, [u, v], k) => { const on = (x * u + y * v) / Math.hypot(u, v); return on > best[1] ? [k, on] as [number, number] : best; }, [0, -Infinity] as [number, number])[0]);
  });
  const up = (e: PointerEvent): void => { if (e.pointerId !== held) return; held = null; if (marked >= 0 && e.type === "pointerup") send(marked); else if (open) set(true); };
  knob.addEventListener("pointerup", up); knob.addEventListener("pointercancel", up);
  each.forEach((b, k) => b.addEventListener("click", (e) => { e.stopPropagation(); b.blur(); if (open) send(k); }));
  const ui: SignalUi = { onSign: () => {}, show(on) { if (box.hidden === !on) return; box.hidden = !on; if (!on) { held = null; set(false); } } };
  return ui;
}
