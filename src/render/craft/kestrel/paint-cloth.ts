// The Kestrel's cloth. Over the arms sailcloth stained with madder, rust-red, and on it dark drops in rows as they lie on the bird's back.
// The long feathers behind the wrist were left as pale as they were woven, barred with brown, and only their upper side was dipped in
// slate: dark from above, light against the sky. The tail is grey, with one broad black bar and a white rim.
import { dyeCloth, letGo, type Sail } from "../dyes";
import { dice, settle, trace, type Painted, type Sheets } from "../paint";
import type { SailId } from "../sails";
import { amid, blot, bound, dim, field, finishCloth, folds, gusset, hem, hollow, layOut, on, onPiece, onWing, patch, seam, sleeve, stitch, swatch, type Look, type P } from "../sew";
import { rowOf, type Sheet } from "../sheet";
import type { Plan } from "../skin";
import { FAN, FEATHER, PANELS, WING } from "./plan";
import { SAILS } from "./sails";

const QUILLS = WING.ribs.length - PANELS;
export const SHEET: Sheet = {
  x0: 0.25, x1: 3.4, z0: -0.95, z1: 1.9, rows: 336,
  pieces: [...rowOf(FAN.vanes, 4, 674, 44), ...rowOf(QUILLS, 2, 808, 48), { x: 0, y: 1004, w: 1024, h: 9 }, { x: 0, y: 1014, w: 1024, h: 9 }],
};
export const JESS = FAN.vanes + QUILLS, TELL = JESS + 1;

const LOOK: Look = { dye: [0.29, 0.32, 0.37], tint: [15, 17, 21], takes: 0.34, bleach: 0.32, thread: 0.85, thin: 0.9, lined: true, even: 0.6 };
const RUST = ["#80583f", "#755039", "#8b6449", "#7b543c"], PALE = "#dccfb4", GREY = "#838d96", HIDE = "#3b2a22", ASH = "#a08a66", BLACK = "24,23,25";

/** What a vane's piece of the sheet shows: so long, and so wide (m). And that of a wing's feather, told in shares of its length. */
const VANE = [2.42 * 1.02, 0.22 * 2.2] as const, QUILL = [1.02, 0.4 * 2.2] as const;

/** Without a `sail` it wears the cloth it was built with. */
export function* paintCloth(plan: Plan, share: number, smooth: number, sail: SailId | null = null): Generator<void, Painted> {
  const own = sail ? SAILS[sail] ?? null : null, s = yield* layOut(share, own?.cloth ?? RUST[0], "rgb(128,196,225)");
  try {
    if (own) yield* dyeCloth(s, SHEET, share, plan, own, () => 2, (k) => k < FAN.vanes ? VANE : QUILL, JESS, dice(311));
    for (let side = 0; side < 2; side++) {
      yield* onWing(s, SHEET, share, side, () => paintWing(s, plan, dice(side ? 3907 : 1213), own));
      yield settle(s);
    }
    swatch(s, share, "#c2ae88", "rgba(120,62,38,0.85)", "#2c2b2e", dice(5));
    yield* paintFeathers(s, share, dice(97), own);
    yield settle(s);
    return yield* finishCloth(s, share, smooth, own?.look ?? LOOK);
  } finally { letGo(s); }
}

/** One dark mark, as a finger leaves it: broad behind, drawn out to the front, and no two alike. In three coats, so that it has run a little into the cloth. */
function drop(s: Sheets, [x, z]: P, r: number, deep: number, roll: () => number): void {
  const lean = 0.5 * (roll() - 0.5), long = 1.7 + 1.3 * roll(), blunt = 0.55 + 0.35 * roll(), dents = Array.from({ length: 12 }, () => 0.8 + 0.35 * roll());
  for (const [k, share] of [[1.3, 0.22], [1.12, 0.36], [0.9, 0.7]] as const) {
    const pts: P[] = dents.map((d, i) => { const a = i / 12 * 2 * Math.PI, c = Math.cos(a), far = c * r * k * (c < 0 ? long : blunt); return [x + Math.sin(a) * r * k * d * (0.62 + 0.3 * c) + lean * far, z + far]; });
    trace(s.colour, pts, true); s.colour.fillStyle = `rgba(${BLACK},${deep * share})`; s.colour.fill();
  }
}

