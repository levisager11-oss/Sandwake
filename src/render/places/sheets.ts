// The paint of the four aircraft at half its size, for their wrecks: the same hands paint it, once, out of sight. Eight
// layers: the hard parts of each and the cloth of each.
import { DataArrayTexture, LinearFilter, LinearMipmapLinearFilter, NoColorSpace, RGBAFormat, SRGBColorSpace, UnsignedByteType } from "three";
import type { FirstCraft as Kind } from "../../flight/spec";
import { createSkin } from "../craft/skin";
import type { Painted } from "../craft/paint";
import { KITS } from "./puppet";

const N = 512;
export const SHEETS: readonly Kind[] = ["heron", "swift", "lammer", "shrike"];
export interface Paint {
  /** Colour with the grain of it; and relief (red, green), roughness (blue), metal or light that comes through (alpha). */
  map: DataArrayTexture; form: DataArrayTexture;
  /** Paints those of an aircraft, in small steps. Nothing to do if they are there. */
  need(kind: Kind): Generator<void>;
  dispose(): void;
}

export function createPaint(): Paint {
  const make = (coloured: boolean): DataArrayTexture => {
    const t = new DataArrayTexture(new Uint8Array(N * N * 4 * SHEETS.length * 2).fill(coloured ? 110 : 128), N, N, SHEETS.length * 2);
    t.format = RGBAFormat; t.type = UnsignedByteType; t.colorSpace = coloured ? SRGBColorSpace : NoColorSpace;
    t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
    return t;
  };
  const map = make(true), form = make(false), there = new Set<Kind>();
  const keep = (layer: number, p: Painted): void => {
    for (const [t, from] of [[map, p.map], [form, p.form]] as const) {
      (t.image.data as Uint8Array).set(from.image.data as Uint8Array, layer * N * N * 4);
      t.addLayerUpdate(layer); t.needsUpdate = true;
      from.dispose();
    }
  };
  return {
    map, form,
    *need(kind) {
      if (there.has(kind) || typeof document === "undefined") return; // (without a browser there is nothing to paint on)
      const kit = KITS[kind], at = SHEETS.indexOf(kind) * 2, { plan, geometry } = createSkin(kit.skin);
      geometry.dispose();
      yield;
      keep(at, yield* kit.paintHard(0.5, 1));
      yield;
      keep(at + 1, yield* kit.paintSoft(plan, 0.5, 1));
      there.add(kind);
    },
    dispose() { map.dispose(); form.dispose(); },
  };
}
