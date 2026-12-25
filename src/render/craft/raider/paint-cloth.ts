// The raider's sails: black with soot, rust-red where they have been mended with what others have lost,
// scorched, torn, and never washed. Against the light one sees how little is left of them.
import { dice, settle, trace, type Painted, type Sheets } from "../paint";
import { amid, blot, bound, clothSheets, dim, field, finishCloth, folds, gusset, hollow, onPiece, onWing, patch, seam, sleeve, stitch, type Look, type P } from "../sew";
import { rowOf, type Sheet } from "../sheet";
import type { Plan } from "../skin";
import { RAGS } from "./plan";

export const SHEET: Sheet = {
  x0: 0.2, x1: 9.7, z0: -1.75, z1: 4.0, rows: 440,
  pieces: [...rowOf(RAGS.vanes, 3, 880, 44), { x: 0, y: 968, w: 1024, h: 18 }, { x: 0, y: 986, w: 1024, h: 18 }, { x: 0, y: 1004, w: 1024, h: 18 }],
};
export const SOOT = RAGS.vanes, RUST = SOOT + 1, CHAIN = SOOT + 2;

const LOOK: Look = { dye: [0.4, 0.36, 0.34], tint: [8, 7, 7], takes: 0.4, bleach: 0.12, thread: 1.4, thin: 0.36 };
const CLOTHS = ["#51463f", "#3e3734", "#685145", "#474340", "#765a42"], RUSTS = ["#7c5241", "#8a624a", "#6c4a3d"], IRON = "#241d1a";
/** Which panels were mended in red, right and left. */
const RED = [[2, 4], [0, 3]];

/** How much of a panel is torn off at a place across it. Always the same rags: every raider flies what it could get. */
export function torn(side: number, p: number, u: number): number {
  const n = Math.round(u * 9), h = Math.sin((n + 11 * p + 57 * side) * 12.9898) * 43758.5453, r = h - Math.floor(h);
  // Where a rib holds it least is lost; in between it hangs in tatters.
  return (0.05 + 0.4 * r * r) * Math.min(1, 6 * u * (1 - u) + 0.12) * (p === 5 ? 0.6 : p > 2 ? 1.1 : 1);
}
/** Whole pieces that are missing: here one looks through between the ribs. */
export function gone(side: number, p: number, u: number, v: number): boolean {
  const hole = (a: number, b: number, wide: number, long: number): boolean => ((u - a) / wide) ** 2 + ((v - b) / long) ** 2 < 1;
  if (side === 0) return (p === 1 && v > 0.42 && u > 0.12) || (p === 3 && hole(0.55, 0.5, 0.26, 0.17)) || (p === 5 && hole(0.4, 0.42, 0.3, 0.12));
  return (p === 2 && v > 0.55 && u < 0.8) || (p === 4 && hole(0.45, 0.6, 0.3, 0.16)) || (p === 0 && hole(0.6, 0.6, 0.25, 0.2));
}

export function* paintCloth(plan: Plan, share: number, smooth: number): Generator<void, Painted> {
  const s = clothSheets(share, "#38302b", "rgb(128,225,200)");
  for (let side = 0; side < 2; side++) {
    yield* onWing(s, SHEET, share, side, () => paintWing(s, plan, side, dice(side ? 613 : 1313)));
    yield settle(s);
  }
  paintRags(s, share, dice(99));
  yield settle(s);
  return yield* finishCloth(s, share, smooth, LOOK);
}

