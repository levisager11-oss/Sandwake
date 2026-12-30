// What one sees of the others: their names and where they are, who has arrived in a haven and what they are for, and the plate at the end. As little as possible.
import { C } from "./crew-texts";
import { icon } from "./signals";
import { T } from "./texts";

/** Whose colour is whose: by the seat. One light, one dark, one warm, one cold. */
export const COLOURS = ["#f7d633", "#521f86", "#cc2a12", "#2a9fe6"] as const;
const WORDS = [C.yellow, C.violet, C.red, C.blue] as const;
/** What somebody is called: by their name, or by their colour. */
export const called = (name: string, seat: number): string => name || WORDS[seat] || "?";

export interface Mate { id: string; name: string; seat: number; /** Where on the screen (0 to 1), in front of the camera at all, and how far away (m). */ x: number; y: number; front: boolean; far: number; /** On foot, waiting to be fetched. */ down?: boolean; /** Not somebody, but a place somebody warns of. */ warns?: boolean; /** In another room: only a signal of theirs is seen. */ hidden?: boolean }
/** A line about somebody in the haven. `state`: a few words. */
export interface Row { name: string; seat: number; state: string; done: boolean }
export interface CrewUi {
  mates(list: readonly Mate[], dt: number): void;
  /** Somebody gives a signal: it glows where they are, or at the edge where one would have to look. */
  sign(id: string, which: number): void;
  /** Who is where, while one waits in a haven or looks on; `foot`: a line below. Null: nothing. */
  rows(list: readonly Row[] | null, foot?: string): void;
  /** The end of a journey. `again`: null if somebody else decides about it. */
  plate(what: { head: string; havens: number; points: number; best: number; log: readonly string[]; again: (() => void) | null; waits: string; leave(): void } | null): void;
}

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, text = ""): HTMLElementTagNameMap[K] => { const e = document.createElement(tag); e.className = cls; if (text) e.textContent = text; return e; };
const clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v;
const far = (m: number): string => m >= 1000 ? (m / 1000).toFixed(1) + " " + T.km : "";

export function createCrewUi(root: HTMLElement): CrewUi {
  const box = el("div", "mates"), list = el("div", "crew"), plate = el("div", "plate group"); list.hidden = plate.hidden = true;
  root.append(box, list, plate);
  interface Tag { seat: number; down: boolean; warns: boolean; under: number; sign: HTMLElement; signed: number; e: HTMLElement; name: HTMLElement; way: HTMLElement; shown: number; place: string; text: string }
  const tags = new Map<string, Tag>(); let W = 0, H = 0, sized = 0, said = "";
  return {
    mates(all, dt) {
      if (--sized <= 0) { sized = 30; W = root.clientWidth; H = root.clientHeight; }
      for (const [id, t] of tags) if (!all.some((m) => m.id === id)) { t.e.remove(); tags.delete(id); }
      for (const m of all) {
        let t = tags.get(m.id);
        if (!t) { const e = el("div", "mate"), name = el("b", ""), way = el("i", ""), sign = el("em", ""); e.append(way, sign, name); box.append(e); tags.set(m.id, t = { seat: -9, down: false, warns: false, under: 0, e, name, way, sign, signed: 0, shown: 0, place: "", text: "" }); }
        if (m.seat !== t.seat) t.e.style.setProperty("--c", COLOURS[t.seat = m.seat] ?? "#fff"); // (one gets a colour a moment after one has come)
        const inside = m.front && m.x > 0.03 && m.x < 0.97 && m.y > 0.04 && m.y < 0.95;
        // Its name when one looks at it, or when it is so far off that one would not know it; it fades by itself. Beside the picture there is only a thin mark.
        if (t.signed > 0 && (t.signed -= dt) <= 0) t.e.classList.remove("signs");
        if (!!m.down !== t.down) { t.down = !!m.down; t.e.classList.toggle("down", t.down); if (t.down) t.sign.innerHTML = icon(2); }
        if (m.warns && !t.warns) { t.warns = true; t.e.classList.add("warns"); t.sign.innerHTML = icon(1); }
        const wanted = t.signed > 0 || m.down || m.warns || !m.hidden && (!inside || m.far > 400 || Math.hypot(m.x - 0.5, (m.y - 0.45) * /* (whoever stands right before one has their name high up) */ (m.far < 12 ? 0.35 : 0.6)) < 0.16) ? 1 : 0;
        t.shown += (wanted - t.shown) * (1 - Math.exp(-(wanted ? 6 : 1.1) * dt));
        const under = inside ? Math.round(clamp(700 / m.far, 9, 46) / 4) * 4 : 0; if (under !== t.under) t.e.style.setProperty("--under", (t.under = under) + "px");
        const px = inside ? m.x * W : (m.front ? m.x > 0.5 : m.x < 0.5) ? W - 13 : 13, py = inside ? m.y * H + clamp(700 / m.far, 9, 46) : clamp(m.front ? m.y : 0.5, 0.2, 0.75) * H;
        const place = `translate3d(${Math.round(px * 2) / 2}px, ${Math.round(py * 2) / 2}px, 0)`, text = m.warns ? Math.round(m.far / 10) * 10 + " m" : inside ? [called(m.name, m.seat), far(m.far)].filter(Boolean).join(" · ") : far(m.far);
        if (place !== t.place) t.e.style.transform = t.place = place;
        if (text !== t.text) t.name.textContent = t.text = text;
        t.e.classList.toggle("aside", !inside); t.e.classList.toggle("left", px < W / 2);
        t.e.style.opacity = t.shown.toFixed(2);
      }
    },
    sign(id, which) { const t = tags.get(id); if (!t) return; t.sign.innerHTML = icon(which); t.signed = 3.6; t.e.classList.remove("signs"); void t.e.offsetWidth; t.e.classList.add("signs"); },
    rows(all, foot = "") {
      const key = all ? JSON.stringify(all) + foot : ""; if (key === said) return;
      said = key; list.hidden = !all;
      if (!all) return;
      list.replaceChildren(...all.map((r) => { const p = el("p", r.done ? "done" : ""), dot = el("i", ""); dot.style.background = COLOURS[r.seat] ?? "#fff"; p.append(dot, el("b", "", called(r.name, r.seat)), el("span", "", r.state)); return p; }), ...(foot ? [el("p", "foot", foot)] : []));
    },
    plate(what) {
      plate.hidden = !what; root.classList.toggle("plated", !!what); plate.classList.toggle("on", !!what);
      if (!what) return;
      const row = (name: string, value: string, cls = ""): HTMLElement => { const p = el("p", cls); p.append(el("span", "", name), el("b", "", value)); return p; }, n = (v: number): string => Math.round(v).toLocaleString("en").replace(/,/g, "’");
      const go = el("button", "tag strong", C.onwards), leave = el("button", "tag", C.leave), foot = el("p", "foot"); go.type = leave.type = "button";
      go.addEventListener("click", () => what.again?.()); leave.addEventListener("click", () => what.leave()); go.hidden = !what.again; foot.append(go, ...(what.again ? [] : [el("span", "", what.waits)]), leave);
      plate.replaceChildren(el("h2", "", what.head), row(C.havens, String(what.havens)), ...what.log.map((l) => el("p", "tale", l)), row(C.points, n(what.points), "sum"), row(C.best, n(what.best)), foot);
    },
  };
}
