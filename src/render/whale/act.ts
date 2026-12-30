// What flies about while the whale does something: which clouds of dust and which lumps are let go, when and where. Everything that is seen of its doings but its body and its wave.
import type { Mind } from "../../run/whale";
import { frameAt, newFrame, placeOn, type Body } from "../../world/whale-body";
import { BREATH, FALLS, GONE, type Burst } from "../../world/whale-moves";
import type { Billows } from "./billows";
import type { Pours } from "./pours";

const { cos, max, min, PI, random, sin } = Math, some = (a: number, b: number): number => a + random() * (b - a);
export type Sand = (x: number, z: number) => number;
export interface Act {
  /** On to this moment. `far`: how far off one is (m): from afar only what is large is let go. */
  step(m: Mind, b: Body, t: number, dt: number, origin: { x: number; z: number }, ground: Sand): void;
  /** It breathes out with all its might: a fountain of sand, there. `hard`: 0 to 1, and more if it throws somebody out with it. */
  fountain(x: number, y: number, z: number, hard: number, t: number, origin: { x: number; z: number }): void;
}
export function createAct(dust: Billows, pours: Pours): Act {
  let mood = "", was = 0, owed = 0, veil = 0, breath = NaN, birds = 4, up = false; const p = { x: 0, y: 0, z: 0 }, f = newFrame();
  /** As many as this device can have, of so many. */
  const many = (n: number): number => Math.max(1, Math.round(n * dust.share)), each = (rate: number, dt: number, go: () => void): void => { owed += rate * dust.share * dt; while (owed >= 1) { owed--; go(); } };
  function breaks(l: Burst, ground: Sand, t: number, origin: { x: number; z: number }): void {
    const { x, z, way } = l, y = ground(x, z), on = l.fast * 0.45; pours.bursts(x, y + 3, z, way, l.fast, 1, t, origin);
    // A crown of sand that is thrown out to all sides, and round its foot the first great billows.
    for (let k = many(80); k > 0; k--) { const a = some(0, 2 * PI), r = some(6, 13), v = some(5, 17), up = some(12, 33); dust.puff(x + sin(a) * r, y + some(0, 3), z - cos(a) * r, sin(a) * v + sin(way) * on, up, -cos(a) * v - cos(way) * on, some(2.6, 5.5), some(6, 12), some(0.75, 1), some(3.2, 6), some(0.1, 0.35)); }
    for (let k = many(64); k > 0; k--) { const a = some(0, 2 * PI), r = some(8, 16), v = some(9, 24); dust.puff(x + sin(a) * r, y + some(1, 4), z - cos(a) * r, sin(a) * v + sin(way) * on, some(2, 9), -cos(a) * v - cos(way) * on, some(6, 11), some(12, 20), some(0.6, 0.9), some(13, 30), some(0.7, 0.95)); }
  }
  /** Its body falls into the sand: a wall of it goes up on both sides, all along. */
  function strikes(b: Body, ground: Sand, t: number, origin: { x: number; z: number }): void {
    for (let k = many(230); k > 0; k--) {
      const s = some(-2, 78), side = random() < 0.5 ? -1 : 1, jet = random() < 0.36; placeOn(b, max(0, s), side * some(5, 9), 0, p); frameAt(b, max(0, s), f); const y = ground(p.x, p.z), v = jet ? some(4, 13) : some(10, 28), up = jet ? some(18, 40) * (1 - s / 130) : some(5, 19) * (1 - s / 160);
      dust.puff(p.x, max(p.y, y) + some(0, 2), p.z, f.ax * side * v + f.wx * some(-3, 7), up, f.az * side * v + f.wz * some(-3, 7), jet ? some(3.4, 6.5) : some(8, 14), jet ? some(8, 15) : some(15, 28), jet ? some(0.75, 1) : some(0.7, 0.95), jet ? some(3, 6) : some(16, 34), jet ? some(0.1, 0.3) : some(0.7, 0.95));
    }
    placeOn(b, 10, 0, 0, p); pours.bursts(p.x, ground(p.x, p.z) + 1, p.z, 0, 0, 0.8, t, origin);
  }
  return {
    fountain(x, y, z, hard, t, origin) { pours.bursts(x, y, z, 0, 0, 0.5 + 0.7 * hard, t, origin); for (let k = many(80 * hard + 20); k > 0; k--) { const a = some(0, 2 * PI), v = some(0, 5) * max(1, hard), up = some(10, 42) * (0.4 + 0.6 * hard); dust.puff(x + some(-2, 2), y + some(0, 2), z + some(-2, 2), sin(a) * v, up, -cos(a) * v, some(1, 2.5), some(6, 15), some(0.5, 0.9), some(4, 14), some(0.2, 0.7)); } },
    step(m, b, t, dt, origin, ground) {
      const l = m.leap, now = m.been - (l?.swells ?? 0); if (mood !== m.mood) { mood = m.mood; was = now; owed = 0; up = false; } if (dt <= 0) return;
      // Birds sit on the warm side of the dunes. They feel it sooner than anybody else: whoever sees them go up looks at the sand below them.
      if (m.high > 5 && m.mood !== "rests" && (birds -= dt * (m.speed > 20 ? 1.6 : 1)) < 0) { birds = some(13, 30); const on = some(45, 100), side = some(-45, 45), x = m.x + sin(m.way) * on + cos(m.way) * side, z = m.z - cos(m.way) * on + sin(m.way) * side; pours.flock(x, z, m.way + Math.sign(side) * some(0.3, 1.2), t, origin, ground); }
      if (m.mood === "bursts" && l) {
        if (now < 0 && now + l.swells < 0.4 && !up) { up = true; pours.flock(l.x + sin(l.way) * some(10, 30), l.z - cos(l.way) * some(10, 30), l.way + (random() < 0.5 ? -1 : 1) * some(0.6, 1.3), t, origin, ground); }
        const { x, z, way } = l, sn = sin(way), cs = cos(way);
        if (now < 0) each(26, dt, () => { const a = some(0, 2 * PI), r = some(5, 19), px = x + sn * l.fast * now + sin(a) * r, pz = z - cs * l.fast * now - cos(a) * r; dust.puff(px, ground(px, pz) + 0.5, pz, sin(a) * 4 + sn * l.fast * 0.5, some(1, 4), -cos(a) * 4 - cs * l.fast * 0.5, some(1.5, 3), some(4, 9), some(0.18, 0.4), some(3, 7), 0.9); });
        if (was < 0 && now >= 0) breaks(l, ground, t, origin); if (was < FALLS && now >= FALLS) strikes(b, ground, t, origin);
        if (now > 0 && now < 3.2) each(36, dt, () => { let s = 0; for (let k = 0; k < 12 && s === 0; k++) { placeOn(b, k * 9, 0, 0, p); if (p.y < ground(p.x, p.z) + 2) s = k * 9 + 1; } const a = some(0, 2 * PI), r = some(6, 12), y = ground(p.x, p.z); dust.puff(p.x + sin(a) * r, y + some(0, 4), p.z - cos(a) * r, sin(a) * some(3, 10) + sn * l.fast * 0.3, some(4, 15), -cos(a) * some(3, 10) - cs * l.fast * 0.3, some(4, 8), some(9, 16), some(0.55, 0.85), some(8, 22), some(0.6, 0.9)); });
        if (now > 0.4 && now < FALLS) each(12, dt, () => { const s = some(2, 80), side = random() < 0.5 ? -1 : 1; placeOn(b, s, side * some(4, 9), some(-6, 2), p); if (p.y > ground(p.x, p.z) + 4) dust.puff(p.x, p.y, p.z, some(-2, 2), some(-9, -2), some(-2, 2), some(1.2, 2.4), some(5, 10), some(0.16, 0.36), some(3, 7), some(0.5, 0.9)); });
        if (now > FALLS + 0.4 && now < GONE) each(16, dt, () => { placeOn(b, some(60, 108), some(-7, 7), 0, p); const y = ground(p.x, p.z); if (p.y > y - 3) dust.puff(p.x, max(y, min(p.y, y + 8)), p.z, some(-5, 5), some(2, 9), some(-5, 5), some(3, 5), some(9, 16), some(0.32, 0.55), some(8, 18), some(0.6, 0.9)); });
        was = now; return;
      }
      if (m.mood === "sleeps" || m.mood === "wakes") {
        // Every breath blows a little sand into the light.
        const n = Math.floor(m.t / BREATH - 0.44); if (breath === breath && n > breath) for (let k = many(26); k > 0; k--) { placeOn(b, 24.6, some(-0.9, 0.9), 7.0, p); const up = some(3, 15); dust.puff(p.x, p.y, p.z, some(-1.2, 1.2), up, some(-1.2, 1.2), some(0.4, 0.9), some(1.8, 4.5), some(0.12, 0.30), some(2.5, 6), some(0.35, 0.75)); } breath = n; return;
      }
      breath = NaN;
      // The crest of its wave smokes like that of a dune in a storm, sand runs down before it, and along the wake it hangs in the air for a while.
      if (m.high > 1.5) {
        const much = min(1, m.high / 9), sn = sin(m.way), cs = cos(m.way), quick = min(1.6, m.speed / 20); veil += dt * (16 + 16 * quick) * dust.share * much;
        while (veil >= 1) {
          veil--; const what = random(), side = what < 0.62 ? some(-1, 1) * 15 : some(-1, 1) * (13 + 20 * random()), back = what < 0.62 ? 25 + 0.03 * side * side + some(-4, 4) : what < 0.8 ? some(8, 17) + 0.05 * side * side : some(40, 170), x = m.x - sn * back + cs * side, z = m.z + cs * back + sn * side, y = ground(x, z);
          if (what < 0.62) dust.puff(x, y + 0.4, z, sn * m.speed * 0.25 + some(-1, 1), some(3, 9), -cs * m.speed * 0.25 + some(-1, 1), some(2, 4), some(9, 21), some(0.28, 0.52) * much, some(5, 12), some(0.55, 0.95));
          else dust.puff(x, y + 0.3, z, sn * m.speed * (what < 0.8 ? 1.0 : 0.1), some(0.3, 1.6), -cs * m.speed * (what < 0.8 ? 1.0 : 0.1), some(2, 4), some(7, 16), some(0.14, 0.30) * much, some(6, 14), 1);
        }
      }
    },
  };
}
