// Every plate one has to read, with the longest names and missions there are, without the game round it: ?plate=0 and so on, or the arrow keys to look through them. tools/plates/measure.mjs opens this
// page on every size of screen and asks `faults` what cannot be read.
import { createFootUi } from "../src/ui/foot";
import { createHavenUi } from "../src/ui/haven";
import { createCrewUi } from "../src/ui/crew";
import { featLine, featName } from "../src/ui/feat-texts";
import { createFreightUi } from "../src/ui/freight";
import { createLegUi } from "../src/ui/leg";
import { createUi } from "../src/ui";
import { fresh } from "../src/ui/settings";
import { lang, T } from "../src/ui/texts";
import { C } from "../src/ui/crew-texts";
import type { Choice, Danger, GainId, StrongId, Task, Way } from "../src/run/journey";
import type { Freight } from "../src/run/freight";
import type { Run } from "../src/run/run";
import type { Offer, WareId } from "../src/run/trade";
import type { Lack } from "../src/world/havens";
import type { Land } from "../src/world/lands";

const root = document.querySelector<HTMLElement>("#ui")!, ui = createUi(root, { ...fresh(), learned: true }), leg = createLegUi(root), haven = createHavenUi(root), crew = createCrewUi(root), foot = createFootUi(root), freight = createFreightUi(root), hint = root.querySelector<HTMLElement>(".hint")!, news = root.querySelector<HTMLElement>(".news")!;
document.documentElement.lang = lang; ui.start(); root.classList.add("day"); ui.ink(true);
/** The longest first, as they are on this screen. */
const longest = <K extends string>(of: readonly K[], text: (k: K) => string): K[] => [...of].sort((a, b) => text(b).length - text(a).length);
const NAMES = ["Last Water", "Two Lamps", "Old Ketter", "Ulm Tarr"], LANDS = longest<Land>(["salt", "black", "canyon", "coast"], (l) => T[`${l}Way`]);
const places = new Map<string, Way["to"]>(), place = (name: string, x: number, z: number, land: Land | null): Way["to"] => { const key = name + land; if (!places.has(key)) places.set(key, { x, z, name, land } as Way["to"]); return places.get(key)!; };
const way = (n: number, name: string, danger: Danger, task: Task, what: Lack, more: Partial<Way> = {}, land: Land | null = LANDS[n % 4]): Way => ({
  to: place(name, [-7000, 2500, 10500, -1500][n], [-6500, -11500, -9000, -9500][n], land), far: [12400, 10900, 13800, 11700][n], rock: 0.7, cargo: { what, kind: ({ water: "heavy", glass: "fragile", medicine: "urgent" } as const)[what as "water"] ?? "light", worth: 900, state: 1 }, danger, task, pays: [1980, 12880, 16240, 11640][n], n, ...more });
const CARRY: Task = { type: "carry" }, RESCUE: Task = { type: "rescue", at: { x: 0, z: 0 }, by: "sand" }, ANIMAL: Task = { type: "animal" }, MAST: Task = { type: "rope", what: "mast" }, BELL: Task = { type: "rope", what: "bell" }, ICE: Task = { type: "clock", what: "ice", lasts: 300 }, MEDICINE: Task = { type: "clock", what: "medicine", lasts: 300 }, SHIP: Task = { type: "ship", line: { seed: 1, x: 2500, z: -1000, way: -0.4 } }, needs = longest<Lack>(["water", "oil", "cloth"], (k) => T[k])[0];
const ways = (list: Way[], waves = false) => (): void => { haven.leads = () => waves; haven.ways(0, 0, 0.2, list, () => {}); };
const run = { end: "landed", whole: 13200, least: 0, left: 0, soft: 150, early: 300, touch: 2, hull: 1, ahead: 3000, leg: 7, score: { best: 3.4, points: 12921, times: 1 } } as unknown as Run;
const words = longest(["warm0", "warm1", "warm2", "warm3", "cold0", "cold1", "cold2", "cold3", "left0", "left1", "left2", "left3", "leftBirds"] as const, (k) => T[k])[0], brought = longest(["animal", "bell", "mast", "ice", "medicine"] as const, (k) => T[k])[0];
const gains = (n: number): Choice[] => longest<GainId>(["oil", "skin", "rudder", "span", "legs", "edge", "lungs", "charm"], (g) => T[`${g}Text`]).slice(0, n).map((id) => ({ type: "gain", id })), strong = longest<StrongId>(["heart", "feet", "skin2", "quiet"], (s) => T[`${s}Text`])[0], ware = longest<WareId>(["rope", "lamp", "chart"], (w) => T[`${w}Text`])[0];

