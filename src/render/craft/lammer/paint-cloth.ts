// The Lammer's sails: canvas of thirty years, cut from whatever was to be had: old sails, tents, the
// awning of some haven. Cream, ochre, rust and washed-out blue, sewn over and over again.
import { dyeCloth, letGo, type Sail } from "../dyes";
import { dice, type Painted, settle, type Sheets, trace } from "../paint";
import type { SailId } from "../sails";
import { amid, blot, bound, dim, field, finishCloth, folds, gusset, hem, hollow, layOut, on, onPiece, onWing, patch, seam, sleeve, dyed, swatch, type Look, type P } from "../sew";
import { rowOf, type Sheet } from "../sheet";
import type { Plan } from "../skin";
import { FEATHER, PANELS, WEDGE, WING } from "./plan";
import { SAILS } from "./sails";

const FINGERS = WING.ribs.length - PANELS;
export const SHEET: Sheet = {
  x0: 0.42, x1: 9, z0: -1.8, z1: 4.4, rows: 360,
  pieces: [...rowOf(WEDGE.vanes, 3, 720, 34), ...rowOf(FINGERS, 2, 856, 48), { x: 0, y: 1000, w: 1024, h: 8 }, { x: 0, y: 1008, w: 1024, h: 8 }, { x: 0, y: 1016, w: 1024, h: 8 }],
};
export const BEARD = WEDGE.vanes + FINGERS, TELL = BEARD + 1, PENNANT = BEARD + 2;

const LOOK: Look = { dye: [0.36, 0.34, 0.33], tint: [18, 15, 13], takes: 0.35, bleach: 0.54, thread: 1.3, thin: 0.86 };
const CREAM = "#d6c9aa", TONES = ["#d8ccb0", "#cbb48a", "#ddd3bc", "#bca27a", "#b3ab9a", "#c9bb9b", "#a97f5c", "#cfc3a8", "#a2a29c", "#d3c5a4"], HIDE = "#5a3a26", OAK = "#7d6a4e";

/** What a vane's piece of the sheet shows, and that of a wing's feather, which is told in shares of its length: so long, and so wide. */
const VANE = [4.9 * 1.02, 0.45 * 2.2] as const, QUILL = [1.02, 0.69 * 2.2] as const;
/** Lengths of canvas side by side in a panel. */
const strips = (p: number): number => p === 0 ? 4 : p < 4 ? 2 : 3;

/** Without a `sail` it wears the canvas it was built with. */
export function* paintCloth(plan: Plan, share: number, smooth: number, sail: SailId | null = null): Generator<void, Painted> {
  const own = sail ? SAILS[sail] ?? null : null, s = yield* layOut(share, own?.cloth ?? CREAM);
  try {
    if (own) yield* dyeCloth(s, SHEET, share, plan, own, strips, (k) => k < WEDGE.vanes ? VANE : QUILL, BEARD, dice(47));
    for (let side = 0; side < 2; side++) {
      yield* onWing(s, SHEET, share, side, () => paintWing(s, plan, side, dice(side ? 5501 : 881), own));
      yield settle(s);
    }
    swatch(s, share, "#5b6f7e", "rgba(222,212,190,0.9)", "#3d2c1e", dice(5));
    yield* paintVanes(s, share, dice(412), own);
    yield settle(s);
    return yield* finishCloth(s, share, smooth, own?.look ?? LOOK);
  } finally { letGo(s); }
}

/** What each panel was made of last time: body outwards, right and left. */
const CUT = [["#cdbb94", "#dacfb5", "#b8936a", "#d3c7ab", "#c2ae88"], ["#d8ccae", "#b5ae9e", "#d3c29c", "#ae8059", "#cfc2a5"]];

