// The Shrike's hull: a grey head and rump, a rust-red mantle over the shoulders, a pale breast, and
// from the beak through the glass to the nape the black mask it is known by.
import { settle, trace, type Painted } from "../paint";
import { paintPlates, type HullBrush } from "../plates";
import { BOOM, FORM, LAPS, section } from "./hull";

const PI = Math.PI;

export const paintMetal = (share: number, smooth: number): Generator<void, Painted> => paintPlates({
  ground: "#7e8283", form: "rgb(128,122,62)", hull: paintHull, seed: 404,
  tones: { bronze: ["#4d4a46", "rgb(128,120,215)"], steel: "#555b61", leather: "#3a2a22", horn: "#5d5046", enamel: "#c98545", canvas: "#968b78", rod: "#b98f6a", dark: ["#1b1917", "rgb(128,130,60)"] },
}, FORM, share, smooth);

function* paintHull(h: HullBrush): Generator<void> {
  const { s, at, area, band, line, rivet, hatch, roll } = h, { colour, form } = s;
  band(colour, -3.5, LAPS[1], "#2a2725"); band(form, -3.5, LAPS[1], "rgb(128,92,190)");
  // Breast and throat, pale, a little rose where the rust has run down.
  const breast = [[LAPS[1], 1.62], [-2.0, 1.72], [-1.2, 1.85], [-0.4, 2.05], [0.6, 2.2], [1.0, 2.5], [1.0, PI], [LAPS[1], PI]] as const;
  area(colour, breast, "#c4b6a2"); area(form, breast, "rgb(128,146,22)");
  area(colour, [[-0.6, 1.95], [0.2, 1.95], [0.7, 2.25], [0.5, 2.7], [-0.5, 2.6]], "rgba(160,104,78,0.3)");
  // The mantle, in coats, so that its edge fades into the grey.
  for (let c = 0; c < 5; c++) { const k = 0.05 * c; area(colour, [[-0.95 + k, 0], [-0.95 + k, 1.2 - k], [-0.3, 1.5 - k], [0.7, 1.35 - k], [1.3 - 2 * k, 0.7 - k], [1.35 - 2 * k, 0]], "rgba(112,71,53,0.36)"); }
  // The mask: from the beak, under and over the sill, round to the nape.
  const mask = [[LAPS[1], 0.5], [-2.3, 0.48], [-1.6, 0.52], [-1.15, 0.62], [-0.8, 0.86], [-0.72, 1.12], [-0.95, 1.36], [-1.5, 1.42], [-2.1, 1.5], [LAPS[1], 1.62]] as const;
  area(colour, mask, "#171514"); area(form, mask, "rgb(128,104,40)");
  const well = [[-2.48, 0], [-2.48, 0.6], [-2.1, 0.7], [-0.94, 0.6], [-0.94, 0]] as const;
  area(colour, well, "#12100e"); area(form, well, "rgb(120,225,0)");
  // The rump: canvas over ribs, grey, and dark below.
  band(colour, BOOM.from, 2.7, "#858584"); band(form, BOOM.from, 2.7, "rgb(128,205,0)");
  area(colour, [[BOOM.from, 1.9], [2.7, 1.7], [2.7, PI], [BOOM.from, PI]], "#a99d8c");
  area(colour, [[2.1, 0], [2.1, PI], [2.7, PI], [2.7, 0]], "rgba(36,33,32,0.75)");
  for (let k = 0; k <= BOOM.stringers; k++) {
    const a = (k / BOOM.stringers - 0.5) * 2 * PI, pts = [at(BOOM.from, a), at(2.7, a)];
    form.strokeStyle = "rgb(165,200,0)"; form.lineWidth = 7; trace(form, pts); form.stroke();
    colour.strokeStyle = "rgba(190,182,166,0.4)"; colour.lineWidth = 5; trace(colour, pts); colour.stroke();
  }
  yield settle(s);
  const SEAMS = [0.45, 0.98, 1.55, 2.2, 2.78], edges = [0, ...SEAMS, PI];
  for (let r = 1; r < LAPS.length - 1; r++) for (let k = 0; k < 6; k++) for (const way of [1, -1]) {
    const v = roll() - 0.5;
    trace(colour, ([[LAPS[r], edges[k]], [LAPS[r + 1], edges[k]], [LAPS[r + 1], edges[k + 1]], [LAPS[r], edges[k + 1]]] as const).map(([z, a]) => at(z, a * way)), true);
    colour.fillStyle = v > 0 ? `rgba(230,220,200,${v * 0.18})` : `rgba(14,12,12,${-v * 0.32})`; colour.fill();
  }
  for (let r = 0; r < LAPS.length - 1; r++) {
    const z0 = LAPS[r], z1 = LAPS[r + 1];
    for (const way of [1, -1]) if (r > 0) for (const a of SEAMS) {
      line([[z0, a], [z1, a]], way, 2.4, 0.6);
      for (let z = z0 + 0.06; z < z1; z += 0.12) rivet(z, (a + 0.045 * (0.6 / section(z0).w)) * way, 0.012);
    }
    h.lap(z1, r > 0);
  }
  yield settle(s);
  hatch(-1.75, -1.35, 1.72, 2.1, 1); hatch(0.42, 0.8, 1.7, 2.05, -1); hatch(-0.3, 0.1, 2.3, 2.65, 1);
  // Kills are counted: thorns scratched below the mask on the left, some of them crossed out by wear.
  for (let k = 0; k < 9; k++) { const z = -1.95 + 0.075 * k; colour.strokeStyle = "rgba(40,30,26,0.75)"; colour.lineWidth = 2.2; trace(colour, [at(z, -1.62), at(z + 0.02, -1.78)]); colour.stroke(); }
  h.weather(150, -2.7, 0.95);
  for (const way of [1, -1]) { h.trail(0.4, 1.55 * way, 1.2, 0.4, 120); h.trail(-2.7, 1.5 * way, 0.5, 0.2, 90); }
}
