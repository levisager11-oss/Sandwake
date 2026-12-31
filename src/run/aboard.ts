// A deck that flies: landing on it, standing and walking on it, and leaving it again. Everything near the ship is reckoned from the ship: where one is and how fast, less where the ship is and how fast; the wind less its speed.
// Then it lies as still as any table, and flight and landing help are the same as everywhere. (Wings feel no difference: they only know the air.) After every step it is put back into the world. The differences are taken in
// doubles: 50 km from the origin those are some millionths of a millimetre. No picture and no sound in here.
import type { Controls, World } from "../core/types";
import { step as fly, type Flight } from "../flight/flight";
import { help } from "../flight/landing";
import { GRAVITY } from "../flight/spec";
import { touchRock, type Nearest, type Touch } from "../flight/solids";
import type { Solid, Walker } from "../walk/walker";
import { height } from "../world/dunes";
import type { Near } from "../world/rocks";
import { DECK, insideRim, newShipPose, planeAt, shipAt, type Passage, type Pose } from "../world/ship-way";
import { BODY, FREE, keepOff, LOAD, nearWing } from "../world/trader-form";

export interface Ship {
  readonly line: Passage;
  /** What the clock of one's own flight said when the ship's began (s). Everybody has a clock of their own: this is all that differs between friends who see the same ship. */
  readonly since: number;
  /** The clock that all share says something else by now: the ship is a little farther on, or not yet so far. Whoever is on it is taken along. */
  tune(since: number, f: Flight): void;
  /** The clock of one's own flight has been set on (or back) by so much, and nothing has moved: nor does the ship. */
  slip(by: number): void;
  /** Where it is at the moment one has last asked for: the end of the last step of the flight, or the moment a picture shows. */
  readonly at: Pose;
  /** On (or back) to another moment, by the clock of the flight. */
  to(t: number): Pose;
  /** How high the deck lies in the world for somebody whose feet are at `y`; -Infinity: it is not under them. */
  under(x: number, z: number, y: number): number;
  /** So far to the right of the middle one is led down (m): friends may stand there already. */
  aside: number;
  /** The landing help, before each step. Gives back how much it helped; -1: one is not near the ship, and whatever else there is may help. */
  aid(f: Flight, hands: Controls, dt: number): number;
  /** One step of the flight, near the ship or not. `still`: it only stands there, nobody holds it, and no air gets under it. */
  step(f: Flight, hands: Controls, world: World, dt: number, still?: boolean): void;
  /** After it: whether one has run into the ship. The harm is added to what rock has done. */
  bump(f: Flight, touch: Touch): void;
  /** Nobody walks off it, nor through what stands on it. */
  readonly rail: Solid; readonly wares: Solid;
  /** How far it is from somebody's feet down to the land, whatever ship is under them (m). */
  over(f: Flight): number;
  /** From the world into the ship's own space (see world/trader-form.ts), and back: a place, or a direction (`way`). */
  into(x: number, y: number, z: number, out: { x: number; y: number; z: number }): typeof out; outof(x: number, y: number, z: number, out: { x: number; y: number; z: number }): typeof out;
  /** Sets a friend's aircraft down where it stands on this deck, at the moment asked for last. `turn`: against the ship. */
  seats(f: Flight, x: number, z: number, turn: number): void;
  /** Somebody has climbed out of an aircraft that stands on it: from now on it carries them. */
  takes(w: Walker, f: Flight): void;
  /** Takes whoever walks on it along to another moment, by the clock of the flight. Legs move them over the deck; this moves them with it. */
  carry(t: number): void;
}

