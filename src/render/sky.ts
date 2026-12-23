// The air: how sunlight is scattered and dimmed on its way through clear air and desert dust.
//
// Worked out on the processor into one small table: the colour of the air for every direction.
// The sky is that table, and so is the haze that lies over far dunes, so the two always meet
// without a seam. When the sun moves, the table is renewed a few rows at a time.
import { ClampToEdgeWrapping, DataTexture, DataUtils, HalfFloatType, LinearFilter, RGBAFormat, Vector3 } from "three";

/** Kilometres and per kilometre in this file; red, green, blue. */
const GROUND = 6360, TOP = GROUND + 60;
const RAYLEIGH = [5.802e-3, 13.558e-3, 33.1e-3], RAYLEIGH_H = 8;
/** Dust that hangs in the lowest kilometre and a half, and what the wind stirs up below that. */
const DUST = 0.036, DUST_H = 1.4, LOW = 0.1, LOW_H = 0.18;
/** Dust takes away a little more blue than red, and swallows some of it: that is what makes it warm. */
const DUST_OUT = [0.96, 1.0, 1.06], DUST_KEEP = [0.978, 0.935, 0.84];
const OZONE = [0.65e-3, 1.881e-3, 0.085e-3];
/** What little light is left at night. */
const NIGHT = [2.0e-5, 3.0e-5, 5.6e-5];
/** Colour of the sand as the air sees it. */
const SAND = [0.46, 0.31, 0.19];

/** Haze of the terrain, for the shaders: per metre and height scale in metres of both dust layers. */
const HAZE = { dust: DUST / 1000, dustH: DUST_H * 1000, low: LOW / 1000, lowH: LOW_H * 1000 };

export const TABLE_W = 64, TABLE_H = 96;
/** The table holds the light times this, so that the night does not get lost in rounding. */
const SCALE = 64;
/** Rows of the table worked out in one go. */
const ROWS = 2;

