// The cloth of wings and tail: waxed linen in sewn strips, bleached by the sun where a heron is
// pale and dyed dark where a heron's flight feathers are. Laced over the ribs, hemmed, patched.
//
// Everything is drawn in metres of the stretched-out wing, so a seam lies where it would be sewn.
import type { DataTexture } from "three";
import { SHEET } from "./skin";
import { TILE, deep, dice, noiseTile, pen, soft, textures, trace, type Pen, type Sheets } from "./paint";

/** Where things are on the stretched-out right wing, seen from above: [out, back] in metres. */
export interface Plan {
  /** The lacing on the body, then the six ribs, each from its root to its end. */
  ribs: [number, number][][];
  /** The free edge of every panel. */
  hems: [number, number][][];
  /** The leading edge from the neck to the hand. */
  edge: [number, number][];
  elbow: [number, number]; wrist: [number, number];
}

type P = readonly [number, number];
const between = (a: P, b: P, t: number): [number, number] => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
/** A place along a rib, v from 0 to 1. */
function on(rib: readonly P[], v: number): [number, number] {
  const x = Math.min(rib.length - 1.0001, Math.max(0, v * (rib.length - 1))), i = Math.floor(x);
  return between(rib[i], rib[i + 1], x - i);
}

/** Where the dark dye begins on every rib. */
const DYE = [0.8, 0.72, 0.64, 0.52, 0.38, 0.3, 0.26];

const S = SHEET;
const X = S.size / (S.x1 - S.x0), Z = S.rows / (S.z1 - S.z0);

export function paintCloth(plan: Plan, smooth: number): { map: DataTexture; normalMap: DataTexture; formMap: DataTexture } {
  const size = S.size;
  // Wear here: red is dust and bleach, green is oil and dirt, blue is dye.
  const s: Sheets = { colour: pen(size, size, "#ded3bc"), form: pen(size, size, "rgb(128,205,255)"), wear: pen(size, size, "#000") };
  for (let side = 0; side < 2; side++) {
    for (const g of [s.colour, s.form, s.wear]) {
      g.save();
      g.beginPath(); g.rect(0, side * S.rows, size, S.rows); g.clip();
      g.setTransform(X, 0, 0, Z, -S.x0 * X, side * S.rows - S.z0 * Z);
      g.lineCap = "round"; g.lineJoin = "round";
    }
    paintWing(s, plan, dice(side ? 9127 : 4211));
    for (const g of [s.colour, s.form, s.wear]) g.restore();
  }
  paintTail(s, dice(77));
  return finish(s, size, smooth);
}

/** A line of stitches with the needle's pull on either side. */
function stitch(s: Sheets, pts: readonly P[], length = 0.045, gap = 0.035, tone = "rgba(58,44,30,0.75)"): void {
  for (const [g, style, wide] of [[s.form, "rgba(84,205,120,0.6)", 0.016], [s.colour, tone, 0.011]] as const) {
    g.strokeStyle = style; g.lineWidth = wide; g.setLineDash([length, gap]);
    trace(g, pts); g.stroke();
    g.setLineDash([]);
  }
}

/** Two strips of cloth sewn together: a double layer, a shadow beside it, a row of stitches. */
function seam(s: Sheets, pts: readonly P[], wide = 0.034): void {
  s.form.lineWidth = wide; s.form.strokeStyle = "rgb(156,212,140)"; trace(s.form, pts); s.form.stroke();
  s.colour.lineWidth = wide; s.colour.strokeStyle = "rgba(128,108,78,0.4)"; trace(s.colour, pts); s.colour.stroke();
  s.colour.lineWidth = 0.009; s.colour.strokeStyle = "rgba(60,45,30,0.5)";
  trace(s.colour, pts.map((p): P => [p[0] + wide * 0.5, p[1] + wide * 0.2])); s.colour.stroke();
  stitch(s, pts, 0.022, 0.03, "rgba(226,212,182,0.4)");
}

