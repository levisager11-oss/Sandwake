// The Swift's silk: soaked in oil until it is dark as soot and thin as a leaf. Against the light it
// glows like amber. One saffron cord runs along every hem.
import { dyeCloth, letGo, type Sail } from "../dyes";
import { dice, type Painted, settle, type Sheets, trace } from "../paint";
import type { SailId } from "../sails";
import { amid, blot, bound, dim, dyed, field, finishCloth, folds, gusset, hollow, layOut, on, onPiece, onWing, patch, sleeve, stitch, swatch, type Look, type P } from "../sew";
import { rowOf, type Sheet } from "../sheet";
import type { Plan } from "../skin";
import { FORK } from "./plan";
import { SAILS } from "./sails";

export const SHEET: Sheet = {
  x0: 0.15, x1: 5.5, z0: -0.9, z1: 1.8, rows: 440,
  pieces: [...rowOf(FORK.vanes, 2, 880, 31), { x: 0, y: 1004, w: 1024, h: 10 }, { x: 0, y: 1014, w: 1024, h: 10 }],
};
export const STREAMER = 8, TELL = 9;

const LOOK: Look = { dye: [0.45, 0.45, 0.5], tint: [8, 8, 11], takes: 0.28, bleach: 0.25, thread: 0.4, thin: 1.02 };
const SAFFRON = "#b08a48", TAN = "#3a261a";
/** Silk: fairly smooth, and nearly all light comes through. */
const SILK = "rgb(128,122,255)";

/** What a vane's piece of the sheet shows: so long, and so wide (m). */
const VANE = [2.5, 0.341] as const;
/** Lengths of silk side by side in a panel. */
const strips = (p: number): number => p < 3 ? 3 : p < 6 ? 2 : 1;

/** Without a `sail` it wears the silk it was built with. */
export function* paintCloth(plan: Plan, share: number, smooth: number, sail: SailId | null = null): Generator<void, Painted> {
  const own = sail ? SAILS[sail] ?? null : null, s = yield* layOut(share, own?.cloth ?? "#524d47", SILK);
  try {
    if (own) yield* dyeCloth(s, SHEET, share, plan, own, strips, () => VANE, FORK.vanes, dice(613));
    for (let side = 0; side < 2; side++) {
      yield* onWing(s, SHEET, share, side, () => paintWing(s, plan, dice(side ? 331 : 1207), own));
      yield settle(s);
    }
    swatch(s, share, "#a57c3e", "rgba(66,42,22,0.9)", "#d9c49a", dice(5));
    yield* paintTail(s, share, dice(19), own);
    yield settle(s);
    return yield* finishCloth(s, share, smooth, own?.look ?? LOOK);
  } finally { letGo(s); }
}

function* paintWing(s: Sheets, plan: Plan, roll: () => number, own: Sail | null): Generator<void> {
  const { colour, form, wear } = s, { ribs, hems } = plan, n = hems.length, hide = own?.hide ?? TAN;
  const tones = ["#5f5a53", "#4c4844", "#57524b", "#45423f", "#5b554c"];
  for (let p = 0; p < n; p++) {
    if (p) yield settle(s);
    // Narrow lengths of silk, each a little different, overlapping towards the tip.
    const many = strips(p);
    for (let k = 0; k < many; k++) {
      const u0 = k / many, u1 = (k + 1) / many;
      if (!own) {
        field(colour, ribs[p], ribs[p + 1], u0, u1, 0, 1, tones[Math.floor(roll() * tones.length)]);
        dim(s, ribs[p], ribs[p + 1], u0, u1, 0, 1, 0.55 + 0.45 * roll());
      }
      if (k === many - 1) continue;
      const line: P[] = [];
      for (let j = 0; j <= 8; j++) line.push(amid(ribs[p], ribs[p + 1], u1, j / 8));
      form.lineWidth = 0.03; form.strokeStyle = "rgb(160,130,170)"; trace(form, line); form.stroke();
      colour.lineWidth = 0.03; colour.strokeStyle = "rgba(24,18,14,0.5)"; trace(colour, line); colour.stroke();
      colour.lineWidth = 0.009; colour.strokeStyle = `rgba(196,170,122,${own?.plain ? 0.12 : 0.6})`; trace(colour, line); colour.stroke();
    }
    if (!own) dyed(s, ribs[p], ribs[p + 1], [0.62 - 0.04 * p, 0.62 - 0.04 * (p + 1)], 22, 0.35);
    if (!own) yield settle(s);
    folds(s, ribs[p], ribs[p + 1], 4, roll, 3); folds(s, ribs[p + 1], ribs[p], 4, roll, 3);
  }
  for (let k = 0; k < (own?.plain ? 0 : 2); k++) { const p = 1 + Math.floor(roll() * 3); patch(s, amid(ribs[p], ribs[p + 1], 0.5, 0.35 + roll() * 0.3), 0.06 + roll() * 0.05, 0.07 + roll() * 0.07, (roll() - 0.5) * 0.3, own?.patches[k] ?? "#8a7a5c", roll, 0.6); }
  for (let r = 0; r <= n; r++) { hollow(s, ribs[r], 0.34, 0.4, "22,16,12"); if (r % 3 === 2) yield settle(s); }
  yield settle(s);
  // The hem is rolled round a saffron cord: it draws the sickle even where silk and shadow run together.
  for (const [p, line] of hems.entries()) {
    if (p === 4) yield settle(s);
    colour.lineWidth = 0.1; colour.strokeStyle = "rgba(24,18,14,0.6)"; trace(colour, line); colour.stroke();
    form.lineWidth = 0.05; form.strokeStyle = "rgb(200,170,40)"; trace(form, line); form.stroke();
    colour.lineWidth = 0.046; colour.strokeStyle = own?.ribbon[0] ?? SAFFRON; trace(colour, line); colour.stroke();
  }
  yield settle(s);
  for (let r = 1; r <= n; r++) sleeve(s, ribs[r], r === n ? 0.12 : 0.062, r === n ? 0.05 : 0.036, r === n ? hide : own?.sleeves[0] ?? "#9c8156", roll);
  yield settle(s);
  bound(s, plan.edge, 0.2, 0.17, hide);
  gusset(s, [plan.wrist[0] + 0.04, plan.wrist[1] + 0.06], 0.19, 1.1, hide, roll);
  gusset(s, plan.elbow, 0.14, 1.3, hide, roll);
  gusset(s, on(ribs[0], 1), 0.12, 1.3, hide, roll);
  blot(wear, [plan.elbow[0], plan.elbow[1] + 0.25], 0.3, 1.6, "0,120,0"); blot(wear, [plan.wrist[0], plan.wrist[1] + 0.25], 0.3, 1.6, "0,120,0");
  yield settle(s);
  for (let k = 0; k < 9; k++) blot(wear, [0.6 + roll() * 4.4, roll() * 1.2], 0.1 + roll() * 0.25, 0.8 + roll() * 2, roll() < 0.4 ? "0,60,0" : "70,0,0");
}

