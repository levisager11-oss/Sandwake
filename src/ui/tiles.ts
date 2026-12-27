// The picture of six tiles (tools/paint/tiles.py): those one has found lie in their places, the others have left their print. Shown for a moment when one has found another one, and small in a corner of the map; there a tap makes it large.
import { fetchBytes } from "../audio/samples";
import { T } from "./texts";

export interface TilesUi {
  /** Lays it out; `fresh`: this one has just been found, and slides into its place; `more`: from here on the map shows where the next ones lie. */
  show(tiles: readonly number[], fresh?: number, more?: boolean): void; hide(): void; readonly on: boolean;
}
const pictures = new Map<number, Promise<string>>();
const pictureOf = (k: number): Promise<string> => { let p = pictures.get(k); if (!p) { p = fetchBytes("inside", "tile-" + k + ".webp").then((b) => URL.createObjectURL(new Blob([b], { type: "image/webp" }))); pictures.set(k, p); p.catch(() => pictures.delete(k)); } return p; };
export function createTilesUi(root: HTMLElement, small: boolean): TilesUi {
  const box = document.createElement(small ? "button" : "div"); box.className = "tiles" + (small ? " small" : ""); box.hidden = true; box.innerHTML = `<div class="six">${"<i></i>".repeat(6)}</div><p></p>`; root.append(box); if (small) { (box as HTMLButtonElement).type = "button"; box.setAttribute("aria-label", T.tilesAll); }
  // (The files count from the lower left, like every picture on a wall here; on a screen the upper row comes first: it is so already.)
  const cells = [...box.querySelectorAll("i")], line = box.querySelector("p")!; let laid = "", on = false;
  box.addEventListener("click", (e) => { e.stopPropagation(); if (small) box.classList.toggle("large"); else ui.hide(); });
  const ui: TilesUi = {
    get on() { return on; },
    show(tiles, fresh, more = false) {
      if (!tiles.length) { ui.hide(); return; } const now = tiles.join() + "/" + fresh; if (now !== laid) { laid = now; cells.forEach((c, k) => { const has = tiles.includes(k); c.classList.toggle("has", has); c.classList.toggle("fresh", k === fresh); if (has) void pictureOf(k).then((url) => { c.style.backgroundImage = `url("${url}")`; }, () => {}); else c.style.backgroundImage = ""; }); line.textContent = T.tilesMany.replace("*", String(tiles.length)) + (more ? ". " + T.tilesNext : ""); }
      if (!on) { on = true; box.hidden = false; requestAnimationFrame(() => requestAnimationFrame(() => box.classList.toggle("on", on))); }
    },
    hide() { if (!on) return; on = false; box.classList.remove("on", "large"); setTimeout(() => { if (!on) box.hidden = true; }, 500); },
  };
  return ui;
}