function* paintWing(s: Sheets, plan: Plan, side: number, roll: () => number, own: Sail | null): Generator<void> {
  const { colour, wear } = s, { ribs, hems } = plan, tones = own?.patches ?? TONES, hide = own?.hide ?? HIDE, oak = own?.sleeves[0] ?? OAK, sewn = own?.plain ? 0.3 : 1.1;
  for (let p = 0; p < PANELS; p++) {
    const a = ribs[p], b = ribs[p + 1], many = strips(p);
    if (!own) field(colour, a, b, 0, 1, 0, 1, CUT[side][p]);
    // One panel was the awning of a haven once: broad stripes, nearly gone.
    if (!own && p === (side ? 1 : 3)) for (let k = 0; k < 6; k += 2) field(colour, a, b, k / 6, (k + 1) / 6, 0, 1, side ? "rgba(156,96,66,0.42)" : "rgba(104,116,120,0.4)");
    for (let k = 0; k < many; k++) { const t = roll() - 0.5; dim(s, a, b, k / many, (k + 1) / many, 0, 1, 0.82 + 0.34 * t); field(colour, a, b, k / many, (k + 1) / many, 0, 1, t > 0 ? `rgba(250,240,214,${t * 0.5})` : `rgba(70,50,32,${-t * 0.4})`); }
    yield settle(s);
    // Cloths replaced as they tore: across the whole width, mostly at the hem.
    if (own) { const v = 0.3 + 0.4 * roll(); seam(s, [0, 1, 2, 3, 4].map((i) => amid(a, b, i / 4, v)), 0.11, sewn); }
    else for (const [v0, v1] of [[0.66 + 0.1 * roll(), 1], [0.3 + 0.1 * roll(), 0.5 + 0.1 * roll()]]) if (roll() < 0.75) {
      dim(s, a, b, 0, 1, v0, v1, 0.6 + 0.4 * roll());
      field(colour, a, b, 0, 1, v0, v1, TONES[Math.floor(roll() * TONES.length)]);
      seam(s, [0, 1, 2, 3, 4].map((i) => amid(a, b, i / 4, v0)), 0.11, 1.1);
    }
    for (let k = 1; k < many; k++) { const down: P[] = []; for (let j = 0; j <= 10; j++) down.push(amid(a, b, k / many, j / 10)); seam(s, down, 0.09, sewn); }
    if (!own) dyed(s, a, b, [0.92, 0.92], 14, 0.16);
    yield settle(s);
    folds(s, a, b, 8, roll); folds(s, b, a, 8, roll);
    yield settle(s);
  }
  // Patches on patches; on a sail fewer of them.
  for (let k = 0; k < (own?.plain ? 0 : own ? 8 : 13); k++) {
    const p = k % PANELS, c = amid(ribs[p], ribs[p + 1], 0.2 + roll() * 0.6, 0.15 + roll() * 0.7), w = 0.16 + roll() * 0.36, h = 0.16 + roll() * 0.4, turn = (roll() - 0.5) * 0.5;
    patch(s, c, w, h, turn, tones[Math.floor(roll() * tones.length)], roll, 0.86);
    if (roll() < 0.35) patch(s, [c[0] + w * 0.5, c[1] + h * 0.4], w * 0.5, h * 0.45, turn + 0.3, tones[Math.floor(roll() * tones.length)], roll, 0.9);
    if (k % 4 === 3) yield settle(s);
  }
  yield settle(s);
  for (let r = 0; r <= PANELS; r++) { hollow(s, ribs[r], 0.95, 0.42); yield settle(s); }
  for (const [p, line] of hems.entries()) { if (p === 3) yield settle(s); hem(s, line, 0.24); }
  yield settle(s);
  for (let r = 1; r <= PANELS; r++) sleeve(s, ribs[r], 0.27, 0.15, oak, roll);
  yield settle(s);
  bound(s, plan.edge, 0.5, 0.42, hide);
  yield settle(s);
  gusset(s, [plan.wrist[0] + 0.12, plan.wrist[1] + 0.2], 0.6, 1.1, hide, roll);
  gusset(s, [plan.elbow[0], plan.elbow[1] + 0.1], 0.46, 1.25, hide, roll);
  gusset(s, on(ribs[0], 1), 0.3, 1.3, hide, roll);
  for (let r = 1; r <= PANELS; r++) gusset(s, on(ribs[r], 1), 0.19, 1.3, oak, roll);
  yield settle(s);
  blot(wear, [plan.elbow[0], plan.elbow[1] + 0.6], 0.8, 1.6, "0,150,0"); blot(wear, [plan.wrist[0], plan.wrist[1] + 0.6], 0.8, 1.6, "0,150,0"); blot(wear, [1.1, 0.9], 0.8, 1.7, "0,140,0");
  yield settle(s);
  for (let k = 0; k < 20; k++) { blot(wear, [1 + roll() * 7, 0.1 + roll() * 4], 0.2 + roll() * 0.6, 0.8 + roll() * 2, roll() < 0.6 ? "0,60,0" : "80,0,0"); if (k % 7 === 6) yield settle(s); }
  for (let k = 0; k < 9; k++) blot(wear, [1.3 + k * 0.85, 0.2 + 0.5 * roll()], 0.8, 1.2, "80,0,0");
}