function* paintTail(s: Sheets, share: number, roll: () => number, own: Sail | null): Generator<void> {
  const { colour, form, wear } = s, cord = own?.ribbon[0] ?? SAFFRON;
  for (let k = 0; k < FORK.vanes; k++) { yield settle(s); onPiece(s, SHEET.pieces[k], share, ...VANE, () => {
    const L = FORK.length(k);
    if (!own) {
      colour.fillStyle = ["#57524b", "#4c4844", "#5d574f"][Math.floor(roll() * 3)]; colour.fillRect(0, -1, 3, 2);
      form.fillStyle = `rgb(128,122,${150 + Math.floor(80 * roll())})`; form.fillRect(0, -1, 3, 2);
      const dye = wear.createLinearGradient(L * 0.4, 0, L * 0.9, 0);
      dye.addColorStop(0, "rgb(0,0,0)"); dye.addColorStop(1, "rgb(0,0,230)");
      wear.fillStyle = dye; wear.fillRect(0, -1, 3, 2);
    }
    for (let x = 0.2; x < L; x += 0.07) for (const w of [-1, 1]) { form.lineWidth = 0.03; form.strokeStyle = "rgba(148,122,250,0.22)"; form.beginPath(); form.moveTo(x, 0); form.lineTo(x + 0.14, w * 0.16); form.stroke(); }
    const rim: P[] = [];
    for (let j = 0; j <= 14; j++) { const v = 0.05 + 0.95 * j / 14; rim.push([v * L, FORK.half(k, v) * 0.93]); }
    for (const w of [1, -1]) {
      const line = rim.map(([x, y]): P => [x, y * w]);
      colour.lineWidth = 0.03; colour.strokeStyle = "rgba(24,18,14,0.7)"; trace(colour, line); colour.stroke();
      // Only the long outer edges carry the saffron cord.
      if ((k === 0 && w > 0) || (k === 7 && w < 0)) { colour.lineWidth = 0.02; colour.strokeStyle = cord; trace(colour, line); colour.stroke(); }
    }
    sleeve(s, [[0, 0], [L * 0.5, 0], [L * 0.95, 0]], 0.03, 0.018, own?.sleeves[1] ?? "#9c8156", roll);
    colour.fillStyle = own?.hide ?? TAN; colour.fillRect(0, -0.2, 0.16, 0.4);
    stitch(s, [[0.14, -0.2], [0.14, 0.2]], "rgba(214,190,150,0.6)");
  }); }
  onPiece(s, SHEET.pieces[STREAMER], share, 1, 1, () => { colour.fillStyle = cord; colour.fillRect(0, -1, 1, 2); });
  onPiece(s, SHEET.pieces[TELL], share, 1, 1, () => { colour.fillStyle = own?.ribbon[1] ?? "#b9a37c"; colour.fillRect(0, -1, 1, 2); });
}
