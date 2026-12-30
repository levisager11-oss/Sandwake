// The cabins of the aircraft one can fly. One at a time is kept, and made ready a small piece in each picture.
import type { WebGLRenderer } from "three";
import type { Craft } from "../../flight/spec";
import { lettersReady } from "./faces";
import { FULMAR_CABIN } from "./fulmar";
import { HERON_CABIN } from "./heron";
import { KESTREL_CABIN } from "./kestrel";
import { makeCabin, type Cabin, type CabinPlan } from "./kit";
import { LAMMER_CABIN } from "./lammer";
import { SHRIKE_CABIN } from "./shrike";
import { SWIFT_CABIN } from "./swift";

export type { Cabin, Readings } from "./kit";

export const CABINS: Partial<Record<Craft, CabinPlan>> = { heron: HERON_CABIN, swift: SWIFT_CABIN, lammer: LAMMER_CABIN, shrike: SHRIKE_CABIN, fulmar: FULMAR_CABIN, kestrel: KESTREL_CABIN };

export interface ComingCabin { readonly ready: Promise<Cabin | null>; cancel(): void }

/** `budget`: milliseconds of work in a picture; after that one of its pictures at a time goes to the graphics card. */
export function bringCabin(plan: CabinPlan, renderer: WebGLRenderer, budget = 4): ComingCabin {
  let off = false;
  const next = (): Promise<void> => new Promise((go) => { if (document.hidden) setTimeout(go, 30); else requestAnimationFrame(() => go()); });
  const work = async (): Promise<Cabin | null> => {
    await lettersReady();
    const parts = makeCabin(plan);
    let cabin: Cabin | null = null;
    while (!cabin) {
      await next();
      if (off) return null;
      const from = performance.now();
      do { const step = parts.next(); if (step.done) { cabin = step.value; break; } } while (performance.now() - from < budget);
    }
    for (const t of cabin.textures) { await next(); if (off) { cabin.dispose(); return null; } renderer.initTexture(t); }
    await next();
    if (off) { cabin.dispose(); return null; }
    return cabin;
  };
  return { ready: work(), cancel() { off = true; } };
}
