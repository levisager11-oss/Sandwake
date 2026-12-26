// The air: how sunlight is scattered and dimmed on its way through clear air and desert dust.
//
// Worked out on the processor into one small table: the colour of the air for every direction.
// The sky is that table, and so is the haze that lies over far dunes, so the two always meet
// without a seam. When the sun moves, the table is renewed a few rows at a time.
import { ClampToEdgeWrapping, DataTexture, HalfFloatType, LinearFilter, RGBAFormat, Vector3 } from "three";

/** Kilometres and per kilometre in this file; red, green, blue. */
const GROUND = 6360, TOP = GROUND + 60;
const RAYLEIGH = [4.0e-3, 8.6e-3, 18.5e-3], RAYLEIGH_H = 8;
/** Dust that hangs in the lowest kilometre and a half, and what lies thick in the valleys below. */
const DUST = 0.074, DUST_H = 1.5, LOW = 0.46, LOW_H = 0.07;
/** Dust takes away a little more blue than red, and swallows some of it: that is what makes it warm. */
const DUST_OUT = [0.98, 1.0, 1.03], DUST_KEEP = [0.986, 0.962, 0.905];
const OZONE = [0.65e-3, 1.881e-3, 0.085e-3];
/** What little light is left at night. */
const NIGHT = [2.6e-5, 3.7e-5, 5.8e-5];
/** The white of a horizon under a high sun. */
const WHITE = [1.02, 1.0, 0.965];
/** How much of the light overhead is taken away then: most of the red, so that a clear blue is left. */
const DEEP = [0.57, 0.49, 0.36];
/** Colour of the sand as the air sees it. */
const SAND = [0.47, 0.385, 0.29];

/** Haze of the terrain, for the shaders: per metre and height scale in metres of both dust layers. */
const HAZE = { dust: DUST / 1000, dustH: DUST_H * 1000, low: LOW / 1000, lowH: LOW_H * 1000 };

export const TABLE_W = 64, TABLE_H = 96;
/** The table holds the light times this, so that the night does not get lost in rounding. */
const SCALE = 64;
/** Rows of the table worked out in one go. */
const ROWS = 2, HURRY = 6;
/** The sun moving on by more than this at once (radians) is a jump. */
const JUMP = 0.05;

const PI = Math.PI;
const hg = (c: number, g: number): number => (1 - g * g) / (4 * PI * Math.pow(1 + g * g - 2 * g * c, 1.5));
const dustPhase = (c: number): number => 0.44 * hg(c, 0.8) + 0.56 * hg(c, 0.28);
const rayleighPhase = (c: number): number => 3 / (16 * PI) * (1 + c * c);

const smooth = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

const out = [0, 0, 0], keepR = [0, 0, 0];
let dustHere = 0;
/** What the air at height `h` takes out of a ray (left in `out`) and scatters. */
function air(h: number): void {
  const r = Math.exp(-h / RAYLEIGH_H), o = Math.max(0, 1 - Math.abs(h - 25) / 15);
  dustHere = DUST * Math.exp(-h / DUST_H) + LOW * Math.exp(-h / LOW_H);
  for (let i = 0; i < 3; i++) {
    keepR[i] = RAYLEIGH[i] * r;
    out[i] = keepR[i] + dustHere * DUST_OUT[i] + OZONE[i] * o;
  }
}

