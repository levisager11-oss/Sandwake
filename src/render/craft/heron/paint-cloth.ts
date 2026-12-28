// The cloth of the Heron: waxed linen in sewn strips, bleached by the sun where a heron is pale and
// dyed slate where a heron's flight feathers are. Laced over the ribs, hemmed, patched.
import { dyeCloth, letGo, type Sail } from "../dyes";
import { dice, type Painted, settle, type Sheets } from "../paint";
import { amid, blot, bound, dim, dyed, field, finishCloth, folds, gusset, hem, hollow, layOut, onPiece, onWing, patch, seam, sleeve, stitch, swatch, type Look, type P } from "../sew";
import { rowOf, type Sheet } from "../sheet";
import type { Plan } from "../skin";
import type { SailId } from "../sails";
import { FAN } from "./plan";
import { SAILS } from "./sails";

export const SHEET: Sheet = {
  x0: 0.2, x1: 7.9, z0: -1.05, z1: 2.85, rows: 440,
  pieces: [...rowOf(FAN.vanes, 3, 880, 42), { x: 0, y: 1006, w: 1024, h: 9 }, { x: 0, y: 1015, w: 1024, h: 9 }],
};
/** The plumes at the nape, and the tell-tales at the ends of the ribs. */
export const PLUME = 9, TELL = 10;

const LOOK: Look = { dye: [0.3, 0.33, 0.38], tint: [15, 18, 21], takes: 0.3, bleach: 0.4, thread: 1, thin: 1 };
/** Where the slate begins on the body and on every rib. */
const DYE = [0.86, 0.78, 0.7, 0.57, 0.43, 0.34, 0.3];
const OXBLOOD = "#5b2a20", DARK = "#4a2219";

/** What a vane's piece of the sheet shows: so long, and so wide (m). */
const VANE = [2.55, 0.56] as const;

/** `share` 1 paints the sheet at its full size, 0.5 at half. Without a `sail` it wears the cloth it was built with. */
export function* paintCloth(plan: Plan, share: number, smooth: number, sail: SailId | null = null): Generator<void, Painted> {
  const own = sail ? SAILS[sail] ?? null : null, s = yield* layOut(share, own?.cloth ?? "#e2d8c2");
  try {
    if (own) yield* dyeCloth(s, SHEET, share, plan, own, (p) => p ? 2 : 3, () => VANE, FAN.vanes, dice(311));
    for (let side = 0; side < 2; side++) {
      yield* onWing(s, SHEET, share, side, () => paintWing(s, plan, dice(side ? 9127 : 4211), own));
      yield settle(s);
    }
    swatch(s, share, "#8d5f49", "rgba(226,206,172,0.9)", "#39291d", dice(5));
    yield* paintTail(s, share, dice(77), own);
    yield settle(s);
    return yield* finishCloth(s, share, smooth, own?.look ?? LOOK);
  } finally { letGo(s); }
}

/** Pale linen, slate where a heron's flight feathers are. */
function* undyed(s: Sheets, { ribs }: Plan, roll: () => number): Generator<void> {
  const { colour } = s;
  // Every panel was cut from another bolt of cloth, in strips of a slightly different tone.
  for (let p = 0; p < 6; p++) {
    const strips = p === 0 ? 3 : 2;
    if (p % 2) yield settle(s);
    for (let k = 0; k < strips; k++) {
      const t = roll();
      dim(s, ribs[p], ribs[p + 1], k / strips, (k + 1) / strips, 0, 1, 0.8 + 0.2 * t);
      field(colour, ribs[p], ribs[p + 1], k / strips, (k + 1) / strips, 0, 1, t < 0.33 ? `rgba(236,226,202,${0.25 + roll() * 0.4})` : t < 0.7 ? `rgba(186,168,134,${0.15 + roll() * 0.25})` : `rgba(204,184,156,${0.2 + roll() * 0.3})`);
    }
  }

  yield settle(s);
  // Dye. Each panel took it differently.
  for (let p = 0; p < 6; p++) {
    const drift = (roll() - 0.5) * 0.09;
    dyed(s, ribs[p], ribs[p + 1], [DYE[p] + drift, DYE[p + 1] + drift], 24, 0.2);
    yield settle(s);
  }
}