/** So much lower than the deck (m) feet may be and still come to stand on it: nothing falls as far in one step. Whoever is farther below is under it. */
const BELOW = 1.2;
/** From how far off, and from how far below, one can be helped down onto it (m): no aircraft is helped from farther off anywhere (see `helping`). */
const NEAR = 380, UNDER = -30;
/** So fast against the ship (m/s), and so high over its deck (m), beating wings mean that one flies past. */
const PASSES = 20, PASSES_OVER = 5;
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
/** One is led to the middle of the deck, which is kept free, so far ahead or astern of the very middle at the most; and over what stands before and behind it one comes in higher by so much (m). */
const LEADS_TO = 0.5, OVER_WARES = 2;
/** Whoever is no faster than this against the ship (m/s) is about to set their feet on its deck: a wingtip that touches a crate or a rail then costs nothing, and does not throw anybody up again. */
const STEPS = 6;
/** From so far off all that sticks out from the deck is asked for: the wings above all (m). */
const REACH = 92;

const clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v;
const smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

const spot = { x: 0, z: 0 }, spot3 = { x: 0, y: 0, z: 0 }, felt0: Near = { d: 0, nx: 0, ny: 0, nz: 0, rock: null }, wing = { d: 0, nx: 0, ny: 0, nz: 0, rises: 0 };
/** The nearest side of its deck, its hulls, its bags, its wings, and of what stands on it, as the flight knows rock. `t`: the ship's own clock; `bare`: without what stands on deck. Says how fast what is nearest rises or sinks (m/s): the wings do. */
function nearest(s: Pose, t: number, bare: boolean, x: number, y: number, z: number, o: Parameters<Nearest>[3]): number {
  const sn = Math.sin(s.way), cs = Math.cos(s.way), b = x * cs + z * sn, c = z * cs - x * sn, h = y - planeAt(s, x, z); let nx = 0, ny = 1, nz = 0, rises = 0; o.d = 60; o.rock = null;
  { const q = body(b, h, c, o.d); if (q) { o.d = q.d; nx = q.nx; ny = q.ny; nz = q.nz; } }
  if (!bare) { const q = wares(b, h, c, o.d); if (q) { o.d = q.d; nx = q.nx; ny = q.ny; nz = q.nz; } }
  if (nearWing(t, b, h, c, o.d, wing)) { o.d = wing.d; nx = wing.nx; ny = wing.ny; nz = wing.nz; rises = wing.rises; }
  o.nx = nx * cs - nz * sn; o.ny = ny; o.nz = nx * sn + nz * cs; return rises;
}
const body = BODY.solid(), wares = LOAD.solid();

