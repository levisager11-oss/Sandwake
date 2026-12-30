// The paint of the aircraft at half its size, for their wrecks: the same hands paint it, once, out of sight. Eight layers:
// the hard parts of each of the first four and the cloth of each. The Fulmar's two and the Kestrel's are only there once friends
// fly together: nobody else finds one.
import { DataArrayTexture, LinearFilter, LinearMipmapLinearFilter, NoColorSpace, RGBAFormat, SRGBColorSpace, UnsignedByteType } from "three";
import { CRAFTS, type Craft as Kind } from "../../flight/spec";
import { createSkin } from "../craft/skin";
import type { Painted } from "../craft/paint";
import { FIFTH } from "./mould";
import { KITS } from "./puppet";

const N = 512;
export const SHEETS: readonly Kind[] = ["heron", "swift", "lammer", "shrike"];
/** The place of an aircraft among the layers, and how a point is told of it (see mould.ts). */
const layerOf = (kind: Kind): number => { const n = SHEETS.indexOf(kind); return n < 0 ? CRAFTS.indexOf(kind) : n; };
export const sheetOf = (kind: Kind): number => { const n = SHEETS.indexOf(kind); return n < 0 ? FIFTH + CRAFTS.indexOf(kind) - SHEETS.length : n; };
export interface Paint {
  /** Colour with the grain of it; and relief (red, green), roughness (blue), metal or light that comes through (alpha). */
  map: DataArrayTexture; form: DataArrayTexture;
  /** Paints those of an aircraft, in small steps. Nothing to do if they are there. (With the fifth one all of it is sent to the graphics card anew: not in flight, if it can be helped.) */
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
  const map = make(true), form = make(false), there = new Set<Kind>(), underway = new Map<Kind, Generator<void>>();
  /** Makes room for all six. */
  const widen = (): void => {
    for (const t of [map, form]) {
      const more = new Uint8Array(N * N * 4 * CRAFTS.length * 2), had = t.image.depth; more.set(t.image.data as Uint8Array);
      t.dispose(); t.image = { data: more, width: N, height: N, depth: CRAFTS.length * 2 };
      // (Whatever is told of single layers from now on: those that were there have to go along.)
      for (let k = 0; k < had; k++) t.addLayerUpdate(k);
      t.needsUpdate = true;
    }
  };
  const keep = (layer: number, p: Painted): void => {
    for (const [t, from] of [[map, p.map], [form, p.form]] as const) {
      (t.image.data as Uint8Array).set(from.image.data as Uint8Array, layer * N * N * 4);
      t.addLayerUpdate(layer); t.needsUpdate = true;
      from.dispose();
    }
  };
  function* paint(kind: Kind): Generator<void> {
    const kit = KITS[kind], at = layerOf(kind) * 2; if (at >= map.image.depth) { widen(); yield; }
    const { plan, geometry } = createSkin(kit.skin);
    geometry.dispose();
    yield;
    keep(at, yield* kit.paintHard(0.5, 1));
    yield;
    keep(at + 1, yield* kit.paintSoft(plan, 0.5, 1));
    there.add(kind);
  }
  return {
    map, form,
    *need(kind) {
      if (typeof document === "undefined") return; // (without a browser there is nothing to paint on)
      // (Whoever else asks for it meanwhile goes on with the same one.)
      while (!there.has(kind)) { let work = underway.get(kind); if (!work) underway.set(kind, work = paint(kind)); if (work.next().done) underway.delete(kind); else yield; }
    },
    dispose() { map.dispose(); form.dispose(); },
  };
}
