// Small choices on the title, in one row under the plate: the light and the storm of a free flight, the sails of an aircraft.
import type { Craft } from "../flight/spec";
import type { SailId } from "../render/craft/sails";

export interface Choice {
  text: string;
  /** Shown as a small round of cloth in these colours instead of words; `text` is then what it is called. */
  cloth?: readonly string[];
  here?: boolean; locked?: boolean;
  /** Of a cloth: what one has done for it. */
  says?: string;
  pick(): void;
}
/** The sails as rounds of cloth: what one sees of each from afar. */
export const CLOTH: Record<Craft | SailId, readonly string[]> = {
  heron: ["#e2d8c2", "#8d5f49"], swift: ["#524d47", "#a57c3e"], lammer: ["#d6c9aa", "#5b6f7e"], shrike: ["#aaa59b", "#7a4830"], fulmar: ["#dedbd0", "#7d868c"], kestrel: ["#a35c3b", "#4d5560"],
  "heron-storm": ["#7c4a2b", "#e0cfae", "#4b2c1c"], "heron-moons": ["#2f3a55", "#e6decb"], "heron-feather": ["#a5503c", "#ecdfc8", "#3a2420"],
  "swift-flock": ["#d9ab98", "#33334e"], "swift-moth": ["#e0cda4", "#8a5a32", "#33302a"], "swift-courier": ["#ece4d4", "#2b2a30", "#c98a2e"],
  "lammer-tide": ["#8a5a36", "#d3c0a0"], "lammer-havens": ["#8c3f30", "#e2cfb4"], "lammer-dunes": ["#e6dbc4", "#6f7d8c", "#c79a5e"],
  sea: ["#0f2246", "#13294f", "#a4ead8", "#13294f", "#0f2246"],
  bones: ["#f4f0e6", "#cfc9cb", "#f4f0e6"], swallowed: ["#5a1f1a", "#9c4636", "#a9c4cc"], nights: ["#e6bd72", "#8a5a62", "#33263c"], hands: ["#b9614c", "#ece2cf", "#6f8799", "#d2ab62"], asleep: ["#a9b48a", "#f0e6cc", "#7f9264"],
  "shrike-thorn": ["#1f1b1b", "#e3dac8", "#9c3527"], "shrike-ember": ["#1d1b1b", "#c2482a"], "shrike-hawk": ["#a9784f", "#241d1a"],
};
/** From more rounds than these on they move closer together: whoever has earned everything has ten. */
const MANY = 6;
/** So long the plate steps aside once one has touched a sail (ms): one wants to see it, and it lies right before the wings. */
const LOOKS = 6500;
export interface Choices { show(list: readonly Choice[]): void }

export function createChoices(title: HTMLElement): Choices {
  const row = document.createElement("div");
  row.className = "choices"; title.append(row);
  const told = document.createElement("p"), what = document.createElement("b"), why = document.createElement("span"); told.className = "worn"; told.setAttribute("role", "status"); told.append(what, why); let since: ReturnType<typeof setTimeout> | undefined;
  /** Null: the plate is there again. */
  const looks = (c: Choice | null): void => { clearTimeout(since); title.classList.toggle("looks", !!c); if (!c) return; what.textContent = c.text; why.textContent = c.says ?? ""; since = setTimeout(() => looks(null), LOOKS); };
  // (Whoever goes on to another aircraft or another way, or opens anything, has seen enough.)
  title.addEventListener("click", (e) => { if (!e.composedPath().includes(row)) looks(null); }); // (The rounds are made anew with every touch: the one that was touched is no longer in there.)
  let whose = "";
  return {
    show(list) {
      const own = list.find((c) => c.cloth)?.cloth?.join() ?? ""; if (own !== whose) { whose = own; looks(null); }
      row.hidden = !list.length; title.classList.toggle("choosing", !row.hidden);
      const button = (c: Choice): HTMLButtonElement => {
        const b = document.createElement("button"); b.type = "button";
        if (c.cloth) { const i = document.createElement("i"); const m = c.cloth.length; // (dyed, so without a sharp edge, and with threads in it)
          i.style.background = `repeating-linear-gradient(28deg, #0000 0 1.5px, #0002 1.5px 2px), linear-gradient(115deg, ${c.cloth.map((k, n) => `${k} ${n / m * 100 + (n ? 7 : 0)}% ${(n + 1) / m * 100 - (n < m - 1 ? 7 : 0)}%`).join(", ")})`; b.append(i); b.className = "cloth"; b.setAttribute("aria-label", c.text); b.title = c.text; } else b.textContent = c.text;
        b.classList.toggle("here", !!c.here); b.classList.toggle("locked", !!c.locked);
        b.addEventListener("click", () => { b.blur(); if (c.cloth) looks(c.locked ? null : c); c.pick(); });
        return b;
      };
      // The rounds stay together and so do the words: where there is no room for all in one line, no word is left among the cloths.
      const cloths = list.filter((c) => c.cloth), words = list.filter((c) => !c.cloth);
      row.replaceChildren(...([["cloths" + (cloths.length > MANY ? " many" : ""), cloths], ["words", words]] as const).flatMap(([name, part]) => { if (!part.length) return []; const s = document.createElement("span"); s.className = name; s.append(...part.map(button)); return [s]; }), told);
    },
  };
}
