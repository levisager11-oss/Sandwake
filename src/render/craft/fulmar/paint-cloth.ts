// The Fulmar's cloth: sailcloth, bleached until it is nearly white, and only its upper side dipped in grey, as the bird has it:
// dark against the water from above, pale against the sky from below. Darker along the hem and out to the tip, and behind
// the wrist the pale patch by which one knows it from afar.
import { dyeCloth, letGo, type Sail } from "../dyes";
import { dice, type Painted, settle, type Sheets, trace } from "../paint";
import type { SailId } from "../sails";
import { amid, blot, bound, dim, dyed, field, finishCloth, folds, gusset, hem, hollow, layOut, on, onPiece, onWing, patch, seam, sleeve, stitch, swatch, type Look, type P } from "../sew";
import { rowOf, type Sheet } from "../sheet";
import type { Plan } from "../skin";
import { TAIL } from "./plan";
import { SAILS } from "./sails";

export const SHEET: Sheet = {
  x0: 0.3, x1: 12.3, z0: -1.15, z1: 2.15, rows: 392,
  pieces: [...rowOf(TAIL.vanes, 3, 792, 66), { x: 0, y: 1000, w: 1024, h: 11 }, { x: 0, y: 1012, w: 1024, h: 11 }],
};
export const PENNANT = TAIL.vanes, TELL = PENNANT + 1;

const LOOK: Look = { dye: [0.49, 0.54, 0.57], tint: [12, 15, 17], takes: 0.3, bleach: 0.5, thread: 1, thin: 0.95, lined: true, even: 0.4 };
const SAIL = "#e4e1d6", TARRED = "#464a50", ASH = "#8d8473";
/** What a vane's piece of the sheet shows: so long, and so wide (m). */
const VANE = [1.816, 0.396] as const;
/** How deep each panel was dipped (0 to 255), from the body to the tip, and where along the ribs its dark hem begins. */
const GREY = [156, 153, 150, 149, 146, 140, 112, 76, 118, 160, 196, 222], DARK = [0.86, 0.85, 0.84, 0.83, 0.82, 0.81, 0.8, 0.78, 0.74, 0.66, 0.5, 0.3, 0.1];

/** Lengths of sailcloth side by side in a panel. */
const strips = (p: number): number => p < 8 ? 2 : 1;

/** Without a `sail` it wears the cloth it was built with. */
export function* paintCloth(plan: Plan, share: number, smooth: number, sail: SailId | null = null): Generator<void, Painted> {
  const own = sail ? SAILS[sail] ?? null : null, s = yield* layOut(share, own?.cloth ?? SAIL, "rgb(128,200,250)");
  try {
    if (own) yield* dyeCloth(s, SHEET, share, plan, own, strips, () => VANE, TAIL.vanes, dice(733));
    for (let side = 0; side < 2; side++) {
      yield* onWing(s, SHEET, share, side, () => paintWing(s, plan, side, dice(side ? 6101 : 1493), own));
      yield settle(s);
    }
    swatch(s, share, "#8f5a3c", "rgba(222,212,190,0.85)", "#ddd6c4", dice(5));
    yield* paintTail(s, share, dice(83), own);
    yield settle(s);
    return yield* finishCloth(s, share, smooth, own?.look ?? LOOK);
  } finally { letGo(s); }
}