/** A strip along a line that gets narrower: `w0` to `w1` wide. */
function ribbon(g: Pen, pts: readonly P[], w0: number, w1: number, style: string): void {
  const n = pts.length, left: P[] = [], right: P[] = [];
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
    const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, w = (w0 + (w1 - w0) * (i / (n - 1))) / 2;
    left.push([pts[i][0] - (dz / l) * w, pts[i][1] + (dx / l) * w]);
    right.push([pts[i][0] + (dz / l) * w, pts[i][1] - (dx / l) * w]);
  }
  trace(g, [...left, ...right.reverse()], true);
  g.fillStyle = style; g.fill();
}

function paintWing(s: Sheets, plan: Plan, roll: () => number): void {
  const { colour, form, wear } = s;
  const { ribs, hems } = plan;

  // Every panel was cut from another bolt of cloth, in strips of a slightly different tone.
  for (let p = 0; p < 6; p++) {
    const a = ribs[p], b = ribs[p + 1], strips = p === 0 ? 3 : 2;
    for (let k = 0; k < strips; k++) {
      const u0 = k / strips, u1 = (k + 1) / strips, line: P[] = [], back: P[] = [];
      for (let j = 0; j <= 10; j++) { line.push(between(on(a, j / 10), on(b, j / 10), u0)); back.push(between(on(a, j / 10), on(b, j / 10), u1)); }
      const t = roll();
      colour.fillStyle = t < 0.33 ? `rgba(232,221,196,${0.25 + roll() * 0.4})` : t < 0.7 ? `rgba(186,168,134,${0.15 + roll() * 0.25})` : `rgba(204,184,156,${0.2 + roll() * 0.3})`;
      trace(colour, [...line, ...back.reverse()], true); colour.fill();
    }
  }

  // Dye, laid on in thin coats so that its upper edge fades. Each panel took it differently.
  for (let p = 0; p < 6; p++) {
    const drift = (roll() - 0.5) * 0.09;
    for (let c = 0; c < 24; c++) {
      const lift = drift - 0.11 + c * 0.0085, line: P[] = [];
      for (let i = 0; i <= 8; i++) line.push(between(on(ribs[p], DYE[p] + lift - 0.03 * Math.sin(i / 8 * Math.PI)), on(ribs[p + 1], DYE[p + 1] + lift - 0.03 * Math.sin(i / 8 * Math.PI)), i / 8));
      const low: P[] = [];
      for (let i = 8; i >= 0; i--) low.push(between(on(ribs[p], 1), on(ribs[p + 1], 1), i / 8));
      trace(wear, [...line, ...low], true);
      wear.globalCompositeOperation = "lighter"; wear.fillStyle = "rgb(0,0,11)"; wear.fill();
      wear.globalCompositeOperation = "source-over";
    }
  }

  // Seams: down the middle of the panels, and across them where a strip was too short.
  for (let p = 0; p < 6; p++) {
    const strips = p === 0 ? 3 : 2;
    for (let k = 1; k < strips; k++) {
      const pts: P[] = [];
      for (let j = p < 3 ? 0 : 2; j <= 10; j++) pts.push(between(on(ribs[p], j / 10), on(ribs[p + 1], j / 10), k / strips));
      seam(s, pts);
    }
    const v = 0.34 + 0.3 * roll(), pts: P[] = [];
    for (let i = 0; i <= 4; i++) pts.push(between(on(ribs[p], v), on(ribs[p + 1], v + 0.02), i / 4));
    seam(s, pts, 0.04);
  }

  // Folds that never iron out, running from the ends of the ribs into the panels.
  for (let r = 0; r <= 6; r++) for (const way of [-1, 1]) {
    const next = r + way;
    if (next < 0 || next > 6) continue;
    for (let k = 0; k < 9; k++) {
      const from = on(ribs[r], 0.25 + 0.75 * ((k + roll()) / 9)), aim = on(ribs[next], 0.05 + roll() * 0.7);
      const reach = 0.25 + 0.35 * roll(), to = between(from, aim, reach);
      form.lineWidth = 0.03 + 0.03 * roll(); form.strokeStyle = k % 2 ? "rgba(178,205,235,0.35)" : "rgba(84,205,235,0.35)";
      trace(form, [from, to]); form.stroke();
    }
  }

  // Patches, each from whatever cloth was at hand.
  const tones = ["#a8956f", "#d3c8ac", "#95866c", "#b7a785", "#86654c"];
  for (let k = 0; k < 5; k++) {
    const p = (k * 2 + Math.floor(roll() * 2)) % 6, c = between(on(ribs[p], 0.25 + roll() * 0.5), on(ribs[p + 1], 0.25 + roll() * 0.5), 0.3 + roll() * 0.4);
    const w = 0.1 + roll() * 0.2, h = 0.08 + roll() * 0.2, a = (roll() - 0.5) * 0.35, quad: P[] = [];
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const x = i * w * (0.75 + roll() * 0.4), z = j * h * (0.75 + roll() * 0.4);
      quad.push([c[0] + x * Math.cos(a) - z * Math.sin(a), c[1] + x * Math.sin(a) + z * Math.cos(a)]);
    }
    trace(form, quad, true); form.fillStyle = "rgb(176,212,96)"; form.fill();
    trace(colour, quad, true); colour.fillStyle = tones[Math.floor(roll() * tones.length)]; colour.globalAlpha = 0.6; colour.fill(); colour.globalAlpha = 1;
    colour.lineWidth = 0.012; colour.strokeStyle = "rgba(50,38,26,0.5)"; colour.stroke();
    const inner = quad.map((q) => between(q, c, 0.12));
    stitch(s, [...inner, inner[0]], 0.035, 0.03, "rgba(48,36,26,0.85)");
  }

  // The hem: a folded edge with a cord in it.
  for (const hem of hems) {
    for (const [g, wide, style] of [[colour, 0.16, "rgba(96,78,56,0.55)"], [form, 0.16, "rgb(170,215,80)"], [form, 0.05, "rgb(210,200,20)"], [colour, 0.05, "rgba(52,40,30,0.8)"]] as const) {
      g.lineWidth = wide; g.strokeStyle = style; trace(g, hem); g.stroke();
    }
    stitch(s, hem.map((q): P => [q[0], q[1] - 0.095]), 0.045, 0.035, "rgba(230,216,186,0.5)");
  }

  // Sleeves of oiled canvas over the ribs, laced on both sides.
  for (let r = 1; r <= 6; r++) {
    const w0 = r > 2 ? 0.22 : 0.19, w1 = 0.1;
    ribbon(form, ribs[r], w0 + 0.03, w1 + 0.02, "rgb(110,190,90)");
    ribbon(form, ribs[r], w0, w1, "rgb(186,180,14)");
    ribbon(colour, ribs[r], w0 + 0.03, w1 + 0.025, "rgba(44,34,25,0.5)");
    ribbon(colour, ribs[r], w0, w1, r === 6 ? "#54281f" : "#57452f");
    ribbon(wear, ribs[r], w0, w1, "rgb(0,40,0)");
    // Lashings, tied by hand: no two the same distance apart, little darker than the sleeve.
    for (let v = 0.06; v < 0.95; v += 0.05 + 0.045 * roll()) {
      const a = on(ribs[r], v), b = on(ribs[r], v + 0.02), dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
      const w = (w0 + (w1 - w0) * v) * 0.49, slant = (roll() - 0.5) * 0.05;
      const lash: P[] = [[a[0] - (dz / l) * w + dx / l * slant, a[1] + (dx / l) * w + dz / l * slant], [a[0] + (dz / l) * w - dx / l * slant, a[1] - (dx / l) * w - dz / l * slant]];
      form.lineWidth = 0.022; form.strokeStyle = "rgba(222,190,10,0.9)"; trace(form, lash); form.stroke();
      colour.lineWidth = 0.016; colour.strokeStyle = "rgba(40,30,22,0.6)"; trace(colour, lash); colour.stroke();
    }
  }

  // Leather where the wing takes the knocks: the leading edge, the elbow, the wrist, the waist.
  const edge = plan.edge;
  ribbon(form, edge, 0.36, 0.3, "rgb(182,160,8)");
  ribbon(colour, edge, 0.4, 0.33, "rgba(40,28,20,0.4)");
  ribbon(colour, edge, 0.36, 0.3, "#572a21");
  stitch(s, edge.map((q): P => [q[0], q[1] + 0.155]), 0.05, 0.035, "rgba(214,190,150,0.7)");
  /** A rounded piece of leather sewn on, `long` along the wing's depth. */
  const gusset = (c: P, r: number, long: number, tone: string): void => {
    const pts: P[] = [], p1 = roll() * 6, p2 = roll() * 6;
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2, k = r * (1 + 0.09 * Math.sin(a * 2 + p1) + 0.05 * Math.sin(a * 5 + p2));
      pts.push([c[0] + Math.cos(a) * k, c[1] + Math.sin(a) * k * long]);
    }
    trace(form, pts, true); form.fillStyle = "rgb(172,165,8)"; form.fill();
    trace(colour, pts, true); colour.fillStyle = tone; colour.fill();
    colour.lineWidth = 0.016; colour.strokeStyle = "rgba(30,20,14,0.5)"; colour.stroke();
    const inner = pts.map((q) => between(q, c, 0.1));
    stitch(s, [...inner, inner[0]], 0.028, 0.026, "rgba(206,184,146,0.5)");
  };
  gusset([plan.wrist[0] + 0.08, plan.wrist[1] + 0.1], 0.36, 1.05, "#4b221b");
  gusset([plan.elbow[0], plan.elbow[1] + 0.06], 0.27, 1.25, "#4b221b");
  gusset(ribs[0][ribs[0].length - 1], 0.2, 1.3, "#57452f");
  for (let r = 1; r <= 6; r++) gusset(ribs[r][ribs[r].length - 1], 0.13, 1.3, "#46351f");

  // Oil from the joints, flung back by the air; dust along the front; the sun on the top.
  const blot = (g: Pen, c: P, r: number, long: number, tint: string): void => {
    g.save(); g.translate(c[0], c[1]); g.scale(1, long);
    const f = g.createRadialGradient(0, 0, 0, 0, 0, r);
    f.addColorStop(0, `rgba(${tint},0.9)`); f.addColorStop(0.5, `rgba(${tint},0.35)`); f.addColorStop(1, `rgba(${tint},0)`);
    g.globalCompositeOperation = "lighter"; g.fillStyle = f; g.fillRect(-r, -r, 2 * r, 2 * r); g.restore();
  };
  blot(wear, [plan.elbow[0], plan.elbow[1] + 0.35], 0.5, 1.5, "0,150,0");
  blot(wear, [plan.wrist[0] + 0.1, plan.wrist[1] + 0.35], 0.5, 1.4, "0,140,0");
  blot(wear, [0.55, 0.5], 0.5, 1.6, "0,150,0");
  for (let k = 0; k < 12; k++) blot(wear, [0.6 + roll() * 6.4, 0.2 + roll() * 2.2], 0.12 + roll() * 0.4, 0.8 + roll() * 2, roll() < 0.5 ? "0,45,0" : "80,0,0");
  for (let k = 0; k < 9; k++) blot(wear, [0.8 + k * 0.75 + roll() * 0.4, 0.1 + 0.3 * roll()], 0.5, 1.2, "80,0,0");
}

