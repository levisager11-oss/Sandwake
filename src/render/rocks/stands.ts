// The table of all rocks that are shown, as the shaders read it: where each one stands, how its
// form is turned and stretched, and where the sand meets it all round.
import { DataTexture, FloatType, NearestFilter, RGBAFormat } from "three";
import { height, WIND } from "../../world/dunes";
import { spinOf, type Rock } from "../../world/rocks";
import { WALL, type Form } from "./forms";

/** Rocks shown at once, and places round each of them where the sand is measured. */
export const SLOTS = 384, ROUND = 64;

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
  /** Fallen blocks round it, once it has come near (see blocks.ts). */
  blocks: Float32Array | null; strewn: number;
  /** Height up to which dunes shade it from the light now. */
  shade: number;
  /** The sand round it is known. */
  ready: boolean;
}

export const STANDS_GLSL = /* glsl */`
uniform highp sampler2D uStands, uFeet;
vec4 stand(int slot, int k) { return texelFetch(uStands, ivec2(k, slot), 0); }
// Where the sand meets a rock, by the direction in its bare form (0 to 1 all round).
vec4 footAt(int slot, float round, int k) {
  float x = fract(round) * ${ROUND}.0; int i = int(x);
  return mix(texelFetch(uFeet, ivec2(i % ${ROUND}, slot * 2 + k), 0), texelFetch(uFeet, ivec2((i + 1) % ${ROUND}, slot * 2 + k), 0), fract(x));
}
`;

/** How far round a rock its contact with the sand is darkened (m). */
export const wideOf = (k: Rock): number => k.kind === "cliff" ? Math.min(34, k.r * 0.2) : Math.min(15, k.r * 0.7);

export interface Stands {
  table: DataTexture; feet: DataTexture;
  add(rock: Rock, layer: number, columns: number): Stand | null;
  remove(s: Stand): void;
  /** Measures the sand round a rock. */
  measure(s: Stand, form: Form, columns: number): void;
  /** Moves everything along when the scene's zero point has moved. */
  shift(origin: { x: number; z: number }): void;
  /** Height up to which dunes shade the rock, and how far it has risen out of the sand (0 to 1). */
  tell(s: Stand, shade: number, risen: number): void;
  dispose(): void;
}

export function createStands(): Stands {
  const texels = 4, data = new Float32Array(SLOTS * texels * 4), feetData = new Float32Array(ROUND * SLOTS * 2 * 4);
  const make = (d: Float32Array, w: number, h: number): DataTexture => {
    const t = new DataTexture(d, w, h, RGBAFormat, FloatType);
    t.minFilter = t.magFilter = NearestFilter; t.needsUpdate = true;
    return t;
  };
  const table = make(data, texels, SLOTS), feet = make(feetData, ROUND, SLOTS * 2);
  const used: (Stand | null)[] = Array.from({ length: SLOTS }, () => null), at = { x: 0, z: 0 };
  const put = (s: Stand): void => { data[s.slot * 16] = s.rock.x - at.x; data[s.slot * 16 + 1] = s.rock.z - at.z; };

  return {
    table, feet,
    add(k, layer, columns) {
      const slot = used.indexOf(null);
      if (slot < 0) return null;
      const ct = Math.cos(k.turn), st = Math.sin(k.turn), p = spinOf(k), cp = Math.cos(p), sp = Math.sin(p), r = k.r, l = k.long;
      // Turned by its spin, stretched along x, turned again, made larger.
      const m: Stand["m"] = [r * (ct * l * cp - st * sp), r * (-ct * l * sp - st * cp), r * (st * l * cp + ct * sp), r * (-st * l * sp + ct * cp)];
      const s: Stand = { rock: k, slot, layer, tall: k.top - k.foot, m, fine: Math.PI * 2 * r * (1 + k.long) * 0.55 / columns, wide: r * l * 2 + Math.hypot(k.leanX, k.leanZ), blocks: null, strewn: 0, shade: -1e4, ready: false };
      used[slot] = s;
      put(s);
      data.set([k.foot, s.tall, ...m, k.leanX, k.leanZ, layer, s.fine, -1e4, 0, (k.seed * 7.31) % 1, k.kind === "cliff" ? 0 : k.kind === "needle" ? 1 : 2], slot * 16 + 2);
      table.needsUpdate = true;
      return s;
    },
    remove(s) { if (used[s.slot] === s) used[s.slot] = null; },
    measure(s, form, columns) {
      const k = s.rock, by = k.kind === "cliff" ? 1 : 2, o = s.slot * 2 * ROUND * 4, wide = wideOf(k);
      for (let i = 0; i < ROUND; i += by) {
        const a = i / ROUND * Math.PI * 2, c = Math.cos(a), z = Math.sin(a), col = Math.round(i / ROUND * columns) % columns;
        // Climbs up the wall until it comes out of the sand.
        let u = 0.03, h = 0, x0 = 0, z0 = 0;
        for (let n = 0; n < 7; n++) {
          const v = Math.min(WALL - 1.001, u * WALL), j = Math.floor(v), r = form.reach[j * columns + col] + (form.reach[(j + 1) * columns + col] - form.reach[j * columns + col]) * (v - j);
          x0 = (s.m[0] * c + s.m[1] * z) * r + k.leanX * u * u; z0 = (s.m[2] * c + s.m[3] * z) * r + k.leanZ * u * u;
          h = height(k.x + x0, k.z + z0);
          const next = Math.min(0.98, Math.max(0, (h - k.foot) / s.tall));
          if (Math.abs(next - u) * s.tall < 0.3) { u = next; break; }
          u = n < 2 ? next : (u + next) / 2;
        }
        const l = Math.hypot(x0, z0) || 1, dx = x0 / l, dz = z0 / l;
        const n = (o + i * 4), q = n + ROUND * 4;
        feetData[n] = x0; feetData[n + 1] = z0; feetData[n + 2] = h;
        // Sand lies higher on the side the wind comes from.
        feetData[n + 3] = -(dx * WIND.x + dz * WIND.z);
        [0.18, 0.42, 0.7, 1].forEach((f, e) => { feetData[q + e] = height(k.x + x0 + dx * wide * f, k.z + z0 + dz * wide * f); });
      }
      if (by === 2) for (let i = 1; i < ROUND; i += 2) for (let row = 0; row < 2; row++) for (let c = 0; c < 4; c++) {
        const w = o + row * ROUND * 4;
        feetData[w + i * 4 + c] = (feetData[w + (i - 1) * 4 + c] + feetData[w + (i + 1) % ROUND * 4 + c]) / 2;
      }
      for (let row = 0; row < 2; row++) feet.addUpdateRange(o + row * ROUND * 4, ROUND * 4);
      feet.needsUpdate = true;
      s.ready = true;
    },
    shift(origin) {
      if (origin.x === at.x && origin.z === at.z) return;
      at.x = origin.x; at.z = origin.z;
      for (const s of used) if (s) put(s);
      table.needsUpdate = true;
    },
    tell(s, shade, risen) {
      const o = s.slot * 16 + 12;
      if (Math.abs(data[o] - shade) < 0.05 && Math.abs(data[o + 1] - risen) < 0.0005) return;
      data[o] = shade; data[o + 1] = risen;
      table.needsUpdate = true;
    },
    dispose() { table.dispose(); feet.dispose(); },
  };
}
