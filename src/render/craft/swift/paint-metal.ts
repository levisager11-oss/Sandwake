// The Swift's body: sooty lacquer, a pale throat, brass where hands and stones have polished it.
import { trace, type Painted } from "../paint";
import { paintPlates, type HullBrush } from "../plates";
import { BOOM, FORM, LAPS } from "./hull";

const PI = Math.PI;

export const paintMetal = (share: number, smooth: number): Generator<void, Painted> => paintPlates({
  ground: "#4a4744", form: "rgb(128,84,30)", hull: paintHull, seed: 77,
  tones: { bronze: "#6e6148", leather: "#48301f", horn: "#a08c68", enamel: "#a5834a", canvas: "#6d6048", steel: "#5c5f60" },
}, FORM, share, smooth);

function paintHull(h: HullBrush): void {
  const { s, at, area, band, line, rivet, roll, long, round } = h, { colour, form } = s;
  band(colour, -2.4, LAPS[1], "#6e6148"); band(form, -2.4, LAPS[1], "rgb(128,95,230)");
  // The pale throat of a swift, running out under the chest.
  const throat = [[-1.98, 1.5], [-1.5, 1.62], [-1.0, 1.95], [-0.6, 2.5], [-0.4, PI], [-1.98, PI]] as const;
  area(colour, throat, "#cfc4aa"); area(form, throat, "rgb(128,140,24)");
  // Paler along the ridge, where the sun has been at it, and a saffron line along each flank.
  area(colour, [[-0.6, -0.36], [0.3, -0.42], [0.3, 0.42], [-0.6, 0.36]], "#66615a", false);
  for (const way of [1, -1]) { colour.strokeStyle = "#a5834a"; colour.lineWidth = 4; trace(colour, [at(-1.95, 1.4 * way), at(-1.3, 1.36 * way), at(-0.5, 1.34 * way), at(0.3, 1.36 * way)]); colour.stroke(); }
  // Lamps for eyes.
  for (const way of [1, -1]) {
    const [x, y] = at(-1.77, 1.12 * way), r = 0.075;
    for (const [g, ring, pane] of [[colour, "#8a7a58", "#141a1a"], [form, "rgb(190,80,235)", "rgb(120,30,0)"]] as const) {
      g.fillStyle = ring; g.beginPath(); g.ellipse(x, y, r * 1.35 * long, r * 1.35 * round(-1.77), 0, 0, 7); g.fill();
      g.fillStyle = pane; g.beginPath(); g.ellipse(x, y, r * long, r * round(-1.77), 0, 0, 7); g.fill();
    }
  }
  const well = [[-1.76, 0], [-1.76, 0.62], [-1.42, 0.72], [-0.62, 0.62], [-0.62, 0]] as const;
  area(colour, well, "#1a1612"); area(form, well, "rgb(120,225,0)");
  // Silk over ash behind the shoulders.
  band(colour, BOOM.from, 2.3, "#4d4a46"); band(form, BOOM.from, 2.3, "rgb(128,118,0)");
  for (let k = 0; k <= BOOM.stringers; k++) {
    const a = (k / BOOM.stringers - 0.5) * 2 * PI, pts = [at(BOOM.from, a), at(2.3, a)];
    form.strokeStyle = "rgb(165,150,0)"; form.lineWidth = 6; trace(form, pts); form.stroke();
    colour.strokeStyle = "rgba(190,162,112,0.75)"; colour.lineWidth = 4; trace(colour, pts); colour.stroke();
  }
  for (const z of [0.86, 1.42]) { colour.fillStyle = "rgba(18,14,10,0.4)"; colour.fillRect(at(z, 0)[0], 0, 5, 512); }
  const SEAMS = [0.62, 1.34, 2.2], edges = [0, ...SEAMS, PI];
  for (let r = 1; r < LAPS.length - 1; r++) for (let k = 0; k < 4; k++) for (const way of [1, -1]) {
    const v = roll() - 0.5;
    trace(colour, ([[LAPS[r], edges[k]], [LAPS[r + 1], edges[k]], [LAPS[r + 1], edges[k + 1]], [LAPS[r], edges[k + 1]]] as const).map(([z, a]) => at(z, a * way)), true);
    colour.fillStyle = v > 0 ? `rgba(230,214,180,${v * 0.16})` : `rgba(14,12,12,${-v * 0.3})`; colour.fill();
  }
  for (let r = 0; r < LAPS.length - 1; r++) {
    for (const way of [1, -1]) if (r > 0) for (const a of SEAMS) {
      line([[LAPS[r], a], [LAPS[r + 1], a]], way, 2);
      for (let z = LAPS[r] + 0.06; z < LAPS[r + 1]; z += 0.13) rivet(z, (a + 0.05) * way, 0.009);
    }
    h.lap(LAPS[r + 1], false);
  }
  h.weather(90, -2.1, 0.3);
  for (const way of [1, -1]) h.trail(0.3, 1.5 * way, 0.9, 0.3, 90);

}
