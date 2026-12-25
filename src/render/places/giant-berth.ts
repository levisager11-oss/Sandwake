// The slip on which the giant is built: what only its hull knows, how far a spot is from where it is torn, and its light.
import { daylight, frameAt, BAY, ROW, clamp, section, smooth, within, type Form } from "../../world/giant-form";
import type { Ground, Half } from "../../world/giant-ground";
import { WHOLE, type Mould } from "./mould";
import { Slip, type Detail, type Spot } from "./slip";

export type { Detail, Spot } from "./slip";

export class Berth extends Slip {
  constructor(m: Mould, h: Half, readonly form: Form, readonly ground: Ground | null, detail: Detail, zero: number) { super(m, h, detail, zero); }

  /** Metres from a spot on the skin to where the skin is torn or a plate is gone, less than 0 past it. */
  tear(s: number, a: number): number {
    const { form, h } = this, edge = form.torn(a > Math.PI ? a - 2 * Math.PI : a, h.stern), k = Math.floor((s - frameAt(0)) / BAY), j = Math.floor(a / ROW);
    let left = h.stern ? s - edge : edge - s;
    section(s);
    const round = section(s).wide * 0.5 + section(s).high * 0.5;
    for (let p = k - 1; p <= k + 1; p++) for (let q = j - 1; q <= j + 1; q++) if (form.gone(p, q)) {
      const ds = Math.max(0, frameAt(p) - s, s - frameAt(p + 1)), da = Math.max(0, q * ROW - a, a - (q + 1) * ROW) * round;
      left = Math.min(left, Math.hypot(ds, da));
    }
    return Math.min(WHOLE, left);
  }
  /** How much daylight there is at a spot that looks along n: what comes through the holes, and outside all of it but what the hull itself hides. */
  day(x: number, y: number, s: number, n: Spot): number {
    const { h, form } = this, { out, a } = within(clamp(s, 0.2, 121), x, y), past = h.stern ? form.torn(a, true) - s : s - form.torn(a, false), inside = smooth(1.08, 0.97, out) * smooth(0.6, -1.2, past);
    const open = inside < 1 ? 0.35 + 0.65 * smooth(-0.1, 2.5, this.above(x, y, s) + 1.5 * Math.max(0, this.way(...n)[1])) : 0;
    return (1 - inside) * open + (inside > 0 ? inside * daylight(h.holes, s, x, y, [n[2], n[0], n[1]]) : 0);
  }
}
