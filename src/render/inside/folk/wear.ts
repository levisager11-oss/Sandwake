// Who wears what. All of it follows from somebody's number: how tall and how broad they are, which cloths they own and in which colours, how they carry
// themselves. Colours were put together by hand, a few that go well with one another; nobody has the green glass but one person.
import { Color } from "three";
import type { Mask } from "../../../inside/folk";
import { dice } from "../../craft/paint";
import type { Hanging } from "./hang";
import { HEADCLOTH, OVER, ROBE, SASH, UNDER, LEATHER, BANDAGE, THIN, WOOL, type Table } from "./sew";
import * as R from "./robes";
import * as H from "./heads";
import * as T from "./tools";

/** Every piece there is, and how it is cut. */
export const PIECES: Record<string, (t: Table) => void> = {
  robe: R.robe, lap: R.lap, skirt: R.skirt, bell: (t) => R.sleeves(t, "bell"), plain: (t) => R.sleeves(t, "plain"), rolled: (t) => R.sleeves(t, "rolled"), bands: (t) => R.forearms(t, BANDAGE), guards: (t) => R.forearms(t, LEATHER),
  gloves: (t) => R.hands(t, LEATHER, LEATHER), bound: (t) => R.hands(t, BANDAGE, THIN), shoes: (t) => R.feet(t, false), boots: (t) => R.feet(t, true), sash: (t) => R.sash(t, 0.052), broad: (t) => R.sash(t, 0.078), ends: R.ends, belt: R.belt,
  apron: (t) => R.apron(t, WOOL), hide: (t) => R.apron(t, LEATHER), panels: R.panels, shawl: (t) => R.shawl(t), cloak: R.cloak, tail: (t) => R.tail(t), pouches: R.pouches, gourd: R.gourd, keys: R.keys, knife: R.knife, satchel: (t) => R.satchel(t), strap: (t) => R.satchel(t, false), beads: R.beads,
  under: H.under, high: (t) => H.wound(t, "high"), low: (t) => H.wound(t, "low"), slant: (t) => H.wound(t, "slant"), cowl: (t) => H.cowl(t, HEADCLOTH, 1.560), collar: (t) => H.cowl(t, HEADCLOTH, 1.625), veil: (t) => H.veil(t, HEADCLOTH, 1.330), tucked: (t) => H.veil(t, HEADCLOTH, 1.450), short: (t) => H.veil(t, HEADCLOTH, 1.470, 1.644), gauze: H.gauze,
  hood: (t) => H.hood(t, OVER, false), deep: (t) => H.hood(t, OVER, true), draped: H.draped, goggles: (t) => H.goggles(t, false, true), broadglass: (t) => H.goggles(t, true, true), hoodglass: (t) => H.goggles(t, true, false, 0.74), snout: H.snout, plate: H.plate, visor: (t) => H.visor(t, false), green: (t) => H.visor(t, true),
  jar: T.jar, ladle: T.ladle, poker: T.poker, needle: T.needle, mending: T.mending, rake: T.rake, hammer: T.hammer,
};
/** What somebody has on: pieces, some of them in another dye than they were cut for. */
export type Worn = readonly (readonly [string, number?])[];

/** How somebody carries themselves: bent forward (radians), the length of their steps, how lively they are, a number for everything small, and how they rest their hands. */
export interface Habit { stoop: number; stride: number; lively: number; dice: number; rests: number; /** In a cloak: no hands behind the back. */ wide: boolean; /** They sleep on their back, not on one side: something lies round their shoulders. */ aback: boolean }
export interface Look { worn: Worn; hanging: Hanging; tall: number; broad: number; belly: number; dyes: Float32Array; habit: Habit }