const PI = Math.PI;
const hg = (c: number, g: number): number => (1 - g * g) / (4 * PI * Math.pow(1 + g * g - 2 * g * c, 1.5));
const dustPhase = (c: number): number => 0.44 * hg(c, 0.8) + 0.56 * hg(c, 0.28);
const rayleighPhase = (c: number): number => 3 / (16 * PI) * (1 + c * c);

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
  vec2 uv = vec2(sqrt(away), 0.5 + 0.5 * sign(el) * sqrt(abs(el)));
  return textureLod(uAir, (uv * vec2(${TABLE_W - 1}.0, ${TABLE_H - 1}.0) + 0.5) / vec2(${TABLE_W}.0, ${TABLE_H}.0), 0.0).rgb;
}
`;

/** Shared by everything that shows far things through the air. */
export const HAZE_GLSL = AIR + /* glsl */`
uniform float uExposure;
uniform vec3 uBalance;
// How much of a thing's light still arrives from a distance, seen from height a to height b.
vec3 clear(float a, float b, float dist) {
  vec4 e = exp(-vec4(a, b, a, b) / vec4(${HAZE.dustH.toFixed(1)}, ${HAZE.dustH.toFixed(1)}, ${HAZE.lowH.toFixed(1)}, ${HAZE.lowH.toFixed(1)}));
  float dy = b - a;
  vec2 mean = abs(dy) < 1.0 ? e.xz : (e.xz - e.yw) * vec2(${HAZE.dustH.toFixed(1)}, ${HAZE.lowH.toFixed(1)}) / dy;
  float depth = dot(mean, vec2(${HAZE.dust.toExponential()}, ${HAZE.low.toExponential()})) * dist;
  return exp(-depth * vec3(0.97, 1.0, 1.1));
}
vec3 airLight(vec3 d) { return airColour(d) * (uExposure / ${SCALE}.0) * uBalance; }
`;

export interface Sky {
  table: DataTexture;
  /** Moves the sun and renews part of the table (all of it with `all`). True if something changed. */
  update(sun: Vector3, all?: boolean): boolean;
  /** Sunlight at the ground (red, green, blue; 1 is what arrives above the air). */
  sun: number[];
  /** Mean light of the open sky on a level surface, and the same per axis (x, y, z) for its slant. */
  round: Float32Array;
  /** Colour of the air in a direction, from the table. */
  look(x: number, y: number, z: number, o: number[]): void;
  dispose(): void;
}

export function createSky(): Sky {
  if (!ready) prepare();
  const raw = new Float32Array(TABLE_W * TABLE_H * 3), half = new Uint16Array(TABLE_W * TABLE_H * 4);
  const table = new DataTexture(half, TABLE_W, TABLE_H, RGBAFormat, HalfFloatType);
  table.minFilter = table.magFilter = LinearFilter;
  table.wrapS = table.wrapT = ClampToEdgeWrapping;
  const used = new Vector3(), now = new Vector3(0, 1, 0);
  let row = 0, left = 0;
  const T = [1, 1, 1], L = [0, 0, 0], S = [0, 0, 0];

  function line(j: number): void {
    const el = angleOf(j / (TABLE_H - 1)), y = Math.sin(el), q = Math.cos(el);
    const mu = now.y, sunS = Math.sqrt(Math.max(0, 1 - mu * mu));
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
      const k = (j * TABLE_W + i) * 3, m = (j * TABLE_W + i) * 4;
      for (let c = 0; c < 3; c++) {
        raw[k + c] = L[c] + NIGHT[c] * (1.25 - 0.5 * Math.abs(y));
        half[m + c] = DataUtils.toHalfFloat(raw[k + c] * SCALE);
      }
      half[m + 3] = 15360;
    }
  }

  const sky: Sky = {
    table, sun: [1, 1, 1], round: new Float32Array(12),
    update(sun, all = false) {
      now.copy(sun);
      sunlight(0.03, sun.y, sky.sun);
      if (all) { used.copy(sun); row = 0; left = TABLE_H; }
      else if (left <= 0 && used.angleTo(sun) > 0.0008) { used.copy(sun); left = TABLE_H; }
      if (left <= 0) return false;
      if (row === 0 || all) scatterMany(sun.y);
      for (let k = all ? TABLE_H : ROWS; k > 0 && left > 0; k--) { line(row); row = (row + 1) % TABLE_H; left--; }
      table.needsUpdate = true;
      if (left <= 0) gather();
      return true;
    },
    look(x, y, z, o) {
      const el = Math.asin(Math.max(-1, Math.min(1, y))) / (PI / 2);
      const l = Math.hypot(x, z) * Math.hypot(now.x, now.z);
      const away = Math.acos(Math.max(-1, Math.min(1, l > 1e-6 ? (x * now.x + z * now.z) / l : 1))) / PI;
      const u = Math.sqrt(away) * (TABLE_W - 1), v = (0.5 + 0.5 * Math.sign(el) * Math.sqrt(Math.abs(el))) * (TABLE_H - 1);
      const i = Math.min(TABLE_W - 2, Math.floor(u)), j = Math.min(TABLE_H - 2, Math.floor(v)), f = u - i, g = v - j;
      const k = (j * TABLE_W + i) * 3, n = k + TABLE_W * 3;
      for (let c = 0; c < 3; c++) o[c] = (raw[k + c] * (1 - f) + raw[k + 3 + c] * f) * (1 - g) + (raw[n + c] * (1 - f) + raw[n + 3 + c] * f) * g;
    },
    dispose() { table.dispose(); },
  };

  /** Adds up the light of the upper half of the sky: as a whole and how it leans to each side. */
  function gather(): void {
    const o = [0, 0, 0], sum = sky.round;
    sum.fill(0);
    const N = 10, M = 20;
    for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) {
      const y = (i + 0.5) / N, q = Math.sqrt(1 - y * y), a = (j + 0.5) / M * 2 * PI, x = q * Math.cos(a), z = q * Math.sin(a);
      sky.look(x, y, z, o);
      for (let c = 0; c < 3; c++) {
        const v = o[c] * 2 * PI / (N * M);
        sum[c] += v; sum[3 + c] += v * x; sum[6 + c] += v * y; sum[9 + c] += v * z;
      }
    }
  }
  return sky;
}