function* paintWing(s: Sheets, plan: Plan, side: number, roll: () => number): Generator<void> {
  const { colour, form, wear } = s, { ribs } = plan, n = ribs.length - 1;
  for (let p = 0; p < n; p++) {
    const a = ribs[p], b = ribs[p + 1], red = RED[side].includes(p);
    for (let k = 0; k < 3; k++) {
      field(colour, a, b, k / 3, (k + 1) / 3, 0, 1, red ? RUSTS[(k + p) % 3] : CLOTHS[Math.floor(roll() * CLOTHS.length)]);
      dim(s, a, b, k / 3, (k + 1) / 3, 0, 1, 0.5 + 0.5 * roll());
    }
    for (let k = 1; k < 3; k++) seam(s, [0, 1, 2, 3, 4].map((j) => amid(a, b, k / 3, j / 4)), 0.09, 0.5);
    const v = 0.3 + 0.3 * roll(); seam(s, [0, 1, 2, 3].map((i) => amid(a, b, i / 3, v + 0.03 * i)), 0.1, 0.5);
    folds(s, a, b, 6, roll); folds(s, b, a, 6, roll);
    // Scorched from the free edge inwards, and frayed along the thread.
    for (let c = 0; c < 5; c++) field(colour, a, b, 0, 1, 0.5 + 0.09 * c + 0.03 * roll(), 1, "rgba(16,12,11,0.2)");
    colour.lineCap = "butt";
    for (let k = 0; k < 46; k++) {
      const u = roll(), from = 0.55 + 0.4 * roll(), pts = [amid(a, b, u, from), amid(a, b, u + 0.02 * (roll() - 0.5), from + 0.12 + 0.2 * roll())], pale = roll() < 0.4;
      colour.lineWidth = 0.012 + 0.03 * roll(); colour.strokeStyle = pale ? `rgba(150,112,82,${0.2 + 0.3 * roll()})` : `rgba(10,8,8,${0.3 + 0.4 * roll()})`; trace(colour, pts); colour.stroke();
      form.lineWidth = 0.02; form.strokeStyle = "rgba(84,225,150,0.6)"; trace(form, pts); form.stroke();
    }
    colour.lineCap = "round";
    yield settle(s);
  }
  for (let k = 0; k < 11; k++) {
    const p = k % n; patch(s, amid(ribs[p], ribs[p + 1], 0.2 + 0.6 * roll(), 0.1 + 0.6 * roll()), 0.14 + 0.3 * roll(), 0.14 + 0.32 * roll(), (roll() - 0.5) * 0.8, roll() < 0.5 ? RUSTS[k % 3] : ["#6b5a47", "#4c4038", "#7a6a55"][k % 3], roll, 0.9);
  }
  for (let r = 0; r <= n; r++) hollow(s, ribs[r], 0.7, 0.5, "10,8,8");
  for (let r = 1; r <= n; r++) sleeve(s, ribs[r], 0.17, 0.09, IRON, roll);
  bound(s, plan.edge, 0.3, 0.26, IRON);
  gusset(s, [plan.wrist[0] + 0.05, plan.wrist[1] + 0.12], 0.36, 1.1, IRON, roll); gusset(s, plan.elbow, 0.26, 1.2, IRON, roll);
  // Lashed together, not sewn: big stitches of wire over the worst tears.
  for (let k = 0; k < 7; k++) { const p = Math.floor(roll() * n), u = 0.25 + 0.5 * roll(), v = 0.2 + 0.4 * roll(); stitch(s, [amid(ribs[p], ribs[p + 1], u, v), amid(ribs[p], ribs[p + 1], u + 0.1, v + 0.25)], "rgba(170,140,110,0.8)", 0.07, 0.06); }
  for (let k = 0; k < 22; k++) blot(wear, [0.6 + roll() * 7.5, -1 + roll() * 4], 0.2 + roll() * 0.6, 0.8 + roll() * 1.6, roll() < 0.75 ? "0,150,0" : "46,0,0");
}

function paintRags(s: Sheets, share: number, roll: () => number): void {
  const { colour, form } = s;
  for (let k = 0; k < RAGS.vanes; k++) onPiece(s, SHEET.pieces[k], share, 2, 0.4, () => {
    colour.fillStyle = k % 2 ? RUSTS[k % 3] : CLOTHS[k]; colour.fillRect(0, -1, 3, 2); form.fillStyle = "rgb(128,225,170)"; form.fillRect(0, -1, 3, 2);
    const f = colour.createLinearGradient(0, 0, RAGS.length(k), 0); f.addColorStop(0.2, "rgba(12,10,9,0)"); f.addColorStop(1, "rgba(12,10,9,0.85)"); colour.fillStyle = f; colour.fillRect(0, -1, 3, 2);
    sleeve(s, [[0, 0], [RAGS.length(k) * 0.95, 0]], 0.05, 0.03, IRON, roll);
  });
  const strip = (i: number, a: string, b: string): void => onPiece(s, SHEET.pieces[i], share, 1, 1, () => {
    const f = colour.createLinearGradient(0, 0, 1, 0); f.addColorStop(0, a); f.addColorStop(1, b); colour.fillStyle = f; colour.fillRect(0, -1, 1, 2);
    form.fillStyle = "rgb(128,225,110)"; form.fillRect(0, -1, 1, 2);
    // Streaks along it, and dirt in soft spots.
    for (let k = 0; k < 40; k++) { const x = roll(); colour.fillStyle = roll() < 0.55 ? "rgba(12,10,9,0.35)" : "rgba(160,120,90,0.18)"; colour.fillRect(x, roll() - 0.5, 0.05 + 0.2 * roll(), 0.02 + 0.06 * roll()); }
  });
  strip(SOOT, "#2e2825", "#1c1816"); strip(RUST, "#75503f", "#46322a");
  // Links: iron, light on their upper side.
  onPiece(s, SHEET.pieces[CHAIN], share, 1, 1, () => {
    colour.fillStyle = "#1d1917"; colour.fillRect(0, -1, 1, 2); form.fillStyle = "rgb(128,130,0)"; form.fillRect(0, -1, 1, 2);
    for (let k = 0; k < 24; k += 2) { colour.fillStyle = "#6a5a4c"; colour.fillRect(k / 24, -0.35, 0.03, 0.4); }
  });
}
