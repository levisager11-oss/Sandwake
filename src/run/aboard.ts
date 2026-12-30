// A deck that flies: landing on it, standing and walking on it, and leaving it again. Everything near the ship is reckoned from the ship: where one is and how fast, less where the ship is and how fast; the wind less its speed.
// Then it lies as still as any table, and flight and landing help are the same as everywhere. (Wings feel no difference: they only know the air.) After every step it is put back into the world. The differences are taken in
// doubles: 50 km from the origin those are some millionths of a millimetre. No picture and no sound in here.
import type { Controls, World } from "../core/types";
import { step as fly, type Flight } from "../flight/flight";
import { help } from "../flight/landing";
import { GRAVITY } from "../flight/spec";
import { touchRock, type Nearest, type Touch } from "../flight/solids";
import type { Solid, Walker } from "../walk/walker";
import { DECK, insideRim, newShipPose, planeAt, shipAt, type Passage, type Pose } from "../world/ship-way";

export interface Ship {
  readonly line: Passage;
  /** What the clock of one's own flight said when the ship's began (s). Everybody has a clock of their own: this is all that differs between friends who see the same ship. */
  readonly since: number;
  /** Where it is at the moment one has last asked for: the end of the last step of the flight, or the moment a picture shows. */
  readonly at: Pose;
  /** On (or back) to another moment, by the clock of the flight. */
  to(t: number): Pose;
  /** How high the deck lies in the world for somebody whose feet are at `y`; -Infinity: it is not under them. */
  under(x: number, z: number, y: number): number;
  /** The landing help, before each step. Gives back how much it helped; -1: one is not near the ship, and whatever else there is may help. */
  aid(f: Flight, hands: Controls, dt: number): number;
  /** One step of the flight, near the ship or not. `still`: it only stands there, nobody holds it, and no air gets under it. */
  step(f: Flight, hands: Controls, world: World, dt: number, still?: boolean): void;
  /** After it: whether one has run into the ship. The harm is added to what rock has done. */
  bump(f: Flight, touch: Touch): void;
  /** Nobody walks off it. */
  readonly rail: Solid;
  /** Somebody has climbed out of an aircraft that stands on it: from now on it carries them. */
  takes(w: Walker, f: Flight): void;
  /** Takes whoever walks on it along to another moment, by the clock of the flight. Legs move them over the deck; this moves them with it. */
  carry(t: number): void;
}

/** So much lower than the deck (m) feet may be and still come to stand on it: nothing falls as far in one step. Whoever is farther below is under it. */
const BELOW = 1.2;
/** From how far off, and from how far below, one can be helped down onto it (m): no aircraft is helped from farther off anywhere (see `helping`). */
const NEAR = 380, UNDER = -30;
/** How quickly the way of whoever is helped is bent towards the deck (1/s). */
const LEADS = 1.6;
/** How much of what the wings do not carry while they are too slow the help holds up before the rim. */
const HOLDS = 0.9;
/** Right over the deck the ship itself keeps the wind off: this much of it, all of it up to LOW and none from HIGH on, and gone so far outside its rim (m). Without that nothing would stay on a deck that flies against the wind. */
const LEE = 0.8, LOW = 5, HIGH = 18, OUT = 8;
/** Up to here over the deck (m) one is reckoned from it. Farther off it makes no difference at all. */
const OVER = 40;
/** So far from the rim one stays on foot (m): near enough to look straight down. */
const AWAY = 0.45;
/** How thick the deck is; below it a hull, narrower than that, and four bags of gas under the hull, so far down from the deck, ahead or behind, and aside (m). All of it is out of the way of whoever comes to land, from wherever. */
export const THICK = 0.9, HULL = { long: 72, wide: 22, deep: 7 }, BAGS = { r: 9, down: 13.5, along: 24, aside: 7.5 };

const clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v;
const smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/** The nearest side of its deck, its hull or its bags, as the flight knows rock. In the ship's own directions these are two boxes and four balls. */
const solid = (s: Pose): Nearest => (x, y, z, o) => {
  const sn = Math.sin(s.way), cs = Math.cos(s.way), a = x * sn - z * cs, b = x * cs + z * sn, h = y - planeAt(s, x, z); let na = 0, nb = 0, nh = 0;
  o.d = Infinity; o.rock = null; const near = (d: number, a0: number, b0: number, h0: number): void => { if (d < o.d) { o.d = d; na = a0; nb = b0; nh = h0; } };
  const box = (long: number, wide: number, top: number, low: number): void => {
    const mid = (top + low) / 2, qa = Math.abs(a) - long / 2, qb = Math.abs(b) - wide / 2, qh = Math.abs(h - mid) - (top - low) / 2, sa = Math.sign(a) || 1, sb = Math.sign(b) || 1, sh = Math.sign(h - mid) || 1;
    if (qa < 0 && qb < 0 && qh < 0) { if (qh >= qa && qh >= qb) near(qh, 0, 0, sh); else if (qa >= qb) near(qa, sa, 0, 0); else near(qb, 0, sb, 0); return; }
    const ea = Math.max(0, qa), eb = Math.max(0, qb), eh = Math.max(0, qh), d = Math.hypot(ea, eb, eh) || 1e-9; near(d, sa * ea / d, sb * eb / d, sh * eh / d);
  };
  box(DECK.long, DECK.wide, DECK.up, DECK.up - THICK); box(HULL.long, HULL.wide, DECK.up - THICK, DECK.up - HULL.deep);
  for (const i of [-1, 1]) for (const k of [-1, 1]) { const da = a - i * BAGS.along, db = b - k * BAGS.aside, dh = h + BAGS.down, d = Math.hypot(da, db, dh) || 1e-9; near(d - BAGS.r, da / d, db / d, dh / d); }
  o.nx = na * sn + nb * cs; o.ny = nh; o.nz = nb * sn - na * cs;
  return o;
};