function* paintWing(s: Sheets, plan: Plan, roll: () => number, own: Sail | null): Generator<void> {
  const { colour, form, wear } = s, { ribs, hems } = plan, hide = own?.hide ?? HIDE, ash = own?.sleeves[0] ?? ASH, sewn = own?.plain ? 0.35 : 0.8;
  for (let p = 0; p < PANELS; p++) {
    const a = ribs[p], b = ribs[p + 1];
    if (!own) for (let k = 0; k < 2; k++) {
      field(colour, a, b, k / 2, (k + 1) / 2, 0, 1, RUST[Math.floor(roll() * RUST.length)]);
      dim(s, a, b, k / 2, (k + 1) / 2, 0, 1, 0.8 + 0.2 * roll());
      // Paler along the arm, where the sun and hands have been at it, deeper at the hem.
      for (let c = 0; c < 4; c++) field(colour, a, b, k / 2, (k + 1) / 2, 0, 0.22 - 0.045 * c, "rgba(214,170,124,0.13)");
      for (let c = 0; c < 5; c++) field(colour, a, b, k / 2, (k + 1) / 2, 0.74 + 0.045 * c, 1, "rgba(74,38,26,0.16)");
    }
    yield settle(s);
    // Drops in rows, each row between two of the last.
    if (!own) for (let r = 0; r < 8; r++) { const many = 5 - (p === 1 ? 1 : 0); for (let k = 0; k < many; k++) if (roll() > 0.14) drop(s, amid(a, b, Math.min(0.96, (k + 0.25 + (r % 2) * 0.5 + 0.34 * (roll() - 0.5)) / many), 0.12 + 0.104 * r + 0.045 * (roll() - 0.5)), 0.021 + 0.013 * roll() + 0.0022 * r, 0.7 + 0.3 * roll(), roll); }
    yield settle(s);
    // Two lengths side by side, and the edge of the shorter coverts across them.
    seam(s, [0, 1, 2, 3, 4, 5, 6].map((j) => amid(a, b, 0.5, j / 6)), 0.036, sewn);
    if (!own?.plain) { const v = 0.4 + 0.03 * roll(); seam(s, [0, 1, 2, 3, 4].map((i) => amid(a, b, i / 4, v)), 0.034, 0.6 * sewn); }
    folds(s, a, b, 5, roll, 1); folds(s, b, a, 5, roll, 1);
    yield settle(s);
  }
  // The strip before the arm: rust as well, with small drops.
  if (!own) for (let k = 0; k < 13; k++) { const t = (k + 0.5) / 13, i = Math.min(plan.edge.length - 2, Math.floor(t * 10)), e = plan.edge[i], x = e[0]; drop(s, [x + 0.08, e[1] + 0.16 + 0.05 * (k % 2)], 0.017, 0.7, roll); }
  if (!own?.plain) for (const [p, tone] of [[0, "#8c4a30"], [2, "#c9b48f"]] as const) patch(s, amid(ribs[p], ribs[p + 1], 0.35 + 0.3 * roll(), 0.35 + 0.35 * roll()), 0.07 + 0.05 * roll(), 0.08 + 0.05 * roll(), (roll() - 0.5) * 0.4, own?.patches[0] ?? tone, roll, 0.85);
  yield settle(s);
  for (let r = 0; r <= PANELS; r++) hollow(s, ribs[r], 0.34, 0.44, "36,22,16");
  yield settle(s);
  for (const line of hems) hem(s, line, 0.07);
  for (let r = 1; r <= PANELS; r++) sleeve(s, ribs[r], 0.075, 0.045, ash, roll);
  yield settle(s);
  bound(s, plan.edge, 0.17, 0.15, hide);
  gusset(s, [plan.wrist[0] + 0.04, plan.wrist[1] + 0.07], 0.19, 1.05, hide, roll);
  gusset(s, [plan.elbow[0], plan.elbow[1] + 0.04], 0.15, 1.2, hide, roll);
  gusset(s, on(ribs[0], 1), 0.1, 1.3, hide, roll);
  for (let r = 1; r <= PANELS; r++) gusset(s, on(ribs[r], 1), 0.058, 1.3, own?.sleeves[1] ?? "#4a3527", roll);
  yield settle(s);
  blot(wear, [plan.elbow[0], plan.elbow[1] + 0.2], 0.24, 1.4, "0,130,0"); blot(wear, [plan.wrist[0], plan.wrist[1] + 0.2], 0.24, 1.3, "0,130,0"); blot(wear, [0.6, 0.3], 0.26, 1.4, "0,140,0");
  for (let k = 0; k < 10; k++) blot(wear, [0.5 + roll() * 2.2, roll() * 1.4], 0.08 + roll() * 0.2, 0.8 + roll() * 1.6, roll() < 0.4 ? "0,50,0" : "78,0,0");
  form.lineWidth = 0.01;
}