/** Feathers of wing and tail: dark at the end, each from another bolt, with slanting folds from the shaft. */
function* paintVanes(s: Sheets, share: number, roll: () => number, own: Sail | null): Generator<void> {
  const { colour, form, wear } = s, tail = WEDGE.vanes, hide = own?.hide ?? HIDE, oak = own?.sleeves[1] ?? OAK;
  for (let i = 0; i < tail + FINGERS; i++) {
    const wing = i >= tail, r = PANELS + i - tail, [long, wide] = wing ? QUILL : VANE, L = wing ? 1 : WEDGE.length(i), half = wide / 2.2, step = wing ? 0.03 : 0.12;
    yield settle(s);
    onPiece(s, SHEET.pieces[i], share, long, wide, () => {
      if (!own) {
        colour.fillStyle = TONES[Math.floor(roll() * TONES.length)]; colour.fillRect(0, -2, 5, 4);
        form.fillStyle = "rgb(128,212,225)"; form.fillRect(0, -2, 5, 4);
        const dye = wear.createLinearGradient(L * 0.42, 0, L * 0.86, 0);
        dye.addColorStop(0, "rgb(0,0,0)"); dye.addColorStop(1, "rgb(0,0,235)");
        wear.fillStyle = dye; wear.fillRect(0, -2, 5, 4);
      }
      for (let x = step; x < L; x += step) for (const w of [-1, 1]) {
        form.lineWidth = step * 0.35; form.strokeStyle = "rgba(160,212,220,0.28)"; form.beginPath(); form.moveTo(x, 0); form.lineTo(x + step * 1.6, w * half); form.stroke();
      }
      // A cloth let in across it, and the dirt of the one that lies above.
      const at = L * (0.25 + 0.35 * roll()), to = at + L * (0.12 + 0.12 * roll());
      if (!own) { colour.fillStyle = TONES[Math.floor(roll() * TONES.length)]; colour.globalAlpha = 0.8; colour.fillRect(at, -2, to - at, 4); colour.globalAlpha = 1; }
      for (const x of [at, to]) { colour.fillStyle = "rgba(48,36,24,0.55)"; colour.fillRect(x, -2, step * 0.22, 4); form.fillStyle = "rgb(172,214,130)"; form.fillRect(x - step * 0.3, -2, step * 0.6, 4); }
      const f = colour.createLinearGradient(0, half, 0, half * 0.2); f.addColorStop(0, "rgba(40,28,20,0.5)"); f.addColorStop(1, "rgba(40,28,20,0)");
      colour.fillStyle = f; colour.fillRect(0, 0, 5, half);
      const lower: P[] = [], upper: P[] = [];
      for (let j = 0; j <= 24; j++) {
        const v = 0.03 + 0.97 * j / 24;
        lower.push([v * L, 0.95 * (wing ? FEATHER.behind(r, v) : WEDGE.half(i, v))]); upper.push([v * L, -0.95 * (wing ? FEATHER.ahead(r, v) : WEDGE.half(i, v))]);
      }
      // (Along a wing's feather a metre is six times shorter on the sheet than across it: its edges are drawn as fields.)
      for (const line of [lower, upper]) {
        const sign = line === lower ? 1 : -1, inner = line.map(([x, y]): P => [x, y - sign * 0.055]), outer = line.map(([x, y]): P => [x, y + sign * 0.2]);
        trace(colour, [...outer, ...[...inner].reverse()], true); colour.fillStyle = "rgba(70,54,38,0.72)"; colour.fill();
        trace(form, [...outer, ...[...inner].reverse()], true); form.fillStyle = "rgb(178,212,70)"; form.fill();
      }
      colour.fillStyle = oak; colour.fillRect(0, -0.045, L * 0.97, 0.09); form.fillStyle = "rgb(190,170,10)"; form.fillRect(0, -0.045, L * 0.97, 0.09);
      for (let x = step; x < L * 0.96; x += step * (0.8 + 0.6 * roll())) { colour.fillStyle = "rgba(48,36,26,0.65)"; colour.fillRect(x, -0.075, step * 0.16, 0.15); form.fillStyle = "rgb(222,190,10)"; form.fillRect(x, -0.075, step * 0.16, 0.15); }
      colour.fillStyle = hide; colour.fillRect(0, -2, L * 0.07, 4); form.fillStyle = "rgb(180,110,8)"; form.fillRect(0, -2, L * 0.07, 4);
    });
  }
  const plain = (i: number, tone: string, end: string): void => onPiece(s, SHEET.pieces[i], share, 1, 1, () => {
    const f = colour.createLinearGradient(0, 0, 1, 0); f.addColorStop(0, tone); f.addColorStop(1, end); colour.fillStyle = f; colour.fillRect(0, -1, 1, 2);
  });
  plain(BEARD, "#1d1815", "#3a2f28"); plain(TELL, own?.ribbon[1] ?? "#d2c4a2", "#a8926c"); plain(PENNANT, own?.ribbon[0] ?? "#7a5038", own?.ribbon[1] ?? "#a98a6c");
}