const C = { bone: 0xd6cab2, sand: 0xc2a982, dune: 0xa98a62, straw: 0xcdb98f, indigo: 0x4a546c, night: 0x3b4050, washed: 0x737c8c, madder: 0x7d4d41, brick: 0x966955, ochre: 0xa28258, soot: 0x4a423d, coal: 0x35313a, sage: 0x858871, olive: 0x64624c, umber: 0x6d5340, ash: 0x8d857a, rose: 0xb58a78 } as const;
type Dye = keyof typeof C;
/** Robe, what is laid over it, head cloth, sash, what is under it. */
const DRESSES: readonly (readonly [Dye, Dye, Dye, Dye, Dye])[] = [
  ["bone", "indigo", "indigo", "madder", "sand"], ["sand", "umber", "bone", "indigo", "dune"], ["washed", "sand", "bone", "ochre", "ash"], ["soot", "brick", "sand", "ochre", "umber"], ["sage", "bone", "straw", "umber", "ash"], ["dune", "soot", "ochre", "madder", "soot"],
  ["brick", "sand", "bone", "soot", "sand"], ["straw", "washed", "washed", "umber", "bone"], ["indigo", "dune", "sand", "brick", "sand"], ["ash", "madder", "soot", "straw", "soot"], ["bone", "olive", "sage", "ochre", "dune"], ["ochre", "indigo", "bone", "night", "umber"],
  ["umber", "straw", "brick", "sand", "bone"], ["olive", "sand", "sand", "madder", "soot"], ["sand", "madder", "madder", "bone", "ash"], ["night", "ash", "washed", "bone", "ash"], ["rose", "bone", "ash", "indigo", "sand"],
];
const pick = <T>(list: readonly T[], r: number): T => list[Math.min(list.length - 1, Math.floor(r * list.length))];