export function createShip(line: Passage, began: number): Ship {
  /** `g`: the one who flies, as seen from the ship. */
  const at = newShipPose(), g = {} as Flight, felt: Touch = { harm: 0, near: 0, side: 0 }; let since = began, now = 0, bare = false, rises = 0, calm = false, outside: World, rider: { w: Walker; t: number } | null = null;
  const to = (t: number): Pose => shipAt(line, now = t - since, at), hull: Nearest = (x, y, z, o) => { rises = nearest(at, now, bare, x, y, z, o); return o; };
  function aboard(f: Flight): void { Object.assign(g, f); g.x -= at.x; g.y -= at.y; g.z -= at.z; g.vx -= at.vx; g.vy -= at.vy; g.vz -= at.vz; }
  function back(f: Flight): void { Object.assign(f, g); f.x += at.x; f.y += at.y; f.z += at.z; f.vx += at.vx; f.vy += at.vy; f.vz += at.vz; }
  const clear = (dx: number, dz: number): boolean => { const sn = Math.sin(at.way), cs = Math.cos(at.way), x = spot.x = dx * cs + dz * sn, z = spot.z = dz * cs - dx * sn; keepOff(spot); return spot.x === x && spot.z === z; };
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
  const ship: Ship = {
    aside: 0, line, get since() { return since; }, at, to,
    tune(next, f) {
      if (next === since) return; to(f.t); const { x, y, z } = at, on = !f.crashed && insideRim(at, f.x - x, f.z - z) > -OUT && Math.abs(f.y - f.spec.stand - y) < 3; const w = rider?.w; let wx = 0, wz = 0, up = 0; if (w) { ship.carry(f.t); wx = w.x - x; wz = w.z - z; up = w.y - y - planeAt(at, wx, wz); }
      const was = on ? planeAt(at, f.x - x, f.z - z) : 0; since = next; to(f.t); if (on) { f.y += at.y - y; f.x += at.x - x; f.z += at.z - z; f.y += planeAt(at, f.x - at.x, f.z - at.z) - was; } if (w) { w.x = at.x + wx; w.z = at.z + wz; w.y = at.y + planeAt(at, wx, wz) + up; }
    },
    slip(by) { since += by; if (rider) rider.t += by; },
    over: (f) => f.y - f.spec.stand - height(f.x, f.z),
    into(x, y, z, o) { const dx = x - at.x, dz = z - at.z, sn = Math.sin(at.way), cs = Math.cos(at.way); o.x = dx * cs + dz * sn; o.y = y - at.y - planeAt(at, dx, dz); o.z = dz * cs - dx * sn; return o; },
    outof(x, y, z, o) { const sn = Math.sin(at.way), cs = Math.cos(at.way), dx = x * cs - z * sn, dz = x * sn + z * cs; o.x = at.x + dx; o.y = at.y + planeAt(at, dx, dz) + y; o.z = at.z + dz; return o; },
    seats(f, x, z, turn) { ship.outof(x, f.spec.stand, z, spot3); const way = at.way + turn, s = Math.sin(way), c = Math.cos(way), dx = spot3.x - at.x, dz = spot3.z - at.z; Object.assign(f, { x: spot3.x, y: spot3.y, z: spot3.z, vx: at.vx, vy: at.vy, vz: at.vz, heading: way, pitch: Math.atan(planeAt(at, dx + s, dz - c) - planeAt(at, dx, dz)), roll: 0, headingRate: 0, pitchRate: 0, rollRate: 0, onSand: true, speed: 0, above: 0 }); },
    under(x, z, y) { const dx = x - at.x, dz = z - at.z; if (insideRim(at, dx, dz) < 0) return -Infinity; const top = at.y + planeAt(at, dx, dz); return y > top - BELOW ? top : -Infinity; },
    aid(f, hands, dt) {
      to(f.t); const dx = f.x - at.x, dz = f.z - at.z; if (Math.hypot(dx, dz) > NEAR || f.y - f.spec.stand - at.y < UNDER) return -1;
      // The middle of the deck is free for whoever comes: the place one is led to is that part of its middle line which is nearest, as wide as the deck. Before it and behind it things stand about: over those one comes in higher.
      const sn = Math.sin(at.way), cs = Math.cos(at.way), r = DECK.wide / 2, ahead = dx * sn - dz * cs, along = clamp(ahead, -LEADS_TO, LEADS_TO), { aside } = ship, x = sn * along + cs * aside, z = -cs * along + sn * aside, high = OVER_WARES * smooth(FREE - 2, FREE + 3.5, Math.abs(ahead)) * smooth(DECK.wide / 2 + 9, DECK.wide / 2 + 2, Math.abs(dx * cs + dz * sn));
      aboard(f);
      // Whoever goes on beating, quick and well over it, wants to get past: they are not held. (Too low or too slow for the deck, one beats on the way down as well.)
      if (hands.beat > 0.6 && !f.onSand && Math.hypot(g.vx, g.vz) > PASSES && g.y - g.spec.stand - planeAt(at, x, z) > PASSES_OVER) { f.held = 0; return 0; }
      const k = help(g, { x, z, top: planeAt(at, x, z) + high, r }, hands, dt);
      if (k > 0) {
        const px = x - g.x, pz = z - g.z, far = Math.hypot(px, pz) || 1, out = k * smooth(0.3 * r, 1.4 * r, far);
        // A nose that points at a ship is not yet a way that leads to it: the ship goes on meanwhile, and the wind drives one aside. So the way is bent there bit by bit.
        const off = (g.vx * -pz + g.vz * px) / far, less = off * (1 - Math.exp(-LEADS * out * dt)), on = (g.vx * px + g.vz * pz) / far; g.vx += pz / far * less; g.vz -= px / far * less;
        // (Whoever comes in high does not go on over the other rim, but comes down here; and whoever hangs beside it in the wind that it makes is drawn in.)
        const least = 5 * smooth(0.9 * r, 1.4 * r, far); if (on < least) { const q = (least - on) * (1 - Math.exp(-2.5 * out * dt)); g.vx += px / far * q; g.vz += pz / far * q; }
        hands.x = clamp(hands.x - 1.2 * out * Math.atan2(off, Math.max(6, on)), -1, 1);
        // Slow beside a ship is often slower than wings can carry, most of all from ahead: its braking beats hold it up until the deck is under it.
        g.vy += HOLDS * GRAVITY * Math.max(f.stalled, 1 - (f.speed / f.spec.stall) ** 2) * out * (1 - f.hang) * dt; // (one that stands still in the air is held by its own wings)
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
      to(f.t); if (f.crashed || Math.hypot(f.x - at.x, f.z - at.z) > REACH || Math.abs(f.y - at.y) > 60) return;
      // (Whoever stands there stands there, whatever may lie under a wing. And a wing that comes up to meet one strikes harder than one that gives way.)
      aboard(f); bare = f.onSand && f.rest > 0; const { x, y, z } = g; hull(x, y, z, felt0); const by = felt0.d < f.spec.span ? rises : 0; g.vy -= by; const { vx, vy, vz } = g; touchRock(g, hull, felt, Math.hypot(vx, vy, vz) < STEPS ? STEPS : undefined); bare = false;
      if (g.x === x && g.y === y && g.z === z && g.vx === vx && g.vy === vy && g.vz === vz) return; g.vy += by; back(f);
      touch.harm = Math.max(touch.harm, felt.harm); if (f.crashed) f.vx = f.vy = f.vz = 0;
    },
    rail(p) {
      const sn = Math.sin(at.way), cs = Math.cos(at.way), dx = p.x - at.x, dz = p.z - at.z, a = dx * sn - dz * cs, b = dx * cs + dz * sn, long = DECK.long / 2 - AWAY, wide = DECK.wide / 2 - AWAY;
      if (Math.abs(a) <= long && Math.abs(b) <= wide) return;
      const a1 = clamp(a, -long, long), b1 = clamp(b, -wide, wide); p.x = at.x + a1 * sn + b1 * cs; p.z = at.z - a1 * cs + b1 * sn;
    },
    wares(p) { const sn = Math.sin(at.way), cs = Math.cos(at.way), dx = p.x - at.x, dz = p.z - at.z; spot.x = dx * cs + dz * sn; spot.z = dz * cs - dx * sn; const { x, z } = spot; keepOff(spot); if (spot.x === x && spot.z === z) return; p.x = at.x + spot.x * cs - spot.z * sn; p.z = at.z + spot.x * sn + spot.z * cs; },
    takes(w, f) {
      to(f.t); const far = Math.hypot(w.x - f.x, w.z - f.z), from = Math.atan2(w.z - f.z, w.x - f.x);
      // (Where one would step off its rim one gets out on another side.)
      for (let k = 0; k < 16; k++) { const a = from + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * Math.PI / 8, x = f.x + Math.cos(a) * far, z = f.z + Math.sin(a) * far; if (insideRim(at, x - at.x, z - at.z) > AWAY && clear(x - at.x, z - at.z)) { w.x = x; w.z = z; break; } }
      w.y = at.y + planeAt(at, w.x - at.x, w.z - at.z); rider = { w, t: f.t };
    },
    carry(t) {
      if (!rider) { to(t); return; }
      const { w } = rider; to(rider.t); const x = w.x - at.x, z = w.z - at.z, up = w.y - at.y - planeAt(at, x, z);
      to(t); w.x = at.x + x; w.z = at.z + z; w.y = at.y + planeAt(at, x, z) + up; rider.t = t;
    },
  };
  return ship;
}
