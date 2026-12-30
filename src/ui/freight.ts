// How whole it is what a mission has given one to bring: the sign of it beside the marks, and under that a short line that grows shorter. An animal that is about to kick makes it tremble.
import type { Freight } from "../run/freight";
import { sign, signOf } from "./signs";

export interface FreightUi { /** Every picture; null: nothing on board that minds. */ frame(q: Freight | null): void }
export function createFreightUi(root: HTMLElement): FreightUi {
  const box = document.createElement("div"), pic = document.createElement("span"), left = document.createElement("i"), bed = document.createElement("i"); box.className = "freight"; bed.className = "whole"; bed.append(left); box.append(pic, bed); box.setAttribute("aria-hidden", "true"); root.append(box);
  let shown = "", much = -1, state = "";
  return {
    frame(q) {
      // (Only what has changed is touched: each change is painted anew.)
      const name = q ? signOf(q.task, q.cargo.what) : ""; if (name !== shown) { shown = name; box.classList.toggle("on", !!q); if (name) pic.innerHTML = sign(name); }
      if (!q) return;
      const now = Math.ceil(q.cargo.state * 40) / 40; if (now !== much) { much = now; left.style.transform = `scaleX(${now})`; }
      const how = q.warns > 0 || q.kicks > 0 ? "warns" : q.cargo.state < 0.35 ? "low" : ""; if (how !== state) { if (state) box.classList.remove(state); if (how) box.classList.add(how); state = how; }
    },
  };
}
