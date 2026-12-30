// Between two legs: three tags to choose one from, first for the aircraft, then for the way. A tap,
// an arrow key or the stick picks one; nobody has to read more than a few words.
import type { Choice, StrongId, Way } from "../run/journey";
import type { Gives, Offer } from "../run/trade";
import { C } from "./crew-texts";
import { claws, LAND_SIGNS, MOON, sign, signOf } from "./signs";
import { T } from "./texts";

export interface HavenUi {
  readonly open: boolean;
  /** `craft`: what it is for, by name. `won`: a strong part that is built in already. */
  gains(place: string, list: Choice[], pick: (c: Choice) => void, craft: string, won?: StrongId | null): void;
  /** `on`: which of them is marked at first. */
  ways(x: number, z: number, storm: number, list: Way[], pick: (w: Way) => void, on?: number): void;
  /** Whether something is to be found inside of that haven that one still lacks: then its card carries a small wave. */
  leads?: (to: Way["to"]) => boolean;
  /** Moves the mark (-1, 1) or takes what is marked (0). */
  steer(by: -1 | 0 | 1): void;
  hide(): void;
}

/** The same plate on the ship of the flying trader: what one gives, and the things one can have for it. */
export interface TradeUi extends HavenUi { trades(gives: Gives, list: Offer[], pick: (o: Offer) => void): void }

const text = (s: string): string => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const n = (v: number): string => Math.round(v).toLocaleString("en").replace(/,/g, "’");
/** In a few words what there is to bring. */
const asks = ({ task: t, cargo: c }: Way): string => t.type === "clock" ? T[t.what] + ", " + (t.what === "ice" ? T.melts : T.spoils) : t.type === "glass" ? T.glass + ", " + T.fragile : t.type === "carry" ? T[c.what] + ", " + T[c.kind] : T[t.type === "rope" ? t.what : t.type];
const km = (m: number): string => (m / 1000).toFixed(1) + " " + T.km;