// How much sunlight gets through to a height, for every height of the sun. The air never changes,
// so this is done once.
const TH = 24, TM = 128;
const through = new Float32Array(TH * TM * 3);
const heightAt = (k: number): number => 60 * Math.pow(k / (TH - 1), 3);
const sunAt = (k: number): number => { const u = k / (TM - 1) * 2 - 1; return Math.sign(u) * u * u; };
let ready = false;
function prepare(): void {
  ready = true;
  for (let a = 0; a < TH; a++) for (let m = 0; m < TM; m++) {
    const h0 = heightAt(a), mu = sunAt(m), r = GROUND + h0;
    let t0 = 0, t1 = 0, t2 = 0;
    // The ground blocks the ray where it dips below the horizon. Softly: the sun is not a point.
    const low = -Math.sqrt(Math.max(0, 1 - (GROUND / r) ** 2));
    const end = -r * mu + Math.sqrt(Math.max(0, r * r * (mu * mu - 1) + TOP * TOP));
    let last = 0;
    for (let i = 1; i <= 40; i++) {
      const t = end * (i / 40) ** 2, x = (t + last) / 2, step = t - last;
      last = t;
      air(Math.max(0, Math.sqrt(r * r + x * x + 2 * r * mu * x) - GROUND));
      t0 += out[0] * step; t1 += out[1] * step; t2 += out[2] * step;
    }
    const seen = Math.min(1, Math.max(0, (mu - low) / 0.0093 + 0.5)), k = (a * TM + m) * 3;
    through[k] = Math.exp(-t0) * seen; through[k + 1] = Math.exp(-t1) * seen; through[k + 2] = Math.exp(-t2) * seen;
  }
}
/** Share of the sun's light that reaches height `h` (km) when the sun's height is `mu` (its sine). */
function sunlight(h: number, mu: number, o: number[]): void {
  const a = Math.min(TH - 1.001, Math.pow(Math.max(0, h) / 60, 1 / 3) * (TH - 1)), i = Math.floor(a), f = a - i;
  const m = Math.min(TM - 1.001, Math.max(0, (Math.sign(mu) * Math.sqrt(Math.abs(mu)) + 1) / 2 * (TM - 1))), j = Math.floor(m), g = m - j;
  const k = (i * TM + j) * 3, n = k + TM * 3;
  for (let c = 0; c < 3; c++) {
    o[c] = (through[k + c] * (1 - g) + through[k + 3 + c] * g) * (1 - f) + (through[n + c] * (1 - g) + through[n + 3 + c] * g) * f;
  }
}

/** Light that has been scattered more than once: the same from all sides, one value per height. */
const MH = 8, manyAt = (k: number): number => 14 * (k / (MH - 1)) ** 2;
const many = new Float32Array(MH * 3);
const s1 = [0, 0, 0];
function scatterMany(mu: number): void {
  for (let a = 0; a < MH; a++) {
    const h0 = manyAt(a) + 0.01, r = GROUND + h0;
    const once = [0, 0, 0], again = [0, 0, 0];
    for (let i = 0; i < 7; i++) for (let j = 0; j < 6; j++) {
      // Directions spread evenly over the sphere.
      const y = (i + 0.5) / 7 * 2 - 1, az = (j + 0.5) / 6 * 2 * PI, q = Math.sqrt(1 - y * y);
      const disc = r * r * (y * y - 1) + GROUND * GROUND, hits = y < 0 && disc > 0;
      const end = hits ? -r * y - Math.sqrt(disc) : Math.min(260, -r * y + Math.sqrt(r * r * (y * y - 1) + TOP * TOP));
      const sunS = Math.sqrt(Math.max(0, 1 - mu * mu));
      const T = [1, 1, 1];
      let last = 0;
      for (let k = 1; k <= 14; k++) {
        const t = end * (k / 14) ** 2, x = (t + last) / 2, step = t - last;
        last = t;
        const rx = Math.sqrt(r * r + x * x + 2 * r * y * x), h = Math.max(0, rx - GROUND);
        const m2 = (r * mu + x * (y * mu + q * Math.cos(az) * sunS)) / rx;
        air(h); sunlight(h, m2, s1);
        for (let c = 0; c < 3; c++) {
          const sc = keepR[c] + dustHere * DUST_OUT[c] * DUST_KEEP[c], e = Math.exp(-out[c] * step), part = T[c] * sc * (1 - e) / Math.max(1e-9, out[c]);
          once[c] += part * s1[c] / (4 * PI); again[c] += part;
          T[c] *= e;
        }
      }
      if (hits) { sunlight(0, mu, s1); for (let c = 0; c < 3; c++) once[c] += T[c] * SAND[c] / PI * Math.max(0, mu) * s1[c]; }
    }
    for (let c = 0; c < 3; c++) many[a * 3 + c] = once[c] / 42 / (1 - Math.min(0.93, again[c] / 42));
  }
}