function paintTail(s: Sheets, roll: () => number): void {
  const w = S.size / 3, h = S.tailRows / 3;
  for (let k = 0; k < 9; k++) {
    const x = (k % 3) * w, y = 2 * S.rows + Math.floor(k / 3) * h, mid = y + h / 2;
    const { colour, form, wear } = s;
    colour.fillStyle = ["#cbbd9f", "#bfae8b", "#d3c7ac"][Math.floor(roll() * 3)]; colour.fillRect(x, y, w, h);
    form.fillStyle = "rgb(128,205,220)"; form.fillRect(x, y, w, h);
    // Dark towards the end, as on the wings.
    const dye = wear.createLinearGradient(x + w * 0.5, 0, x + w * 0.72, 0);
    dye.addColorStop(0, "rgb(0,0,0)"); dye.addColorStop(1, "rgb(0,0,250)");
    wear.fillStyle = dye; wear.fillRect(x, y, w, h);
    for (const at of [0.3, 0.58, 0.8]) {
      const q = x + w * (at + roll() * 0.04);
      form.fillStyle = "rgb(170,212,110)"; form.fillRect(q, y, 5, h);
      colour.fillStyle = "rgba(60,46,32,0.4)"; colour.fillRect(q + 4, y, 1.5, h);
    }
    // Hem and the sleeve over the quill.
    for (const [g, a] of [[form, "rgb(176,205,60)"], [colour, "rgba(70,54,38,0.65)"]] as const) {
      g.fillStyle = a; g.fillRect(x, y, w, 5); g.fillRect(x, y + h - 5, w, 5); g.fillRect(x + w - 9, y, 9, h);
    }
    form.fillStyle = "rgb(186,180,10)"; form.fillRect(x, mid - 3, w, 6);
    colour.fillStyle = "rgba(92,74,52,0.8)"; colour.fillRect(x, mid - 3, w, 6);
    for (let q = 30; q < w - 12; q += 16 + roll() * 14) {
      form.fillStyle = "rgba(222,190,10,0.9)"; form.fillRect(x + q, mid - 5, 2, 10);
      colour.fillStyle = "rgba(48,36,26,0.55)"; colour.fillRect(x + q, mid - 5, 1.5, 10);
    }
    form.fillStyle = "rgb(180,170,10)"; form.fillRect(x, y, w * 0.1, h);
    colour.fillStyle = "#5a2b25"; colour.fillRect(x, y, w * 0.1, h);
  }
}

