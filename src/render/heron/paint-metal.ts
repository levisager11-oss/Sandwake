// Plates, leather, horn and steel. The hull wears a heron's colours: chalk-white head and throat, a
// dark stripe from the eye to the nape, a slate back. Old paint on bronze: it has gone at the
// edges, the rivets weep, and sand has settled wherever the wind lets it.
import { SHEET_SIZE, square, type CellName } from "./cells";
import { BOOM, LAPS, hullU, hullV, onHull, section } from "./hull";
import { TILE, deep, dice, noiseTile, pen, stretch, textures, trace, type Painted, type Pen, type Sheets } from "./paint";

const N = SHEET_SIZE, HULL_ROWS = 512;

/** `share` 1 paints the sheet at its full size, 0.5 at half. */
export function paintMetal(share: number, smooth: number): Painted {
  const n = N * share;
  // Wear here: red is where the paint has gone, green is sand and dust, blue is soot and oil.
  const s: Sheets = { colour: pen(n, n, "#3d444c"), form: pen(n, n, "rgb(128,104,84)"), wear: pen(n, n, "#000") };
  for (const g of [s.colour, s.form, s.wear]) { g.scale(share, share); g.lineCap = "round"; g.lineJoin = "round"; }
  paintHull(s, dice(31));
  paintSquares(s, dice(63));
  return finish(s, share, smooth);
}

/** Pixels for a place on the hull. */
const at = (z: number, a: number): [number, number] => [hullU(z) * N, hullV(a) * N];

