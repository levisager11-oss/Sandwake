// How whole it is what a mission has given one to bring: the sign of it beside the marks, and under that a short line that grows shorter. An animal shows how it is: its face, what colour that has, how it breathes and trembles.
import { KICKS, UNEASY, WAKES, type Freight } from "../run/freight";
import { FACES, sign, signOf } from "./signs";

export interface FreightUi { /** Every picture; null: nothing on board that minds. */ frame(q: Freight | null): void }
/** Which of its four faces an animal shows: asleep, awake, afraid, beside itself. (`was`: the one before; between two of them it does not go to and fro.) */
export function faceOf(mood: number, was = 0): 0 | 1 | 2 | 3 { let n = 0; [WAKES, UNEASY, KICKS].forEach((from, k) => { if (mood > from - (was > k ? 0.04 : 0)) n = k + 1; }); return n as 0; }
export function createFreightUi(root: HTMLElement): FreightUi {
  const box = document.createElement("div"), pic = document.createElement("span"), left = document.createElement("i"), bed = document.createElement("i"); box.className = "freight"; bed.className = "whole"; bed.append(left); box.append(pic, bed); box.setAttribute("aria-hidden", "true"); root.append(box);
  let shown = "", much = -1, state = "", face = 0, fear = -1;
  return {
    frame(q) {
      // (Only what has changed is touched: each change is painted anew.)
      const beast = q?.task.type === "animal"; if (beast) face = faceOf(q.mood, face); else face = 0;
      const name = !q ? "" : beast ? "animal" + face : signOf(q.task, q.cargo.what); if (name !== shown) { shown = name; box.classList.toggle("on", !!q); if (q) pic.innerHTML = sign(signOf(q.task, q.cargo.what)); if (beast) { pic.querySelector("path")!.setAttribute("d", FACES[face]); box.dataset.face = String(face); } else delete box.dataset.face; }
      const red = beast ? Math.round(Math.min(1, Math.max(0, (q.mood - WAKES) / (KICKS + 0.1 - WAKES))) * 8) / 8 : 0; if (red !== fear) box.style.setProperty("--fear", (fear = red) * 100 + "%");
      if (!q) return;
      const now = Math.ceil(q.cargo.state * 40) / 40; if (now !== much) { much = now; left.style.transform = `scaleX(${now})`; }
      const how = q.warns > 0 || q.kicks > 0 ? "warns" : q.cargo.state < 0.35 ? "low" : ""; if (how !== state) { if (state) box.classList.remove(state); if (how) box.classList.add(how); state = how; }
    },
  };
}
