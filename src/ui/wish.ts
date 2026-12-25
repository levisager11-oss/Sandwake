// A small engraved button in the upper right corner, and the key that does the same: for what one can open in free flight.
/** Returns what shows and hides it. A key counts only while the button is there. */
export function wishButton(root: HTMLElement, cls: string, says: string, sign: string, code: string, then: () => void): (on: boolean) => void {
  const b = document.createElement("button");
  b.type = "button"; b.className = "view " + cls; b.hidden = true; b.setAttribute("aria-label", says);
  b.innerHTML = `<svg viewBox="0 0 32 32" aria-hidden="true"><path d="${sign}"/></svg>`;
  b.addEventListener("click", () => { b.blur(); then(); });
  addEventListener("keydown", (e) => { if (e.code !== code || b.hidden || e.repeat || e.metaKey || e.ctrlKey || e.altKey || e.target instanceof HTMLInputElement) return; e.preventDefault(); then(); });
  root.append(b);
  return (on) => { if (b.hidden === on) b.hidden = !on; };
}