function paintHull(s: Sheets, roll: () => number): void {
  const { colour, form, wear } = s;
  for (const g of [colour, form, wear]) { g.save(); g.beginPath(); g.rect(0, 0, N, HULL_ROWS); g.clip(); }

  // Pixels per metre round the hull change with its girth; measured once a hand's breadth.
  const girth: number[] = [], p = [0, 0, 0], q = [0, 0, 0];
  for (let i = 0; i <= 80; i++) {
    const z = -4.2 + i * 0.1, sec = section(Math.max(-4.1, z));
    let l = 0;
    onHull(z, 0, 0, p, sec);
    for (let k = 1; k <= 24; k++) { onHull(z, k / 24 * Math.PI, 0, q, sec); l += Math.hypot(q[0] - p[0], q[1] - p[1]); p[0] = q[0]; p[1] = q[1]; }
    girth.push(2 * l);
  }
  const round = (z: number): number => 504 / Math.max(0.3, girth[Math.min(80, Math.max(0, Math.round((z + 4.2) * 10)))]);
  const long = N / 8;

  /** A shape given in hull places, on one or on both flanks. */
  const area = (g: Pen, pts: readonly (readonly [number, number])[], style: string, both = true): void => {
    for (const way of both ? [1, -1] : [1]) { trace(g, pts.map(([z, a]) => at(z, a * way)), true); g.fillStyle = style; g.fill(); }
  };
  const band = (g: Pen, z0: number, z1: number, style: string): void => {
    g.fillStyle = style; g.fillRect(hullU(z0) * N, 0, (z1 - z0) * long, HULL_ROWS);
  };

  // Colours first.
  band(colour, -4.2, -2.92, "#4a4038"); band(form, -4.2, -2.92, "rgb(128,112,225)");
  band(colour, -2.92, -0.98, "#c3b79c"); band(form, -2.92, -0.98, "rgb(128,142,26)");
  const PI = Math.PI;
  // Throat and belly stay pale, with the dark dashes a heron has down its neck.
  area(colour, [[-0.98, 1.95], [-0.36, 2.15], [0.5, 2.3], [1.1, 2.5], [1.62, 2.75], [1.62, PI], [-0.98, PI]], "#b9ab8d");
  area(form, [[-0.98, 1.95], [-0.36, 2.15], [0.5, 2.3], [1.1, 2.5], [1.62, 2.75], [1.62, PI], [-0.98, PI]], "rgb(128,146,24)");
  for (let k = 0; k < 15; k++) {
    const z = -2.0 + k * 0.17, a = 2.72 + (k % 2) * 0.17;
    area(colour, [[z, a - 0.05], [z + 0.2, a - 0.035], [z + 0.24, a], [z + 0.2, a + 0.035], [z, a + 0.05]], "#3b4046");
  }
  // The stripe: from the eye along the sill, widening into the slate of the back.
  area(colour, [[-2.72, 1.02], [-2.3, 0.98], [-1.7, 0.92], [-1.2, 0.8], [-0.98, 0.7], [-0.98, 1.95], [-1.25, 1.7], [-1.7, 1.42], [-2.3, 1.26]], "#363b41");
  area(colour, [[-0.98, 0], [-0.98, 0.9], [-1.4, 0.75], [-1.4, 0]], "#363b41");
  // Behind the gills, the black inside of the drive.
  area(colour, [[0.62, 1.0], [1.52, 0.9], [1.52, 1.38], [0.62, 1.48]], "#0c0a08");
  area(form, [[0.62, 1.0], [1.52, 0.9], [1.52, 1.38], [0.62, 1.48]], "rgb(120,230,0)");
  // Under the glass: the dark well of the cockpit.
  area(colour, [[-2.86, 0], [-2.86, 0.8], [-2.4, 0.78], [-1.0, 0.72], [-1.0, 0]], "#1a1612");
  area(form, [[-2.86, 0], [-2.86, 0.8], [-2.4, 0.78], [-1.0, 0.72], [-1.0, 0]], "rgb(120,225,0)");
  // The boom is cloth like the wings, dyed on the back and pale below, taped over its stringers.
  band(colour, BOOM.from, 3.8, "#35393b"); band(form, BOOM.from, 3.8, "rgb(128,212,0)");
  area(colour, [[BOOM.from, 1.72], [2.1, 1.82], [2.6, 1.7], [3.1, 1.86], [3.8, 1.76], [3.8, PI], [BOOM.from, PI]], "#b3a588");
  for (let k = 0; k <= BOOM.stringers; k++) {
    const a = (k / BOOM.stringers - 0.5) * 2 * PI;
    form.strokeStyle = "rgb(165,205,0)"; form.lineWidth = 7; trace(form, [at(BOOM.from, a), at(3.8, a)]); form.stroke();
    colour.strokeStyle = Math.abs(a) < 1.7 ? "rgba(126,112,88,0.42)" : "rgba(92,74,52,0.35)"; colour.lineWidth = 5; trace(colour, [at(BOOM.from, a), at(3.8, a)]); colour.stroke();
    colour.strokeStyle = "rgba(20,16,12,0.5)"; colour.lineWidth = 1; colour.setLineDash([3, 4]); trace(colour, [at(BOOM.from, a), at(3.8, a)]); colour.stroke(); colour.setLineDash([]);
  }
  for (const z of [2.24, 2.92]) {
    form.fillStyle = "rgb(150,208,0)"; form.fillRect(hullU(z) * N, 0, 5, HULL_ROWS);
    colour.fillStyle = "rgba(18,15,12,0.35)"; colour.fillRect(hullU(z) * N, 0, 5, HULL_ROWS);
  }
  // Every plate has its own tone.
  for (let r = 0; r < LAPS.length - 1; r++) for (let k = 0; k < 6; k++) {
    const a0 = [0, 0.42, 0.95, 1.5, 2.15, 2.75][k], a1 = [0.42, 0.95, 1.5, 2.15, 2.75, PI][k];
    for (const way of [1, -1]) {
      const v = roll() - 0.5, pts = [[LAPS[r], a0], [LAPS[r + 1], a0], [LAPS[r + 1], a1], [LAPS[r], a1]] as const;
      trace(colour, pts.map(([z, a]) => at(z, a * way)), true);
      colour.fillStyle = v > 0 ? `rgba(230,214,180,${v * 0.2})` : `rgba(14,12,12,${-v * 0.42})`; colour.fill();
    }
  }

  const line = (pts: readonly (readonly [number, number])[], way: number, wide = 2.6): void => {
    const px = pts.map(([z, a]) => at(z, a * way));
    form.strokeStyle = "rgb(70,190,20)"; form.lineWidth = wide; trace(form, px); form.stroke();
    colour.strokeStyle = "rgba(214,204,182,0.34)"; colour.lineWidth = wide * 0.7; trace(colour, px.map(([x, y]): [number, number] => [x + 1.8, y + 1.8])); colour.stroke();
    colour.strokeStyle = "rgba(10,8,7,0.85)"; colour.lineWidth = wide; trace(colour, px); colour.stroke();
    wear.strokeStyle = "rgba(75,0,0,1)"; wear.lineWidth = wide * 3; wear.globalCompositeOperation = "lighter"; trace(wear, px); wear.stroke();
    wear.globalCompositeOperation = "source-over";
  };
  const rivet = (z: number, a: number, r = 0.0135): void => {
    const [x, y] = at(z, a), rx = r * long, ry = r * round(z);
    form.fillStyle = "rgb(205,120,130)"; form.beginPath(); form.ellipse(x, y, rx, ry, 0, 0, 7); form.fill();
    colour.fillStyle = "rgba(214,202,176,0.46)"; colour.beginPath(); colour.ellipse(x - 0.4, y - 0.4, rx * 0.8, ry * 0.8, 0, 0, 7); colour.fill();
    colour.strokeStyle = "rgba(10,8,6,0.5)"; colour.lineWidth = 0.9; colour.beginPath(); colour.arc(x + 0.4, y + 0.5, Math.max(rx, ry) * 1.1, 0, 2.4); colour.stroke();
    // It weeps with the airflow.
    if (roll() < 0.4) {
      const l = (0.05 + 0.16 * roll()) * long, f = colour.createLinearGradient(x, 0, x + l, 0);
      f.addColorStop(0, "rgba(62,34,18,0.5)"); f.addColorStop(1, "rgba(62,34,18,0)");
      colour.fillStyle = f; colour.fillRect(x, y - ry * 0.5, l, ry);
    }
  };
  const SEAMS = [0.42, 0.95, 1.5, 2.15, 2.75];
  for (let r = 0; r < LAPS.length - 1; r++) {
    const z0 = LAPS[r], z1 = LAPS[r + 1], some = r < 2 ? [1.2, 2.2] : SEAMS;
    for (const way of [1, -1]) {
      for (const a of some) {
        line([[z0, a], [z1, a]], way);
        const n = Math.floor((z1 - z0) / 0.1);
        if (r > 1) for (let k = 0; k < n; k++) for (const d of [-0.05, 0.05]) rivet(z0 + 0.05 + k * 0.1, (a + d * (0.6 / section(z0).w)) * way);
      }
    }
    // Along the lap: a row of rivets, paint rubbed off at the lip, sand behind it, shade in front.
    if (r > 1) { const n = Math.round(girth[Math.round((z1 + 4.2) * 10)] / 0.115); for (let k = 0; k < n; k++) rivet(z1 - 0.055, (k / n * 2 - 1) * PI); }
    const x = hullU(z1) * N;
    const f = wear.createLinearGradient(x - 14, 0, x + 1, 0);
    f.addColorStop(0, "rgba(255,0,0,0)"); f.addColorStop(1, "rgba(255,0,0,0.6)");
    wear.globalCompositeOperation = "lighter"; wear.fillStyle = f; wear.fillRect(x - 14, 0, 15, HULL_ROWS);
    const d = wear.createLinearGradient(x, 0, x + 26, 0);
    d.addColorStop(0, "rgba(0,230,60,1)"); d.addColorStop(1, "rgba(0,0,0,1)");
    wear.fillStyle = d; wear.fillRect(x, 0, 26, HULL_ROWS);
    wear.globalCompositeOperation = "source-over";
  }

  // Hatches with their latches.
  const hatch = (z0: number, z1: number, a0: number, a1: number, way: number): void => {
    const c = 0.03, k = c * long / round((z0 + z1) / 2) * 0.9;
    const pts: [number, number][] = [[z0 + c, a0], [z1 - c, a0], [z1, a0 + k], [z1, a1 - k], [z1 - c, a1], [z0 + c, a1], [z0, a1 - k], [z0, a0 + k], [z0 + c, a0]];
    const px = pts.map(([z, a]) => at(z, a * way));
    trace(form, px, true); form.fillStyle = "rgb(150,150,40)"; form.fill();
    trace(colour, px, true); colour.fillStyle = roll() < 0.5 ? "rgba(236,222,190,0.14)" : "rgba(20,16,12,0.22)"; colour.fill();
    line(pts, way);
    for (const [z, a] of [[z0 + 0.035, a0 + 0.05], [z1 - 0.035, a0 + 0.05], [z0 + 0.035, a1 - 0.05], [z1 - 0.035, a1 - 0.05]]) rivet(z, a * way, 0.016);
  };
  hatch(-1.75, -1.3, 1.62, 2.02, 1); hatch(-1.8, -1.45, 1.66, 1.98, -1);
  hatch(0.62, 0.98, 2.3, 2.62, 1); hatch(1.16, 1.5, 2.2, 2.55, -1); hatch(-0.86, -0.5, 2.2, 2.6, -1);

  // The courier's mark in enamel, one on each shoulder blade: a ring round a heron's footprint.
  for (const way of [1, -1]) {
    const z = 0.02, a = 0.66 * way, [x, y] = at(z, a), rx = 0.165 * long, ry = 0.165 * round(z);
    for (const [g, plate, ring] of [[colour, "#56858b", "#d9ceb2"], [form, "rgb(168,58,0)", "rgb(180,70,0)"], [wear, "rgb(70,0,0)", "rgb(70,0,0)"]] as const) {
      g.fillStyle = plate; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill();
      g.save(); g.translate(x, y); g.scale(rx, ry); g.strokeStyle = ring; g.lineWidth = 0.13;
      g.beginPath(); g.arc(0, 0, 0.8, 0, 7); g.stroke();
      g.lineWidth = 0.15;
      for (const t of [-0.55, 0, 0.55]) { g.beginPath(); g.moveTo(0.42, 0); g.lineTo(0.42 - Math.cos(t) * 0.88, Math.sin(t) * 0.8); g.stroke(); }
      g.restore();
    }
    colour.strokeStyle = "rgba(16,12,10,0.8)"; colour.lineWidth = 1.5; colour.beginPath(); colour.ellipse(x, y, rx * 1.05, ry * 1.05, 0, 0, 7); colour.stroke();
    for (let k = 0; k < 8; k++) rivet(z + Math.cos(k * PI / 4) * 0.185, a + Math.sin(k * PI / 4) * 0.185 * round(z) / (504 / (2 * PI)), 0.011);
  }

  // Sand lies on the back, soot trails from the gills, scratches run lengthwise.
  const veil = wear.createLinearGradient(0, 0, 0, HULL_ROWS);
  veil.addColorStop(0, "rgba(0,60,0,1)"); veil.addColorStop(0.3, "rgba(0,0,0,1)"); veil.addColorStop(0.42, "rgba(0,34,0,1)"); veil.addColorStop(0.5, "rgba(0,52,0,1)");
  veil.addColorStop(0.58, "rgba(0,34,0,1)"); veil.addColorStop(0.7, "rgba(0,0,0,1)"); veil.addColorStop(1, "rgba(0,60,0,1)");
  wear.globalCompositeOperation = "lighter"; wear.fillStyle = veil; wear.fillRect(0, 0, N, HULL_ROWS);
  for (const way of [1, -1]) for (let k = 0; k < 5; k++) {
    // Soot from the gills.
    const [x, y] = at(0.84 + k * 0.17, 1.2 * way), f = wear.createLinearGradient(x, 0, x + 150, 0);
    f.addColorStop(0, "rgba(0,0,150,1)"); f.addColorStop(1, "rgba(0,0,0,1)");
    wear.fillStyle = f; wear.fillRect(x, y - 24, 150, 48);
  }
  for (let k = 0; k < 150; k++) {
    const [x, y] = at(-3.6 + roll() * 4.9, (roll() * 2 - 1) * PI), l = 8 + roll() * 60;
    wear.strokeStyle = `rgba(${120 + Math.floor(roll() * 135)},0,0,1)`; wear.lineWidth = 0.6 + roll() * 0.9;
    trace(wear, [[x, y], [x + l, y + (roll() - 0.5) * 10]]); wear.stroke();
  }
  for (const g of [colour, form, wear]) g.restore();
}