/** The tail's vanes, then the wing's feathers: each cut from one length along its quill, with fine slanting folds. */
function* paintFeathers(s: Sheets, share: number, roll: () => number, own: Sail | null): Generator<void> {
  const { colour, form, wear } = s, tail = FAN.vanes, hide = own?.hide ?? HIDE, ash = own?.sleeves[1] ?? ASH;
  for (let i = 0; i < tail + QUILLS; i++) {
    const wing = i >= tail, r = PANELS + i - tail, [long, wide] = wing ? QUILL : VANE, L = wing ? 1 : FAN.length(i), half = wide / 2.2, step = wing ? 0.022 : 0.06;
    yield settle(s);
    onPiece(s, SHEET.pieces[i], share, long, wide, () => {
      if (!own) {
        colour.fillStyle = wing ? PALE : GREY; colour.fillRect(0, -1, 4, 2);
        const t = roll() - 0.5; colour.fillStyle = t > 0 ? `rgba(246,240,224,${0.4 * t})` : `rgba(48,46,48,${-0.36 * t})`; colour.fillRect(0, -1, 4, 2);
        form.fillStyle = `rgb(128,196,${200 + Math.floor(40 * roll())})`; form.fillRect(0, -1, 4, 2);
        if (wing) {
          // Bars across the pale vane behind the quill, not quite straight and not quite through; the end is dark on both sides.
          for (let x = 0.2 + 0.02 * roll(); x < 0.8; x += 0.074) {
            const w = 0.016 + 0.01 * roll(), slant = 0.03 + 0.01 * roll(), far = half * (0.7 + 0.25 * roll());
            trace(colour, [[x, 0.012], [x + w, 0.012], [x + w * 0.8 + slant, far], [x + slant, far * 0.96]], true); colour.fillStyle = `rgba(92,58,40,${0.5 + 0.2 * roll()})`; colour.fill();
          }
          for (let c = 0; c < 4; c++) { colour.fillStyle = "rgba(46,44,48,0.3)"; const x = 0.8 + 0.045 * c; trace(colour, [[x, 1], [1.1, 1], [1.1, -1], [x - 0.12, -1]], true); colour.fill(); }
          // Dipped: the outer ones to the root, the inner ones only at their end.
          const from = r > 5 ? 0.02 : 0.32 - 0.1 * (r - 3), dip = wear.createLinearGradient(from, 0, from + 0.3, 0);
          dip.addColorStop(0, r > 5 ? "rgb(0,0,190)" : "rgb(0,0,60)"); dip.addColorStop(1, "rgb(0,0,235)"); wear.fillStyle = dip; wear.fillRect(0, -1, 4, 2);
        } else {
          // Darker where the next one lies over it. The bar is a good hand broad, the rim behind it as good as white.
          const f = colour.createLinearGradient(0, -half, 0, half); f.addColorStop(i > 5 ? 1 : 0, "rgba(40,42,48,0.42)"); f.addColorStop(i > 5 ? 0.35 : 0.65, "rgba(40,42,48,0)"); if (i !== 5) { colour.fillStyle = f; colour.fillRect(0, -1, 4, 2); }
          const bar = L - 0.47, end = L - 0.1, wavy = (x: number): P[] => Array.from({ length: 9 }, (_, k): P => [x + 0.018 * Math.sin(k * 2.1 + i) + 0.03 * Math.abs(k / 4 - 1), (k / 4 - 1) * half * 1.2]);
          for (const [x, a] of [[bar - 0.05, 0.3], [bar - 0.02, 0.45], [bar, 0.92]] as const) { trace(colour, [...wavy(x), ...wavy(end).reverse()], true); colour.fillStyle = `rgba(${BLACK},${a})`; colour.fill(); }
          trace(colour, [...wavy(end), [L + 0.3, half * 1.2], [L + 0.3, -half * 1.2]], true); colour.fillStyle = "#c9c1af"; colour.fill();
          // The outer ones are barred thinly as well.
          if (i < 2 || i > tail - 3) for (let x = 0.5; x < bar - 0.15; x += 0.2) { colour.fillStyle = `rgba(${BLACK},0.4)`; colour.fillRect(x, i < 2 ? -half : 0, 0.05, half); }
        }
      }
      for (let x = step; x < L; x += step) for (const w of [-1, 1]) { form.lineWidth = step * 0.4; form.strokeStyle = "rgba(160,196,220,0.3)"; form.beginPath(); form.moveTo(x, 0); form.lineTo(x + step * 1.9, w * half); form.stroke(); }
      const lower: P[] = [], upper: P[] = [];
      for (let j = 0; j <= 24; j++) { const v = 0.04 + 0.96 * j / 24; lower.push([v * L, 0.96 * (wing ? FEATHER.behind(r, v) : FAN.half(i, v))]); upper.push([v * L, -0.96 * (wing ? FEATHER.ahead(r, v) : FAN.half(i, v))]); }
      // (Along a wing's feather a metre is three times shorter on the sheet than across it: its edges are drawn as fields.)
      for (const line of [lower, upper]) {
        const sign = line === lower ? 1 : -1, inner = line.map(([x, y]): P => [x, y - sign * 0.016]), outer = line.map(([x, y]): P => [x, y + sign * 0.1]);
        trace(colour, [...outer, ...[...inner].reverse()], true); colour.fillStyle = wing ? "rgba(58,42,32,0.6)" : "rgba(40,38,40,0.42)"; colour.fill();
        trace(form, [...outer, ...[...inner].reverse()], true); form.fillStyle = "rgb(178,206,90)"; form.fill();
      }
      if (!wing) stitch(s, lower.map(([x, y]): P => [x, y - 0.03]), "rgba(226,220,206,0.45)");
      colour.fillStyle = ash; colour.fillRect(0, -0.013, L * 0.96, 0.026); form.fillStyle = "rgb(188,160,10)"; form.fillRect(0, -0.013, L * 0.96, 0.026);
      for (let x = step * 2; x < L * 0.94; x += step * (1.6 + roll())) { colour.fillStyle = "rgba(40,30,24,0.7)"; colour.fillRect(x, -0.024, step * 0.22, 0.048); form.fillStyle = "rgb(220,188,10)"; form.fillRect(x, -0.024, step * 0.22, 0.048); }
      colour.fillStyle = hide; colour.fillRect(0, -1, L * 0.06, 2); form.fillStyle = "rgb(180,112,8)"; form.fillRect(0, -1, L * 0.06, 2);
    });
  }
  const plain = (i: number, a: string, b: string): void => onPiece(s, SHEET.pieces[i], share, 1, 1, () => { const f = colour.createLinearGradient(0, 0, 1, 0); f.addColorStop(0, a); f.addColorStop(1, b); colour.fillStyle = f; colour.fillRect(0, -1, 1, 2); form.fillStyle = "rgb(128,205,90)"; form.fillRect(0, -1, 1, 2); });
  plain(JESS, own?.ribbon[0] ?? "#4a3022", own?.ribbon[1] ?? "#6d4a34"); plain(TELL, own?.ribbon[1] ?? "#d8ccb2", "#a4977e");
}