function* paintWing(s: Sheets, plan: Plan, side: number, roll: () => number, own: Sail | null): Generator<void> {
  const { colour, form, wear } = s, { ribs, hems } = plan, n = hems.length, tarred = own?.hide ?? TARRED, ash = own?.sleeves[0] ?? ASH, faint = own?.plain ? 0.3 : 1;
  for (let p = 0; p < n; p++) {
    const a = ribs[p], b = ribs[p + 1], many = strips(p), dip = GREY[p] + 24 * (roll() - 0.5);
    if (!own) for (let k = 0; k < many; k++) {
      const t = roll(), u0 = k / many, u1 = (k + 1) / many;
      field(colour, a, b, u0, u1, 0, 1, t < 0.4 ? `rgba(238,235,224,${0.3 + 0.4 * roll()})` : t < 0.8 ? `rgba(206,200,184,${0.2 + 0.3 * roll()})` : `rgba(192,194,192,${0.2 + 0.3 * roll()})`);
      dim(s, a, b, u0, u1, 0, 1, 0.76 + 0.24 * roll());
      wear.globalCompositeOperation = "lighter"; field(wear, a, b, u0, u1, -0.02, 1, `rgb(0,0,${Math.round(dip + 22 * (roll() - 0.5))})`); wear.globalCompositeOperation = "source-over";
    }
    yield settle(s);
    if (!own) dyed(s, a, b, [DARK[p], DARK[p + 1]], 12, 0.2);
    // Cut across where a length had come to its end, or was replaced.
    if (roll() < 0.6) { const v = 0.28 + 0.4 * roll(); seam(s, [0, 1, 2, 3].map((i) => amid(a, b, i / 3, v)), 0.05, 0.7 * faint); }
    if (many > 1) { const down: P[] = []; for (let j = 0; j <= 8; j++) down.push(amid(a, b, 0.5, j / 8)); seam(s, down, 0.045, 0.75 * faint); }
    folds(s, a, b, 5, roll); folds(s, b, a, 5, roll);
    if (p % 2) yield settle(s);
  }
  // The strip before the arm is dipped as well, to just behind its edge.
  if (!own) { const front = [...plan.edge], back = [ribs[0][0], plan.elbow, plan.wrist].reverse(); trace(wear, [...front, ...back], true); wear.globalCompositeOperation = "lighter"; wear.fillStyle = "rgb(0,0,140)"; wear.fill(); wear.globalCompositeOperation = "source-over"; }
  yield settle(s);
  // The last arm's length is black on both sides: there the cloth is dipped in tar, or it would not last a month.
  if (!own) for (let c = 0; c < 5; c++) { colour.fillStyle = "rgba(46,49,53,0.42)"; const x = 10.1 + 0.34 * c; trace(colour, [[x, -1.2], [13, -1.2], [13, 2.3], [x - 0.7, 2.3]], true); colour.fill(); }
  // Patches; one is of tanned sail, from some other boat.
  const tones = own?.patches ?? ["#d9d4c4", "#b9bab4", "#cfc6b0", "#e4e1d6"];
  for (let k = 0; k < (own?.plain ? 0 : 7); k++) {
    const p = Math.floor((k + 0.2 + 0.6 * roll()) * 9 / 7), c = amid(ribs[p], ribs[p + 1], 0.3 + 0.4 * roll(), 0.25 + 0.5 * roll());
    patch(s, c, 0.1 + 0.16 * roll(), 0.09 + 0.14 * roll(), (roll() - 0.5) * 0.35, !own && k === (side ? 2 : 5) ? "#96603f" : tones[Math.floor(roll() * tones.length)], roll, 0.8);
  }
  yield settle(s);
  for (let r = 0; r <= n; r++) { hollow(s, ribs[r], r ? 0.3 : 0.5, r ? 0.34 : 0.5, "38,38,38"); if (r % 4 === 3) yield settle(s); }
  for (const [p, line] of hems.entries()) { hem(s, line, 0.1); if (p % 4 === 3) yield settle(s); }
  yield settle(s);
  for (let r = 1; r <= n; r++) { sleeve(s, ribs[r], r === n ? 0.19 : 0.1, r === n ? 0.08 : 0.06, r === n ? tarred : ash, roll); if (r % 4 === 3) yield settle(s); }
  // Tarred canvas round the leading edge, and wherever the wing bends.
  bound(s, plan.edge, 0.17, 0.19, tarred);
  gusset(s, [plan.wrist[0] + 0.06, plan.wrist[1] + 0.1], 0.26, 1.05, tarred, roll);
  gusset(s, [plan.elbow[0], plan.elbow[1] + 0.05], 0.2, 1.25, tarred, roll);
  gusset(s, on(ribs[0], 1), 0.15, 1.3, tarred, roll);
  for (let r = 1; r <= n; r++) gusset(s, on(ribs[r], 1), 0.075, 1.3, own?.sleeves[1] ?? "#5d5548", roll);
  yield settle(s);
  // A row of reef points across the inner wing: short ends of line that nobody ever ties.
  for (let p = 0; p < 6; p++) for (const u of [0.25, 0.75]) {
    const [x, z] = amid(ribs[p], ribs[p + 1], u, 0.62), l = 0.1 + 0.05 * roll(), d = (roll() - 0.5) * 0.06;
    colour.strokeStyle = "rgba(86,78,66,0.6)"; colour.lineWidth = 0.012; trace(colour, [[x, z], [x + d, z + l]]); colour.stroke();
    form.strokeStyle = "rgb(214,200,40)"; form.lineWidth = 0.02; trace(form, [[x, z], [x + d, z + l]]); form.stroke();
  }
  if (!own) stitch(s, [0, 1, 2, 3, 4, 5, 6].map((r) => on(ribs[r], 0.62)), "rgba(236,230,214,0.4)");
  // Oil from the joints. Salt lies in tide marks where spray has dried, thickest along the front.
  blot(wear, [plan.elbow[0], plan.elbow[1] + 0.3], 0.35, 1.4, "0,120,0"); blot(wear, [plan.wrist[0], plan.wrist[1] + 0.3], 0.35, 1.4, "0,120,0"); blot(wear, [0.9, 0.4], 0.4, 1.4, "0,130,0");
  yield settle(s);
  for (let k = 0; k < 16; k++) blot(wear, [0.8 + roll() * 9.6, 0.1 + roll() * 1.5], 0.12 + roll() * 0.3, 0.8 + roll() * 1.6, roll() < 0.35 ? "0,46,0" : "74,0,0");
  yield settle(s);
  if (!own) for (let k = 0; k < 15; k++) {
    const x = 0.9 + roll() * 9.4, z = 0.1 + roll() * 1.2, r = 0.14 + 0.3 * roll(), a = roll() * 6;
    colour.strokeStyle = `rgba(250,250,246,${0.22 + 0.25 * roll()})`; colour.lineWidth = 0.012 + 0.014 * roll();
    trace(colour, Array.from({ length: 13 }, (_, i) => { const t = a + i / 12 * (2.4 + 2 * roll()), q = r * (1 + 0.12 * Math.sin(t * 5 + a)); return [x + Math.cos(t) * q, z + Math.sin(t) * q * 0.7]; })); colour.stroke();
  }
}

