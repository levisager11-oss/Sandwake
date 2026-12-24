// Where the front runs, how high the storm stands and how high the sand lies there: one strip of
// numbers along the wall, from the same rule one flies by. It lies still in the world while the eye
// moves along it, so nothing of it trembles.
import { DataTexture, DataUtils, HalfFloatType, LinearFilter, RepeatWrapping, RGBAFormat } from "three";
import { noise } from "../../world/noise";
import { height } from "../../world/dunes";
import { before, type Storm } from "../../world/storm";

/** Places along the strip, and metres from one to the next. */
export const PLACES = 1024, APART = 26;
/** The strip comes back after this many metres. The storm has faded into the air before (see FAR). */
export const WIDE = PLACES * APART, FAR = 12500;
/** How far the storm's top runs back from its edge (m). */
export const CROWN = 380;

/** How far the wall hangs back at a height, as in world/storm.ts. */
export const back = (y: number): number => 90 * (Math.max(0, y) / 420) ** 1.5;
/** How high the storm stands at a place along it (m): never level, with a few towers. */
export const top = (across: number, t: number): number => 1030 + 300 * noise(across / 2900, t / 260, 91) + 170 * noise(across / 1050, t / 120, 92);

export interface Front {
  /** Per place: metres the front runs ahead of the straight line, top, ground, and how thick the foot smokes. */
  texture: DataTexture;
  /** Metres along the wall at which the eye stands. */
  across: number;
  /** The same as a place in the texture (0 to 1). */
  at: number;
  update(storm: Storm, x: number, z: number, t: number): void;
}

export function createFront(): Front {
  const data = new Uint16Array(PLACES * 4), texture = new DataTexture(data, PLACES, 1, RGBAFormat, HalfFloatType), half = DataUtils.toHalfFloat;
  texture.minFilter = texture.magFilter = LinearFilter;
  texture.wrapS = RepeatWrapping;
  /** Which place of the wall each number was worked out for. */
  const held = new Float64Array(PLACES).fill(NaN), ground = new Float32Array(PLACES);
  let turn = 0, heading = NaN, last = 0;
  const front: Front = {
    texture, across: 0, at: 0,
    update(storm, x, z, t) {
      const sh = Math.sin(storm.heading), ch = Math.cos(storm.heading), across = (x - storm.x) * ch + (z - storm.z) * sh;
      if (storm.heading !== heading || Math.abs(across - front.across) > WIDE / 4 || Math.abs(t - last) > 0.5) held.fill(NaN); // another storm
      heading = storm.heading; last = t; front.across = across;
      const mid = Math.round(across / APART);
      for (let i = 0; i < PLACES; i++) {
        const k = mid - PLACES / 2 + i, j = ((k % PLACES) + PLACES) % PLACES;
        // It changes slowly: a quarter of it each picture is enough. Places that come into reach are new.
        const fresh = held[j] !== k;
        if (!fresh && (k & 3) !== (turn & 3)) continue;
        held[j] = k;
        const a = k * APART, b = -before(storm, storm.x + ch * a, 0, storm.z + sh * a, t);
        if (fresh || (k & 15) === (turn & 15)) {
          // The dust does not follow every dune: a mean over some way.
          let sum = 0;
          for (let n = -2; n <= 2; n++) sum += height(storm.x + ch * (a + n * 45) + sh * (b + n * 23), storm.z + sh * (a + n * 45) - ch * (b + n * 23));
          ground[j] = sum / 5;
        }
        data[j * 4] = half(b); data[j * 4 + 1] = half(top(a, t)); data[j * 4 + 2] = half(ground[j]);
        data[j * 4 + 3] = half(0.5 + 0.5 * noise(a / 420, t / 30, 93));
      }
      turn++;
      front.at = ((across / APART + 0.5) / PLACES) % 1;
      texture.needsUpdate = true;
    },
  };
  return front;
}
