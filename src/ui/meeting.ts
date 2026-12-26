// Where a group comes together, on the title: its code, a way to send it, the field for a friend's, and who is there.
import { called, COLOURS } from "./crew";
import { C } from "./crew-texts";

export interface Meeting {
  /** Null: not shown. `note`: something that went wrong, or what is going on. */
  show(what: { code: string; people: readonly { name: string; seat: number; me: boolean }[]; note: string } | null): void;
  onJoin: (code: string) => void; onCopy: () => Promise<boolean>;
}
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, text = ""): HTMLElementTagNameMap[K] => { const e = document.createElement(tag); e.className = cls; if (text) e.textContent = text; return e; };

export function createMeeting(title: HTMLElement): Meeting {
  const box = el("div", "meet"), head = el("p", "", C.code), code = el("b", "code"), copy = el("button", "copy"), form = el("form", ""), field = el("input", ""), join = el("button", "tag", C.join), who = el("p", "folk"), note = el("p", "note");
  copy.innerHTML = `<svg viewBox="-13 -13 26 26" aria-hidden="true"><path d="M-9 -3V-10H4M-5 -6H9V10H-5Z"/></svg><span></span>`; copy.setAttribute("aria-label", C.copy); const said = copy.querySelector("span")!;
  box.hidden = true; copy.type = "button"; join.type = "submit"; field.maxLength = 8; field.placeholder = C.short; field.autocapitalize = "characters"; field.autocomplete = "off"; field.spellcheck = false; field.setAttribute("aria-label", C.theirs);
  form.append(field, join); box.append(head, code, copy, form, who, note); title.append(box);
  // (A tap in here is no tap on the title, and typing does not fly.)
  for (const what of ["click", "pointerdown", "pointerup", "touchstart", "touchend", "keydown", "keyup"] as const) box.addEventListener(what, (e) => e.stopPropagation());
  let shown = "-";
  const m: Meeting = {
    onJoin: () => {}, onCopy: async () => false,
    show(what) {
      const key = what ? JSON.stringify(what) : ""; if (key === shown) return; shown = key;
      box.hidden = !what; if (!what) return;
      code.textContent = what.code; note.textContent = what.note; note.hidden = !what.note;
      const others = what.people.filter((p) => !p.me);
      who.replaceChildren(...(others.length ? others.map((p) => { const s = el("span", "", called(p.name, p.seat)), dot = el("i", ""); dot.style.background = COLOURS[p.seat] ?? "#fff"; s.prepend(dot); return s; }) : [document.createTextNode(C.nobody)]));
    },
  };
  copy.addEventListener("click", () => { copy.blur(); void m.onCopy().then((done) => { if (!done) return; said.textContent = C.copied; setTimeout(() => { said.textContent = ""; }, 1800); }); });
  form.addEventListener("submit", (e) => { e.preventDefault(); const typed = field.value.toUpperCase().replace(/[^A-Z0-9]/g, ""); if (typed.length < 4) return; field.blur(); field.value = ""; m.onJoin(typed); });
  return m;
}