function finish(s: Sheets, size: number, smooth: number): { map: DataTexture; normalMap: DataTexture; formMap: DataTexture } {
  const image = s.colour.getImageData(0, 0, size, size), c = image.data;
  const form = s.form.getImageData(0, 0, size, size).data, wear = s.wear.getImageData(0, 0, size, size).data;
  const cloud = noiseTile(4, 32, 0.6, 5), grit = noiseTile(32, 128, 0.8, 6);
  const height = new Float32Array(size * size), out = new Uint8Array(size * size * 4), M = TILE - 1;
  for (let y = 0, i = 0; y < size; y++) for (let x = 0; x < size; x++, i++) {
    const k = i * 4;
    const n = cloud[(y & M) * TILE + (x & M)], g = grit[(y & M) * TILE + (x & M)];
    // Streaks run with the air, from front to back.
    const run = soft(cloud, x * 2 + 60, y / 8), wide = soft(cloud, x / 4, y / 4);
    let r = c[k], e = c[k + 1], b = c[k + 2], thin = form[k + 2] / 255;
    // Dye: faded to brown at its edge, blue-black where it is deep.
    let d = wear[k + 2] / 255 + (n - 0.5) * 0.2 + (run - 0.5) * 0.34;
    d = d < 0.3 ? 0 : d > 0.86 ? 1 : (d - 0.3) / 0.56;
    d *= wear[k + 2] > 0 ? 1 : 0;
    if (d > 0) {
      const fade = 0.8 + 0.4 * wide, q = d * (0.86 + 0.14 * n);
      const tr = r * 0.17 * fade + 12, te = e * 0.19 * fade + 14, tb = b * 0.24 * fade + 16;
      const warm = 1 - Math.abs(d - 0.45) * 2, m = warm > 0 ? warm * 14 : 0;
      r += (tr - r) * q + m; e += (te - e) * q + m * 0.4; b += (tb - b) * q - m * 0.5;
      thin *= 1 - 0.55 * d;
    }
    const oil = Math.min(1, wear[k + 1] / 255 * (0.5 + n)), dust = Math.min(1, wear[k] / 255 * (0.3 + 1.2 * run));
    const shade = (0.9 + 0.12 * wide + 0.07 * (n - 0.5) + 0.12 * (g - 0.5) + 0.08 * (run - 0.5)) * (1 - 0.42 * oil);
    r = r * shade; e = e * shade * (1 - 0.06 * oil); b = b * shade * (1 - 0.16 * oil);
    r += (212 - r) * dust * 0.45; e += (190 - e) * dust * 0.45; b += (152 - b) * dust * 0.45;
    c[k] = deep(r); c[k + 1] = deep(e); c[k + 2] = deep(b); c[k + 3] = 255;
    height[i] = form[k] / 255 + (g - 0.5) * 0.05 + (n - 0.5) * 0.12;
    out[k] = 255 * thin * (0.72 + 0.28 * n) * (1 - 0.35 * oil);
    out[k + 1] = Math.min(255, Math.max(90, form[k + 1] * (0.94 + 0.12 * g) - 70 * oil + 30 * dust));
    out[k + 2] = 0; out[k + 3] = 255;
  }
  return textures(size, c, height, out, 3.4, smooth);
}
