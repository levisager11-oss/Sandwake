// The table of all rocks that are shown, as the shaders read it: where each one stands, how its form
// is turned and stretched, how the sand lies round it, and what other rock stands before its light.
import { TURN_GLSL } from "../sure.glsl";
import { DataTexture, DataUtils, FloatType, HalfFloatType, LinearFilter, NearestFilter, RGBAFormat, Vector2, type WebGLRenderer } from "three";
import { height } from "../../world/dunes";
import { rampsOf, ROUND, spinOf, widest, type Rock } from "../../world/rocks";
import { LOW, newSkyline, overlay } from "../blockers";

/** Rocks shown at once, places round each of them where the sand is measured, and across the light. */
export const SLOTS = 384, ACROSS = 128;
/** Texels of a rock, and rows of the table of its surroundings. */
const TEXELS = 6, ROWS = 2;

/** Numbers of a rock that the choice of patches uses. `m` takes the bare form into the world. */
export interface Stand {
  rock: Rock;
  slot: number;
  layer: number;
  tall: number;
  m: [number, number, number, number];
  /** Width of the finest quads (m). */
  fine: number;
  /** Metres it reaches from its axis at most. */
  wide: number;
  /** Other rock that stands close enough to take light from it. */
  others: Rock[];
  /** Fallen blocks round it, once it has come near (see blocks.ts), and when the last of them was there (s). */
  blocks: Float32Array | null; strewn: number; scattered: number;
  /** Height up to which dunes shade it from the light now, and as it is drawn: that follows softly. */
  shade: number; shown: number;
  /** When its light was looked at last (s), and when it was first there to be drawn; less than 0: from the beginning. */
  lit: number; since: number;
  /** The sand round it is known up to this place; all of it is. */
  measured: number;
  ready: boolean;
}

export const STANDS_GLSL = /* glsl */`${TURN_GLSL}
uniform highp sampler2D uStands, uFeet;
vec4 stand(int slot, int k) { return texelFetch(uStands, ivec2(k, slot), 0); }
// What is known of the surroundings of a rock in a direction of the world (0 to 1 all round):
// 0: the foot of the wall (from the axis) and the ramp's height and width there; 1: the open sand
// there, and other rock on that side: its top, how far off, and how much of the view it fills.
vec4 footAt(int slot, float round, int k) {
  float x = fract(round) * ${ROUND}.0; int i = int(x);
  return mix(texelFetch(uFeet, ivec2(i % ${ROUND}, slot * ${ROWS} + k), 0), texelFetch(uFeet, ivec2((i + 1) % ${ROUND}, slot * ${ROWS} + k), 0), fract(x));
}
// How high the ramp stands over the open sand, off metres before the wall.
float ramp(vec4 foot, float off) { float t = max(1.0 - off / foot.w, 0.0); return foot.z * min(1.7, t * t); }
`;
/** Whether other rock stands between a place on a rock and the light. */
export const OTHERS_GLSL = /* glsl */`
uniform sampler2D uOthers;
// rel: from the axis of the rock; own: half width of the row, direction and steepness of the light it was made for.
float others(vec2 rel, float y, vec4 own, float slot) {
  if (own.x <= 0.0) return 1.0;
  float along = dot(rel, own.yz), at = clamp(dot(rel, vec2(-own.z, own.y)) / own.x, -1.0, 1.0);
  // The tops and ridges of the two highest things there.
  vec4 o = textureLod(uOthers, vec2((at * ${ACROSS - 1}.0 + ${ACROSS}.0) / ${2 * ACROSS}.0, (slot + 0.5) / ${SLOTS}.0), 0.0);
  vec2 off = o.yw - along, w = 1.6 + max(off, 0.0) * 0.0075;
  vec2 lit = max(smoothstep(-w, w, y - o.xz + own.w * off), smoothstep(2.0, 12.0, -off));
  return lit.x * lit.y;
}
`;

export interface Stands {
  table: DataTexture; feet: DataTexture; veils: DataTexture;
  add(rock: Rock, layer: number, columns: number, others: readonly Rock[]): Stand | null;
  remove(s: Stand): void;
  /** Goes on measuring the sand round a rock until a time (ms). True when all is known. */
  measure(s: Stand, until: number): boolean;
  /** Moves everything along when the scene's zero point has moved. */
  shift(origin: { x: number; z: number }): void;
  /** Height up to which dunes shade the rock, and how far it has risen out of the sand (0 to 1). Less than
   * `least` metres of either are not worth sending. */
  tell(s: Stand, shade: number, risen: number, least: number): void;
  /** Works out how other rock stands before the light of this one. */
  veil(s: Stand, angle: number, slope: number): void;
  /**
   * Sends the rows that have changed to the graphics card, and only those: a few kilobytes in place of
   * more than a megabyte. To be called before anything of the picture is drawn, because a texture that
   * changes in the middle of it makes a phone put the half finished picture aside. Gives the bytes sent.
   */
  send(renderer: WebGLRenderer | null): number;
  dispose(): void;
}