function* paintTail(s: Sheets, share: number, roll: () => number, own: Sail | null): Generator<void> {
  const { colour, form, wear } = s, tarred = own?.hide ?? TARRED;
  for (let k = 0; k < TAIL.vanes; k++) {
    yield settle(s);
    onPiece(s, SHEET.pieces[k], share, ...VANE, () => {
      const L = TAIL.length(k), side = k < 4 ? 1 : k > 4 ? -1 : 0;
      if (!own) {
        colour.fillStyle = ["#dcd9ce", "#cfcabb", "#e2dfd5"][Math.floor(roll() * 3)]; colour.fillRect(0, -1, 3, 2);
        form.fillStyle = "rgb(128,200,238)"; form.fillRect(0, -1, 3, 2);
        const dip = wear.createLinearGradient(0, 0, L, 0);
        for (const [t, v] of [[0, 104], [0.6, 128], [0.8, 180], [1, 235]] as const) dip.addColorStop(t, `rgb(0,0,${v})`);
        wear.fillStyle = dip; wear.fillRect(0, -1, 3, 2);
      }
      seam(s, [[0.7 + roll() * 0.4, -0.25], [0.7 + roll() * 0.4, 0.25]], 0.03, own ? 0.3 : 0.7);
      if (side) { const f = colour.createLinearGradient(0, side * 0.19, 0, side * 0.05); f.addColorStop(0, "rgba(40,38,36,0.5)"); f.addColorStop(1, "rgba(40,38,36,0)"); colour.fillStyle = f; colour.fillRect(0, -0.25, 3, 0.5); }
      for (let x = 0.2; x < L; x += 0.075) for (const w of [-1, 1]) { form.lineWidth = 0.025; form.strokeStyle = "rgba(160,200,235,0.3)"; form.beginPath(); form.moveTo(x, 0); form.lineTo(x + 0.13, w * 0.19); form.stroke(); }
      const rim: P[] = [];
      for (let j = 0; j <= 12; j++) { const v = 0.05 + 0.95 * j / 12; rim.push([v * L, TAIL.half(k, v) * 0.96]); }
      for (const w of [1, -1]) hem(s, rim.map(([x, y]): P => [x, y * w]), 0.036);
      sleeve(s, [[0, 0], [L * 0.5, 0], [L * 0.94, 0]], 0.036, 0.022, own?.sleeves[1] ?? ASH, roll);
      colour.fillStyle = tarred; colour.fillRect(0, -0.25, 0.17, 0.5); form.fillStyle = "rgb(180,140,8)"; form.fillRect(0, -0.25, 0.17, 0.5);
      stitch(s, [[0.15, -0.25], [0.15, 0.25]], "rgba(214,206,190,0.6)");
    });
  }
  const plain = (i: number, a: string, b: string): void => onPiece(s, SHEET.pieces[i], share, 1, 1, () => { const f = colour.createLinearGradient(0, 0, 1, 0); f.addColorStop(0, a); f.addColorStop(1, b); colour.fillStyle = f; colour.fillRect(0, -1, 1, 2); form.fillStyle = "rgb(128,212,150)"; form.fillRect(0, -1, 1, 2); });
  plain(PENNANT, own?.ribbon[0] ?? "#a5633f", own?.ribbon[1] ?? "#c79a74"); plain(TELL, own?.ribbon[0] ?? "#8a4a34", own?.ribbon[1] ?? "#b98a6a");
}
