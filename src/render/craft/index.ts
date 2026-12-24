// The aircraft one can fly. Only the one that flies costs graphics memory: another is made ready
// beside it a small piece at a time, and takes its place when it is finished.
import type { WebGLRenderer } from "three";
import type { Craft as Kind } from "../../flight/spec";
import { HERON_KIT } from "./heron";
import { LAMMER_KIT } from "./lammer";
import type { Kit } from "./kit";
import { makeCraft, type Craft, type CraftOptions } from "./model";
import { RAIDER_KIT } from "./raider";
import { SHRIKE_KIT } from "./shrike";
import { SWIFT_KIT } from "./swift";

export type { Craft, CraftOptions } from "./model";

/** All there are models of: what one can fly, and what the raiders fly. */
export type Model = Kind | "raider";
const KITS: Record<Model, Kit> = { heron: HERON_KIT, swift: SWIFT_KIT, lammer: LAMMER_KIT, shrike: SHRIKE_KIT, raider: RAIDER_KIT };

/** What somebody on foot cannot walk through while it rests on the sand: an oval round hull and folded wings. Half its length, half its
 * width, and how far its middle lies behind the zero point (m). One may come close to every place that can be harmed. */
const FOOTPRINTS: Record<Kind, { long: number; wide: number; back: number }> = {
  heron: { long: 4, wide: 1.62, back: 1 }, swift: { long: 3.6, wide: 1, back: 1 }, lammer: { long: 4.3, wide: 3, back: 3.1 }, shrike: { long: 3.3, wide: 1.6, back: 0.45 },
};
export const footprint = (kind: Kind): { long: number; wide: number; back: number } => FOOTPRINTS[kind];

/** Builds one at once: for the loading screen. */
export function createCraft(kind: Model, options?: CraftOptions): Craft {
  const work = makeCraft(KITS[kind], options);
  for (;;) { const step = work.next(); if (step.done) return step.value; }
}
export const createHeron = (options?: CraftOptions): Craft => createCraft("heron", options);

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
  const next = (): Promise<void> => new Promise((go) => { if (document.hidden) setTimeout(go, 30); else requestAnimationFrame(() => go()); });
  const work = async (): Promise<Craft | null> => {
    const parts = makeCraft(KITS[kind], options);
    let craft: Craft | null = null;
    while (!craft) {
      await next();
      if (off) return null;
      const from = performance.now();
      do { const step = parts.next(); if (step.done) { craft = step.value; break; } } while (performance.now() - from < budget);
    }
    for (const t of craft.textures) {
      await next();
      if (off) { craft.dispose(); return null; }
      renderer.initTexture(t);
    }
    await next();
    if (off) { craft.dispose(); return null; }
    return craft;
  };
  return { ready: work(), cancel() { off = true; } };
}

/** How long each piece of the work takes (ms), for checks. */
export function timeCraft(kind: Model, options?: CraftOptions): number[] {
  const parts = makeCraft(KITS[kind], options), took: number[] = [];
  for (;;) { const from = performance.now(), step = parts.next(); took.push(performance.now() - from); if (step.done) { step.value.dispose(); return took; } }
}
