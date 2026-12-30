// The Kestrel's hull: shingles stained rust-red with a dark tip on nearly every one, a slate head with the black streak below the eye
// by which one knows a falcon, and a breast the colour of sand, streaked as if somebody had wiped a brush on it.
import { settle, trace, type Painted } from "../paint";
import { paintPlates, type HullBrush } from "../plates";
import { BOOM, FORM, LAPS, SHINGLED } from "./hull";

const PI = Math.PI;

export const paintMetal = (share: number, smooth: number): Generator<void, Painted> => paintPlates({
  ground: "#97563a", form: "rgb(128,150,0)", hull: paintHull, seed: 733,
  tones: { bronze: ["#8a713f", "rgb(128,92,222)"], steel: "#5a6066", leather: "#46301f", horn: "#9a7c4e", enamel: "#46606e", canvas: "#a3946f", rod: "#c7bda4", dark: "#191a1c" },
}, FORM, share, smooth);

function* paintHull(h: HullBrush): Generator<void> {
  const { s, at, area, band, line, rivet, hatch, roll, long, round } = h, { colour, form } = s;
  const { from, to, rows, across } = SHINGLED, step = (to - from) / rows;
  // The breast: buff, running up the flanks in coats, so that it has no edge.
  for (let c = 0; c < 6; c++) { const k = 0.055 * c; area(colour, [[LAPS[1], 1.62 + k], [-1.7, 1.7 + k], [-1.0, 1.72 + k], [-0.2, 1.78 + k], [0.5, 1.86 + k], [1.1, 2.0 + k], [1.5, 2.2 + k], [1.5, PI], [LAPS[1], PI]], "rgba(214,190,148,0.4)"); }
  // The head, slate, as far back as the glass goes, and thinning out on the nape.
  for (let c = 0; c < 4; c++) { const k = 0.11 * c; area(colour, [[LAPS[1], 0], [LAPS[1], 1.5], [-1.9, 1.42], [-1.45, 1.32], [-0.95 + k, 1.12], [-0.56 + k, 0.7], [-0.46 + k, 0]], "rgba(82,96,110,0.52)"); }
  band(colour, -2.9, LAPS[1], "#5d6266"); band(form, -2.9, LAPS[1], "rgb(128,92,6)");
  // The bill is horn, blue-grey and black at its hook; its collar yellow as the skin round a falcon's nostrils.
  area(colour, [[-2.9, 0], [-2.56, 0], [-2.6, PI], [-2.9, PI]], "#26282b");
  band(colour, -2.42, LAPS[1] + 0.01, "#b88f3a");
  line([[-2.62, 1.7], [-2.44, 1.78], [LAPS[1], 1.72]], 1, 2.6, 0.75); line([[-2.62, 1.7], [-2.44, 1.78], [LAPS[1], 1.72]], -1, 2.6, 0.75);
  yield settle(s);
  // Cheek and throat are pale; across them runs the streak, straight down from the eye.
  area(colour, [[-2.18, 1.35], [-1.86, 1.36], [-1.55, 1.52], [-1.4, 1.9], [-1.55, 2.3], [-2.0, 2.4], [-2.2, 2.0]], "rgba(224,208,174,0.85)");
  for (let c = 0; c < 3; c++) { const k = 0.025 * c; area(colour, [[-2.08 + k, 1.12], [-1.9 - k, 1.1], [-1.82 - k, 1.5], [-1.74 - k, 1.95], [-1.8 - k, 2.22], [-1.92, 1.98], [-2.0 + k, 1.6]], "rgba(26,26,30,0.62)"); }
  for (const way of [1, -1]) {
    // Its eye: a round port with a yellow ring.
    const [x, y] = at(-1.985, 1.14 * way), r = 0.066;
    for (const [g, ring, pane] of [[colour, "#b88f3a", "#0c0d0f"], [form, "rgb(192,92,150)", "rgb(120,28,0)"]] as const) {
      g.fillStyle = ring; g.beginPath(); g.ellipse(x, y, r * 1.36 * long, r * 1.36 * round(-1.985), 0, 0, 7); g.fill();
      g.fillStyle = pane; g.beginPath(); g.ellipse(x, y, r * long, r * round(-1.985), 0, 0, 7); g.fill();
    }
  }
  const well = [[-2.1, 0], [-2.1, 0.66], [-1.74, 0.7], [-0.7, 0.6], [-0.7, 0]] as const;
  area(colour, well, "#171614"); area(form, well, "rgb(120,225,0)");
  yield settle(s);
  // Shingle by shingle: its own tone, its grain, the gap to its neighbours, a copper nail, and on back and shoulders the dark drop at its end.
  for (let r = 0; r < rows; r++) {
    const z1 = from + step * (r + 1), z0 = z1 - step, wide = 2 * PI / across, shift = r % 2 / 2;
    for (let k = 0; k <= across; k++) {
      const a0 = -PI + wide * (k - shift), a = a0 + wide / 2; if (a < -PI || a > PI) continue;
      const v = roll() - 0.5, up = Math.abs(a), shape = [[z0, a0], [z1 - 0.42 * step, a0], [z1 - 0.12 * step, a0 + 0.14 * wide], [z1, a], [z1 - 0.12 * step, a0 + 0.86 * wide], [z1 - 0.42 * step, a0 + wide], [z0, a0 + wide]] as const;
      trace(colour, shape.map(([z, q]) => at(z, q)), true); colour.fillStyle = v > 0 ? `rgba(240,206,160,${v * 0.36})` : `rgba(38,20,14,${-v * 0.5})`; colour.fill();
      for (let q = 0; q < 5; q++) { const g = a0 + wide * (0.1 + 0.8 * roll()); colour.strokeStyle = roll() < 0.6 ? "rgba(48,28,18,0.2)" : "rgba(242,214,170,0.16)"; colour.lineWidth = 0.8 + 0.8 * roll(); trace(colour, [at(z0 + 0.02, g), at(z1 - 0.05 * step, g + 0.01)]); colour.stroke(); }
      for (const g of [a0]) { colour.strokeStyle = "rgba(16,11,9,0.7)"; colour.lineWidth = 2; trace(colour, [at(z0, g), at(z1 - 0.36 * step, g)]); colour.stroke(); form.strokeStyle = "rgb(74,196,0)"; form.lineWidth = 2; trace(form, [at(z0, g), at(z1 - 0.36 * step, g)]); form.stroke(); }
      rivet(z0 + 0.42 * step, a, 0.0085);
      if (z1 < -0.62) continue;
      const spot = up < 1.55 ? 0.85 : up < 2.0 ? 0.35 : 0;
      if (spot && roll() > 0.1) {
        const [x, y] = at(z1 - 0.3 * step, a), rx = 0.052 * long * (0.85 + 0.3 * roll()), ry = 0.05 * round(z1) * (0.8 + 0.3 * roll());
        trace(colour, Array.from({ length: 14 }, (_, i): [number, number] => { const t = i / 14 * 2 * PI, c = Math.cos(t); return [x + c * rx * (c < 0 ? 1.8 : 0.9), y + Math.sin(t) * ry * (0.65 + 0.3 * c)]; }), true); colour.fillStyle = `rgba(22,20,22,${spot})`; colour.fill();
      } else if (up > 2.0 && up < 2.95 && z1 < 0.9 && roll() > 0.25) {
        // On the breast it is a streak.
        const [x, y] = at(z1 - 0.12 * step, a), l = 0.13 * long, w = 2.6 + 2 * roll();
        trace(colour, [[x, y - w], [x + 3, y], [x, y + w], [x - l, y + 1]], true); colour.fillStyle = "rgba(70,40,28,0.72)"; colour.fill();
      }
    }
    if (r % 3 === 2) yield settle(s);
  }
  // The rump and what carries the tail: grey cloth over laths.
  for (let c = 0; c < 4; c++) band(colour, BOOM.from + 0.06 * c, 2.7, "rgba(122,132,142,0.52)");
  area(colour, [[BOOM.from + 0.1, 2.0], [2.7, 1.8], [2.7, PI], [BOOM.from + 0.1, PI]], "rgba(206,190,156,0.7)");
  band(form, BOOM.from + 0.04, 2.7, "rgb(128,205,0)");
  for (let k = 0; k <= BOOM.stringers; k++) {
    const a = (k / BOOM.stringers - 0.5) * 2 * PI, pts = [at(BOOM.from + 0.06, a), at(2.7, a)];
    form.strokeStyle = "rgb(162,200,0)"; form.lineWidth = 6; trace(form, pts); form.stroke();
    colour.strokeStyle = "rgba(196,190,176,0.4)"; colour.lineWidth = 4; trace(colour, pts); colour.stroke();
  }
  // A band of brass foil where shingles end and cloth begins.
  h.lap(LAPS[2], false); h.lap(to, false);
  hatch(0.08, 0.42, 1.9, 2.3, 1); hatch(-1.24, -0.94, 1.66, 1.98, -1);
  yield settle(s);
  // The mark of whom it belonged to, on the left below the glass: a hand with an open palm, in white, half worn off; and five strokes beside it.
  colour.strokeStyle = "rgba(232,224,204,0.7)"; colour.lineCap = "round";
  const [mx, my] = at(-0.98, -1.5), px = 0.075 * long, py = 0.075 * round(-0.98);
  colour.lineWidth = 3.4; colour.beginPath(); colour.ellipse(mx, my, px * 0.62, py * 0.55, 0, 0, 7); colour.stroke();
  for (const t of [-0.95, -0.45, 0, 0.45, 1.5]) { colour.lineWidth = 3; trace(colour, [[mx - Math.cos(t) * px * 0.7, my + Math.sin(t) * py * 0.62], [mx - Math.cos(t) * px * (t > 1 ? 1.05 : 1.5), my + Math.sin(t) * py * (t > 1 ? 1.15 : 1.3)]]); colour.stroke(); }
  for (let k = 0; k < 5; k++) { colour.lineWidth = 2.2; trace(colour, [at(-0.78 + 0.045 * k, -1.44), at(-0.775 + 0.045 * k, -1.58)]); colour.stroke(); }
  h.weather(130, -2.1, 1.1);
  for (const way of [1, -1]) { h.trail(0.26, 1.62 * way, 1.0, 0.3, 90); h.trail(-2.24, 1.5 * way, 0.4, 0.16, 70); }
}
