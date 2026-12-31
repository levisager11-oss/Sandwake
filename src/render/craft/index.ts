// The aircraft one can fly. Only the one that flies costs graphics memory: another is made ready
// beside it a small piece at a time, and takes its place when it is finished.
import type { WebGLRenderer } from "three";
import type { Craft as Kind } from "../../flight/spec";
import { FULMAR_KIT } from "./fulmar";
import { HERON_KIT } from "./heron";
import { KESTREL_KIT } from "./kestrel";
import { LAMMER_KIT } from "./lammer";
import type { Kit } from "./kit";
import { makeCraft, type Craft, type CraftOptions } from "./model";
import { RAIDER_KIT } from "./raider";
import type { SailId } from "./sails";
import { SHRIKE_KIT } from "./shrike";
import { SWIFT_KIT } from "./swift";

export type { Berth, Craft, CraftOptions, PetState } from "./model";
export { SAILS, hasSail, type SailId } from "./sails";

/** All there are models of: what one can fly, and what the raiders fly. */
export type Model = Kind | "raider";
const KITS: Record<Model, Kit> = { heron: HERON_KIT, swift: SWIFT_KIT, lammer: LAMMER_KIT, shrike: SHRIKE_KIT, fulmar: FULMAR_KIT, kestrel: KESTREL_KIT, raider: RAIDER_KIT };

/** What somebody on foot cannot walk through while it rests on the sand: an oval round hull and folded wings. Half its length, half its
 * width, and how far its middle lies behind the zero point (m). One may come close to every place that can be harmed. */
const FOOTPRINTS: Record<Kind, { long: number; wide: number; back: number }> = {
  heron: { long: 4, wide: 1.62, back: 1 }, swift: { long: 3.6, wide: 1, back: 1 }, lammer: { long: 4.3, wide: 3, back: 3.1 }, shrike: { long: 3.3, wide: 1.6, back: 0.45 }, fulmar: { long: 4.3, wide: 1.36, back: 0.9 }, kestrel: { long: 3.3, wide: 1.1, back: 0.7 },
};
export const footprint = (kind: Kind): { long: number; wide: number; back: number } => FOOTPRINTS[kind];

/** Builds one at once: for the loading screen. */
export function createCraft(kind: Model, options?: CraftOptions): Craft {
  const work = makeCraft(KITS[kind], options);
  for (;;) { const step = work.next(); if (step.done) return step.value; }
}
export const createHeron = (options?: CraftOptions): Craft => createCraft("heron", options);

const picture = (): Promise<void> => new Promise((go) => { if (document.hidden) setTimeout(go, 30); else requestAnimationFrame(() => go()); });
/** Does a piece of work over many pictures, `budget` milliseconds in each. Null when it was called off. */
async function spread<T>(work: Generator<void, T>, budget: number, off: () => boolean): Promise<T | null> {
  for (;;) {
    await picture();
    if (off()) { work.return(undefined as T); return null; }
    const from = performance.now();
    do { const step = work.next(); if (step.done) return step.value; } while (performance.now() - from < budget);
  }
}

export interface Coming {
  /** The finished aircraft, its pictures already on the graphics card; or null when it was called off. */
  readonly ready: Promise<Craft | null>;
  /** For when somebody has swiped on in the meantime. */
  cancel(): void;
}

/**
 * Builds one while another flies: `budget` milliseconds of work in every picture, then one of its four
 * textures at a time goes to the graphics card. Put it into the scene in the same picture in which the old
 * one is taken out, and dispose of the old one only then: so its shaders, which are the same, are kept.
 */
export function bringCraft(kind: Model, renderer: WebGLRenderer, options?: CraftOptions, budget = 4): Coming {
  let off = false;
  const work = async (): Promise<Craft | null> => {
    const craft = await spread(makeCraft(KITS[kind], options), budget, () => off);
    if (!craft) return null;
    for (const t of craft.textures) {
      await picture();
      if (off) { craft.dispose(); return null; }
      renderer.initTexture(t);
    }
    await picture();
    if (off) { craft.dispose(); return null; }
    return craft;
  };
  return { ready: work(), cancel() { off = true; } };
}

/**
 * Gives one that is there already another sail (null: the cloth it was built with), `budget` milliseconds of work in every
 * picture. It keeps the old one until the new one is finished; `ready` says whether it was. Call off what is still being
 * painted before you ask for another, and before you dispose of the aircraft.
 */
export function changeSail(craft: Craft, id: SailId | null, budget = 2): { readonly ready: Promise<boolean>; cancel(): void } {
  let off = false;
  return { ready: spread(craft.sail(id), budget, () => off).then(() => !off), cancel() { off = true; } };
}

/** How long each piece of the work takes (ms), for checks. */
export function timeCraft(kind: Model, options?: CraftOptions): number[] {
  const parts = makeCraft(KITS[kind], options), took: number[] = [];
  for (;;) { const from = performance.now(), step = parts.next(); took.push(performance.now() - from); if (step.done) { step.value.dispose(); return took; } }
}
