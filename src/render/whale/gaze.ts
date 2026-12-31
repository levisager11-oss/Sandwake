// Where the whale looks, and how far its lids are open: tired, slow, and awake. This is only in the picture, and in everybody's own: it looks at whoever sees it.
import type { Mind } from "../../run/whale";
import { frameAt, newFrame, type Body } from "../../world/whale-body";
import { EYE, wideAt } from "../../world/whale-form";

const { abs, exp, hypot, max, min, sin } = Math, clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v;
/** From nearer than this it looks at one (m); from nearer than this it opens an eye though it sleeps, for so long (s). */
const SEES = 70, FEELS = 17, WATCHES = 13;
export interface Gaze { /** 0: shut, 1: as far open as it ever is. */ lid: number; /** Towards its tail, and up, as shares of the ball. */ x: number; y: number; step(m: Mind, b: Body, eye: { x: number; y: number; z: number }, dt: number): void }
export function createGaze(): Gaze {
  const f = newFrame(); let t = 0, next = 3, blink = 9, opens = 0, peeks = 0, bored = false, aside = -0.1, up = 0;
  const g: Gaze = {
    lid: 1, x: -0.1, y: 0,
    step(m, b, eye, dt) {
      if (dt <= 0) return; t += dt; frameAt(b, EYE.s, f);
      // Seen from the eye that is on the side of whoever looks: how far towards the tail, up, and out of the head they are.
      const side = (eye.x - f.x) * f.ax + (eye.y - f.y) * f.ay + (eye.z - f.z) * f.az < 0 ? -1 : 1, r = side * wideAt(EYE.s), dx = eye.x - f.x - f.ax * r - f.ux * EYE.h, dy = eye.y - f.y - f.ay * r - f.uy * EYE.h, dz = eye.z - f.z - f.az * r - f.uz * EYE.h, far = hypot(dx, dy, dz) || 1, back = -(dx * f.wx + dy * f.wy + dz * f.wz) / far, high = (dx * f.ux + dy * f.uy + dz * f.uz) / far, out = side * (dx * f.ax + dy * f.ay + dz * f.az) / far;
      const asleep = m.mood === "sleeps", sees = far < SEES && out > -0.1;
      // Lying asleep it feels that somebody stands there: after a while one lid goes up, it looks at them for some breaths, and goes on sleeping.
      if (asleep && sees && far < FEELS && out > 0.25) { peeks += dt; if (peeks > 1.6 + WATCHES) bored = true; } else { peeks = max(0, peeks - dt * 2); if (far > FEELS * 1.8 || !asleep) bored = false; }
      const wants = asleep ? peeks > 1.6 && !bored ? 0.66 : 0 : b.eye; opens += (wants - opens) * (1 - exp(-dt * (wants > opens ? 1.1 : 0.8)));
      // It follows as something follows that weighs as much as a man: late, a little too slowly, and never quite still.
      const tx = sees ? clamp(back * 0.50, -0.42, 0.38) : -0.10 + 0.10 * sin(t * 0.23), ty = sees ? clamp(high * 0.42, -0.14, 0.20) : 0.03 * sin(t * 0.31 + 1), k = 1 - exp(-dt * (b.lies ? 1.5 : 3)); aside += (tx - aside) * k; up += (ty - up) * k; g.x = aside + 0.006 * sin(t * 2.7) * sin(t * 0.9); g.y = up + 0.004 * sin(t * 3.1 + 1);
      // It blinks seldom, and heavily: down in a fifth of a second, up again in half of one. Now and then twice.
      if ((next -= dt) < 0) { blink = 0; next = 4.5 + 7 * abs(sin(t * 12.9898)) ** 2; if (next < 5.2) next = 0.9; } blink += dt; const down = blink < 0.20 ? blink / 0.20 : blink < 0.30 ? 1 : max(0, 1 - (blink - 0.30) / 0.55); const soft = down * down * (3 - 2 * down);
      g.lid = clamp(min(opens, 1 + 0.35 * up) * (1 - soft), 0, 1.08);
    },
  };
  return g;
}
