// The Shrike's sails: grey canvas drawn as tight as a drum over its ribs, rust-red where they cover the
// arm, nearly black behind, and a pale bar across the hand by which one knows it.
import { dyeCloth, letGo, type Sail } from "../dyes";
import { dice, settle, trace, type Painted, type Sheets } from "../paint";
import type { SailId } from "../sails";
import { amid, blot, bound, dim, dyed, field, finishCloth, folds, gusset, hem, hollow, layOut, on, onPiece, onWing, patch, seam, sleeve, stitch, swatch, type Look, type P } from "../sew";
import { rowOf, type Sheet } from "../sheet";
import type { Plan } from "../skin";
import { RUDDER } from "./plan";
import { SAILS } from "./sails";

export const SHEET: Sheet = {
  x0: 0.2, x1: 6.9, z0: -1.05, z1: 2.95, rows: 440,
  pieces: [...rowOf(RUDDER.vanes, 2, 880, 32), { x: 0, y: 1008, w: 1024, h: 8 }, { x: 0, y: 1016, w: 1024, h: 8 }],
};
export const STRAP = RUDDER.vanes, TELL = STRAP + 1;

const LOOK: Look = { dye: [0.26, 0.26, 0.28], tint: [13, 13, 14], takes: 0.45, bleach: 0.32, thread: 0.8, thin: 0.8 };
/** Where the black begins on the body and on every rib. */
const DYE = [0.8, 0.7, 0.6, 0.47, 0.42, 0.4, 0.42];
const HIDE = "#33241d", RUST = "122,72,48", PALE = "#d9d0bd";

/** What a vane's piece of the sheet shows: so long, and so wide (m). */
const VANE = [3.11, 0.341] as const;

/** Without a `sail` it wears the canvas it was built with. */
export function* paintCloth(plan: Plan, share: number, smooth: number, sail: SailId | null = null): Generator<void, Painted> {
  const own = sail ? SAILS[sail] ?? null : null, s = yield* layOut(share, own?.cloth ?? "#aaa59b", "rgb(128,188,215)");
  try {
    if (own) yield* dyeCloth(s, SHEET, share, plan, own, () => 4, () => VANE, RUDDER.vanes, dice(1009));
    for (let side = 0; side < 2; side++) {
      yield* onWing(s, SHEET, share, side, () => paintWing(s, plan, dice(side ? 7411 : 2963), own));
      yield settle(s);
    }
    swatch(s, share, "#b7a88c", "rgba(92,42,30,0.9)", "#7d3524", dice(5));
    yield* paintTail(s, share, dice(53), own);
    yield settle(s);
    return yield* finishCloth(s, share, smooth, own?.look ?? LOOK);
  } finally { letGo(s); }
}

/** Grey, with rust over the arm, black behind it and a pale bar between them. */
function* undyed(s: Sheets, { ribs }: Plan, roll: () => number): Generator<void> {
  const { colour, wear } = s, n = ribs.length - 1;
  for (let p = 0; p < n; p++) {
    for (let k = 0; k < 4; k++) {
      const t = roll();
      field(colour, ribs[p], ribs[p + 1], k / 4, (k + 1) / 4, 0, 1, t < 0.5 ? `rgba(196,190,178,${0.1 + 0.3 * t})` : `rgba(96,92,88,${0.3 * (t - 0.4)})`);
      dim(s, ribs[p], ribs[p + 1], k / 4, (k + 1) / 4, 0, 1, 0.7 + 0.3 * roll());
    }
    yield settle(s);
    // The coverts: rust, washed out towards their edge, in two rows like tiles.
    for (let c = 0; c < 5; c++) field(colour, ribs[p], ribs[p + 1], 0, 1, 0, 0.4 - 0.05 * c + 0.02 * roll(), `rgba(${RUST},0.24)`);
    yield settle(s);
  }
  for (let p = 0; p < n; p++) { dyed(s, ribs[p], ribs[p + 1], [DYE[p], DYE[p + 1]], 24, 0.12); yield settle(s); }
  // The pale bar, from the first finger outwards, frayed where it has worn off.
  for (let p = 2; p < 5; p++) {
    const from = 0.43 - 0.035 * (p - 2), upper: P[] = [], lower: P[] = [];
    let a = 0, b = 0;
    for (let k = 0; k <= 26; k++) { a = 0.7 * a + 0.022 * (roll() - 0.5); b = 0.6 * b + 0.05 * (roll() - 0.5); upper.push(amid(ribs[p], ribs[p + 1], k / 26, from + a)); lower.push(amid(ribs[p], ribs[p + 1], k / 26, from + 0.155 + b)); }
    for (const [g, tone] of [[colour, PALE], [wear, "#000"]] as const) { trace(g, [...upper, ...lower.reverse()], true); g.fillStyle = tone; g.fill(); }
    yield settle(s);
    // It wears off along the threads.
    for (let k = 0; k < 34; k++) {
      const u = roll(), v = from + 0.02 + 0.12 * roll(), pts = [amid(ribs[p], ribs[p + 1], u, v), amid(ribs[p], ribs[p + 1], u + 0.01 * (roll() - 0.5), v + 0.03 + 0.09 * roll())];
      colour.lineWidth = 0.006 + 0.014 * roll(); colour.strokeStyle = `rgba(74,66,60,${0.25 + 0.4 * roll()})`; trace(colour, pts); colour.stroke();
    }
  }
}

