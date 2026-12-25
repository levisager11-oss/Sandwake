// Where the front runs, how high the storm stands and how high the sand lies there: one strip of
// numbers along the wall, from the same rule one flies by. It lies still in the world while the eye
// moves along it, so nothing of it trembles.
import { DataTexture, DataUtils, HalfFloatType, LinearFilter, RepeatWrapping, RGBAFormat } from "three";
import { noise, rand2 } from "../../world/noise";
import { height } from "../../world/dunes";
import { before, type Storm } from "../../world/storm";

/** Places along the strip, and metres from one to the next. */
export const PLACES = 1024, APART = 26;
/** The strip comes back after this many metres. The storm has faded into the air before (see FAR). */
export const WIDE = PLACES * APART, FAR = 12500;
/** How far the storm's top runs back from its edge (m). */
export const CROWN = 330;
/** Over these heights above the sand it is set free from the rules and billows (m). */
export const LOOSE = [30, 330] as const;

/** How far the wall hangs back at a height, as in world/storm.ts. */
export const back = (y: number): number => 90 * (Math.max(0, y) / 420) ** 1.5;
/**
 * The storm lives from its heads: a belly pushes out low in the wall, climbs, swells up into a tower
 * over its neighbours, topples forward and sinks back, while the next one already pushes from below.
 * Two broods: great ones and small ones. `wide`: metres of wall for each, `life`: shortest and
 * longest (s), `tall`: how far one towers above the rest (m).
 */
const BROODS = [{ wide: 1900, life: [34, 47], tall: 780, seed: 301 }, { wide: 830, life: [23, 32], tall: 360, seed: 351 }] as const;
/** How far a head leans over at its end, and how far a belly stands out (m). */
export const OVER = 260, BELLY = 150;

export interface Shape { /** How high it stands (m). */ top: number; /** How far its top leans forward. */ lean: number; /** How far the belly stands out, and how high it is. */ belly: number; at: number }

const smooth = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** What the storm looks like at a place along it, above the first hundred metres. The rules know nothing of this. */
export function shape(across: number, t: number, out: Shape): Shape {
  out.top = 830 + 130 * noise(across / 2600, t / 210, 91) + 70 * noise(across / 800, t / 90, 92);
  out.lean = -70 + 90 * noise(across / 1300, t / 120, 94); out.belly = 0; out.at = 0;
  let all = 1e-6;
  for (const b of BROODS) {
    const j0 = Math.floor(across / b.wide);
    for (let j = j0 - 1; j <= j0 + 1; j++) {
      const age = t / (b.life[0] + (b.life[1] - b.life[0]) * rand2(j, 1, b.seed)) + rand2(j, 2, b.seed) * 9, n = Math.floor(age), u = age - n;
      const mid = (j + 0.5 + (rand2(j, n, b.seed + 1) - 0.5) * 0.7) * b.wide, half = b.wide * (0.50 + 0.28 * rand2(j, n, b.seed + 2)), x = (across - mid) / half;
      if (x <= -1 || x >= 1) continue;
      const round = (1 - x * x) ** 2, might = 0.40 + 0.60 * rand2(j, n, b.seed + 3), up = smooth(0.10, 0.50, u) * (1 - smooth(0.58, 1, u));
      out.top += b.tall * might * round * up;
      out.lean += OVER * (b.tall > 500 ? 1 : 0.55) * might * round * up * (smooth(0.34, 0.80, u) * 1.35 - 0.35);
      const push = round * (0.5 + 0.5 * might) * smooth(0, 0.16, u) * (1 - smooth(0.36, 0.62, u));
      out.belly += push; out.at += push * (190 + 620 * smooth(0, 0.62, u)); all += push;
    }
  }
  out.at /= all; out.belly = BELLY * Math.min(1.2, out.belly);
  if (all < 1e-3) out.at = 400;
  return out;
}
const own: Shape = { top: 0, lean: 0, belly: 0, at: 0 };
/** How high the storm stands at a place along it (m). */
export const top = (across: number, t: number): number => shape(across, t, own).top;

/** How far the wall stands out there at a height above the rules' front (m), as the shader has it. */
export function outward(across: number, y: number, ground: number, t: number): number {
  shape(across, t, own);
  const h = Math.min(y / own.top, 1.15), u = (y - ground - own.at) / 170;
  return own.lean * h * h + own.belly * Math.exp(-u * u) * smooth(40, 200, y - ground);
}