/** What suits somebody who stands before a fire all day: soot, ash, umber. */
const SOOTY = [3, 9, 12, 13, 15] as const;
export function lookOf(id: number, mask: Mask, apron = false): Look {
  const r = dice(id * 7919 + 17), green = mask === "green", n = apron ? SOOTY[((id % SOOTY.length) + SOOTY.length) % SOOTY.length] : ((id % DRESSES.length) + DRESSES.length) % DRESSES.length, dress = green ? (["soot", "coal", "coal", "umber", "soot"] as const) : DRESSES[n];
  const tall = green ? 1.03 : 0.925 + 0.145 * (0.6 * r() + 0.4 * r()), broad = green ? 1.0 : 0.95 + 0.13 * r(), belly = green ? 0 : Math.max(0, r() * 1.5 - 0.6), old = !green && r() < 0.28;
  // The head, which goes with the mask.
  const top = green ? "deep" : mask === "leather" ? pick(["draped", "low", "slant", "draped"], r()) : mask === "brass" ? pick(["hood", "high", "slant", "hood"], r()) : mask === "glass" ? pick(["high", "hood", "low", "draped"], r()) : pick(["high", "slant", "low", "high"], r()), hooded = top === "hood" || top === "deep";
  const falls = mask === "veil" && !hooded && r() < 0.42, worn: [string, number?][] = [["robe"], ["skirt"], ["under"], [top]]; if (hooded) worn.push(["cowl", mask === "brass" ? HEADCLOTH : green ? HEADCLOTH : HEADCLOTH]);
  if (green) worn.push(["green"]); else if (mask === "leather") worn.push(["snout"], ["goggles"]); else if (mask === "brass") worn.push(["plate"]); else if (mask === "glass") worn.push([hooded || top === "draped" ? "hoodglass" : r() < 0.55 ? "visor" : "broadglass"], ["short"], ["collar"]); else worn.push(["gauze"], [falls ? "veil" : "tucked"]);
  if (!hooded && mask !== "glass" && !falls) worn.push(["cowl"]);
  // Over the robe: a cloak, a cloth round the shoulders, two long panels, an apron, or nothing.
  const cloak = (green || r() < 0.34) && !apron, over = apron ? "none" : green ? "cloak" : cloak ? "cloak" : top === "draped" ? pick(["panels", "none", "panels"], r()) : hooded ? pick(["panels", "none"], r()) : pick(["shawl", "panels", "shawl", "none"], r()); if (over !== "none") worn.push([over]); if (over === "cloak" && !hooded && top !== "draped") worn.push(["shawl"]);
  if (over === "none" || over === "shawl" && r() < 0.5) worn.push(["lap"]);
  const works = !cloak && r() < 0.5 || apron, sleeve = apron ? "rolled" : cloak ? "plain" : works ? pick(["rolled", "plain", "rolled"], r()) : pick(["bell", "bell", "plain"], r()); worn.push([sleeve, over === "none" && r() < 0.3 ? UNDER : ROBE], [r() < 0.6 && !apron ? "bands" : "guards"], [r() < 0.5 && !apron ? "bound" : "gloves"], [green || r() < 0.35 || apron ? "boots" : "shoes"]);
  const waist = green ? "belt" : pick(["sash", "broad", "belt", "sash"], r()); worn.push([waist]); if (waist !== "belt" && r() < 0.75 && over !== "panels") worn.push(["ends"]);
  if (apron) worn.push(["hide", OVER]); else if (works && over !== "panels" && r() < 0.75) worn.push([r() < 0.4 ? "hide" : "apron", OVER]);
  // Small things: one or two.
  const things = green ? ["strap"] : cloak ? pick([["strap"], ["knife"], [], ["knife", "strap"], []], r()) : pick([["pouches"], ["gourd"], ["keys"], ["satchel"], ["knife", "pouches"], ["beads"], ["beads", "keys"], ["knife", "gourd"], []], r()); /* (A strap would come through a cloth that falls from the head over the shoulders.) */ for (const t of things) if (top !== "draped" || t !== "strap") worn.push([top === "draped" && t === "satchel" ? "pouches" : t]);
  const loose = hooded || falls || top === "draped" || r() < 0.35 ? "none" : r() < 0.5 && over !== "cloak" ? "back" : "breast", /* (Under a cloth round the shoulders, or two panels, it has no room.) */ tail = worn.some(([w]) => w === "shawl" || w === "panels") ? "none" : loose; if (tail !== "none") worn.push(["tail"]);
  const hem = green ? 0.10 : works ? 0.20 + 0.14 * r() : 0.075 + 0.09 * r(), hanging: Hanging = { hem, flare: 0.062 + 0.040 * r(), waist: 1.75 + 0.3 * r(), round: 2.35 + 0.4 * r(), cloak: over === "cloak", long: green ? 1.24 : 0.92 + 0.30 * r(), fore: green ? 1 : r() < 0.5 ? 0.15 : 0.9, tail, end: 0.46 + 0.22 * r(), girth: broad * (1 + 0.10 * belly), shawl: worn.some((w) => w[0] === "shawl") };
  // Dyes: none is quite like another's, and each cloth may have a border in one of the other colours.
  const dyes = new Float32Array(5 * 4), c = new Color(), hsl = { h: 0, s: 0, l: 0 };
  for (let k = 0; k < 5; k++) {
    c.set(C[dress[k]]).getHSL(hsl); c.setHSL(hsl.h + 0.014 * (r() - 0.5), Math.min(1, hsl.s * (0.66 + 0.22 * r())), hsl.l * (0.92 + 0.15 * r())); const border = green || k === UNDER ? 0 : k === SASH ? (r() < 0.6 ? 5 : 0) : r() < 0.62 ? 1 + Math.floor(4 * r()) : 0, other = k === ROBE ? (r() < 0.5 ? SASH : OVER) : k === OVER ? (r() < 0.5 ? ROBE : SASH) : k === HEADCLOTH ? SASH : ROBE; dyes.set([c.r, c.g, c.b, border + 8 * other], k * 4);
  }
  return { worn, hanging, tall, broad, belly, dyes, habit: { stoop: (old ? 0.09 : 0) + 0.035 * r(), stride: (old ? 0.80 : 0.93) + 0.12 * r(), lively: (old ? 0.7 : 0.9) + 0.35 * r(), dice: r(), rests: Math.floor(r() * 4), wide: over === "cloak", aback: over === "shawl" || over === "cloak" || hooded || top === "draped" || r() < 0.4 } };
}
