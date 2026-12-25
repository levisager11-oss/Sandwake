// Standing on the sand for a while an aircraft settles like a bird: it sinks between its knees, the nose comes up a
// little, the wings hang down along the flanks, the tail droops. Its feet stay where they are. And it is never
// quite still: a breeze goes through the cloth, a rib ticks as it cools, now and then it shakes its wings into place.
import type { Pose, WingSide } from "../../core/types";
import { aim, frame, into, lift, pitch, place, walk, type Frame } from "./frame";
import type { Life } from "./life";
import type { LegPlan, LegRig } from "./tail";

/** How an aircraft sits. */
export interface Sits {
  /** How far it sinks (m), and how far the nose comes up (radians). */
  low: number; nose: number;
  /** How steeply the folded wings hang beside it, beyond how they lie in a dive, how far their ends are let down, and the tail (radians). */
  roof: number; droop: number; tail: number;
}

export interface Rest {
  /** 0 up on its legs or in the air, 1 settled. */
  share: number;
  /** Where the body is, in the space of the group: everything but the feet moves with it. */
  trunk: Frame;
  roof: number; tail: number;
  /** Air that moves over it (m/s): a breeze by itself, and what a storm adds. */
  breeze: number; gale: number;
  /** Works all of this out for a picture. `off`: seen from the cabin it does not sink. */
  update(pose: Pose, t: number, off: boolean): void;
  /** A wing at rest, shaken into place now and then. */
  wing(p: WingSide, left: number): WingSide;
  /** Lets ribs tick. */
  tick(life: Life, t: number): void;
  /** Bends the knees: the feet stay on the sand while the hip sinks. `sand` tells how high it lies there (m, against the plane the
   * aircraft stands on) at a place x to the right and z to the rear; each foot finds it for itself. */
  kneel(leg: LegRig, left: number, dt: number, sand: ((x: number, z: number) => number) | null): void;
}

const smooth = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** The same surprise every time for the same number, 0 to 1. */
const chance = (n: number, k: number): number => { const s = Math.sin(n * 12.9898 + k * 78.233) * 43758.5453; return s - Math.floor(s); };

export function createRest(sits: Sits | undefined, legs: LegPlan): Rest {
  const own: WingSide = { flap: 0, sweep: 0, twist: 0, fold: 0, hand: 0, billow: 0 }, { hip, thigh: T, shank: S } = legs;
  let shake = 0;
  /** How far the sand lies above or below, right and left, and how it rises under the toes. */
  const feet = new Float64Array(4);
  const rest: Rest = {
    share: 0, trunk: frame(), roof: 0, tail: 0, breeze: 0, gale: 0,
    update(pose, t, off) {
      const s = rest.share = sits ? pose.stand * smooth(0.25, 0.84, Math.min(pose.left.fold, pose.right.fold)) : 0;
      place(rest.trunk, 0, 0, 0);
      rest.roof = rest.tail = rest.breeze = shake = 0;
      if (!s) return;
      const { low, nose, roof, tail } = sits!;
      // It breathes: a finger's breadth, slowly.
      if (!off) { walk(rest.trunk, 0, hip.y - s * low * (1 + 0.012 * Math.sin(t * 1.3)), hip.z); pitch(rest.trunk, s * nose); walk(rest.trunk, 0, -hip.y, -hip.z); }
      rest.tail = s * (tail + 0.012 * Math.sin(t * 0.7));
      rest.breeze = s * (rest.gale + 4 + 4.5 * Math.max(0, Math.sin(t * 0.41) + 0.5 * Math.sin(t * 1.03 + 1)));
      // A shake every quarter of a minute or so.
      const n = Math.floor(t / 13), at = t - n * 13 - 9 * chance(n, 4);
      shake = at > 0 && at < 1.6 ? s * Math.sin(Math.PI * at / 1.6) ** 2 : 0;
      rest.roof = s * (roof - 0.14 * shake + 0.008 * Math.sin(t * 1.3));
    },
    wing(p, left) {
      const s = rest.share;
      if (!s) return p;
      own.flap = p.flap; own.sweep = p.sweep; own.hand = p.hand;
      own.twist = p.twist + s * sits!.droop;
      own.fold = p.fold - 0.05 * shake + 0.02 * shake * (left ? 1 : -1);
      own.billow = p.billow + 0.16 * Math.min(2, rest.breeze / 8) * s;
      return own;
    },
    tick(life, t) {
      if (!rest.share) return;
      for (let left = 0; left < 2; left++) {
        const { ribs } = life.sides[left], beat = t / 3.1 + left * 0.45, n = Math.floor(beat), at = (beat - n) * 3.1, r = Math.floor(chance(n, 7 + left) * ribs.length);
        ribs[r] += rest.share * 0.05 * Math.exp(-at * 9) * Math.sin(at * 46);
      }
    },
    kneel(leg, left, dt, sand) {
      if (!rest.share) { feet[left] = feet[left + 2] = 0; return; }
      const { trunk } = rest, { thigh, shank, toes, spur } = leg, deep = 0.055 * legs.stout * rest.share;
      // The toes have sunk in to their middle.
      if (sand) {
        // (Softly: it shifts its weight from one foot to the other, it does not jump.)
        const side = left ? -1 : 1, x = side * toes[9], z = toes[11], here = sand(x, z), ahead = sand(x + side * toes[0] * legs.toes * 0.8, z + toes[2] * legs.toes * 0.8), k = 1 - Math.exp(-6 * dt), most = 0.3 * S;
        feet[left] += (Math.min(most, Math.max(-most, here)) - feet[left]) * k;
        feet[left + 2] += (Math.min(0.5, Math.max(-0.5, Math.atan2(ahead - here, legs.toes * 0.8))) - feet[left + 2]) * k;
        const up = feet[left] * rest.share;
        toes[10] += up; spur[10] += up;
        // (The toes are turned over: their upper side is the one below.)
        lift(toes, -feet[left + 2] * rest.share); lift(spur, -feet[left + 2] * rest.share);
      }
      toes[10] -= deep; spur[10] -= deep;
      into(trunk, toes, toes); into(trunk, spur, spur);
      const dx = toes[9] - hip.x, dy = toes[10] - hip.y, dz = toes[11] - hip.z, far = Math.min(T + S - 1e-3, Math.hypot(dx, dy, dz)), x = dx / far, y = dy / far, z = dz / far;
      // The knee lies behind the line from the hip to the foot, as with every bird (it is its heel).
      const along = (T * T - S * S + far * far) / (2 * far), out = Math.sqrt(Math.max(0, T * T - along * along)), l = Math.hypot(x * z, y * z, 1 - z * z);
      const kx = hip.x + x * along - x * z / l * out, ky = hip.y + y * along - y * z / l * out, kz = hip.z + z * along + (1 - z * z) / l * out;
      aim(thigh, hip.x, hip.y, hip.z, kx, ky, kz, 0, 0, 1);
      aim(shank, kx, ky, kz, toes[9], toes[10], toes[11], 0, 0, 1);
    },
  };
  return rest;
}
