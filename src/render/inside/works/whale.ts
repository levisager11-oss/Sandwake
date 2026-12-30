// What works in the belly of the whale: its heart, its breath, the daylight that goes when it dives; the lamp in one's hand; and one's own aircraft, which is wedged in until somebody has held on to it for a while.
import type { Material, PerspectiveCamera } from "three";
import { clamp, mix, smooth } from "../../../inside/form";
import { BLOW_AT, POOL, SHAFT } from "../../../inside/whale/shape";
import { ajar, beatAt, BREATHS, dayAt, lampAt, opens, push } from "../../../inside/whale/clock";
import { createLantern } from "../lantern";
import { showTrickles } from "../trickle";
import { createAir } from "../whale/air";
import { belly, bellyUniforms } from "../whale.glsl";
import type { Raises } from "../works";

/** So long one holds on until it is free (s); whoever lets go loses some of it again. */
const FREES = 4;
/** What moves in there, and one's aircraft, are darker than any wall that glows: they get so much more of the light. */
const SEEN = 1.6;
/** How bright one sees in there when it has dived. */
const DARK = 4.6;
export const whaleWorks: Raises = function* (inside, house) {
  // (The dust that belongs to that lamp knows of the shaft of daylight in the other place, and stays there.)
  const hall = inside.part(0)!, lantern = yield* createLantern(hall, house, (k) => inside.part(k), (m, order) => { if ((m.material as Material).name !== "dust") hall.hang(m, order); });
  const air = createAir(hall); yield false; const runs = showTrickles(hall, [[BLOW_AT[0] - 0.05, BLOW_AT[1] - 0.1, BLOW_AT[2] - 0.5], [BLOW_AT[0] + 0.12, BLOW_AT[1] - 0.1, BLOW_AT[2] + 0.45]], [0.74, 0.58, 0.40], [1.6, 3, 0.2], true); yield false;
  let freed = 0, since = 0, blown = 0, last = 0; const eyes = hall.room.eyes as [number, number], bright = eyes[0]; const own = hall.probe; hall.probe = (x, y, z, out, here) => {
    own(x, y, z, out, here); { const l = 0.46 * out[0] + 0.44 * out[1] + 0.10 * out[2]; out[0] += (1.24 * l - out[0]) * 0.42; out[1] += (0.92 * l - out[1]) * 0.42; out[2] += (0.70 * l - out[2]) * 0.42; for (const q of [0, 1, 2]) out[q] *= SEEN; }
    // The shaft of daylight: straight from the hole for whoever stands in it, and thrown back from the sand for all who are near.
    const { uBelly: { value: { z: open } }, uOut: { value: o } } = bellyUniforms; if (open > 0.004) {
      const dx = x - BLOW_AT[0], dy = y - BLOW_AT[1], dz = z - BLOW_AT[2], t = -(dx * SHAFT[0] + dy * SHAFT[1] + dz * SHAFT[2]), off = Math.hypot(dx + SHAFT[0] * t, dy + SHAFT[1] * t, dz + SHAFT[2] * t), straight = 0.9 * Math.sqrt(open) * smooth(2.4, 0.5, off / (0.4 + open)), bx = POOL[0] - x, by = POOL[1] + 0.55 - y, bz = POOL[2] - z, r = bx * bx + by * by + bz * bz, l = Math.sqrt(r) || 1e-3, back = 0.75 * open / (1.6 + 0.55 * r), top = 1.1 * open / (3 + dx * dx + dy * dy + dz * dz);
      const was = (out[0] + out[1] + out[2]) / 3, more = straight + back + top, k = more / (was + more + 1e-6); out[0] += o.x * (straight + top + back); out[1] += o.y * (straight + top + 0.80 * back); out[2] += o.z * (straight + top + 0.56 * back); const u = straight + top || 1e-6; for (const [q, a, b] of [[3, SHAFT[0], bx / l], [4, SHAFT[1], by / l], [5, SHAFT[2], bz / l]] as const) out[q] += (0.72 * (a * u + b * back) / more - out[q]) * k;
    }
    lantern.shine(x, y, z, out);
  }; const still = { x: 0, z: -1 };
  return {
    says: "pullIt", get much() { return freed; }, runs: 0,
    step(held, dt) { since += dt; freed = Math.max(0, Math.min(1, freed + (held ? dt : -0.4 * dt) / FREES)); },
    show(t, _over, eye?: PerspectiveCamera) {
      const { breath, since: s } = beatAt(since), { uBeat, uBelly, uOut } = bellyUniforms, open = Math.max(ajar(since), ...BREATHS.map((b) => opens(since - b))), day = dayAt(since, open); uBeat.value.x = breath; uBeat.value.y = s; belly.day = day * (1 + 0.13 * push(s) + 0.05 * breath); /* (Eyes get used to the dark.) */ eyes[0] = mix(DARK, bright, Math.min(1, day * 1.6)); const wind = Math.max(0, ...BREATHS.map((b) => smooth(0.4, 2.0, since - b) * smooth(6.6, 5.2, since - b))); blown += wind * clamp(t - last, 0, 0.1); last = t; uBelly.value.set(belly.day, since * 0.42, open, wind); air.show(blown, eye?.fov ?? 70); runs.show(clamp(0.30 + 0.5 * wind + 0.2 * belly.day, 0, 1));
      uOut.value.set(mix(1.0, 0.10, belly.night), mix(0.92, 0.13, belly.night), mix(0.76, 0.19, belly.night)); if (eye) lantern.show(t, eye, lampAt(since), still, 0);
    },
  };
};