/** The small wave that leads to the next tile (inside/trail.ts). */
export const WAVE = `<svg class="wavelet" viewBox="0 0 24 14" role="img" aria-label="${T.tileHere}"><path d="M1 12C6 12 7 2 13 2c4 0 6 3 5 6-1 2-4 2-4 0 0-1 1-2 2-1M13 12h10"/></svg>`;
export function createHavenUi(root: HTMLElement): TradeUi {
  const box = document.createElement("div");
  box.className = "choice"; box.hidden = true;
  root.append(box);
  let at = 1, buttons: HTMLButtonElement[] = [], open = false, onMark: (i: number) => void = () => {};

  const mark = (i: number): void => { at = Math.max(0, Math.min(buttons.length - 1, i)); buttons.forEach((b, k) => b.classList.toggle("marked", k === at)); onMark(at); };
  function show<X>(head: string, picture: string, list: X[], tag: (x: X) => string, pick: (x: X) => void, on = 1): void {
    box.innerHTML = `<h2>${text(head)}</h2>${picture}<div class="tags" style="--n:${list.length}">${list.map((x) => `<button type="button" class="offer">${tag(x)}</button>`).join("")}</div>`;
    buttons = [...box.querySelectorAll<HTMLButtonElement>(".offer")];
    // A finger that was still beating the wings must not choose by accident.
    const since = performance.now();
    buttons.forEach((b, i) => {
      b.addEventListener("click", () => { if (!open || performance.now() - since < 350) return; open = false; mark(i); b.classList.add("taken"); setTimeout(() => pick(list[i]), 260); });
      b.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") mark(i); });
    });
    box.hidden = false; open = true; root.classList.add("choosing");
    mark(Math.min(on, list.length - 1));
    requestAnimationFrame(() => box.classList.add("on"));
  }

  const ui: TradeUi = {
    leads: () => false,
    get open() { return open; },
    gains(place, list, pick, craft, won) {
      box.className = "choice";
      onMark = () => {};
      show(T.chooseGain + " " + craft, `<p class="where">${text(place)}</p>${won ? `<p class="won">${sign(won)}<span><b>${T[`${won}Name`]}</b><i>${T[`${won}Text`]}</i></span></p>` : ""}`, list, (c) => {
        const id = c.type === "repair" ? "repair" : c.id;
        return `${sign(id)}<span><b>${T[(id + "Name") as "oilName"]}</b><i>${T[(id + "Text") as "oilText"]}</i></span>`;
      }, pick);
    },
    ways(x, z, storm, list, pick, on) {
      box.className = list.length > 3 ? "choice map four" : "choice map";
      // The storm comes from below, so up is away from it.
      const s = Math.sin(storm), c = Math.cos(storm), side = (w: Way): number => (w.to.x - x) * c + (w.to.z - z) * s, ahead = (w: Way): number => (w.to.x - x) * s - (w.to.z - z) * c;
      // As large as the plate allows, the same scale in both directions; where one stands moves to make room.
      const lo = Math.min(0, ...list.map(side)), hi = Math.max(0, ...list.map(side)), top = Math.max(4000, ...list.map(ahead)), low = Math.min(0, ...list.map(ahead)), size = Math.min(92 / (top - low), 210 / Math.max(1, hi - lo)), base = 112 + low * size, mid = 150 - (lo + hi) / 2 * size;
      const spot = (w: Way): [number, number] => [mid + side(w) * size, base - ahead(w) * size];
      let lines = "", marks = "";
      list.forEach((w, i) => {
        // (Two ways to the same haven go round it on different sides.)
        const [px, py] = spot(w), twin = list.findIndex((o) => o.to === w.to), bend = (px - mid) * 0.12, far = Math.hypot(px - mid, py - base) || 1, out = twin < i ? (px < mid ? 22 : -22) : 0, ox = -(py - base) / far * -out, oy = (px - mid) / far * -out;
        lines += `<path class="route r${i}" d="M${mid.toFixed(1)} ${base.toFixed(1)}Q${((mid + px) / 2 + bend + ox).toFixed(1)} ${((base + py) / 2 + oy).toFixed(1)} ${px.toFixed(1)} ${py.toFixed(1)}"/>`;
        // Rock on the way: small teeth beside the line.
        const teeth = Math.round(w.rock * 6);
        for (let k = 0; k < teeth; k++) { const q = (k + 1.4) / (teeth + 1.6), tx = mid + (px - mid) * q + (k % 2 ? 10 : -10), ty = base + (py - base) * q; lines += `<path class="tooth" d="M${(tx - 4).toFixed(1)} ${(ty + 3).toFixed(1)}l4-9 4 9z"/>`; }
        const left = px > 205; if (twin < i) return;
        marks += `<g class="town ${list.map((o, k) => o.to === w.to ? "t" + k : "").join(" ")}"><circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="4.5"/><text x="${(px + (left ? -9 : 9)).toFixed(1)}" y="${(py + 4).toFixed(1)}" text-anchor="${left ? "end" : "start"}">${text(w.to.name)}</text>${w.to.land ? `<svg class="land" x="${(px + (left ? 7 : -23)).toFixed(1)}" y="${(py - 8).toFixed(1)}" width="16" height="16" viewBox="0 0 32 32"><path d="${LAND_SIGNS[w.to.land]}"/></svg>` : ""}</g>`;
      });
      const dunes = Array.from({ length: 9 }, (_, i) => `<path class="dune" d="M${-10 + i * 3} ${12 + i * 12}q40 ${-9 + (i % 3) * 3} 82 0t84 ${i % 2 ? 3 : -3}t90 0t80 2"/>`).join("");
      const hatch = Array.from({ length: 34 }, (_, i) => `<path d="M${i * 10 - 20} 150l16-26"/>`).join("");
      const picture = `<svg class="chart" viewBox="0 0 300 140" aria-hidden="true">${dunes}<g class="front">${hatch}<path d="M0 126q20-8 40 0t40 0 40 0 40 0 40 0 40 0 40 0 40 0"/></g>${lines}<path class="here" d="M${(mid - 9).toFixed(1)} ${(base - 2).toFixed(1)}c4-5 7-4 9 0 2-4 5-5 9 0"/>${marks}</svg>`;
      onMark = (i) => { box.querySelectorAll(".route, .town").forEach((e) => e.classList.toggle("lit", e.classList.contains("r" + i) || e.classList.contains("t" + i))); };
      show(T.chooseWay, picture, list, (w) => `<span class="top">${sign(w.great ?? signOf(w.task, w.cargo.what))}${w.dark ? MOON : ""}${w.great ? "" : claws(w.danger + 1, T[`danger${w.danger}`])}</span><span><b>${text(w.to.name)}${ui.leads?.(w.to) ? WAVE : ""}</b><i>${km(w.far)}, ${w.to.land ? T[(w.to.land + "Way") as "saltWay"] : w.rock < 0.12 ? T.openSand : w.rock < 0.4 ? T.someRock : T.muchRock}</i><i>${w.great ? `<em>${C[w.great]}</em>` : asks(w)}</i><b class="pays">${n(w.pays)}</b></span>`, pick, on);
    },
    trades(g, list, pick) {
      box.className = "choice trades"; onMark = () => {};
      show(T.tradeFor, `<p class="where">${text(T.youGive.replace("*", g.what === "crate" ? T.foundCrate : T[g.cargo.what]))}</p>`, list, (o) => o.type === "load" ? `${sign(o.cargo.what)}<span><b>${T[o.cargo.what]}</b><i>${T[o.cargo.kind]}, ${n(g.what === "crate" ? g.worth : g.cargo.worth)} → ${n(o.cargo.worth)}</i></span>` : `${sign(o.type === "ware" ? o.id : "repair")}<span><b>${o.type === "ware" ? T[`${o.id}Name`] : T.repairName}</b><i>${o.type === "ware" ? T[`${o.id}Text`] : T.repairText}</i></span>`, pick);
    },
    steer(by) { if (!open) return; if (by) mark(at + by); else buttons[at]?.click(); },
    hide() { open = false; box.classList.remove("on"); box.hidden = true; root.classList.remove("choosing"); },
  };
  return ui;
}