function paintSquares(s: Sheets, roll: () => number): void {
  const { colour, form, wear } = s;
  const fill = (name: CellName, tone: string, shape: string, worn: string): { x: number; y: number; size: number } => {
    const q = square(name);
    colour.fillStyle = tone; colour.fillRect(q.x, q.y, q.size, q.size);
    form.fillStyle = shape; form.fillRect(q.x, q.y, q.size, q.size);
    wear.fillStyle = worn; wear.fillRect(q.x, q.y, q.size, q.size);
    return q;
  };
  /** Draws on one square only. */
  const inside = (q: { x: number; y: number; size: number }, draw: () => void): void => {
    for (const g of [colour, form, wear]) { g.save(); g.beginPath(); g.rect(q.x, q.y, q.size, q.size); g.clip(); g.translate(q.x, q.y); }
    draw();
    for (const g of [colour, form, wear]) g.restore();
  };
  const scratch = (n: number, strength: number): void => {
    for (let k = 0; k < n; k++) {
      const x = roll() * 256, y = roll() * 256, a = roll() * 6.3, l = 6 + roll() * 40;
      wear.globalCompositeOperation = "lighter"; wear.strokeStyle = `rgba(${Math.floor(strength * (0.4 + 0.6 * roll()))},0,0,1)`; wear.lineWidth = 0.6 + roll();
      trace(wear, [[x, y], [x + Math.cos(a) * l, y + Math.sin(a) * l]]); wear.stroke();
      wear.globalCompositeOperation = "source-over";
    }
  };
  // Cast bronze, hammered.
  inside(fill("bronze", "#54483a", "rgb(128,104,224)", "rgb(34,50,20)"), () => {
    for (let k = 0; k < 260; k++) {
      const x = roll() * 256, y = roll() * 256, r = 4 + roll() * 9, f = form.createRadialGradient(x, y, 0, x, y, r);
      f.addColorStop(0, "rgba(96,118,225,0.5)"); f.addColorStop(1, "rgba(128,118,225,0)");
      form.fillStyle = f; form.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    scratch(60, 170);
  });
  inside(fill("steel", "#4b4f53", "rgb(128,88,235)", "rgb(60,50,50)"), () => scratch(80, 200));
  // Oxblood leather, creased, darker in the folds.
  inside(fill("leather", "#46201a", "rgb(128,102,0)", "rgb(30,30,20)"), () => {
    for (let k = 0; k < 130; k++) {
      const x = roll() * 256, y = roll() * 256, l = 10 + roll() * 34, a = (roll() - 0.5) * 1.2 + 1.57;
      form.strokeStyle = "rgba(84,138,0,0.55)"; form.lineWidth = 1 + roll() * 1.6; trace(form, [[x, y], [x + Math.cos(a) * l * 0.5 + 3, y + Math.sin(a) * l * 0.5], [x + Math.cos(a) * l, y + Math.sin(a) * l]]); form.stroke();
      colour.strokeStyle = "rgba(24,10,8,0.3)"; colour.lineWidth = 1; colour.stroke(); trace(colour, [[x, y], [x + Math.cos(a) * l, y + Math.sin(a) * l]]); colour.stroke();
    }
    scratch(50, 110);
  });
  // Horn: long dark fibres, polished by hands.
  inside(fill("horn", "#33271e", "rgb(128,78,0)", "rgb(20,20,0)"), () => {
    for (let k = 0; k < 220; k++) {
      const y = roll() * 256, x = roll() * 256, l = 40 + roll() * 160;
      colour.strokeStyle = roll() < 0.5 ? "rgba(96,72,48,0.35)" : "rgba(12,8,6,0.4)"; colour.lineWidth = 0.8 + roll() * 1.6; trace(colour, [[x, y], [x + l, y + (roll() - 0.5) * 6]]); colour.stroke();
      form.strokeStyle = "rgba(108,110,0,0.4)"; form.lineWidth = 1; trace(form, [[x, y], [x + l, y]]); form.stroke();
    }
    for (let k = 0; k < 7; k++) { const x = 18 + k * 36; colour.fillStyle = "rgba(84,64,42,0.4)"; colour.fillRect(x, 0, 5, 256); form.fillStyle = "rgba(165,120,0,0.8)"; form.fillRect(x, 0, 5, 256); }
  });
  inside(fill("rod", "#c9c5ba", "rgb(128,42,252)", "rgb(0,10,20)"), () => scratch(30, 60));
  // Coat cloth.
  inside(fill("canvas", "#7f6e50", "rgb(128,228,0)", "rgb(0,70,30)"), () => {
    for (let k = 0; k < 60; k++) { const x = roll() * 256; form.strokeStyle = "rgba(90,228,0,0.4)"; form.lineWidth = 3 + roll() * 5; trace(form, [[x, roll() * 256], [x + (roll() - 0.5) * 60, roll() * 256]]); form.stroke(); }
  });
  fill("dark", "#17130f", "rgb(128,200,0)", "rgb(0,30,0)");
  fill("enamel", "#4d7a80", "rgb(128,150,0)", "rgb(40,40,20)");
}

function finish(s: Sheets, share: number, smooth: number): Painted {
  const size = N * share, c = s.colour.getImageData(0, 0, size, size).data;
  const form = s.form.getImageData(0, 0, size, size).data, wear = s.wear.getImageData(0, 0, size, size).data;
  const cloud = noiseTile(4, 32, 0.65, 15), grit = noiseTile(16, 128, 0.85, 16);
  const height = new Float32Array(size * size), out = new Uint8Array(size * size * 4), M = TILE - 1, step = 1 / share;
  const wides = new Float32Array(size), runs = new Float32Array(size);
  for (let y = 0, i = 0; y < size; y++) {
    const Y = y * step, row = (Y & M) * TILE;
    // Broad stains, and lines drawn out by the wind.
    if (y % 2 === 0) stretch(cloud, wides, Y / 2 + 31, 9, step / 4);
    stretch(grit, runs, Y, 0, step / 16);
    for (let x = 0; x < size; x++, i++) {
      const k = i * 4, X = (x * step) & M;
      const n = cloud[row + X], g = grit[row + X], wide = wides[x], run = runs[x];
      let r = c[k], e = c[k + 1], b = c[k + 2], metal = form[k + 2] / 255, rough = form[k + 1] / 255;
      const grime = 0.78 + 0.3 * wide + 0.12 * (g - 0.5) + 0.1 * (run - 0.5);
      r *= grime; e *= grime; b *= grime;
      let up = form[k] / 255 + (g - 0.5) * 0.03;
      // Paint chips where it is worn and the noise agrees; bare bronze shows, brighter at the rim.
      let bare = wear[k] / 255 * 0.9 + (g - 0.5) * 0.62 + (n - 0.5) * 0.34;
      bare = bare < 0.5 ? 0 : bare > 0.66 ? 1 : (bare - 0.5) / 0.16;
      if (bare > 0) {
        const l = 0.8 + 0.5 * g, old = metal > 0.7;
        r += ((old ? 206 : 138) * l - r) * bare; e += ((old ? 198 : 120) * l - e) * bare; b += ((old ? 184 : 96) * l - b) * bare;
        metal += (0.94 - metal) * bare; rough += (0.27 - rough) * bare;
        up -= bare * 0.035 * (1 - metal);
      }
      const soot = Math.min(1, wear[k + 2] / 255 * (0.45 + 0.9 * run));
      r *= 1 - 0.7 * soot; e *= 1 - 0.72 * soot; b *= 1 - 0.74 * soot;
      rough += (0.75 - rough) * soot * 0.6; metal *= 1 - 0.6 * soot;
      const dust = Math.min(1, wear[k + 1] / 255 * (0.2 + 1.35 * run * (0.4 + n)));
      r += (176 - r) * dust * 0.55; e += (146 - e) * dust * 0.55; b += (106 - b) * dust * 0.55;
      rough += (0.94 - rough) * dust * 0.8; metal *= 1 - 0.85 * dust;
      const pale = (0.3 * r + 0.59 * e + 0.11 * b) * 0.22;
      r = r * 0.78 + pale; e = e * 0.78 + pale; b = b * 0.78 + pale;
      c[k] = deep(r); c[k + 1] = deep(e); c[k + 2] = deep(b);
      // The fourth channel is grain: where edges wear first and sand holds on.
      const grain = 0.5 + 0.62 * (g - 0.5) + 0.55 * (n - 0.5);
      c[k + 3] = grain < 0.01 ? 2 : grain > 1 ? 255 : 255 * grain;
      height[i] = up;
      // Streaks of wiping and wind break up every highlight.
      rough += (n - 0.5) * 0.16 + (g - 0.5) * 0.06 + (run - 0.5) * 0.14;
      out[k + 2] = 255 * (rough < 0.13 ? 0.13 : rough > 1 ? 1 : rough); out[k + 3] = 255 * metal;
    }
  }
  return textures(size, c, height, out, 3.2 * share, smooth);
}
