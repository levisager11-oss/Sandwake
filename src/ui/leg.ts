// What a leg needs to be seen: one thin line on which the storm follows you to the goal, a small
// mark where the goal lies, what every metre counts, and the plate with the result.
import type { Run } from "../run/run";
import type { Lack } from "../world/havens";
import { T } from "./texts";

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, text = ""): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  e.className = cls;
  if (text) e.textContent = text;
  return e;
}
const clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v;
const far = (m: number): string => m >= 1000 ? (m / 1000).toFixed(1) + " " + T.km : Math.round(m / 10) * 10 + " " + T.m;

export interface LegUi {
  /** `x`, `y`: where the goal is on the screen (0 to 1), `front`: it lies before the camera, `name`: what it is called. */
  frame(run: Run | null, x: number, y: number, front: boolean, name?: string): void;
  /** `reached`: havens on the way, at the end of a journey. `haven`: where one has arrived, a few words about it, what was on board, and what it brought. */
  result(run: Run, total: number, record: number, haven?: { place: string; words: string; what: Lack; brought: number }, reached?: number): void;
  hide(): void;
}

export function createLegUi(root: HTMLElement): LegUi {
  // The line: from the storm on the left to the goal on the right.
  const line = el("div", "leash");
  line.innerHTML = `<i class="way"></i><i class="wall"></i><svg class="me" viewBox="-12 -6 24 12"><path d="M-11 2 C-7 -4 -3 -3 0 1 C3 -3 7 -4 11 2"/></svg><svg class="end" viewBox="-8 -9 16 14"><path d="M-7 -4 H7 M-4 -4 L-2.5 4 M4 -4 L2.5 4"/></svg>`;
  const wall = line.querySelector<HTMLElement>(".wall")!, me = line.querySelector<SVGElement>(".me")!, way = line.querySelector<HTMLElement>(".way")!;
  const goal = el("div", "goal"), goalText = el("span", "");
  goal.innerHTML = `<svg viewBox="-10 -6 20 8"><path d="M-6 -5 L0 1 L6 -5"/></svg>`;
  goal.prepend(goalText);
  const times = el("div", "times"), plate = el("div", "plate"); plate.hidden = true;
  root.append(line, goal, times, plate);
  // The outline of the wings in the middle of the marks: it breaks up as the aircraft does.
  const beds = [...root.querySelectorAll<SVGPathElement>(".bed")];
  for (const b of beds) b.setAttribute("pathLength", "100");
  let shownTimes = "", shownFar = "", shownHull = 1;

  return {
    frame(run, x, y, front, name) {
      const on = !!run && !run.end;
      line.classList.toggle("on", on); goal.classList.toggle("on", on && run.left > 700);
      times.classList.toggle("on", on && run.score.times > 1.04);
      const hull = run && !run.end ? Math.round(run.hull * 25) / 25 : 1;
      if (hull !== shownHull) {
        shownHull = hull;
        for (const b of beds) b.style.strokeDasharray = hull > 0.97 ? "" : (1.5 + 13 * hull).toFixed(1) + " " + (1 + 7 * (1 - hull)).toFixed(1);
        root.classList.toggle("broken", hull < 0.4);
      }
      if (!run || !on) return;
      // Always the same scale: the whole leg and what lies behind it.
      const all = run.whole + 1500, at = clamp((run.whole - run.left + 1500) / all, 0, 1), storm = clamp(at - run.ahead / all, 0, 1);
      wall.style.width = (storm * 100).toFixed(2) + "%";
      me.style.left = (at * 100).toFixed(2) + "%";
      way.style.left = (at * 100).toFixed(2) + "%";
      line.classList.toggle("near", run.ahead < 260);

      const inPicture = front && x > 0.06 && x < 0.94;
      goal.classList.toggle("aside", !inPicture);
      const px = inPicture ? x : (front ? x > 0.5 : x < 0.5) ? 0.965 : 0.035;
      goal.classList.toggle("left", !inPicture && px < 0.5);
      goal.style.left = (px * 100).toFixed(2) + "%";
      goal.style.top = (clamp(inPicture ? y : 0.42, 0.14, 0.7) * 100).toFixed(2) + "%";
      // Its name for the first moments, and again when one sees it.
      const f = (name && (run.time < 9 || run.left < 1500) ? name + ", " : "") + far(run.left);
      if (f !== shownFar) goalText.textContent = shownFar = f;
      const t = "×" + run.score.times.toFixed(1);
      if (t !== shownTimes) times.textContent = shownTimes = t;
      times.classList.toggle("up", run.score.calm === 0);
      times.style.setProperty("--k", String(clamp((run.score.times - 1) / 4, 0, 1)));
    },
    result(run, total, record, haven, reached) {
      const row = (name: string, value: string, cls = ""): string => `<p class="${cls}"><span>${name}</span><b>${value}</b></p>`;
      const s = run.score, n = (v: number): string => Math.round(v).toLocaleString("en").replace(/,/g, "’");
      plate.innerHTML = `<h2>${haven ? T.arrived + " " + haven.place : run.end === "landed" ? T.landed : run.end === "torn" ? T.torn : T.crashed}</h2>${haven ? `<p class="words">${haven.words}</p>` : ""}`
        + (reached ? row(T.reached, String(reached)) : "") + row(T.way, far(run.whole - run.least)) + row(T.bestTimes, "×" + s.best.toFixed(1))
        + (run.end === "landed" ? row(T.soft, "+" + run.soft) + row(T.early, "+" + run.early) : "")
        + (haven?.brought ? row(T[haven.what] + " " + T.delivered, "+" + n(haven.brought)) : "")
        + row(T.points, n(s.points + (haven?.brought ?? 0)), "sum") + (run.leg > 1 ? row(T.total, n(total)) : "") + row(T.record, n(record))
        + `<p class="go-on">${run.end === "landed" ? T.onward : T.again}</p>`;
      plate.hidden = false; root.classList.add("plated");
      requestAnimationFrame(() => plate.classList.add("on"));
    },
    hide() { plate.classList.remove("on"); plate.hidden = true; root.classList.remove("plated"); },
  };
}