function* paintWing(s: Sheets, plan: Plan, roll: () => number, own: Sail | null): Generator<void> {
  const { colour, form, wear } = s, { ribs, hems } = plan, hide = own?.hide ?? OXBLOOD, dark = own?.hide ?? DARK, faint = own?.plain ? 0.16 : own ? 0.45 : 1, sewn = own?.plain ? 0.3 : 0.8;
  if (!own) yield* undyed(s, plan, roll);
  // (On a sail the strips only show in the light: its pattern runs on over them.)
  // The outer panels are cut in narrow strips that overlap like flight feathers.
  for (let p = 1; p < 6; p++) {
    const n = p < 2 ? 5 : 4, from = (DYE[p] + DYE[p + 1]) / 2 - 0.12;
    for (let k = 0; k < n; k++) {
      const u0 = k / n, u1 = (k + 1) / n, tone = roll() - 0.5, start = from + 0.06 * roll();
      dim(s, ribs[p], ribs[p + 1], u0, u1, start, 1, 0.85 + 0.3 * tone);
      // Each strip is lighter towards the edge that lies on top, and throws a thin shade on the next.
      field(colour, ribs[p], ribs[p + 1], u0, u1, start, 1, tone > 0 ? `rgba(255,248,228,${tone * 0.4 * faint})` : `rgba(30,26,24,${-tone * 0.42 * faint})`);
      const edge: P[] = [], shade: P[] = [];
      for (let j = 0; j <= 8; j++) { const v = start + (1 - start) * j / 8; edge.push(amid(ribs[p], ribs[p + 1], u1 - 0.012, v)); shade.push(amid(ribs[p], ribs[p + 1], u1 + 0.02, v)); }
      if (k < n - 1) {
        colour.lineCap = "butt";
        colour.lineWidth = 0.05; colour.strokeStyle = `rgba(20,16,14,${0.34 * faint})`; strokeOf(s, "colour", shade);
        colour.lineWidth = 0.022; colour.strokeStyle = `rgba(255,246,222,${0.62 * faint})`; strokeOf(s, "colour", edge);
        form.lineWidth = 0.05; form.strokeStyle = "rgba(168,208,150,0.9)"; strokeOf(s, "form", edge);
        colour.lineCap = "round";
      }
    }
    yield settle(s);
  }

  // Seams: down the middle of the panels, and across them where a strip was too short.
  for (let p = 0; p < 6; p++) {
    const strips = p === 0 ? 3 : 2, v = 0.3 + 0.24 * roll(), pts: P[] = [];
    for (let k = 1; k < strips; k++) {
      const down: P[] = [];
      for (let j = p < 3 ? 0 : 2; j <= 6; j++) down.push(amid(ribs[p], ribs[p + 1], k / strips, j / 10));
      seam(s, down, 0.058, sewn);
    }
    for (let i = 0; i <= 4; i++) pts.push(amid(ribs[p], ribs[p + 1], i / 4, v + 0.005 * i));
    seam(s, pts, 0.07, sewn);
    if (p % 3 === 2) yield settle(s);
  }
  for (let r = 0; r <= 6; r++) { if (r > 0) folds(s, ribs[r], ribs[r - 1], 9, roll); if (r < 6) folds(s, ribs[r], ribs[r + 1], 9, roll); if (r === 3) yield settle(s); }

  yield settle(s);
  // Patches, each from whatever cloth was at hand.
  const tones = own?.patches ?? ["#b39f78", "#ddd2b6", "#9c8d72", "#c0b08e", "#8f6b50"];
  for (let k = 0; k < (own?.plain ? 0 : 5); k++) {
    const p = (k * 2 + Math.floor(roll() * 2)) % 6, c = amid(ribs[p], ribs[p + 1], 0.3 + roll() * 0.4, 0.25 + roll() * 0.5);
    patch(s, c, 0.1 + roll() * 0.2, 0.08 + roll() * 0.2, (roll() - 0.5) * 0.35, tones[Math.floor(roll() * tones.length)], roll);
  }

  for (let r = 0; r <= 6; r++) { yield settle(s); hollow(s, ribs[r], r === 0 ? 0.7 : 0.62, r === 0 ? 0.5 : 0.36); }
  for (const [p, line] of hems.entries()) { if (p % 3 === 0) yield settle(s); hem(s, line); }
  yield settle(s);
  for (let r = 1; r <= 6; r++) { sleeve(s, ribs[r], r > 2 ? 0.2 : 0.18, 0.09, r === 6 ? hide : own?.sleeves[r > 2 ? 0 : 1] ?? (r > 2 ? "#8a7658" : "#6f5a40"), roll); if (r === 3) yield settle(s); }

  yield settle(s);
  // Leather where the wing takes the knocks: the leading edge, the wrist, the elbow, the waist.
  bound(s, plan.edge, 0.36, 0.3, hide);
  gusset(s, [plan.wrist[0] + 0.08, plan.wrist[1] + 0.1], 0.36, 1.05, dark, roll);
  gusset(s, [plan.elbow[0], plan.elbow[1] + 0.06], 0.27, 1.25, dark, roll);
  gusset(s, ribs[0][ribs[0].length - 1], 0.2, 1.3, "#6a5439", roll);
  for (let r = 1; r <= 6; r++) gusset(s, ribs[r][ribs[r].length - 1], 0.12, 1.3, "#57432a", roll);
  yield settle(s);

  // Oil from the joints, flung back by the air; dust along the front; the sun on the top.
  blot(wear, [plan.elbow[0], plan.elbow[1] + 0.35], 0.5, 1.5, "0,150,0");
  blot(wear, [plan.wrist[0] + 0.1, plan.wrist[1] + 0.35], 0.5, 1.4, "0,140,0");
  blot(wear, [0.55, 0.5], 0.5, 1.6, "0,150,0");
  // Drops that ran back in thin tails.
  for (let k = 0; k < 7; k++) { const [x, z] = k < 4 ? plan.elbow : plan.wrist; blot(wear, [x + (roll() - 0.4) * 0.7, z + 0.55 + roll() * 0.6], 0.045 + roll() * 0.04, 7 + roll() * 9, "0,190,0"); }
  yield settle(s);
  for (let k = 0; k < 12; k++) blot(wear, [0.6 + roll() * 6.4, 0.2 + roll() * 2.2], 0.12 + roll() * 0.4, 0.8 + roll() * 2, roll() < 0.5 ? "0,45,0" : "80,0,0");
  yield settle(s);
  for (let k = 0; k < 9; k++) blot(wear, [0.8 + k * 0.75 + roll() * 0.4, 0.1 + 0.3 * roll()], 0.5, 1.2, "80,0,0");
}

