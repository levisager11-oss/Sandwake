// Everything drawn over the picture: the title, a few thin marks while flying, short hints the
// first time, and the tuning sheet of the test builds.
import { PIECES } from "../inside/tiles";
import { BUILT, type Kind } from "../inside/trail";
import { store } from "../store";
import "@fontsource/federo/latin-400.css";
import "@fontsource/b612/latin-400.css";
import "./style.css";
import type { Tuning } from "../flight/spec";
import type { Flight } from "../flight/flight";
import type { Input } from "../input";
import { PULL, REACH } from "../input/stick";
import { createChooser, type Chooser } from "./chooser";
import { fresh, type Settings } from "./settings";
import { createChoices, type Choices } from "./choices";
import { createMenu, type Menu } from "./menu";
import { createWays, type Ways } from "./ways";
import { T } from "./texts";

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, text = ""): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  e.className = cls;
  if (text) e.textContent = text;
  return e;
}

export interface Ui {
  /** Called once the player wants to fly. */
  onStart: () => void;
  /** Where the mouse points in the world and where one is flying, as the picture shows it (-1 to 1 from the middle, y up); null: nowhere, or behind one. */
  points(aim: { x: number; y: number } | null, way: { x: number; y: number } | null): void;
  /** Something on the tuning sheet changed. */
  onChange: () => void;
  /** The tuning sheet is about to show what is set. */
  onOpen: () => void;
  /** Asked to measure the device. `say` shows how far it is. Resolves to what came out. */
  onMeasure: (say: (text: string) => void, /** Only what is new. */ brief: boolean) => Promise<string>;
  /** Only in builds for testing: at once onto the table of a haven one can go into. */
  onGuest(kind: Kind | "sea"): void;
  /** The player has chosen a level of quality (-1: the game may choose). */
  onQuality: (level: number) => void;
  /** Shows which level the picture is drawn at now. */
  level(now: number, softer?: boolean): void;
  readonly sheetOpen: boolean;
  /** The aircraft or the lesson on the title, and the ways into the desert. */
  readonly chooser: Chooser;
  readonly ways: Ways;
  readonly menu: Menu;
  readonly choices: Choices;
  /** How much of what a lesson asks for is done, 0 to 1; null: no lesson. */
  got(share: number | null): void;
  start(): void;
  /** One looks on through somebody's eyes: no hints how to fly. */
  looks: boolean;
  /** Whether the button of the title does anything just now. */
  ready(on: boolean): void;
  /** Back to the title. */
  title(): void;
  /** The journey is over: a button leads back to the title. */
  over(on: boolean, says?: string, school?: boolean): void;
  onTitle: () => void;
  /** Beside it, for whoever has never landed: the way to the flying school. */
  onSchool: () => void;
  /** A quiet plate for a while: something has been earned. */
  tell(head: string, line: string): void;
  /** `advice`: a short line for this moment, shown once the first hints are done. */
  frame(f: Flight, input: Input, dt: number, info: string, advice?: string): void;
  /** Covers the picture in the colour of sand, 0 to 1. */
  veil(v: number): void;
  readonly covered: number;
  /** Dark marks on the bright desert by day, bone-white ones at night. */
  ink(day: boolean): void;
  /** Over a mirror nobody can tell how high one is, no instrument either. */
  blind: boolean;
  /** One sits in the cabin: what can be read there is not written over the picture as well. `lid`: how far the eyes are shut in between. */
  within(on: boolean, lid: number): void;
  /** The button that leads into the cabin and out again is there. */
  views(on: boolean): void;
  onView: () => void;
  /** The browser took the picture away, or gave it back. */
  lost(on: boolean): void;
}

/** One wing of the strain mark: its leading edge from the shoulder to the tip. */
const WING = "M4 15 C 18 5, 34 2, 50 5 C 66 8, 84 9, 104 16";

/** Only builds for testing can be tuned and looked into. */
export const TESTING = import.meta.env.MODE !== "release";