/**
 * How far ahead of the wall's own line any dust can hang at a place with this shape (m). The same sums as
 * "before", "outward" and "reach" in cloud.glsl.ts, looked at from the sand up to where the view ends.
 */
export function dusty(w: Shape, ground: number): number {
  let most = -1e4;
  for (let y = 0; y <= 2700; y += 90) {
    const over = y - ground, h = y / w.top, low = Math.min(h, 1.15), u = (over - w.at) / 170, r = Math.sqrt(y / 420), h5 = h ** 5;
    const out = w.lean * low * low + w.belly * Math.exp(-u * u) * smooth(40, 200, over), g = 0.3214 * r - 2 * w.lean * Math.min(h, 1) / w.top + CROWN * 6 * h5 / w.top;
    const reach = 75 + 175 * smooth(LOOSE[0], LOOSE[1], over) + 90 * (1 - smooth(50, 110, over));
    most = Math.max(most, reach * Math.sqrt(1 + g * g) + out - 90 * r * r * r - CROWN * h5 * h);
  }
  return most;
}
/** What may be missed between the heights looked at, between two places and until the next look (m). */
const SPARE = 40;

export interface Front {
  /**
   * Per place, first row: metres the front runs ahead of the straight line, how it slants along the wall,
   * ground, and how thick the foot smokes. Second row: lean, belly, its height and the top (see Shape).
   */
  texture: DataTexture;
  /** Metres along the wall at which the eye stands. */
  across: number;
  /** The same as a place in the texture (0 to 1). */
  at: number;
  /** No dust is farther ahead of the straight line than this (m), anywhere along the strip. */
  most: number;
  update(storm: Storm, x: number, z: number, t: number): void;
  /**
   * Whether any dust can be in a view that starts `lead` metres ahead of the straight line and looks away
   * from the wall. For each metre ahead it opens by `left` and `right` metres along the wall.
   */
  within(lead: number, left: number, right: number): boolean;
}

export function createFront(): Front {
  const data = new Uint16Array(PLACES * 8), texture = new DataTexture(data, PLACES, 2, RGBAFormat, HalfFloatType), half = DataUtils.toHalfFloat;
  texture.minFilter = texture.magFilter = LinearFilter;
  texture.wrapS = RepeatWrapping;
  /** Which place of the wall each number was worked out for. */
  const held = new Float64Array(PLACES).fill(NaN), ground = new Float32Array(PLACES), runs = new Float32Array(PLACES), stands = new Float32Array(PLACES);
  const now: Shape = { top: 0, lean: 0, belly: 0, at: 0 };
  let turn = 0, heading = NaN, last = 0, line = 0;
  const front: Front = {
    texture, across: 0, at: 0, most: 0,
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
        shape(a, t, now);
        runs[j] = b;
        if (fresh || (k & 15) === (turn & 15)) stands[j] = dusty(now, ground[j]) + SPARE;
        const m = (j + PLACES) * 4, side = -before(storm, storm.x + ch * (a + 40), 0, storm.z + sh * (a + 40), t);
        data[j * 4] = half(b); data[j * 4 + 1] = half((side - b) / 40); data[j * 4 + 2] = half(ground[j]);
        data[j * 4 + 3] = half(0.5 + 0.5 * noise(a / 420, t / 30, 93));
        data[m] = half(now.lean); data[m + 1] = half(now.belly); data[m + 2] = half(now.at); data[m + 3] = half(now.top);
      }
      turn++;
      front.at = ((across / APART + 0.5) / PLACES) % 1;
      texture.needsUpdate = true;
      // (High up the shader reads the wall's line a little farther along: so the farthest of it counts for all.)
      let ahead = -1e4, out = -1e4;
      for (let j = 0; j < PLACES; j++) { if (runs[j] > ahead) ahead = runs[j]; if (stands[j] > out) out = stands[j]; }
      line = ahead; front.most = ahead + out;
    },
    within(lead, left, right) {
      for (let j = 0; j < PLACES; j++) {
        const along = held[j] * APART - front.across, open = along > 0 ? right : left, off = Math.max(0, Math.abs(along) - APART);
        if (off > FAR + 600 || line + stands[j] < lead) continue;
        if (off <= (line + stands[j] - lead) * open || off === 0) return true;
      }
      return false;
    },
  };
  return front;
}