function* paintWing(s: Sheets, plan: Plan, roll: () => number, own: Sail | null): Generator<void> {
  const { colour, form, wear } = s, { ribs, hems } = plan, n = hems.length, hide = own?.hide ?? HIDE, faint = own?.plain ? 0.16 : own ? 0.45 : 1, sewn = own?.plain ? 0.35 : 1;
  const line = (p: number, u: number, v0: number, v1: number): P[] => [0, 1, 2, 3, 4, 5, 6].map((j) => amid(ribs[p], ribs[p + 1], u, v0 + (v1 - v0) * j / 6));
  const over = (p: number, v: number): P[] => [0, 1, 2, 3, 4].map((i) => amid(ribs[p], ribs[p + 1], i / 4, v));
  if (!own) yield* undyed(s, plan, roll);
  yield settle(s);
  // Flight strips behind it, each laid over the next one.
  for (let p = 1; p < n; p++) for (let k = 0; k < 4; k++) {
    if (k === 0) yield settle(s);
    const u1 = (k + 1) / 4, from = DYE[p] + 0.02, tone = roll() - 0.5;
    field(colour, ribs[p], ribs[p + 1], k / 4, u1, from, 1, tone > 0 ? `rgba(240,234,220,${tone * 0.3 * faint})` : `rgba(20,18,18,${-tone * 0.4 * faint})`);
    if (k === 3) continue;
    colour.lineCap = "butt";
    colour.lineWidth = 0.04; colour.strokeStyle = `rgba(14,12,12,${0.4 * faint})`; trace(colour, line(p, u1 + 0.02, from, 1)); colour.stroke();
    colour.lineWidth = 0.016; colour.strokeStyle = `rgba(226,214,190,${0.55 * faint})`; trace(colour, line(p, u1 - 0.012, from, 1)); colour.stroke();
    form.lineWidth = 0.04; form.strokeStyle = "rgba(166,196,150,0.9)"; trace(form, line(p, u1 - 0.012, from, 1)); form.stroke();
    colour.lineCap = "round";
  }
  // Edges of the coverts, and drumhead stitching: rows of thread that run across, close to the arm.
  for (let p = 0; p < n; p++) {
    seam(s, over(p, 0.4), 0.05, 0.9 * sewn); seam(s, over(p, 0.2), 0.045, 0.8 * sewn);
    for (const v of [0.08, 0.3]) stitch(s, over(p, v), "rgba(216,200,170,0.4)", 0.04, 0.02);
    folds(s, ribs[p], ribs[p + 1], 5, roll); folds(s, ribs[p + 1], ribs[p], 5, roll);
    if (p % 2 === 0) yield settle(s);
  }
  for (let k = 0; k < (own?.plain ? 0 : 3); k++) { const p = k * 2; patch(s, amid(ribs[p], ribs[p + 1], 0.35 + 0.3 * roll(), 0.3 + 0.45 * roll()), 0.09 + 0.08 * roll(), 0.09 + 0.1 * roll(), (roll() - 0.5) * 0.4, (own?.patches ?? ["#8d8274", "#6d4a37", "#b5ab99"])[k], roll, 0.85); }
  yield settle(s);
  for (let r = 0; r <= n; r++) { hollow(s, ribs[r], 0.5, 0.42, "26,22,20"); if (r % 2) yield settle(s); }
  for (const h of hems) hem(s, h, 0.11);
  yield settle(s);
  for (let r = 1; r <= n; r++) sleeve(s, ribs[r], 0.17, 0.085, r === n ? hide : own?.sleeves[0] ?? "#4c4440", roll);
  yield settle(s);
  bound(s, plan.edge, 0.34, 0.28, hide);
  gusset(s, [plan.wrist[0] + 0.06, plan.wrist[1] + 0.1], 0.33, 1.05, hide, roll);
  gusset(s, [plan.elbow[0], plan.elbow[1] + 0.06], 0.26, 1.2, hide, roll);
  gusset(s, on(ribs[0], 1), 0.18, 1.3, hide, roll);
  for (let r = 1; r <= n; r++) gusset(s, on(ribs[r], 1), 0.13, 1.2, hide, roll);
  yield settle(s);
  blot(wear, [plan.elbow[0], plan.elbow[1] + 0.35], 0.45, 1.5, "0,150,0"); blot(wear, [plan.wrist[0] + 0.1, plan.wrist[1] + 0.3], 0.45, 1.4, "0,140,0"); blot(wear, [0.75, 0.6], 0.45, 1.5, "0,150,0");
  yield settle(s);
  for (let k = 0; k < 14; k++) blot(wear, [0.8 + roll() * 5.2, 0.1 + roll() * 2.2], 0.12 + roll() * 0.35, 0.8 + roll() * 2, roll() < 0.5 ? "0,60,0" : "80,0,0");
}

