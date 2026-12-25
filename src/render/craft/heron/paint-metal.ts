// The Heron wears a heron's colours: chalk-white head and throat, a dark stripe from the eye to the
// nape, a slate back with a pale ridge and pale shoulders. Old paint on bronze: it has gone at the
// edges, the rivets weep, and sand has settled wherever the wind lets it.
import type { Painted } from "../paint";
import { settle, trace } from "../paint";
import { HULL_ROWS, paintPlates, type HullBrush } from "../plates";
import { BODY_FORM, BOOM, LAPS, hullU, section } from "./hull";
import { SHEET_SIZE } from "../cells";

const N = SHEET_SIZE, PI = Math.PI;

export const paintMetal = (share: number, smooth: number): Generator<void, Painted> =>
  paintPlates({ ground: "#59636c", form: "rgb(128,118,70)", hull: paintHull, tones: {}, seed: 31 }, BODY_FORM, share, smooth);

function* paintHull(h: HullBrush): Generator<void> {
  const { s, at, area, band, line, rivet, hatch, roll, long, round } = h, { colour, form, wear } = s;

  // Colours first.
  band(colour, -4.2, -2.92, "#4a4038"); band(form, -4.2, -2.92, "rgb(128,112,225)");
  band(colour, -2.92, -0.98, "#cdc2a8"); band(form, -2.92, -0.98, "rgb(128,142,26)");
  // Throat and belly stay pale, with the dark dashes a heron has down its neck.
  const belly = [[-0.98, 1.95], [-0.36, 2.15], [0.5, 2.3], [1.1, 2.5], [1.62, 2.75], [1.62, PI], [-0.98, PI]] as const;
  area(colour, belly, "#c3b699"); area(form, belly, "rgb(128,146,24)");
  for (let k = 0; k < 15; k++) {
    const z = -2.0 + k * 0.17, a = 2.72 + (k % 2) * 0.17;
    area(colour, [[z, a - 0.05], [z + 0.2, a - 0.035], [z + 0.24, a], [z + 0.2, a + 0.035], [z, a + 0.05]], "#3f464d");
  }
  // The stripe: from the eye along the sill, widening into the slate of the back.
  area(colour, [[-2.72, 1.02], [-2.3, 0.98], [-1.7, 0.92], [-1.2, 0.8], [-0.98, 0.7], [-0.98, 1.95], [-1.25, 1.7], [-1.7, 1.42], [-2.3, 1.26]], "#3c434b");
  area(colour, [[-0.98, 0], [-0.98, 0.9], [-1.4, 0.75], [-1.4, 0]], "#3c434b");
  // Pale shoulders, and a pale ridge down the back that thins out towards the waist: what one steers by from behind.
  area(colour, [[-0.62, 0.52], [-0.3, 0.36], [0.6, 0.34], [1.3, 0.5], [1.66, 0.62], [1.3, 0.86], [0.5, 1.02], [-0.3, 1.02], [-0.62, 0.8]], "#939a9a");
  area(colour, [[-0.5, -0.24], [0.6, -0.2], [1.75, -0.24], [1.75, 0.24], [0.6, 0.2], [-0.5, 0.24]], "#b3ab96", false);
  // Behind the gills, the black inside of the drive.
  const vents = [[0.62, 1.0], [1.52, 0.9], [1.52, 1.38], [0.62, 1.48]] as const;
  area(colour, vents, "#0c0a08"); area(form, vents, "rgb(120,230,0)");
  // Under the glass: the dark well of the cockpit.
  const well = [[-2.86, 0], [-2.86, 0.8], [-2.4, 0.78], [-1.0, 0.72], [-1.0, 0]] as const;
  area(colour, well, "#1a1612"); area(form, well, "rgb(120,225,0)");
  // The boom is cloth like the wings, dyed on the back and pale below, taped over its stringers.
  band(colour, BOOM.from, 3.8, "#4d5558"); band(form, BOOM.from, 3.8, "rgb(128,212,0)");
  area(colour, [[BOOM.from, 1.72], [2.1, 1.82], [2.6, 1.7], [3.1, 1.86], [3.8, 1.76], [3.8, PI], [BOOM.from, PI]], "#b9ac90");
  for (let k = 0; k <= BOOM.stringers; k++) {
    const a = (k / BOOM.stringers - 0.5) * 2 * PI, pts = [at(BOOM.from, a), at(3.8, a)];
    form.strokeStyle = "rgb(165,205,0)"; form.lineWidth = 7; trace(form, pts); form.stroke();
    colour.strokeStyle = Math.abs(a) < 1.7 ? "rgba(158,148,126,0.4)" : "rgba(92,74,52,0.35)"; colour.lineWidth = 5; trace(colour, pts); colour.stroke();
    colour.strokeStyle = "rgba(20,16,12,0.5)"; colour.lineWidth = 1; colour.setLineDash([3, 4]); trace(colour, pts); colour.stroke(); colour.setLineDash([]);
  }
  for (const z of [2.24, 2.92]) {
    form.fillStyle = "rgb(150,208,0)"; form.fillRect(hullU(z) * N, 0, 5, HULL_ROWS);
    colour.fillStyle = "rgba(18,15,12,0.3)"; colour.fillRect(hullU(z) * N, 0, 5, HULL_ROWS);
  }
  yield settle(s);
  // Every plate has its own tone.
  const SEAMS = [0.42, 0.95, 1.5, 2.15, 2.75], edges = [0, ...SEAMS, PI];
  for (let r = 0; r < LAPS.length - 1; r++) for (let k = 0; k < 6; k++) for (const way of [1, -1]) {
    const v = roll() - 0.5, a0 = edges[k], a1 = edges[k + 1];
    trace(colour, ([[LAPS[r], a0], [LAPS[r + 1], a0], [LAPS[r + 1], a1], [LAPS[r], a1]] as const).map(([z, a]) => at(z, a * way)), true);
    colour.fillStyle = v > 0 ? `rgba(230,214,180,${v * 0.18})` : `rgba(14,12,12,${-v * 0.3})`; colour.fill();
  }
  for (let r = 0; r < LAPS.length - 1; r++) {
    const z0 = LAPS[r], z1 = LAPS[r + 1];
    for (const way of [1, -1]) for (const a of r < 2 ? [1.2, 2.2] : SEAMS) {
      line([[z0, a], [z1, a]], way);
      if (r > 1) for (let k = 0; k < Math.floor((z1 - z0) / 0.1); k++) for (const d of [-0.05, 0.05]) rivet(z0 + 0.05 + k * 0.1, (a + d * (0.6 / section(z0).w)) * way);
    }
    h.lap(z1, r > 1);
  }
  yield settle(s);
  hatch(-1.75, -1.3, 1.62, 2.02, 1); hatch(-1.8, -1.45, 1.66, 1.98, -1);
  hatch(0.62, 0.98, 2.3, 2.62, 1); hatch(1.16, 1.5, 2.2, 2.55, -1); hatch(-0.86, -0.5, 2.2, 2.6, -1);

  // The courier's mark in enamel, one on each shoulder blade: a ring round a heron's footprint.
  for (const way of [1, -1]) {
    const z = 0.02, a = 0.66 * way, [x, y] = at(z, a), rx = 0.2 * long, ry = 0.2 * round(z);
    for (const [g, plate, ring] of [[colour, "#4f8188", "#e2d8bd"], [form, "rgb(168,58,0)", "rgb(180,70,0)"], [wear, "rgb(70,0,0)", "rgb(70,0,0)"]] as const) {
      g.fillStyle = plate; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill();
      g.save(); g.translate(x, y); g.scale(rx, ry); g.strokeStyle = ring; g.lineWidth = 0.13;
      g.beginPath(); g.arc(0, 0, 0.8, 0, 7); g.stroke();
      g.lineWidth = 0.15;
      for (const t of [-0.55, 0, 0.55]) { g.beginPath(); g.moveTo(0.42, 0); g.lineTo(0.42 - Math.cos(t) * 0.88, Math.sin(t) * 0.8); g.stroke(); }
      g.restore();
    }
    colour.strokeStyle = "rgba(16,12,10,0.8)"; colour.lineWidth = 1.5; colour.beginPath(); colour.ellipse(x, y, rx * 1.05, ry * 1.05, 0, 0, 7); colour.stroke();
    for (let k = 0; k < 8; k++) rivet(z + Math.cos(k * PI / 4) * 0.22, a + Math.sin(k * PI / 4) * 0.22 * round(z) / (504 / (2 * PI)), 0.011);
  }
  h.weather(150, -3.6, 1.3);
  // Soot from the gills.
  for (const way of [1, -1]) for (let k = 0; k < 5; k++) h.trail(0.84 + k * 0.17, 1.2 * way, 1.17, 0.36, 140);
}