export function createShip(line: Passage, since: number): Ship {
  /** `g`: the one who flies, as seen from the ship. */
  const at = newShipPose(), g = {} as Flight, felt: Touch = { harm: 0, near: 0, side: 0 }, hull = solid(at); let calm = false, outside: World, rider: { w: Walker; t: number } | null = null;
  const to = (t: number): Pose => shipAt(line, t - since, at);
  function aboard(f: Flight): void { Object.assign(g, f); g.x -= at.x; g.y -= at.y; g.z -= at.z; g.vx -= at.vx; g.vy -= at.vy; g.vz -= at.vz; }
  function back(f: Flight): void { Object.assign(f, g); f.x += at.x; f.y += at.y; f.z += at.z; f.vx += at.vx; f.vy += at.vy; f.vz += at.vz; }
  /** The world as it is seen from the ship. */
  const seen: World = {
    ground(x, z) { const top = insideRim(at, x, z) < 0 ? -Infinity : planeAt(at, x, z); return top > -Infinity && g.y - g.spec.stand > top - BELOW ? top : outside.ground(x + at.x, z + at.z) - at.y; },
    wind(x, y, z, t, o) {
      if (calm) { o.x = o.y = o.z = 0; return o; }
      outside.wind(x + at.x, y + at.y, z + at.z, t, o);
      const h = y - planeAt(at, x, z), left = 1 - LEE * smooth(-OUT, 0, insideRim(at, x, z)) * smooth(-BELOW, 0, h) * smooth(HIGH, LOW, h);
      o.x = (o.x - at.vx) * left; o.y = (o.y - at.vy) * left; o.z = (o.z - at.vz) * left;
      return o;
    },
  };
  to(since);
  return {
    line, since, at, to,
    under(x, z, y) { const dx = x - at.x, dz = z - at.z; if (insideRim(at, dx, dz) < 0) return -Infinity; const top = at.y + planeAt(at, dx, dz); return y > top - BELOW ? top : -Infinity; },
    aid(f, hands, dt) {
      to(f.t); const dx = f.x - at.x, dz = f.z - at.z; if (Math.hypot(dx, dz) > NEAR || f.y - f.spec.stand - at.y < UNDER) return -1;
      // The deck is long and narrow: the place one is led to is that part of its middle line which is nearest, as wide as the deck.
      const sn = Math.sin(at.way), cs = Math.cos(at.way), r = DECK.wide / 2, most = DECK.long / 2 - r, along = clamp(dx * sn - dz * cs, -most, most), x = sn * along, z = -cs * along;
      aboard(f); const k = help(g, { x, z, top: planeAt(at, x, z), r }, hands, dt);
      if (k > 0) {
        const px = x - g.x, pz = z - g.z, far = Math.hypot(px, pz) || 1, out = k * smooth(0.3 * r, 1.4 * r, far);
        // A nose that points at a ship is not yet a way that leads to it: the ship goes on meanwhile, and the wind drives one aside. So the way is bent there bit by bit.
        const off = (g.vx * -pz + g.vz * px) / far, less = off * (1 - Math.exp(-LEADS * out * dt)), on = (g.vx * px + g.vz * pz) / far; g.vx += pz / far * less; g.vz -= px / far * less;
        // (Whoever comes in high does not go on over the other rim, but comes down here; and whoever hangs beside it in the wind that it makes is drawn in.)
        const least = 5 * smooth(0.9 * r, 1.4 * r, far); if (on < least) { const q = (least - on) * (1 - Math.exp(-2.5 * out * dt)); g.vx += px / far * q; g.vz += pz / far * q; }
        hands.x = clamp(hands.x - 1.2 * out * Math.atan2(off, Math.max(6, on)), -1, 1);
        // Slow beside a ship is often slower than wings can carry, most of all from ahead: its braking beats hold it up until the deck is under it.
        g.vy += HOLDS * GRAVITY * Math.max(f.stalled, 1 - (f.speed / f.spec.stall) ** 2) * out * dt;
      }
      // (Whoever is not helped stays, to the last digit, where they are.)
      if (k > 0 || f.onSand) back(f); else { f.departs = g.departs; f.idle = g.idle; f.held = g.held; }
      return k;
    },
    step(f, hands, world, dt, still = false) {
      to(f.t); const x = f.x - at.x, z = f.z - at.z, was = planeAt(at, x, z), up = f.y - f.spec.stand - at.y - was;
      if (f.crashed || insideRim(at, x, z) < -OUT || up < -BELOW || up > OVER) { fly(f, hands, world, dt); return; }
      aboard(f); to(f.t + dt);
      // (Whoever stands is carried by the deck, up and down as well.)
      if (f.onSand) g.y += planeAt(at, x, z) - was;
      const stood = f.onSand && f.rest > 0; outside = world; calm = still; fly(g, hands, seen, dt);
      // Feet that have come to rest hold on, or the wind would creep off with whatever stands there, a hand's breadth in a minute.
      if (stood && g.rest > 0) { g.x = x; g.z = z; }
      back(f);
    },
    bump(f, touch) {
      to(f.t); if (f.crashed || Math.hypot(f.x - at.x, f.z - at.z) > 80 || Math.abs(f.y - at.y) > 60) return;
      aboard(f); const { x, y, z, vx, vy, vz } = g; touchRock(g, hull, felt); if (g.x === x && g.y === y && g.z === z && g.vx === vx && g.vy === vy && g.vz === vz) return; back(f);
      touch.harm = Math.max(touch.harm, felt.harm); if (f.crashed) f.vx = f.vy = f.vz = 0;
    },
    rail(p) {
      const sn = Math.sin(at.way), cs = Math.cos(at.way), dx = p.x - at.x, dz = p.z - at.z, a = dx * sn - dz * cs, b = dx * cs + dz * sn, long = DECK.long / 2 - AWAY, wide = DECK.wide / 2 - AWAY;
      if (Math.abs(a) <= long && Math.abs(b) <= wide) return;
      const a1 = clamp(a, -long, long), b1 = clamp(b, -wide, wide); p.x = at.x + a1 * sn + b1 * cs; p.z = at.z - a1 * cs + b1 * sn;
    },
    takes(w, f) {
      to(f.t); const far = Math.hypot(w.x - f.x, w.z - f.z), from = Math.atan2(w.z - f.z, w.x - f.x);
      // (Where one would step off its rim one gets out on another side.)
      for (let k = 0; k < 16; k++) { const a = from + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * Math.PI / 8, x = f.x + Math.cos(a) * far, z = f.z + Math.sin(a) * far; if (insideRim(at, x - at.x, z - at.z) > AWAY) { w.x = x; w.z = z; break; } }
      w.y = at.y + planeAt(at, w.x - at.x, w.z - at.z); rider = { w, t: f.t };
    },
    carry(t) {
      if (!rider) { to(t); return; }
      const { w } = rider; to(rider.t); const x = w.x - at.x, z = w.z - at.z, up = w.y - at.y - planeAt(at, x, z);
      to(t); w.x = at.x + x; w.z = at.z + z; w.y = at.y + planeAt(at, x, z) + up; rider.t = t;
    },
  };
}
