// Only in builds for testing: whoever tries out what is new does not want to look for it. A few buttons in the corner of a free flight call the whale, awake or asleep, or the trader's ship, and lead before the graveyard of whales.
/** In the high dunes round the graveyard, where the whale swims. */
export const WHALES = { x: -4700, z: -33040 } as const;
export interface Shortcuts { show(on: boolean): void }
export function createShortcuts(root: HTMLElement, all: readonly (readonly [name: string, does: () => void])[]): Shortcuts {
  const corner = root.querySelector(".corner"), buttons = all.map(([name, does]) => { const b = document.createElement("button"); b.type = "button"; b.className = "tag"; b.textContent = name; b.style.display = "none"; b.addEventListener("click", () => { b.blur(); does(); }); corner?.append(b); return b; }); let shown = false;
  return { show(on) { if (on === shown) return; shown = on; for (const b of buttons) b.style.display = on ? "" : "none"; } };
}
