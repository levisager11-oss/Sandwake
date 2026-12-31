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
/** So near what one is led to before the haven there is no need of a mark over it any more (m). */
const SEEN = 200;
/** After that the haven's name stands over its mark for so much longer than at the beginning (s). */
const AGAIN = 16;
const far = (m: number): string => m >= 1000 ? (m / 1000).toFixed(1) + " " + T.km : Math.round(m / 10) * 10 + " " + T.m;

export interface LegUi {
  /** `x`, `y`: where the goal is on the screen (0 to 1), `front`: it lies before the camera, `name`: what it is called. `alone`: only
   * the mark over a goal so many metres away, chosen on the map of a free flight. `first`: one is led somewhere else before the haven, so far away, and that lies so far from the haven (m). */
  frame(run: Run | null, x: number, y: number, front: boolean, name?: string, alone?: number, first?: { far: number; left: number } | null): void;
  /** `reached`: havens on the way, at the end of a journey. `sold`: what one was paid for on the way there. `haven`: where one has arrived, a few words about it, what was on board, and what it brought. */
  result(run: Run, total: number, best: { best: number; name: string }, haven?: { place: string; words: string; what: Lack | "ice" | "animal" | "bell" | "mast"; brought: number; found: number; /** What somebody stranded has brought whom one has carried here. */ saved?: number }, reached?: number, sold?: { what: Lack; much: number } | null): void;
  hide(): void;
}

