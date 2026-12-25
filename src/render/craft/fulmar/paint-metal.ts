// The Fulmar's hull: a white bird with a grey back, in lead paint that the sea has been at for years. It has gone where hands
// and ropes rub and along every edge, copper has turned green, and salt has dried in pale runs behind each fitting.
import { settle, trace, type Painted } from "../paint";
import { paintPlates, type HullBrush } from "../plates";
import { FORM, LAPS, PLANKED, STRAKES, section } from "./hull";

const PI = Math.PI;

export const paintMetal = (share: number, smooth: number): Generator<void, Painted> => paintPlates({
  ground: "#d3cfc3", form: "rgb(128,150,8)", hull: paintHull, seed: 1877,
  tones: { bronze: ["#667265", "rgb(128,142,160)"], steel: ["#5c6263", "rgb(128,120,190)"], leather: "#3d322b", horn: "#a3927a", enamel: "#b07a34", canvas: "#a89f89", rod: "#bdb9ad", dark: "#191b1c" },
}, FORM, share, smooth);

function* paintHull(h: HullBrush): Generator<void> {
  const { s, at, area, band, line, rivet, hatch, roll, long, round } = h, { colour, form, wear } = s;
  // The back, grey as weather, from the nape to the tail; it runs out over the flank in coats.
  for (let c = 0; c < 5; c++) { const k = 0.07 * c; area(colour, [[-1.16 + k, 0], [-1.1 + k, 0.7 - k], [-0.6, 1.2 - k], [0.6, 1.3 - k], [1.9, 1.24 - k], [2.75 - k, 0.9 - k], [2.95 - k, 0]], "rgba(108,118,124,0.42)"); }
  // Head and bill. Horn in plates, yellow at the hook, and round the eye the dark smudge that makes it look stern.
  band(colour, -3.9, LAPS[1], "#a89d7c"); band(form, -3.9, LAPS[1], "rgb(128,96,4)");
  area(colour, [[-3.9, 0.75], [-3.0, 0.85], [LAPS[1], 0.8], [LAPS[1], 0], [-3.9, 0]], "#7f877f");
  area(colour, [[-3.9, 0], [-3.52, 0], [-3.58, 1.4], [-3.5, 2.3], [-3.6, PI], [-3.9, PI]], "#b58e47");
  line([[-3.6, 1.62], [-3.2, 1.74], [LAPS[1], 1.68]], 1, 3, 0.75); line([[-3.6, 1.62], [-3.2, 1.74], [LAPS[1], 1.68]], -1, 3, 0.75);
  line([[-3.45, 0.84], [LAPS[1], 0.84]], 1, 2, 0.5); line([[-3.45, 0.84], [LAPS[1], 0.84]], -1, 2, 0.5);
  for (let c = 0; c < 4; c++) { const k = 0.05 * c; area(colour, [[-2.58 + k * 0.4, 1.12 + k], [-2.3, 0.95 + k], [-2.02 - k * 2, 1.1 + k * 0.5], [-2.1 - k * 2, 1.34 - k * 0.4], [-2.36, 1.42 - k], [-2.58 + k * 0.4, 1.36 - k]], "rgba(40,43,46,0.46)"); }
  for (const way of [1, -1]) {
    const [x, y] = at(-2.27, 1.19 * way), r = 0.074;
    for (const [g, ring, pane] of [[colour, "#6f7a6c", "#101314"], [form, "rgb(190,96,190)", "rgb(120,30,0)"]] as const) {
      g.fillStyle = ring; g.beginPath(); g.ellipse(x, y, r * 1.35 * long, r * 1.35 * round(-2.27), 0, 0, 7); g.fill();
      g.fillStyle = pane; g.beginPath(); g.ellipse(x, y, r * long, r * round(-2.27), 0, 0, 7); g.fill();
    }
  }
  const well = [[-2.62, 0], [-2.62, 0.7], [-2.2, 0.72], [-1.0, 0.62], [-1.0, 0]] as const;
  area(colour, well, "#17191a"); area(form, well, "rgb(120,225,0)");
  yield settle(s);
  // Every plank has weathered otherwise; grain shows through the paint, and a scarf wherever one was not long enough.
  const n = STRAKES.length - 1;
  for (let k = 0; k < n; k++) for (const way of [1, -1]) {
    const a0 = STRAKES[k], a1 = STRAKES[k + 1], cuts = [PLANKED.from, -1.5 + 1.2 * roll(), 0.6 + 1.2 * roll(), PLANKED.to];
    for (let c = 0; c < 3; c++) {
      const v = roll() - 0.5;
      trace(colour, ([[cuts[c], a0], [cuts[c + 1], a0], [cuts[c + 1], a1], [cuts[c], a1]] as const).map(([z, a]) => at(z, a * way)), true);
      colour.fillStyle = v > 0 ? `rgba(246,242,230,${v * 0.36})` : `rgba(92,84,70,${-v * 0.34})`; colour.fill();
      if (c) { line([[cuts[c] - 0.07, a0], [cuts[c] + 0.07, a1]], way, 1.6, 0.5); for (const d of [0.25, 0.5, 0.75]) rivet(cuts[c] + 0.14 * d - 0.03, (a0 + (a1 - a0) * d) * way, 0.009); }
    }
    for (let q = 0; q < 26; q++) {
      const a = a0 + (a1 - a0) * (0.08 + 0.84 * roll()), z = PLANKED.from + roll() * (PLANKED.to - PLANKED.from), l = 0.15 + roll() * 0.7;
      colour.strokeStyle = roll() < 0.6 ? "rgba(70,60,46,0.16)" : "rgba(250,246,234,0.2)"; colour.lineWidth = 0.8 + roll(); trace(colour, [at(z, a * way), at(z + l, (a + 0.006) * way)]); colour.stroke();
    }
    // The lap: a dark line below it, copper nails above it, and there the paint goes first.
    if (k < n - 1) {
      const pts = Array.from({ length: 13 }, (_, i) => at(PLANKED.from + (PLANKED.to - PLANKED.from) * i / 12, a1 * way));
      colour.strokeStyle = "rgba(28,24,20,0.5)"; colour.lineWidth = 2.6; trace(colour, pts); colour.stroke();
      form.strokeStyle = "rgb(84,190,0)"; form.lineWidth = 2.4; trace(form, pts); form.stroke();
      wear.globalCompositeOperation = "lighter"; wear.strokeStyle = "rgb(96,0,0)"; wear.lineWidth = 7; trace(wear, pts.map(([x, y]): [number, number] => [x, y - 4 * way])); wear.stroke(); wear.globalCompositeOperation = "source-over";
      for (let z = PLANKED.from + 0.1; z < PLANKED.to - 0.1; z += 0.19) rivet(z, (a1 - 0.028 / Math.max(0.16, section(z).w)) * way, 0.0085);
    }
    if (k % 3 === 2) yield settle(s);
  }
  // A patch of sheet lead over a sprung plank, and a hatch.
  hatch(0.9, 1.35, 1.7, 2.2, 1); hatch(-1.6, -1.25, 1.75, 2.1, -1);
  // The mark of its harbour below the glass: three waves and a bar, grey on white, nearly gone.
  for (const way of [1, -1]) for (let k = 0; k < 3; k++) {
    colour.strokeStyle = "rgba(84,98,106,0.62)"; colour.lineWidth = 3.2 - 0.4 * k; colour.lineCap = "round";
    trace(colour, Array.from({ length: 15 }, (_, i) => at(-1.78 + 0.05 * i + 0.05 * k, (1.62 + 0.1 * k + 0.028 * Math.sin(i / 14 * PI * 4)) * way))); colour.stroke();
  }
  yield settle(s);
  for (let r = 1; r < LAPS.length; r++) h.lap(LAPS[r], false);
  h.weather(120, -2.6, 3.0);
  // Green that has run from the copper, soot from nothing: it burns none. Salt where spray has dried, drawn out to the rear.
  for (const way of [1, -1]) for (const [z, a, l] of [[-0.36, 1.6, 0.8], [0.44, 1.7, 1.0], [0.44, 2.3, 0.7], [-2.8, 1.5, 0.5]] as const) {
    const [x, y] = at(z, a * way), w = l * long, f = colour.createLinearGradient(x, 0, x + w, 0);
    f.addColorStop(0, "rgba(96,128,108,0.42)"); f.addColorStop(1, "rgba(96,128,108,0)"); colour.fillStyle = f; colour.fillRect(x, y - 7, w, 14);
  }
  for (let k = 0; k < 54; k++) {
    const way = roll() < 0.5 ? 1 : -1, z = -2.5 + 5.2 * roll(), a = (0.5 + 2.5 * roll()) * way, [x, y] = at(z, a), w = (0.12 + 0.5 * roll()) * long, wide = 1.5 + 5 * roll(), f = colour.createLinearGradient(x, 0, x + w, 0);
    f.addColorStop(0, `rgba(250,250,246,${0.2 + 0.35 * roll()})`); f.addColorStop(1, "rgba(250,250,246,0)"); colour.fillStyle = f; colour.fillRect(x, y - wide / 2, w, wide);
  }
  for (const way of [1, -1]) h.trail(0.5, 1.62 * way, 1.2, 0.3, 70);
}
