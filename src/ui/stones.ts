// What one sees over the board of the game with stones: thin rings round the hollows one may empty, dots where the stones will fall, and how many everybody has. The words stand in the line for hints.
import { T } from "./texts";

export interface StonesMarks {
  /** Where on the screen (px from its upper left corner), and how large a hollow is there. */
  size: number; mine: [number, number][]; falls: [number, number][]; catches: [number, number][];
  you: { at: [number, number]; many: number }; they: { at: [number, number]; many: number };
}
export interface StonesUi { show(m: StonesMarks | null): void }
export function createStonesUi(root: HTMLElement): StonesUi {
  const box = document.createElement("div"); box.className = "stones"; box.hidden = true; box.innerHTML = `<svg aria-hidden="true"></svg><b class="you"><i></i><span></span></b><b class="they"><i></i><span></span></b>`; root.append(box);
  const svg = box.querySelector("svg")!, you = box.querySelector<HTMLElement>(".you")!, they = box.querySelector<HTMLElement>(".they")!; you.querySelector("i")!.textContent = T.stonesYou; they.querySelector("i")!.textContent = T.stonesThey;
  let drawn = "", said = "";
  const n = (v: number): string => v.toFixed(1);
  return {
    show(m) {
      if (box.hidden !== !m) box.hidden = !m; if (!m) return; const r = m.size;
      const now = m.mine.map(([x, y]) => `<ellipse class="mine" cx="${n(x)}" cy="${n(y)}" rx="${n(r)}" ry="${n(r * 0.72)}"/>`).join("") + m.catches.map(([x, y]) => `<ellipse class="catch" cx="${n(x)}" cy="${n(y)}" rx="${n(r * 1.04)}" ry="${n(r * 0.76)}"/>`).join("") + m.falls.map(([x, y], i) => `<circle class="${i === m.falls.length - 1 ? "last" : "fall"}" cx="${n(x)}" cy="${n(y)}" r="${n(r * (i === m.falls.length - 1 ? 0.27 : 0.2))}"/>`).join("");
      if (now !== drawn) svg.innerHTML = drawn = now;
      const score = [m.you, m.they].map((s) => n(s.at[0]) + "," + n(s.at[1]) + "," + s.many).join(); if (score === said) return; said = score;
      for (const [e, s] of [[you, m.you], [they, m.they]] as const) { e.style.transform = `translate(${n(s.at[0])}px, ${n(s.at[1])}px) translate(-50%, 0)`; e.querySelector("span")!.textContent = String(s.many); }
    },
  };
}
