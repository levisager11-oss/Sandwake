// Small choices on the title, in one row under the plate: the light and the storm of a free flight, the sails of an aircraft.
export interface Choice {
  text: string;
  /** Shown as a small round of cloth in these colours instead of words; `text` is then what it is called. */
  cloth?: readonly string[];
  here?: boolean; locked?: boolean;
  pick(): void;
}
export interface Choices { show(list: readonly Choice[]): void }

export function createChoices(title: HTMLElement): Choices {
  const row = document.createElement("div");
  row.className = "choices"; title.append(row);
  return {
    show(list) {
      row.hidden = !list.length;
      row.replaceChildren(...list.map((c) => {
        const b = document.createElement("button"); b.type = "button";
        if (c.cloth) { const i = document.createElement("i"); i.style.background = `linear-gradient(115deg, ${c.cloth.map((k, n) => `${k} ${n / c.cloth!.length * 100}% ${(n + 1) / c.cloth!.length * 100}%`).join(", ")})`; b.append(i); b.className = "cloth"; b.setAttribute("aria-label", c.text); b.title = c.text; } else b.textContent = c.text;
        b.classList.toggle("here", !!c.here); b.classList.toggle("locked", !!c.locked);
        b.addEventListener("click", () => { b.blur(); c.pick(); });
        return b;
      }));
    },
  };
}
