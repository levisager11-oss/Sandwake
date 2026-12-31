// Between two legs: three tags to choose one from, first for the aircraft, then for the way. A tap,
// an arrow key or the stick picks one; nobody has to read more than a few words.
import type { Choice, StrongId, Way } from "../run/journey";
import { crossesAt } from "../run/goods";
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
export const n = (v: number): string => Math.round(v).toLocaleString("en").replace(/,/g, "’");
/** In a few words what there is to bring. */
const asks = ({ task: t, cargo: c }: Way): string => t.type === "clock" ? T[t.what] + ", " + (t.what === "ice" ? T.melts : T.spoils) : t.type === "glass" ? T.glass + ", " + T.fragile : t.type === "ship" ? T.forShip.replace("*", T[c.what]) : t.type === "carry" ? T[c.what] + ", " + T[c.kind] : T[t.type === "rope" ? t.what : t.type];
const km = (m: number): string => (m / 1000).toFixed(1) + " " + T.km;

/** The small wave that leads to the next tile (inside/trail.ts). */
export const WAVE = `<svg class="wavelet" viewBox="0 0 24 14" role="img" aria-label="${T.tileHere}"><path d="M1 12C6 12 7 2 13 2c4 0 6 3 5 6-1 2-4 2-4 0 0-1 1-2 2-1M13 12h10"/></svg>`;
/** The map over the tags, scratched into a field so `wide` and so `high`. The storm comes from below, so up is away from it. */
export function chartOf(x: number, z: number, storm: number, list: readonly Way[], wide: number, high: number): string {
  const s = Math.sin(storm), c = Math.cos(storm), side = (w: Way): number => (w.to.x - x) * c + (w.to.z - z) * s, ahead = (w: Way): number => (w.to.x - x) * s - (w.to.z - z) * c;
  // As large as the plate allows; where one stands moves to make room. The same scale in both directions, only on a low plate it is drawn out a little to the sides: else the havens would stand on each other's toes.
  const low = Math.min(1, high / 140), foot = 28 * Math.max(0.6, low), lo = Math.min(0, ...list.map(side)), hi = Math.max(0, ...list.map(side)), top = Math.max(4000, ...list.map(ahead)), back = Math.min(0, ...list.map(ahead)), most = (wide - 90) / Math.max(1, hi - lo);
  const size = Math.min((high - foot - 8 - 12 * low) / (top - back), most), aside = Math.min(size * (1 + 1.6 * (1 - low)), most), base = high - foot + back * size, mid = wide / 2 - (lo + hi) / 2 * aside;
  // (What already lies there and how much it minds a name on it: left, top, right, bottom.)
  type Box = readonly [number, number, number, number]; const taken: { box: Box; minds: number; of?: Way["to"] }[] = [{ box: [mid - 10, base - 7, mid + 10, base + 3], minds: 1 }, /* (the storm) */ { box: [0, high - foot * 0.8, wide, high], minds: 0.35 }], about = (x0: number, y0: number, r: number, minds: number, of?: Way["to"]): void => { taken.push({ box: [x0 - r, y0 - r, x0 + r, y0 + r], minds, of }); };
  const towns = list.map((w) => ({ w, px: mid + side(w) * aside, py: base - ahead(w) * size, twin: list.findIndex((o) => o.to === w.to) })); let lines = "", marks = "";
  towns.forEach(({ w, px, py, twin }, i) => {
    // (Two ways to the same haven go round it on different sides.)
    const bend = (px - mid) * 0.12, far = Math.hypot(px - mid, py - base) || 1, out = twin < i ? (px < mid ? 22 : -22) : 0, qx = (mid + px) / 2 + bend + (py - base) / far * out, qy = (base + py) / 2 - (px - mid) / far * out;
    lines += `<path class="route r${i}" d="M${mid.toFixed(1)} ${base.toFixed(1)}Q${qx.toFixed(1)} ${qy.toFixed(1)} ${px.toFixed(1)} ${py.toFixed(1)}"/>`; about(px, py, 5, 1, w.to);
    for (let k = 1; k < 8; k++) { const t = k / 8, u = 1 - t; about(u * u * mid + 2 * u * t * qx + t * t * px, u * u * base + 2 * u * t * qy + t * t * py, 3, 0.6); }
    // Rock on the way: small teeth beside the line.
    const teeth = Math.round(w.rock * 6 * Math.sqrt(low));
    for (let k = 0; k < teeth; k++) { const q = (k + 1.4) / (teeth + 1.6), tx = mid + (px - mid) * q + (k % 2 ? 10 : -10), ty = base + (py - base) * q; lines += `<path class="tooth" d="M${(tx - 4).toFixed(1)} ${(ty + 3).toFixed(1)}l4-9 4 9z"/>`; about(tx, ty - 1, 4, 0.4); }
    // Where the ship crosses it that one is to bring something to.
    if (w.task.type === "ship") { const q = crossesAt(w.task.line, { x, z }, w.to), u = 1 - q, sx = u * u * mid + 2 * u * q * qx + q * q * px, sy = u * u * base + 2 * u * q * qy + q * q * py; lines += `<path class="meets r${i}" d="M${(sx - 8).toFixed(1)} ${sy.toFixed(1)}h16l-2 5h-12zM${(sx - 6).toFixed(1)} ${sy.toFixed(1)}c-1-5-3-7-6-8M${(sx + 6).toFixed(1)} ${sy.toFixed(1)}c1-5 3-7 6-8M${sx.toFixed(1)} ${sy.toFixed(1)}v-9l4 2-4 2"/>`; about(sx, sy - 2, 8, 0.8); }
  });
  for (const [i, { w: { to }, px, py, twin }] of towns.entries()) {
    if (twin < i) continue;
    // Its name beside it, on the side where there is room for it: right or left, else over or under it. The sign of its land goes on the other side.
    const long = to.name.length * 6.2, sign = to.land ? 16 : 0, middle = clamp(px, long / 2 + 3, wide - 3 - long / 2), left = px > wide * 0.68;
    const places: { x: number; y: number; anchor: string; land: number; box: Box }[] = [...[0, -6, 6].flatMap((by) => [left, !left].map((l) => ({ x: px + (l ? -9 : 9), y: py + by + 4, anchor: l ? "end" : "start", land: px + (l ? 7 : -23), box: (l ? [px - 9 - long, py + by - 7, px + 7 + sign, py + by + 7] : [px - 7 - sign, py + by - 7, px + 9 + long, py + by + 7]) as Box }))),
      ...[-9, 18].map((by) => ({ x: middle, y: py + by, anchor: "middle", land: px + 7, box: [middle - long / 2, py + by - 10, middle + long / 2, py + by + 3] as Box }))];
    const bad = ({ box: [l, t, r, b] }: { box: Box }): number => 60 * (Math.max(0, 2 - l) + Math.max(0, r - wide + 2) + Math.max(0, 1 - t) + Math.max(0, b - high)) + taken.reduce((n, { box: q, minds, of }) => of === to ? n : n + minds * Math.max(0, Math.min(r, q[2]) - Math.max(l, q[0])) * Math.max(0, Math.min(b, q[3]) - Math.max(t, q[1])), 0);
    const at = places.reduce((a, b) => bad(b) < bad(a) - 1 ? b : a); taken.push({ box: at.box, minds: 8 });
    marks += `<g class="town ${list.map((o, k) => o.to === to ? "t" + k : "").join(" ")}"><circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="4.5"/><text x="${at.x.toFixed(1)}" y="${at.y.toFixed(1)}" text-anchor="${at.anchor}">${text(to.name)}</text>${to.land ? `<svg class="land" x="${at.land.toFixed(1)}" y="${(py - 8).toFixed(1)}" width="16" height="16" viewBox="0 0 32 32"><path d="${LAND_SIGNS[to.land]}"/></svg>` : ""}</g>`;
  }
  const dunes = Array.from({ length: 9 }, (_, i) => `<path class="dune" d="M${-10 + i * 3} ${((12 + i * 12) * low).toFixed(1)}q40 ${-9 + (i % 3) * 3} 82 0t84 ${i % 2 ? 3 : -3}t90 0t80 2t84 -2t90 1"/>`).join("");
  const edge = high - foot / 2, hatch = Array.from({ length: Math.ceil(wide / 10) + 4 }, (_, i) => `<path d="M${i * 10 - 20} ${high + 10}l16-${(12 + foot / 2).toFixed(1)}"/>`).join("");
  return `${dunes}<g class="front">${hatch}<path d="M0 ${edge.toFixed(1)}q20-8 40 0${"t40 0".repeat(Math.ceil(wide / 40))}"/></g>${lines}<path class="here" d="M${(mid - 9).toFixed(1)} ${(base - 2).toFixed(1)}c4-5 7-4 9 0 2-4 5-5 9 0"/>${marks}`;
}
const clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v;

