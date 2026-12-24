// The raider's iron: rust over soot, plates from three or four other aircraft with what is left of their paint.
import { settle, trace, type Painted } from "../paint";
import { paintPlates, type HullBrush } from "../plates";
import { FORM } from "./hull";

const PI = Math.PI;

export const paintMetal = (share: number, smooth: number): Generator<void, Painted> => paintPlates({
  ground: "#3f2e26", form: "rgb(128,178,60)", hull: paintHull, seed: 666,
  tones: { bronze: ["#5a463a", "rgb(128,176,90)"], steel: ["#4b413b", "rgb(128,120,170)"], leather: "#2a1f1a", horn: "#4a3a2f", enamel: ["#2c1a11", "rgb(128,70,0)"], canvas: "#5a4b3e", rod: "#7d6a58", dark: ["#191513", "rgb(128,200,20)"] },
}, FORM, share, smooth);

function* paintHull(h: HullBrush): Generator<void> {
  const { s, at, area, roll } = h, { colour, form } = s;
  // Each plate has another past: slate from a Heron, a courier's cream, red lead.
  const from = ["#4e5559", "#8c8068", "#74503f", "#3a3533", "#644535"];
  for (let i = 0; i < 26; i++) {
    const z = -2.7 + roll() * 5, a = (roll() * 2 - 1) * PI, l = 0.4 + roll() * 0.9, w = 0.3 + roll() * 0.5;
    area(colour, [[z, a], [z + l, a + 0.1], [z + l, a + w], [z, a + w - 0.08]], from[Math.floor(roll() * from.length)], false);
  }
  yield settle(s);
  // Rust in soft spots that run into each other, darker in the middle; and soot over all that lies behind the drive.
  for (let i = 0; i < 190; i++) {
    const [x, y] = at(-2.8 + roll() * 5.7, (roll() * 2 - 1) * PI), r = 5 + roll() * 30, f = colour.createRadialGradient(x, y, 0, x, y, r), deep = roll() < 0.5;
    f.addColorStop(0, deep ? "rgba(58,30,20,0.6)" : "rgba(118,76,54,0.45)"); f.addColorStop(0.7, deep ? "rgba(70,38,24,0.35)" : "rgba(104,68,50,0.28)"); f.addColorStop(1, "rgba(90,48,30,0)");
    colour.fillStyle = f; colour.fillRect(x - r, y - r, 2 * r, 2 * r);
    form.fillStyle = "rgba(150,225,0,0.25)"; form.beginPath(); form.arc(x, y, r * 0.6, 0, 7); form.fill();
  }
  for (let i = 0; i < 60; i++) { const z = -2.7 + roll() * 5, a = (roll() * 2 - 1) * PI; h.rivet(z, a, 0.022); colour.strokeStyle = "rgba(14,10,8,0.5)"; colour.lineWidth = 2; trace(colour, [at(z, a), at(z + 0.2 + roll() * 0.4, a + 0.04)]); colour.stroke(); }
  for (const way of [1, -1]) for (let k = 0; k < 3; k++) h.trail(-0.2 + 0.4 * k, (1.2 + 0.4 * k) * way, 2, 0.8, 130);
  h.weather(70, -2.7, 2.6);
}