export const PLATES: { name: string; show(): void }[] = [
  { name: "three ways", show: ways([way(0, NAMES[0], 0, CARRY, "water"), way(1, NAMES[1], 1, ANIMAL, "seeds"), way(2, NAMES[2], 2, RESCUE, "letters", { dark: true })]) },
  { name: "three ways, ropes", show: ways([way(0, NAMES[3], 0, CARRY, "glass", {}, null), way(1, NAMES[2], 1, MAST, "cloth"), way(2, NAMES[0], 2, BELL, "cloth", { dark: true })], true) },
  { name: "three ways, clocks", show: ways([way(0, NAMES[3], 0, CARRY, "medicine", {}, null), way(1, NAMES[2], 1, MEDICINE, "medicine", {}, null), way(1, NAMES[2], 2, ICE, "water", { dark: true }, null)], true) },
  { name: "three ways, to the ship", show: ways([way(0, NAMES[0], 0, CARRY, "medicine"), way(1, NAMES[1], 1, SHIP, needs), way(2, NAMES[2], 2, RESCUE, "letters", { dark: true })], true) },
  { name: "four ways, to the ship", show: ways([way(0, NAMES[0], 0, CARRY, "medicine"), way(1, NAMES[1], 1, ANIMAL, "seeds"), way(2, NAMES[2], 2, SHIP, needs, { dark: true }), way(3, NAMES[3], 0, CARRY, "cloth", { great: "figure" })], true) },
  { name: "four ways", show: ways([way(0, NAMES[0], 0, CARRY, "medicine"), way(1, NAMES[1], 1, ANIMAL, "seeds"), way(2, NAMES[2], 2, RESCUE, "letters", { dark: true }), way(3, NAMES[3], 0, CARRY, "cloth", { great: "figure" })], true) },
  { name: "gain", show() { haven.gains(NAMES[0], gains(3), () => {}, "Kestrel", null); } },
  { name: "gain, strong part", show() { haven.gains(NAMES[0], gains(3), () => {}, "Kestrel", strong); } },
  { name: "trade", show() { const list: Offer[] = [{ type: "ware", id: ware }, { type: "load", cargo: { what: "glass", kind: "fragile", worth: 1520, state: 1 } }, { type: "ware", id: "rope" }]; haven.trades({ what: "crate", n: 0, worth: 980 }, list, () => {}); } },
  { name: "landed", show() { leg.result(run, 115422, { best: 118900, name: longest(["record", "dayBest"] as const, (k) => T[k]).map((k) => T[k])[0] }, { place: NAMES[0], words: T[words], what: brought, brought: 12181, found: 2140, saved: 2800 }); } },
  { name: "landed, the ship has paid", show() { leg.result(run, 115422, { best: 118900, name: T.dayBest }, { place: NAMES[0], words: T[words], what: brought, brought: 0, found: 2140, saved: 2800 }, 0, { what: needs, much: 12181 }); } },
  { name: "crashed, the ship has paid", show() { leg.result({ ...run, end: "torn", eaten: true } as Run, 115422, { best: 118900, name: T.dayBest }, undefined, 6, { what: needs, much: 12181 }); } },
  { name: "crashed", show() { leg.result({ ...run, end: "torn", eaten: true } as Run, 115422, { best: 118900, name: T.dayBest }, undefined, 6); } },
  { name: "all down", show() { crew.plate({ head: C.over, havens: 6, points: 112800, best: 118900, log: [C.rescue.replace("*", "Violet").replace("#", "Yellow"), C.lostOne.replace("*", "Yellow"), C.rescue.replace("*", "Red").replace("#", "Violet")], again: () => {}, waits: "", leave() {} }); } },
  { name: "in flight, out of the whale", show() { flies(T.whaleTook.replace("*", T[`${strong}Name`]) + ". " + T[`${strong}Text`], featName("swallowed"), T.newSails); } },
  { name: "in flight, with goods for the ship", show() { flies(longest(["shipCrosses", "shipGone"] as const, (k) => T[k]).map((k) => T[k])[0], featName("asleep"), featLine("asleep")); freight.frame({ task: SHIP, cargo: { what: needs, kind: "light", worth: 900, state: 0.7 }, mood: 0, warns: 0, kicks: 0 } as Freight); } },
  { name: "in flight, with an animal", show() { flies(T.animalFears, featName("asleep"), featLine("asleep")); freight.frame({ task: ANIMAL, cargo: { what: "seeds", kind: "light", worth: 900, state: 0.7 }, mood: 0.8, warns: 0, kicks: 0 } as Freight); } },
];
/** What there is in flight: a line that says something, and a card for what one has earned. */
function flies(line: string, head: string, more: string): void {
  hint.textContent = line; hint.classList.add("on"); [...news.children].forEach((e, k) => { e.textContent = [head, more][k]; }); news.classList.add("on");
}
let at = 0;
const clear = (): void => { hint.classList.remove("on"); news.classList.remove("on"); freight.frame(null); haven.hide(); leg.hide(); crew.plate(null); foot.button(null, false); };
/** `guests`: it is a haven one could climb out into, so the button for that has to have its place as well. */
export function show(n: number, guests = false): void { clear(); at = (n + PLATES.length) % PLATES.length; root.classList.toggle("guests", guests); if (guests) foot.button("out", false); root.classList.toggle("afoot", PLATES[at].name === "trade"); /* (One trades on foot.) */ PLATES[at].show(); }