const smooth = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export function createStands(): Stands {
  const data = new Float32Array(SLOTS * TEXELS * 4), feetData = new Float32Array(ROUND * SLOTS * ROWS * 4), veilData = new Uint16Array(ACROSS * SLOTS * 4);
  const make = (d: Float32Array, w: number, h: number): DataTexture => {
    const t = new DataTexture(d, w, h, RGBAFormat, FloatType);
    t.minFilter = t.magFilter = NearestFilter; t.needsUpdate = true;
    return t;
  };
  const table = make(data, TEXELS, SLOTS), feet = make(feetData, ROUND, SLOTS * ROWS), veils = new DataTexture(veilData, ACROSS, SLOTS, RGBAFormat, HalfFloatType);
  veils.minFilter = veils.magFilter = LinearFilter; veils.needsUpdate = true;
  const used: (Stand | null)[] = Array.from({ length: SLOTS }, () => null), at = { x: 0, z: 0 }, T = TEXELS * 4;
  const put = (s: Stand): void => { data[s.slot * T] = s.rock.x - at.x; data[s.slot * T + 1] = s.rock.z - at.z; };
  // Rows that have changed, for each of the three tables. From the first to the last of them they go to the graphics card
  // in one piece: a piece for each would be fewer bytes, but up to forty interruptions in one picture. (Three.js would
  // hand the whole table to the browser even if it is told which rows count.)
  const strips = [
    { to: table, wide: TEXELS, rows: 1, all: data as Float32Array | Uint16Array },
    { to: feet, wide: ROUND, rows: ROWS, all: feetData as Float32Array | Uint16Array },
    { to: veils, wide: ACROSS, rows: 1, all: veilData as Float32Array | Uint16Array },
  ].map((s) => ({ ...s, now: new Uint8Array(SLOTS), many: 0, long: s.wide * s.rows * 4, strip: new DataTexture(s.all, s.wide, s.rows, RGBAFormat, s.to.type) }));
  const [ROW, FOOT, VEIL] = strips, place = new Vector2(), mark = (s: typeof ROW, slot: number): void => { if (!s.now[slot]) { s.now[slot] = 1; s.many++; } };
  const line = newSkyline(ACROSS), { top, ridge, high, top2, ridge2, high2 } = line, own = [0, 0, 0, 0];

  function clear(): void { top.fill(LOW); ridge.fill(0); high.fill(LOW); top2.fill(LOW); ridge2.fill(0); high2.fill(LOW); }
  /** From the bare form of a rock into the world: turned by its spin, stretched along x, turned again, made larger. */
  function into(k: Rock, m: number[]): void {
    const ct = Math.cos(k.turn), st = Math.sin(k.turn), p = spinOf(k), cp = Math.cos(p), sp = Math.sin(p), r = k.r, l = k.long;
    m[0] = r * (ct * l * cp - st * sp); m[1] = r * (-ct * l * sp - st * cp); m[2] = r * (st * l * cp + ct * sp); m[3] = r * (-st * l * sp + ct * cp);
  }

  return {
    table, feet, veils,
    add(k, layer, columns, others) {
      const slot = used.indexOf(null);
      if (slot < 0) return null;
      const r = k.r, l = k.long, far = widest(k), lean = Math.hypot(k.leanX, k.leanZ), m: Stand["m"] = [0, 0, 0, 0];
      into(k, m);
      const s: Stand = { rock: k, slot, layer, tall: k.top - k.foot, m, fine: Math.PI * 2 * r * (1 + l) * 0.5 / columns, wide: far + lean, others: others.filter((o) => o !== k && Math.hypot(o.x - k.x, o.z - k.z) < (k.r + o.r) * 2 + 900), blocks: null, strewn: 0, scattered: 0, shade: -1e4, shown: -1e4, lit: -1e9, since: -1, measured: 0, ready: false };
      used[slot] = s;
      data.fill(0, slot * T, slot * T + T);
      put(s);
      data.set([k.foot, s.tall, ...m, k.leanX, k.leanZ, layer, s.fine, -1e4, 0, (k.seed * 7.31) % 1, k.kind === "cliff" ? 0 : k.kind === "needle" ? 1 : 2], slot * T + 2);
      mark(ROW, slot);
      return s;
    },
    remove(s) { if (used[s.slot] === s) used[s.slot] = null; },
    measure(s, until) {
      const k = s.rock, o = s.slot * ROWS * ROUND * 4, ramps = rampsOf(k).at;
      for (; s.measured < ROUND;) {
        const i = s.measured++, a = i / ROUND * Math.PI * 2, c = Math.cos(a), z = Math.sin(a), from = ramps[i * 3];
        const n = o + i * 4, v = n + ROUND * 4;
        feetData[n] = c * from; feetData[n + 1] = z * from; feetData[n + 2] = ramps[i * 3 + 1]; feetData[n + 3] = ramps[i * 3 + 2];
        // Other rock on this side.
        let most = 0, tall = -1e4, far = 1e4;
        for (const b of s.others) {
          const dx = b.x - k.x, dz = b.z - k.z, dist = Math.hypot(dx, dz), rb = b.r * Math.sqrt(b.long), gap = Math.max(4, dist - rb - from), aside = Math.abs(Math.atan2(dx * -z + dz * c, dx * c + dz * z)), half = Math.asin(Math.min(1, rb / dist));
          const fills = (1 - smooth(half * 0.6, half * 1.3 + 0.35, aside)) * Math.min(1, (b.top - k.foot) / (gap + 30));
          if (fills > most) { most = fills; tall = b.top; far = gap; }
        }
        feetData[v] = height(k.x + c * from, k.z + z * from); feetData[v + 1] = tall; feetData[v + 2] = far; feetData[v + 3] = most;
        if (s.measured < ROUND && performance.now() >= until) return false;
      }
      mark(FOOT, s.slot);
      s.ready = true;
      return true;
    },
    shift(origin) {
      if (origin.x === at.x && origin.z === at.z) return;
      at.x = origin.x; at.z = origin.z;
      for (const s of used) if (s) { put(s); mark(ROW, s.slot); }
    },
    tell(s, shade, risen, least) {
      const o = s.slot * T + 12;
      if (Math.abs(data[o] - shade) < least && Math.abs(data[o + 1] - risen) * s.tall < least && (risen < 1 || data[o + 1] === 1)) return;
      data[o] = shade; data[o + 1] = risen;
      mark(ROW, s.slot);
    },
    veil(s, angle, slope) {
      const o = s.slot * T + 16, k = s.rock, dx = Math.cos(angle), dz = Math.sin(angle), H = DataUtils.toHalfFloat;
      let any = false;
      clear();
      if (slope < 6) for (const b of s.others) {
        const rx = b.x - k.x, rz = b.z - k.z, along = rx * dx + rz * dz, off = -rx * dz + rz * dx;
        // Only what stands towards the light and is high enough.
        if (along < -b.r * 0.3 || Math.abs(off) > s.wide + b.r * b.long * 2 || b.top - slope * Math.max(0, along - s.wide - b.r * b.long) < k.foot) continue;
        any = true;
        into(b, own); overlay(line, b, own, along, off, s.wide, dx, dz, slope);
      }
      if (any) {
        const v = s.slot * ACROSS * 4;
        for (let q = 0; q < ACROSS; q++) { veilData[v + q * 4] = H(top[q]); veilData[v + q * 4 + 1] = H(ridge[q]); veilData[v + q * 4 + 2] = H(top2[q]); veilData[v + q * 4 + 3] = H(ridge2[q]); }
        mark(VEIL, s.slot);
      }
      data[o] = any ? s.wide : 0; data[o + 1] = dx; data[o + 2] = dz; data[o + 3] = slope;
      mark(ROW, s.slot);
    },
    send(renderer) {
      let bytes = 0;
      for (const s of strips) {
        if (!s.many) continue;
        // (Without a graphics card at hand: the whole table.)
        if (!renderer) { s.to.needsUpdate = true; bytes += s.all.byteLength; s.now.fill(0); s.many = 0; continue; }
        const first = s.now.indexOf(1), end = s.now.lastIndexOf(1) + 1, part = s.all.subarray(first * s.long, end * s.long);
        s.strip.image.data = part; s.strip.image.height = (end - first) * s.rows;
        renderer.copyTextureToTexture(s.strip, s.to, null, place.set(0, first * s.rows));
        bytes += part.byteLength;
        s.now.fill(0); s.many = 0;
      }
      return bytes;
    },
    dispose() { table.dispose(); feet.dispose(); veils.dispose(); for (const s of strips) s.strip.dispose(); },
  };
}