export function createHavenUi(root: HTMLElement): TradeUi {
  const box = document.createElement("div");
  box.className = "choice"; box.hidden = true;
  root.append(box);
  let at = 1, buttons: HTMLButtonElement[] = [], open = false, onMark: (i: number) => void = () => {}, draw: (() => void) | null = null;
  if (typeof ResizeObserver !== "undefined") new ResizeObserver(() => { if (open) draw?.(); }).observe(box);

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
    box.hidden = false; open = true; root.classList.add("choosing"); draw?.();
    mark(Math.min(on, list.length - 1));
    requestAnimationFrame(() => box.classList.add("on"));
  }

  const ui: TradeUi = {
    leads: () => false,
    get open() { return open; },
    gains(place, list, pick, craft, won) {
      box.className = "choice"; draw = null; onMark = () => {};
      show(T.chooseGain + " " + craft, `<p class="where">${text(place)}</p>${won ? `<p class="won">${sign(won)}<span><b>${T[`${won}Name`]}</b><i>${T[`${won}Text`]}</i></span></p>` : ""}`, list, (c) => {
        const id = c.type === "repair" ? "repair" : c.id;
        return `${sign(id)}<span><b>${T[(id + "Name") as "oilName"]}</b><i>${T[(id + "Text") as "oilText"]}</i></span>`;
      }, pick);
    },
    ways(x, z, storm, list, pick, on) {
      box.className = list.length > 3 ? "choice map four" : "choice map";
      // (It is given what room the tags leave it, and so it is drawn once that is known, and anew when one turns one's phone.)
      const picture = `<svg class="chart" aria-hidden="true"></svg>`; draw = () => { const e = box.querySelector(".chart")!, { width, height } = e.getBoundingClientRect(); if (!width || !height) return; /* (Its letters stay as large as they are, however wide it is.) */ const W = Math.max(300, Math.round(width / 1.13)), H = Math.round(W * height / width); e.setAttribute("viewBox", `0 0 ${W} ${H}`); e.innerHTML = chartOf(x, z, storm, list, W, H); onMark(at); };
      onMark = (i) => { box.querySelectorAll(".route, .town, .meets").forEach((e) => e.classList.toggle("lit", e.classList.contains("r" + i) || e.classList.contains("t" + i))); };
      show(T.chooseWay, picture, list, (w) => `<span class="top">${sign(w.great ?? signOf(w.task, w.cargo.what))}${w.dark ? MOON : ""}${w.great ? "" : claws(w.danger + 1, T[`danger${w.danger}`])}</span><span><b>${text(w.to.name)}${ui.leads?.(w.to) ? WAVE : ""}</b><i>${km(w.far)}, ${w.to.land ? T[(w.to.land + "Way") as "saltWay"] : w.rock < 0.12 ? T.openSand : w.rock < 0.4 ? T.someRock : T.muchRock}</i><i>${w.great ? `<em>${C[w.great]}</em>` : asks(w)}</i><b class="pays">${n(w.pays)}</b></span>`, pick, on);
    },
    trades(g, list, pick) {
      box.className = "choice trades"; draw = null; onMark = () => {};
      show(T.tradeFor, `<p class="where">${text(T.youGive.replace("*", g.what === "crate" ? T.foundCrate : T[g.cargo.what]))}</p>`, list, (o) => o.type === "load" ? `${sign(o.cargo.what)}<span><b>${T[o.cargo.what]}</b><i>${T[o.cargo.kind]}, ${n(g.what === "crate" ? g.worth : g.cargo.worth)} → ${n(o.cargo.worth)}</i></span>` : `${sign(o.type === "ware" ? o.id : "repair")}<span><b>${o.type === "ware" ? T[`${o.id}Name`] : T.repairName}</b><i>${o.type === "ware" ? T[`${o.id}Text`] : T.repairText}</i></span>`, pick);
    },
    steer(by) { if (!open) return; if (by) mark(at + by); else buttons[at]?.click(); },
    hide() { open = false; box.classList.remove("on"); box.hidden = true; root.classList.remove("choosing"); },
  };
  return ui;
}