/** Row of the table to the height of the direction (its angle above the horizon), and back. */
export const angleOf = (v: number): number => { const u = v * 2 - 1; return Math.sign(u) * u * u * PI / 2; };
/** Column to the angle away from the sun, seen from above. Closer together near the sun. */
export const awayOf = (u: number): number => u * u * PI;

/** The same mapping in shader language: `air(direction)` is the colour of the air that way. */
const AIR = /* glsl */`
uniform sampler2D uAir;
uniform vec3 uSun;
vec3 airColour(vec3 d) {
  float el = asin(clamp(d.y, -1.0, 1.0)) / 1.5707963267948966;
  vec2 a = d.xz, b = uSun.xz;
  float away = acos(clamp(dot(a, b) / max(1e-5, length(a) * length(b)), -1.0, 1.0)) / 3.141592653589793;
  vec2 uv = vec2(sqrt(max(away, 0.0)), 0.5 + 0.5 * sign(el) * sqrt(abs(el)));
  return textureLod(uAir, (uv * vec2(${TABLE_W - 1}.0, ${TABLE_H - 1}.0) + 0.5) / vec2(${TABLE_W}.0, ${TABLE_H}.0), 0.0).rgb;
}
`;

/** `clear` alone, for whoever only wants to know how well one sees through the air. */
export const CLEAR_GLSL = /* glsl */`
uniform vec4 uSoot; // ash in the air: its colour, and how much of it there is, 0 to 1
// How much of a thing's light still arrives from a distance, seen from height a to height b.
vec3 clear(float a, float b, float dist) {
  vec4 e = exp(-vec4(a, b, a, b) / vec4(${HAZE.dustH.toFixed(1)}, ${HAZE.dustH.toFixed(1)}, ${HAZE.lowH.toFixed(1)}, ${HAZE.lowH.toFixed(1)}));
  float dy = b - a;
  vec2 mean = abs(dy) < 1.0 ? e.xz : (e.xz - e.yw) * vec2(${HAZE.dustH.toFixed(1)}, ${HAZE.lowH.toFixed(1)}) / dy;
  float depth = dot(mean, vec2(${HAZE.dust.toExponential()}, ${HAZE.low.toExponential()})) * dist;
  // The first kilometre stays clear, a little clearer than in life, for the sake of the sand's detail.
  return exp(-depth * dist / (dist + 1500.0) * vec3(0.98, 1.0, 1.05) - uSoot.w * dist * 3.4e-4);
}
`;
/** Shared by everything that shows far things through the air. */
export const HAZE_GLSL = AIR + CLEAR_GLSL + /* glsl */`
uniform float uExposure;
uniform vec3 uBalance, uMoon, uMoonAir;
// At night the big moon lights the dust, most of all round itself.
vec3 airLight(vec3 d) {
  vec3 air = airColour(d) * (uExposure / ${SCALE}.0) * uBalance + uMoonAir * (0.3 + 1.0 / (1.0 + 34.0 * (1.0 - dot(d, uMoon))));
  return mix(air, uSoot.rgb * (0.75 + 0.5 * max(dot(d, uSun), 0.0)), uSoot.w * (0.88 - 0.30 * smoothstep(0.05, 0.9, d.y)));
}
`;

export interface Sky {
  table: DataTexture;
  /** Moves the sun and works on the next sky (all of it at once with `all`, in a few pictures
   * after a leap if `hurried`). True if the one shown changed. */
  update(sun: Vector3, all?: boolean, hurried?: boolean): boolean;
  /** Sunlight at the ground (red, green, blue; 1 is what arrives above the air). */
  sun: number[];
  /** The sun has jumped, and its new sky is not ready yet: go on with the old one. */
  readonly waiting: boolean;
  /** The same for any light that stands as high as `y` (sine of its angle), into `o`. */
  through(y: number, o: number[]): void;
  /** Mean light of the open sky on a level surface, and the same per axis (x, y, z) for its slant. */
  round: Float32Array;
  /** Colour of the air in a direction, from the table. */
  look(x: number, y: number, z: number, o: number[]): void;
  dispose(): void;
}