export function createLegUi(root: HTMLElement): LegUi {
  // The line: from the storm on the left to the goal on the right.
  const line = el("div", "leash");
  line.innerHTML = `<i class="way"></i><i class="wall"></i><svg class="first" viewBox="-9 -9 18 14"><path class="under" d="M-6 0H6L4 4H-4zM-5 0C-5.500-4-6.500-6-8-7M5 0c.5-4 1.500-6 3-7M0 0v-7"/><path d="M-6 0H6L4 4H-4zM-5 0C-5.500-4-6.500-6-8-7M5 0c.5-4 1.500-6 3-7M0 0v-7l3 1.500-3 1.500"/></svg><svg class="me" viewBox="-12 -6 24 12"><path class="under" d="M-11 2 C-7 -4 -3 -3 0 1 C3 -3 7 -4 11 2"/><path d="M-11 2 C-7 -4 -3 -3 0 1 C3 -3 7 -4 11 2"/></svg><svg class="end" viewBox="-8 -9 16 14"><path d="M-7 -4 H7 M-4 -4 L-2.5 4 M4 -4 L2.5 4"/></svg>`;
  const wall = line.querySelector<HTMLElement>(".wall")!, me = line.querySelector<SVGElement>(".me")!, way = line.querySelector<HTMLElement>(".way")!, before = line.querySelector<SVGElement>(".first")!;
  const goal = el("div", "goal"), goalText = el("span", "");
  goal.innerHTML = `<svg viewBox="-10 -6 20 8"><path d="M-6 -5 L0 1 L6 -5"/></svg>`;
  goal.prepend(goalText);
  const times = el("div", "times"), plate = el("div", "plate"); plate.hidden = true;
  root.append(line, goal, times, plate);
  // The outline of the wings in the middle of the marks: it breaks up as the aircraft does.
  const beds = [...root.querySelectorAll<SVGPathElement>(".bed")];
  for (const b of beds) b.setAttribute("pathLength", "100");
  let shownTimes = "", shownFar = "", shownHull = 1, leads = false, since = 0, of: Run | null = null;
  // A browser lays the page out anew when `left` or `width` changes, and paints what has a shadow once more, in every
  // picture: on a warm phone that took longer than the desert. So everything here has a layer of its own and is only
  // moved, by whole quarters of a pixel, and what has not moved is not touched.
  const placed = new Map<HTMLElement | SVGElement, string>();
  const put = (e: HTMLElement | SVGElement, transform: string): void => { if (placed.get(e) !== transform) { placed.set(e, transform); e.style.transform = transform; } };
  const quarter = (px: number): string => (Math.round(px * 4) / 4) + "px";
  let wide = 0, W = 0, H = 0, shownK = -1, sized = 0;
  /** The mark over the goal, or at the edge of the picture on the side where it lies. */
  function place(x: number, y: number, front: boolean): void {
    const inPicture = front && x > 0.06 && x < 0.94;
    goal.classList.toggle("aside", !inPicture);
    const px = inPicture ? x : (front ? x > 0.5 : x < 0.5) ? 0.965 : 0.035;
    goal.classList.toggle("left", !inPicture && px < 0.5);
    const side = inPicture ? "translate(-50%, -100%)" : px < 0.5 ? "translate(0, -50%)" : "translate(-100%, -50%)";
    put(goal, `translate3d(${quarter(px * W)}, ${quarter(clamp(inPicture ? y : 0.42, 0.14, 0.7) * H)}, 0) ${side}`);
  }
  const told = (text: string): void => { if (text !== shownFar) goalText.textContent = shownFar = text; };

  return {
    frame(run, x, y, front, name, alone, first = null) {
      const on = !!run && !run.end;
      line.classList.toggle("on", on); goal.classList.toggle("on", alone !== undefined || on && (first ? first.far > SEEN : run.left > 700));
      times.classList.toggle("on", on && run.score.times > 1.04);
      const hull = run && !run.end ? Math.round(run.hull * 25) / 25 : 1;
      if (hull !== shownHull) {
        shownHull = hull;
        for (const b of beds) b.style.strokeDasharray = hull > 0.97 ? "" : (1.5 + 13 * hull).toFixed(1) + " " + (1 + 7 * (1 - hull)).toFixed(1);
        root.classList.toggle("broken", hull < 0.4);
      }
      if (--sized <= 0) { sized = 30; wide = line.offsetWidth; W = root.clientWidth; H = root.clientHeight; } // (Asking for a size makes the browser work it out: now and then is enough.)
      if (alone !== undefined) { place(x, y, front); told((name ? name + ", " : "") + far(alone)); return; }
      if (!run || !on) return;
      // Always the same scale: the whole leg and what lies behind it.
      const all = run.whole + 1500, at = clamp((run.whole - run.left + 1500) / all, 0, 1), storm = clamp(at - run.ahead / all, 0, 1);
      put(wall, `scaleX(${Math.max(0.012, storm).toFixed(3)})`);
      put(me, `translate3d(${quarter(at * wide)}, 0, 0)`);
      put(way, `translate3d(${quarter(at * wide)}, 0, 0) scaleX(${(1 - at).toFixed(3)})`);
      line.classList.toggle("near", run.ahead < 260);
      if (first) put(before, `translate3d(${quarter(clamp((run.whole - first.left + 1500) / all, 0, 1) * wide)}, 0, 0)`);
      // (From the ship on one is led to the haven: its name is there until one is in the air again.)
      if (run !== of) { of = run; since = 0; line.classList.toggle("leads", leads = !!first); } else if (!!first !== leads) { line.classList.toggle("leads", leads = !!first); since = run.time + AGAIN; }

      place(x, y, front);
      // Its name for the first moments, and again when one sees it. (What one is led to before the haven always says what it is.)
      told((name && (first || run.time - since < 9 || run.left < 1500) ? name + ", " : "") + far(first ? first.far : run.left));
      const t = "×" + run.score.times.toFixed(1);
      if (t !== shownTimes) times.textContent = shownTimes = t;
      times.classList.toggle("up", run.score.calm === 0);
      const k = Math.round(clamp((run.score.times - 1) / 4, 0, 1) * 20) / 20;
      if (k !== shownK) times.style.setProperty("--k", String(shownK = k));
    },
    result(run, total, best, haven, reached, sold) {
      const row = (name: string, value: string, cls = ""): string => `<p class="${cls}"><span>${name}</span><b>${value}</b></p>`;
      const s = run.score, n = (v: number): string => Math.round(v).toLocaleString("en").replace(/,/g, "’");
      plate.innerHTML = `<h2>${haven ? T.arrived + " " + haven.place : run.end === "landed" ? T.landed : run.end === "torn" ? run.eaten ? T.eaten : run.shot ? T.shot : T.torn : T.crashed}</h2>${haven ? `<p class="words">${haven.words}</p>` : ""}`
        + (reached ? row(T.reached, String(reached)) : "") + row(T.way, far(run.whole - run.least)) + row(T.bestTimes, "×" + s.best.toFixed(1))
        + (run.end === "landed" ? row(T.soft, "+" + run.soft) + row(T.early, "+" + run.early) : "")
        + (sold ? row(T[sold.what] + " " + T.toShip, "+" + n(sold.much)) : "")
        + (haven?.brought ? row(T[haven.what] + " " + T.delivered, "+" + n(haven.brought)) : "")
        + (haven?.saved ? row(T.broughtHome, "+" + n(haven.saved)) : "")
        + (haven?.found ? row(T.foundCrates, "+" + n(haven.found)) : "")
        + row(T.points, n(s.points + (haven?.brought ?? 0) + (haven?.found ?? 0) + (haven?.saved ?? 0) + (sold?.much ?? 0)), "sum") + (run.leg > 1 ? row(T.total, n(total)) : "") + row(best.name, n(best.best))
        + `<p class="go-on">${run.end === "landed" ? T.onward : T.again}</p>`;
      plate.hidden = false; root.classList.add("plated");
      requestAnimationFrame(() => plate.classList.add("on"));
    },
    hide() { plate.classList.remove("on"); plate.hidden = true; root.classList.remove("plated"); },
  };
}