/** In flight: what lies over something else, or leaves the screen. */
function crowded(): string[] {
  const all = [...root.querySelectorAll<HTMLElement>(".news, .hint, .num, .wings, .freight, .leash, .corner .tag, .menu-button, .way-out, .view")].filter((e) => e.getClientRects().length && getComputedStyle(e).visibility !== "hidden" && Number(getComputedStyle(e).opacity) > 0.05), out: string[] = [];
  const says = (e: HTMLElement): string => (e.textContent ?? "").trim().slice(0, 30) || "." + e.classList[0];
  all.forEach((a, i) => { const r = a.getBoundingClientRect(); if (r.left < 0 || r.right > innerWidth || r.top < 0 || r.bottom > innerHeight) out.push(`"${says(a)}" leaves the screen`); for (const b of all.slice(i + 1)) { const q = b.getBoundingClientRect(); if (!a.contains(b) && !b.contains(a) && Math.min(r.right, q.right) - Math.max(r.left, q.left) > 1 && Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top) > 1) out.push(`"${says(a)}" lies over "${says(b)}"`); } });
  return out;
}
/** What of the plate that is there cannot be read, in words; nothing: all of it can. */
export function faults(): string[] {
  const out: string[] = [], box = [...root.querySelectorAll<HTMLElement>(".choice, .plate")].find((e) => !e.hidden && e.offsetParent); if (!box) return news.classList.contains("on") ? crowded() : ["no plate"];
  const R = box.getBoundingClientRect(), says = (e: Element): string => `"${(e.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 40)}"`, px = (v: number): string => v.toFixed(0) + " px";
  const pad = getComputedStyle(root), safe = { l: parseFloat(pad.paddingLeft), r: innerWidth - parseFloat(pad.paddingRight), t: parseFloat(pad.paddingTop), b: innerHeight - parseFloat(pad.paddingBottom) };
  if (R.left < safe.l || R.right > safe.r || R.top < safe.t || R.bottom > safe.b) out.push(`the plate leaves the screen: ${[R.left, R.top, R.right, R.bottom].map(px)} of ${[safe.l, safe.t, safe.r, safe.b].map(px)}`);
  if (box.scrollHeight > box.clientHeight + 1) out.push(`one has to scroll: ${px(box.scrollHeight)} in ${px(box.clientHeight)}`);
  // Every word, line by line: inside of what it stands on, large enough, and not over another one.
  const seen: { e: Element; r: DOMRect }[] = [], walk = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) {
    const t = walk.currentNode, e = t.parentElement!; if (!t.textContent!.trim() || getComputedStyle(e).display === "none" || !e.getClientRects().length) continue;
    const q = document.createRange(); q.selectNodeContents(t); const on = e.closest(".offer, .chart, .won") ?? box, O = on.getBoundingClientRect(), svg = e.closest("svg"), scale = svg ? svg.getBoundingClientRect().width / svg.viewBox.baseVal.width : 1, size = parseFloat(getComputedStyle(e).fontSize) * scale;
    if (size < 10.4) out.push(`${says(e)} is only ${size.toFixed(1)} px high`);
    for (const r of q.getClientRects()) { if (r.left < O.left - 0.5 || r.right > O.right + 0.5 || r.top < O.top - 1 || r.bottom > O.bottom + 1 || r.top < R.top || r.bottom > R.bottom) { out.push(`${says(e)} is cut off`); break; } for (const o of seen) if (o.e !== e && Math.min(o.r.right, r.right) - Math.max(o.r.left, r.left) > 2 && Math.min(o.r.bottom, r.bottom) - Math.max(o.r.top, r.top) > 5) { out.push(`${says(e)} lies over ${says(o.e)}`); break; } seen.push({ e, r }); }
  }
  for (const b of box.querySelectorAll<HTMLElement>(".offer")) { const r = b.getBoundingClientRect(); if (r.height < 40 || r.width < 44) out.push(`${says(b)} is too small for a finger: ${px(r.width)} by ${px(r.height)}`); }
  for (const b of root.querySelectorAll<HTMLElement>(".way-out")) { const r = b.getBoundingClientRect(); if (!b.hidden && r.width && getComputedStyle(b).visibility !== "hidden" && Math.min(r.right, R.right) > Math.max(r.left, R.left) && Math.min(r.bottom, R.bottom) > Math.max(r.top, R.top)) out.push(`${says(b)} lies over the plate`); }
  return [...new Set(out)];
}
Object.assign(window, { PLATES, show, faults, done: true });
const asked = new URLSearchParams(location.search); show(Number(asked.get("plate") ?? 0), asked.has("guests"));
addEventListener("keydown", (e) => { if (e.code === "ArrowDown" || e.code === "ArrowUp") show(at + (e.code === "ArrowDown" ? 1 : -1), asked.has("guests")); else if (e.code === "ArrowLeft" || e.code === "ArrowRight") haven.steer(e.code === "ArrowRight" ? 1 : -1); });