export function createSky(): Sky {
  if (!ready) prepare();
  // A sky takes many pictures to work out, and a half-finished one would show as a line that travels
  // through the air. So the next one is made out of sight, while the one shown fades evenly from the
  // last finished sky to the newest.
  const COUNT = TABLE_W * TABLE_H * 3;
  let made = new Float32Array(COUNT), from = new Float32Array(COUNT), to = new Float32Array(COUNT);
  const raw = new Float32Array(COUNT), half = new Uint16Array(TABLE_W * TABLE_H * 4).fill(15360);
  const scaled = new Float32Array(COUNT), bits = new Int32Array(scaled.buffer);
  let faded = 1, done = false; // how far the fade is, and whether the next sky waits for its end
  const table = new DataTexture(half, TABLE_W, TABLE_H, RGBAFormat, HalfFloatType);
  table.minFilter = table.magFilter = LinearFilter;
  table.wrapS = table.wrapT = ClampToEdgeWrapping;
  const goal = new Float32Array(12);
  const used = new Vector3(), now = new Vector3(0, 1, 0);
  let left = 0, jump = false;
  const T = [1, 1, 1], L = [0, 0, 0], S = [0, 0, 0];

  function line(j: number): void {
    const el = angleOf(j / (TABLE_H - 1)), y = Math.sin(el), q = Math.cos(el);
    // Under a high sun the picture is taken like on film with a strong filter: a deep sky overhead and
    // a horizon that glares white.
    const noon = smooth(0.12, 0.50, used.y), deep = noon * smooth(0.02, 0.38, y), glare = 0.55 * noon * Math.exp(-((Math.max(0, y) / 0.085) ** 2));
    const mu = used.y, sunS = Math.sqrt(Math.max(0, 1 - mu * mu));
    const h0 = 0.04, r = GROUND + h0;
    // Looking down there is no ground in the way: this is the colour a very far dune would fade into.
    const end = y > 0 ? Math.min(420, -r * y + Math.sqrt(r * r * (y * y - 1) + TOP * TOP)) : 420;
    for (let i = 0; i < TABLE_W; i++) {
      const away = awayOf(i / (TABLE_W - 1)), cs = y * mu + q * sunS * Math.cos(away);
      const pr = rayleighPhase(cs), pd = dustPhase(cs);
      T[0] = T[1] = T[2] = 1; L[0] = L[1] = L[2] = 0;
      let last = 0;
      for (let k = 1; k <= 26; k++) {
        const t = end * Math.pow(k / 26, 2.4), x = (t + last) / 2, step = t - last;
        last = t;
        const rx = Math.sqrt(r * r + x * x + 2 * r * Math.max(y, 0) * x);
        const h = Math.max(0.01, rx - GROUND + (y < 0 ? Math.max(-h0, y * x) : 0));
        const m2 = (r * mu + x * (Math.max(y, 0) * mu + q * Math.cos(away) * sunS)) / rx;
        air(h); sunlight(h, m2, S);
        const a = Math.min(MH - 1.001, Math.sqrt(Math.min(h, 14) / 14) * (MH - 1)), n = Math.floor(a), f = a - n;
        for (let c = 0; c < 3; c++) {
          const dust = dustHere * DUST_OUT[c] * DUST_KEEP[c], e = Math.exp(-out[c] * step);
          const m = many[n * 3 + c] * (1 - f) + many[n * 3 + 3 + c] * f;
          const light = S[c] * (keepR[c] * pr + dust * pd) + m * (keepR[c] + dust);
          L[c] += T[c] * light * (1 - e) / Math.max(1e-9, out[c]);
          T[c] *= e;
        }
        if (T[1] < 0.002) break;
      }
      const k = (j * TABLE_W + i) * 3;
      const grey = (L[0] * 0.3 + L[1] * 0.55 + L[2] * 0.15) * (1 + 2.6 * glare);
      for (let c = 0; c < 3; c++) made[k + c] = (L[c] + (grey * WHITE[c] - L[c]) * glare) * (1 - DEEP[c] * deep) + NIGHT[c] * (1.25 - 0.5 * Math.abs(y));
    }
  }

  const sky: Sky = {
    through: (y, o) => sunlight(0.03, y, o),
    table, sun: [1, 1, 1], round: new Float32Array(12),
    update(sun, all = false, hurried = false) {
      if (all) { used.copy(sun); left = TABLE_H; jump = false; done = false; }
      else {
        const far = used.angleTo(sun);
        // When the hour has jumped, everything starts again from the new one, and the old sky stays
        // until the new one is whole.
        if (far > JUMP) { jump = true; used.copy(sun); left = TABLE_H; done = false; }
        else if (left <= 0 && !done && far > 0.0008) { used.copy(sun); left = TABLE_H; }
      }
      if (!jump) { now.copy(sun); sunlight(0.03, sun.y, sky.sun); }
      // The sum over the sky is only known anew once in a while. Following it slowly keeps the
      // camera's setting, which hangs on it, from jumping each time.
      if (!jump) for (let i = 0; i < goal.length; i++) sky.round[i] += (goal[i] - sky.round[i]) * 0.045;

      let changed = false;
      if (left > 0) {
        if (left === TABLE_H) scatterMany(used.y);
        for (let k = all ? TABLE_H : jump ? (hurried ? HURRY * 4 : HURRY) : ROWS; k > 0 && left > 0; k--) line(TABLE_H - left--);
        done = left <= 0;
      }
      if (faded < 1) { faded = Math.min(1, faded + ROWS / TABLE_H); changed = true; }
      if (done && (faded >= 1 || jump || all)) {
        done = false;
        const old = from;
        from = to; to = made; made = old;
        gather();
        if (jump || all) {
          from.set(to); faded = 1; changed = true;
          now.copy(used); sunlight(0.03, now.y, sky.sun); sky.round.set(goal);
          jump = false;
        } else faded = 0;
      }
      if (changed) {
        for (let i = 0; i < COUNT; i++) scaled[i] = (raw[i] = from[i] + (to[i] - from[i]) * faded) * SCALE;
        // To half precision straight from the bits, rounded: light is never negative and never huge.
        for (let i = 0, m = 0; i < COUNT; i += 3, m += 4) {
          half[m] = Math.max(0, bits[i] - 0x37fff000 >> 13); half[m + 1] = Math.max(0, bits[i + 1] - 0x37fff000 >> 13); half[m + 2] = Math.max(0, bits[i + 2] - 0x37fff000 >> 13);
        }
        table.needsUpdate = true;
      }
      return changed;
    },
    get waiting() { return jump; },
    look: (x, y, z, o) => lookIn(raw, x, y, z, o),
    dispose() { table.dispose(); },
  };

  /** Colour of the air in a direction, from one of the tables. */
  function lookIn(from: Float32Array, x: number, y: number, z: number, o: number[]): void {
    const el = Math.asin(Math.max(-1, Math.min(1, y))) / (PI / 2);
    const l = Math.hypot(x, z) * Math.hypot(now.x, now.z);
    const away = Math.acos(Math.max(-1, Math.min(1, l > 1e-6 ? (x * now.x + z * now.z) / l : 1))) / PI;
    const u = Math.sqrt(away) * (TABLE_W - 1), v = (0.5 + 0.5 * Math.sign(el) * Math.sqrt(Math.abs(el))) * (TABLE_H - 1);
    const i = Math.min(TABLE_W - 2, Math.floor(u)), j = Math.min(TABLE_H - 2, Math.floor(v)), f = u - i, g = v - j;
    const k = (j * TABLE_W + i) * 3, n = k + TABLE_W * 3;
    for (let c = 0; c < 3; c++) o[c] = (from[k + c] * (1 - f) + from[k + 3 + c] * f) * (1 - g) + (from[n + c] * (1 - f) + from[n + 3 + c] * f) * g;
  }

  /** Adds up the light of the upper half of the sky: as a whole and how it leans to each side. */
  function gather(): void {
    const o = [0, 0, 0], sum = goal;
    sum.fill(0);
    const N = 10, M = 20;
    for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) {
      const y = (i + 0.5) / N, q = Math.sqrt(1 - y * y), a = (j + 0.5) / M * 2 * PI, x = q * Math.cos(a), z = q * Math.sin(a);
      lookIn(to, x, y, z, o);
      for (let c = 0; c < 3; c++) {
        const v = o[c] * 2 * PI / (N * M);
        sum[c] += v; sum[3 + c] += v * x; sum[6 + c] += v * y; sum[9 + c] += v * z;
      }
    }
  }
  return sky;
}