export function createUi(root: HTMLElement, s: Settings): Ui {
  // --- Title -----------------------------------------------------------------------------------
  const title = el("div", "title");
  // The name, with the line of a dune drawn through it by the wind.
  title.innerHTML = `<svg class="name" viewBox="0 0 640 132" role="img" aria-label="Sandwake"><defs>
    <clipPath id="over"><path d="M0 -20H640V80C560 74 470 44 384 44C300 58 190 86 0 88Z"/></clipPath>
    <clipPath id="under"><path d="M0 91.5C190 89.5 300 62 384 48C470 48 560 78 640 84V160H0Z"/></clipPath></defs>
    <g clip-path="url(#over)"><text x="320" y="104" text-anchor="middle">SANDWAKE</text></g>
    <g clip-path="url(#under)"><text x="324" y="104" text-anchor="middle">SANDWAKE</text></g></svg>`;
  const go = el("button", "go", T.start);
  const how = el("p", "how");
  const turn = el("p", "turn", T.turn);
  const chooser = createChooser(title, go), ways = createWays(title);
  title.append(chooser.plate);
  const choices = createChoices(title);
  title.append(how, turn);

  // --- Marks -----------------------------------------------------------------------------------
  const marks = el("div", "marks");
  marks.innerHTML = `<span class="num speed"><b></b><i>${T.kmh}</i></span>
    <svg class="wings" viewBox="-108 0 216 22" aria-hidden="true">
      <g><path class="bed" d="${WING}"/><path class="fresh" pathLength="100" d="${WING}"/></g>
      <g transform="scale(-1 1)"><path class="bed" d="${WING}"/><path class="fresh" pathLength="100" d="${WING}"/></g>
    </svg><span class="num high"><b></b><i>${T.m}</i></span>`;
  const speed = marks.querySelector<HTMLElement>(".speed b")!, high = marks.querySelector<HTMLElement>(".high b")!;
  const freshLines = [...marks.querySelectorAll<SVGPathElement>(".fresh")];
  const hint = el("p", "hint"), got = el("i", "got");

  const stick = el("div", "stick"), knob = el("i", "knob"); stick.append(knob);
  const pull = el("div", "pull"); pull.innerHTML = `<svg viewBox="-30 -30 60 90"><circle r="27"/><path d="M-9 38 L0 47 L9 38"/></svg>`;
  const aim = el("div", "aim"), nose = el("div", "nose"); let pointed = false;

  // --- Corner and sheet ------------------------------------------------------------------------
  const corner = el("div", "corner");
  const tuneBtn = el("button", "tag", T.tune), hangar = el("button", "tag hangar", T.hangar), schooling = el("button", "tag hangar", T.toSchool);
  if (TESTING) corner.append(tuneBtn);
  corner.append(hangar, schooling); hangar.hidden = schooling.hidden = true;
  const news = el("div", "news"), newsHead = el("b", ""), newsLine = el("span", ""); news.append(newsHead, newsLine); news.setAttribute("role", "status");
  const sheet = el("form", "sheet"); sheet.hidden = true;
  const view = el("button", "view"), lid = el("div", "lid");
  view.innerHTML = `<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M4 22 C5 12 10 7 16 7 C22 7 27 12 28 22 Z M16 7 V22 M9.4 10.4 L11 22 M22.6 10.4 L21 22"/></svg>`;
  view.setAttribute("aria-label", T.view); view.setAttribute("aria-pressed", "false"); view.hidden = true;
  view.addEventListener("click", () => { view.blur(); ui.onView(); });
  const veil = el("div", "veil"), note = el("p", "note"); note.hidden = true;
  root.append(lid, aim, nose, stick, pull, marks, hint, got, title, corner, view, sheet, veil, note, news);

  const menu = createMenu(root, s, { change: () => ui.onChange(), quality: (l) => ui.onQuality(l) });
  let started = false, open = false, inked = false, within = false, shut = 0, shownGot = -1, covered = 0, telling: ReturnType<typeof setTimeout> | undefined;
  const news0: [string, string][] = [];
  function nextNews(): void {
    const now = news0.shift();
    if (!now) { telling = undefined; return; }
    [newsHead.textContent, newsLine.textContent] = now; news.classList.add("on");
    telling = setTimeout(() => { news.classList.remove("on"); telling = setTimeout(nextNews, 1100); }, news0.length ? 4200 : 6500);
  }
  const ui: Ui = {
    looks: false,
    ready(on) { go.classList.toggle("waits", !on); },
    blind: false,
    points(to, at) {
      if (pointed !== !!to) { pointed = !!to; aim.classList.toggle("far", pointed); } if (!to) { nose.classList.remove("on"); return; }
      const w = root.clientWidth / 2, h = root.clientHeight / 2, put = (e: HTMLElement, q: { x: number; y: number }): void => { e.style.transform = `translate(${(w + Math.max(-0.97, Math.min(0.97, q.x)) * w).toFixed(1)}px, ${(h - Math.max(-0.95, Math.min(0.95, q.y)) * h).toFixed(1)}px)`; };
      put(aim, to); aim.classList.add("on"); nose.classList.toggle("on", !!at); if (at) put(nose, at);
    },
    onStart: () => {}, onChange: () => {}, onOpen: () => {}, onMeasure: async () => "", onGuest: () => {}, onQuality: () => {},
    level(now, softer) { menu.level(now, softer); },
    get sheetOpen() { return open; },
    chooser, ways, choices, menu, onTitle: () => {}, onSchool: () => {},
    got(share) { const v = share === null ? -1 : Math.round(share * 60) / 60; if (v === shownGot) return; got.classList.toggle("on", v >= 0); if (v >= 0) got.style.transform = `translateX(-50%) scaleX(${v})`; shownGot = v; },
    start() { started = true; chooser.on = false; title.classList.add("gone"); marks.classList.add("on"); root.classList.add("aloft"); go.blur(); ui.over(false); },
    title() { started = false; chooser.on = true; title.classList.remove("gone"); marks.classList.remove("on"); hint.classList.remove("on"); hint.dataset.line = ""; root.classList.remove("aloft"); ui.over(false); },
    over(on, says = T.hangar, school = false) { if (schooling.hidden === school) schooling.hidden = !school; if (hangar.textContent !== says) hangar.textContent = says; if (hangar.hidden === on) { hangar.hidden = !on; const done = says === T.hangar; root.classList.toggle("ended", on && done); root.classList.toggle("away", on && !done); } },
    // (Several at once wait for one another, and then each stays a little less long.)
    tell(head, line) { news0.push([head, line]); if (!telling) nextNews(); },
    veil(v) { covered = v; veil.style.opacity = String(v); }, get covered() { return covered; },
    ink(day) { if (day !== inked) { inked = day; root.classList.toggle("day", day); } },
    onView: () => {},
    views(on) { if (view.hidden === on) view.hidden = !on; },
    within(on, much) { if (on !== within) { within = on; root.classList.toggle("within", on); view.setAttribute("aria-pressed", String(on)); } if (much !== shut) lid.style.opacity = String(shut = much); },
    lost(on) { note.textContent = T.lost; note.hidden = !on; veil.style.opacity = on ? "1" : "0"; },
    frame,
  };
  note.addEventListener("click", () => location.reload());
  chooser.onTap = () => ui.onStart();
  hangar.addEventListener("click", () => { hangar.blur(); ui.onTitle(); });
  schooling.addEventListener("click", () => { schooling.blur(); ui.onSchool(); });

  const setters: (() => void)[] = [];
  const slider = (label: string, lo: number, hi: number, step: number, get: () => number, set: (v: number) => void, show: (v: number) => string): void => {
    const row = el("label", "row"), out = el("output", ""), r = el("input", "");
    r.type = "range"; r.min = String(lo); r.max = String(hi); r.step = String(step);
    const put = (): void => { r.value = String(get()); out.textContent = show(get()); r.style.setProperty("--at", String((get() - lo) / (hi - lo))); };
    r.addEventListener("input", () => { set(Number(r.value)); put(); ui.onChange(); });
    row.append(el("span", "", label), r, out); sheet.append(row); setters.push(put); put();
  };
  const percent = (v: number): string => Math.round(v * 100) + " %";
  const tuning = (label: string, k: keyof Tuning, lo: number, hi: number): void => slider(label, lo, hi, 0.05, () => s.tuning[k], (v) => { s.tuning[k] = v; }, percent);
  tuning(T.weight, "weight", 0.5, 1.8); tuning(T.power, "power", 0.6, 1.6); tuning(T.turning, "turning", 0.6, 1.5);
  tuning(T.strain, "strain", 0, 2); tuning(T.assist, "assist", 0, 1);
  slider(T.distance, 0.7, 1.6, 0.05, () => s.distance, (v) => { s.distance = v; }, percent);
  slider(T.hour, 0, 23.9, 0.1, () => s.hour, (v) => { s.hour = v; }, (v) => Math.floor(v) + ":" + String(Math.round((v % 1) * 60) % 60).padStart(2, "0"));
  const check = (label: string, k: "invert" | "calm" | "raiders"): void => {
    const row = el("label", "row tick"), c = el("input", ""); c.type = "checkbox";
    const put = (): void => { c.checked = s[k]; };
    c.addEventListener("change", () => { s[k] = c.checked; ui.onChange(); });
    row.append(c, el("span", "", label)); sheet.append(row); setters.push(put); put();
  };
  check(T.invert, "invert"); check(T.calm, "calm"); if (TESTING) check(T.raidersTest, "raiders");
  const info = el("p", "info"), foot = el("div", "foot");
  const reset = el("button", "tag", T.reset), copy = el("button", "tag", T.copy), close = el("button", "tag strong", T.close);
  for (const b of [reset, copy, close]) b.type = "button";
  foot.append(reset, copy, close); sheet.append(info, foot);
  // Only in builds for testing: the device measures itself, a few minutes long, and the numbers go into the page's own
  // store, where whoever builds the game can read them. Nothing else is written there.
  let measured = "";
  if (TESTING) {
    const gauge = el("button", "tag gauger", T.measure), news = el("button", "tag gauger", T.measureNew), board = el("div", "gauge"), line = el("p", ""), more = el("p", "small"), again = el("button", "tag strong", T.copy);
    again.hidden = true; board.append(line, more, again); corner.append(gauge, news);
    const guest = el("button", "tag guest", T.toHaven), all = el("div", "kinds"); all.hidden = true; corner.append(guest, all); guest.addEventListener("click", () => { guest.blur(); all.hidden = !all.hidden; });
    // (One of every kind that has an inside, and the stair to the last sea, without the six tiles.)
    for (const kind of [...BUILT, "sea"] as const) { const b = el("button", "tag", T.kinds.split("|")[kind === "sea" ? 6 : (Object.keys(PIECES) as Kind[]).indexOf(kind)]); all.append(b); b.addEventListener("click", () => { b.blur(); all.hidden = true; show(false); ui.onGuest(kind); }); }
    for (const [button, brief] of [[gauge, false], [news, true]] as const) button.addEventListener("click", () => {
      root.append(board); root.classList.add("gauging"); more.textContent = T.gaugeRest;
      // A phone that is not touched goes dark: it may be asked not to.
      const awake = (navigator as Navigator & { wakeLock?: { request(type: "screen"): Promise<{ release(): Promise<void> }> } }).wakeLock?.request("screen").catch(() => null);
      const kept = store();
      void ui.onMeasure((text) => { line.textContent = T.gauging + " " + text; }, brief).then(async (text) => {
        measured = text;
        line.textContent = T.gaugeSending; more.textContent = "";
        const db = await Promise.race([kept, new Promise<null>((r) => setTimeout(() => r(null), 20000))]);
        await db?.doc("measures/" + Date.now()).set({ at: new Date().toISOString(), screen: innerWidth + "x" + innerHeight + "@" + devicePixelRatio, build: String(import.meta.env.VITE_BUILD ?? ""), measured: (brief ? "only what is new\n" : "") + text });
        line.textContent = db ? T.gaugeDone : T.gaugeCopy; again.hidden = !!db;
      }).catch((e: unknown) => { line.textContent = T.gaugeCopy + " (" + String(e).slice(0, 80) + ")"; again.hidden = false; }).finally(() => { void awake?.then((lock) => lock?.release()); });
    });
    again.addEventListener("click", () => { void navigator.clipboard?.writeText(measured).then(() => { again.textContent = T.copied; }, () => { more.textContent = measured; }); });
  }
  sheet.addEventListener("submit", (e) => e.preventDefault());
  const show = (v: boolean): void => { open = v; chooser.on = !v && !started; sheet.hidden = !v; root.classList.toggle("sheeted", v); if (v) { ui.onOpen(); for (const p of setters) p(); } else { measured = ""; sheet.classList.remove("bare"); } };
  tuneBtn.addEventListener("click", () => { show(!open); tuneBtn.blur(); });
  close.addEventListener("click", () => show(false));
  reset.addEventListener("click", () => { const n = fresh(); Object.assign(s.tuning, n.tuning); s.distance = n.distance; s.hour = n.hour; for (const p of setters) p(); ui.onChange(); });
  let last = "";
  copy.addEventListener("click", () => {
    const text = "Sandwake: " + JSON.stringify({ ...s.tuning, distance: s.distance, hour: s.hour, invert: s.invert, calm: s.calm, sees: last, measured, screen: innerWidth + "x" + innerHeight + "@" + devicePixelRatio });
    const done = (): void => { copy.textContent = T.copied; setTimeout(() => { copy.textContent = T.copy; }, 1400); };
    // Inside a frame the clipboard may be closed: then the text is shown, ready to be copied by hand.
    navigator.clipboard?.writeText(text).then(done, () => { info.textContent = text; }) ?? (info.textContent = text);
  });

  // --- Each picture ----------------------------------------------------------------------------
  let lesson = s.learned ? 4 : 0, held = 0, shownSource = "", shownSpeed = -1, shownHigh = -1, shownLeft = -1, counted = 0, tick = 0, burning = false, stood = 0;
  function frame(f: Flight, input: Input, dt: number, text: string, advice = ""): void {
    if (input.source !== shownSource) {
      shownSource = input.source;
      root.dataset.source = shownSource;
      how.textContent = shownSource === "touch" ? T.steerTouch + ". " + T.wingTouch : shownSource === "keys" ? T.wingKeys : T.wingMouse;
    }
    if (open) { last = text; tick += dt; if (tick > 0.4) { tick = 0; info.textContent = measured || text; } }
    if (!started) { chooser.frame(); return; }
    if (!hangar.hidden) chooser.frame(ui.onTitle);

    // (Eight times a second: faster nobody reads, and each change is painted anew.)
    if ((counted -= dt) <= 0) {
      counted = 0.125;
      const kmh = Math.round(f.speed * 3.6), m = Math.round(f.above), left = Math.round(Math.max(0, 1 - f.strain) * 100);
      if (kmh !== shownSpeed) speed.textContent = String(shownSpeed = kmh);
      const says = ui.blind ? -1 : m;
      if (says !== shownHigh) { shownHigh = says; high.textContent = says < 0 ? "\u2013" : String(says); }
      if (left !== shownLeft) { shownLeft = left; for (const p of freshLines) p.style.strokeDasharray = left + " 200"; }
    }
    const hot = f.seized || f.strain > 0.72;
    if (hot !== burning) { burning = hot; marks.classList.toggle("hot", hot); }
    marks.classList.toggle("seized", f.seized);

    // One short line at a time, and only until it has been done once.
    const c = input.controls;
    const doing = ui.looks || input.walking ? false : lesson === 0 ? c.beat > 0 : lesson === 1 ? !c.beat && !c.fold : lesson === 2 ? c.fold > 0 : lesson === 3 ? !c.fold : false;
    held = doing ? held + dt : lesson === 1 ? held : 0;
    if (lesson < 4 && held > [1.3, 1.6, 1.1, 1.5][lesson]) { lesson++; held = stood = 0; if (lesson === 4) { s.learned = true; ui.onChange(); } }
    // (Whoever has read it and does not do it need not have it before their eyes all the way: it goes, and comes again after a minute.)
    const own = lesson < 4 && !advice && !input.walking && !ui.looks; if (own) stood += dt;
    const line = f.seized ? T.seized : !own ? advice : stood % 60 > 12 ? "" : [T.hintBeat, T.hintGlide, shownSource === "touch" ? T.hintFoldTouch : T.hintFold, T.hintOpen][lesson];
    if (hint.dataset.line !== line) { hint.dataset.line = line; hint.classList.toggle("on", !!line); if (line) hint.textContent = line; }

    const a = input.stick, w = input.walking ? null : input.touch.wing;
    stick.classList.toggle("on", !!a);
    if (a) {
      stick.style.transform = `translate(${a.x0}px, ${a.y0}px)`;
      const dx = a.x - a.x0, dy = a.y - a.y0, k = Math.min(1, REACH / Math.max(1, Math.hypot(dx, dy)));
      knob.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
    }
    pull.classList.toggle("on", !!w);
    if (w) { pull.style.transform = `translate(${w.x0}px, ${w.y0 + Math.min(PULL * 1.4, Math.max(0, w.y - w.y0))}px)`; pull.classList.toggle("folded", c.fold > 0); }
    const mouse = input.source === "mouse" && input.pointer.on && !open && !input.walking;
    if (!pointed) aim.classList.toggle("on", mouse);
    if (mouse && !pointed) { const h = Math.min(root.clientWidth, root.clientHeight) * 0.42; aim.style.transform = `translate(${root.clientWidth / 2 + input.pointer.x * h}px, ${root.clientHeight / 2 - input.pointer.y * h}px)`; }
  }
  return ui;
}