function* paintTail(s: Sheets, share: number, roll: () => number, own: Sail | null): Generator<void> {
  const { colour, form, wear } = s;
  for (let k = 0; k < RUDDER.vanes; k++) {
    yield settle(s);
    onPiece(s, SHEET.pieces[k], share, ...VANE, () => {
      const L = RUDDER.length(k), outer = k === 0 || k === RUDDER.vanes - 1;
      if (!own) {
        colour.fillStyle = "#8f8a82"; colour.fillRect(0, -1, 4, 2);
        form.fillStyle = `rgb(128,190,${170 + Math.floor(60 * roll())})`; form.fillRect(0, -1, 4, 2);
        // Black, with a pale root and pale outer vanes.
        const dye = wear.createLinearGradient(L * 0.16, 0, L * 0.34, 0);
        dye.addColorStop(0, "rgb(0,0,0)"); dye.addColorStop(1, outer ? "rgb(0,0,70)" : "rgb(0,0,250)");
        wear.fillStyle = dye; wear.fillRect(0, -1, 4, 2);
        if (outer) { colour.fillStyle = PALE; colour.fillRect(L * 0.3, -1, L * 0.55, 2); }
      }
      for (let x = 0.2; x < L; x += 0.1) for (const w of [-1, 1]) { form.lineWidth = 0.03; form.strokeStyle = "rgba(156,190,215,0.28)"; form.beginPath(); form.moveTo(x, 0); form.lineTo(x + 0.15, w * 0.16); form.stroke(); }
      const rim: P[] = [];
      for (let j = 0; j <= 14; j++) { const v = 0.05 + 0.95 * j / 14; rim.push([v * L, RUDDER.half(k, v) * 0.95]); }
      for (const w of [1, -1]) hem(s, rim.map(([x, y]): P => [x, y * w]), 0.035);
      sleeve(s, [[0, 0], [L * 0.5, 0], [L * 0.95, 0]], 0.036, 0.02, own?.sleeves[1] ?? "#5a5048", roll);
      colour.fillStyle = own?.hide ?? HIDE; colour.fillRect(0, -0.2, 0.22, 0.4);
    });
  }
  const plain = (i: number, a: string, b: string): void => onPiece(s, SHEET.pieces[i], share, 1, 1, () => { const f = colour.createLinearGradient(0, 0, 1, 0); f.addColorStop(0, a); f.addColorStop(1, b); colour.fillStyle = f; colour.fillRect(0, -1, 1, 2); form.fillStyle = "rgb(128,205,90)"; form.fillRect(0, -1, 1, 2); });
  plain(STRAP, own?.ribbon[0] ?? "#5a3527", own?.ribbon[1] ?? "#7d5a47"); plain(TELL, "#c9c0ad", "#8f7f6c");
}