function strokeOf(s: Sheets, on: "colour" | "form", pts: readonly P[]): void {
  const g = s[on];
  g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
  g.stroke();
}

function* paintTail(s: Sheets, share: number, roll: () => number, own: Sail | null): Generator<void> {
  const { colour, form, wear } = s, hide = own?.hide ?? OXBLOOD;
  for (let k = 0; k < FAN.vanes; k++) { yield settle(s); onPiece(s, SHEET.pieces[k], share, ...VANE, () => {
    if (!own) {
      colour.fillStyle = ["#d8cbaf", "#cbbb99", "#e0d5bc"][Math.floor(roll() * 3)]; colour.fillRect(0, -1, 3, 2);
      form.fillStyle = "rgb(128,205,240)"; form.fillRect(0, -1, 3, 2);
      // Dark towards the end, as on the wings, with a pale band left out just before the hem.
      const dye = wear.createLinearGradient(1.35 + roll() * 0.1, 0, 1.9, 0);
      dye.addColorStop(0, "rgb(0,0,0)"); dye.addColorStop(1, "rgb(0,0,250)");
      wear.fillStyle = dye; wear.fillRect(0, -1, 3, 2);
    }
    for (const at of [0.8, 1.5, 2.05]) seam(s, [[at + roll() * 0.1, -0.3], [at + roll() * 0.1, 0.3]], 0.035, own?.plain ? 0.3 : 0.8);
    // A little darker on the side that lies below its neighbour.
    const side = k < 4 ? 1 : k > 4 ? -1 : 0;
    if (side) { const f = colour.createLinearGradient(0, side * 0.26, 0, side * 0.08); f.addColorStop(0, "rgba(40,30,22,0.55)"); f.addColorStop(1, "rgba(40,30,22,0)"); colour.fillStyle = f; colour.fillRect(0, -0.3, 3, 0.6); }
    // Ribs of the feather: slanting folds from the quill.
    for (let x = 0.3; x < 2.5; x += 0.09) for (const w of [-1, 1]) { form.lineWidth = 0.03; form.strokeStyle = "rgba(162,205,235,0.3)"; form.beginPath(); form.moveTo(x, 0); form.lineTo(x + 0.17, w * 0.26); form.stroke(); }
    const rim: P[] = [];
    for (let j = 0; j <= 12; j++) { const v = 0.05 + 0.95 * j / 12; rim.push([v * 2.5, FAN.half(k, v) * 0.97]); }
    hem(s, rim, 0.05); hem(s, rim.map(([x, y]): P => [x, -y]), 0.05);
    sleeve(s, [[0, 0], [1.2, 0], [2.3, 0]], 0.05, 0.03, "#8f7b5c", roll);
    form.fillStyle = "rgb(180,170,10)"; form.fillRect(0, -0.3, 0.26, 0.6);
    colour.fillStyle = hide; colour.fillRect(0, -0.3, 0.26, 0.6);
    stitch(s, [[0.23, -0.3], [0.23, 0.3]], "rgba(214,190,150,0.6)");
  }); }
  // The plumes: faded madder, bleached towards the end. The tell-tales: bare linen.
  onPiece(s, SHEET.pieces[PLUME], share, 1, 1, () => {
    const f = colour.createLinearGradient(0, 0, 1, 0), [from, to] = own?.ribbon ?? ["#43221c", "#a08872"];
    f.addColorStop(0, from); f.addColorStop(0.65, own ? from : "#5c3027"); f.addColorStop(1, to);
    colour.fillStyle = f; colour.fillRect(0, -1, 1, 2); form.fillStyle = "rgb(128,215,60)"; form.fillRect(0, -1, 1, 2);
  });
  onPiece(s, SHEET.pieces[TELL], share, 1, 1, () => { colour.fillStyle = "#d9c9a6"; colour.fillRect(0, -1, 1, 2); colour.fillStyle = own?.ribbon[0] ?? "#6d3a2c"; colour.fillRect(0.74, -1, 0.3, 2); });
}
