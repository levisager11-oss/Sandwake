// The Lammer's hull: grey planks and iron, the cream head and the black mask of a bearded vulture, and
// a breast red with iron earth, as the living bird colours its own.
import { type Painted, settle, trace } from "../paint";
import { paintPlates, type HullBrush } from "../plates";
import { BOOM, FORM, LAPS } from "./hull";

const PI = Math.PI;

export const paintMetal = (share: number, smooth: number): Generator<void, Painted> => paintPlates({
  ground: "#857a68", form: "rgb(128,170,8)", hull: paintHull, seed: 1931,
  tones: { bronze: ["#5b5044", "rgb(128,158,120)"], leather: "#5a3a26", horn: "#8a7454", enamel: "#a45f38", canvas: "#a8956c", steel: ["#4c4b48", "rgb(128,138,170)"], rod: "#b0a68e", dark: "#3b3029" },
}, FORM, share, smooth);

function* paintHull(h: HullBrush): Generator<void> {
  const { s, at, area, band, line, rivet, hatch, roll } = h, { colour, form } = s;
  band(colour, -5.2, LAPS[1], "#4b4540"); band(form, -5.2, LAPS[1], "rgb(128,105,150)");
  band(colour, LAPS[1], -2.05, "#cabd9f");
  // The breast, rust-red, fading upwards into the planks.
  for (let k = 0; k < 7; k++) { const a = 1.25 + 0.12 * k; area(colour, [[-3.7, a + 0.55], [-3.0, a + 0.25], [-2.0, a], [-0.4, a + 0.1], [1.0, a + 0.35], [2.0, a + 0.8], [2.0, PI], [-3.7, PI]], "rgba(158,112,82,0.21)"); }
  // Paler along the ridge and dark on the shoulders, as the back of the bird.
  area(colour, [[-2.05, 0.3], [-0.9, 0.42], [-0.9, 1.2], [-2.05, 1.05]], "rgba(84,77,68,0.5)");
  area(colour, [[-1.0, 0.44], [0.6, 0.38], [2.3, 0.5], [2.3, 0.95], [0.6, 1.18], [-1.0, 1.12]], "#7d7566");
  // Mask from the eye to the beard.
  area(colour, [[-4.3, 0.9], [-3.9, 0.92], [-3.45, 1.12], [-3.5, 1.4], [-3.9, 1.62], [-4.3, 2.3]], "#28221e");
  for (const way of [1, -1]) { const [x, y] = at(-3.78, 1.24 * way); colour.fillStyle = "#7d6a4c"; colour.beginPath(); colour.ellipse(x, y, 9, 11, 0, 0, 7); colour.fill(); colour.fillStyle = "#0e0c0a"; colour.beginPath(); colour.ellipse(x, y, 6.5, 8, 0, 0, 7); colour.fill(); form.fillStyle = "rgb(190,50,0)"; form.beginPath(); form.ellipse(x, y, 9, 11, 0, 0, 7); form.fill(); }
  const well = [[-3.7, 0], [-3.7, 0.5], [-3.2, 0.66], [-1.78, 0.56], [-1.78, 0]] as const;
  area(colour, well, "#1a1612"); area(form, well, "rgb(120,225,0)");
  band(colour, BOOM.from, 5.6, "#9c8d6e"); band(form, BOOM.from, 5.6, "rgb(128,214,0)");
  for (const [z0, z1, tone] of [[2.0, 2.9, "rgba(150,120,80,0.5)"], [3.5, 4.2, "rgba(130,132,128,0.45)"], [4.2, 5.6, "rgba(122,98,74,0.4)"]] as const) band(colour, z0, z1, tone);
  for (let k = 0; k <= BOOM.stringers; k++) {
    const a = (k / BOOM.stringers - 0.5) * 2 * PI, pts = [at(BOOM.from, a), at(5.6, a)];
    form.strokeStyle = "rgb(170,205,0)"; form.lineWidth = 8; trace(form, pts); form.stroke();
    colour.strokeStyle = "rgba(196,178,140,0.45)"; colour.lineWidth = 6; trace(colour, pts); colour.stroke();
  }
  for (const z of [2.9, 3.5, 4.2]) { form.fillStyle = "rgb(165,205,0)"; form.fillRect(at(z, 0)[0], 0, 6, 512); colour.fillStyle = "rgba(40,30,20,0.4)"; colour.fillRect(at(z, 0)[0], 0, 5, 512); }
  yield settle(s);
  // Planks: narrow, each weathered its own way, with the grain running along them.
  const n = 13;
  for (let r = 1; r < LAPS.length - 1; r++) for (let k = 0; k < n; k++) for (const way of [1, -1]) {
    const a0 = k / n * PI, a1 = (k + 1) / n * PI, v = roll() - 0.5, corners = ([[LAPS[r], a0], [LAPS[r + 1], a0], [LAPS[r + 1], a1], [LAPS[r], a1]] as const).map(([z, a]) => at(z, a * way));
    trace(colour, corners, true); colour.fillStyle = v > 0 ? `rgba(236,222,190,${v * 0.42})` : `rgba(34,26,18,${-v * 0.5})`; colour.fill();
    for (let q = 0; q < 5; q++) {
      const a = a0 + (a1 - a0) * (0.15 + 0.7 * roll()), z = LAPS[r] + roll() * (LAPS[r + 1] - LAPS[r]) * 0.6, l = 0.2 + roll() * 0.6;
      colour.strokeStyle = roll() < 0.6 ? "rgba(44,32,20,0.3)" : "rgba(226,208,170,0.25)"; colour.lineWidth = 1 + roll(); trace(colour, [at(z, a * way), at(Math.min(LAPS[r + 1], z + l), (a + 0.01) * way)]); colour.stroke();
    }
    line([[LAPS[r], a1], [LAPS[r + 1], a1]], way, 2.2, 0.6);
    rivet(LAPS[r] + 0.12, (a0 + a1) / 2 * way, 0.018); rivet(LAPS[r + 1] - 0.1, (a0 + a1) / 2 * way, 0.018);
  }
  yield settle(s);
  // Planks that had to be replaced, and plates of tin nailed over the worst places.
  for (const [z0, z1, a0, a1, way] of [[-0.5, 0.35, 1.45, 1.72, 1], [0.9, 1.75, 0.98, 1.2, -1], [-1.7, -0.9, 1.2, 1.44, -1]] as const) area(colour, [[z0, a0 * way], [z1, a0 * way], [z1, a1 * way], [z0, a1 * way]], "#b59f78", false);
  hatch(-0.35, 0.4, 1.9, 2.3, 1); hatch(0.95, 1.6, 1.85, 2.2, -1); hatch(-1.75, -1.0, 1.7, 2.1, 1);
  for (let r = 0; r < LAPS.length - 1; r++) h.lap(LAPS[r + 1], r > 0);
  h.weather(110, -4.4, 2);
  for (const way of [1, -1]) { h.trail(0.7, 1.5 * way, 1.8, 0.7, 110); h.trail(-0.5, 1.7 * way, 1.2, 0.4, 80); }
}
