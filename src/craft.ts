// The seam between the flight and what one sees of it: where the models of the aircraft are kept. Only what
// can be seen costs memory: beside the one that is flown the others are there on the title and after a journey.
import { type Color, type Material, type Mesh, type Scene, type WebGLRenderer } from "three";
import { bringCraft, changeSail, createCraft, type Coming, type Craft as Model, type SailId } from "./render/craft";
import { CRAFTS, type Craft } from "./flight/spec";

export interface CraftModel extends Model {
  /** Only a dark shape of it, for one that has not been earned yet. */
  shade(dark: boolean): void;
}

type Coloured = Material & { color?: Color; envMapIntensity?: number };
/** Works with any model whose materials have a colour: that is multiplied, so no other shader is needed. */
function shaded(model: Model): CraftModel {
  const kept = new Map<Coloured, { color: Color; env: number }>();
  model.group.traverse((o) => { for (const m of [(o as Mesh).material ?? []].flat() as Coloured[]) if (m.color) kept.set(m, { color: m.color.clone(), env: m.envMapIntensity ?? 1 }); });
  return Object.assign(model, {
    shade(dark: boolean): void { for (const [m, { color, env }] of kept) { m.color!.copy(color).multiplyScalar(dark ? 0.005 : 1); if (m.envMapIntensity !== undefined) m.envMapIntensity = dark ? 0.12 * env : env; } },
  });
}

export interface Hangar {
  get(kind: Craft): CraftModel | null;
  /** Builds one at once: for the loading screen. */
  build(kind: Craft): CraftModel;
  /** Fetches those that are missing while the game goes on, a few milliseconds a picture; `first` before all others. */
  fill(first?: Craft): void;
  /** Fetches this one, and none after it. True once it is there. */
  fetch(kind: Craft): boolean;
  /** One is being made ready just now. */
  readonly busy: boolean;
  /** What `worn` says has changed: the one that is there is given its new sail, a little in every picture. `soon`: somebody has just touched it and looks: half a second instead of two. */
  rig(kind: Craft, soon?: boolean): void;
  /** Lets go of all but these. */
  keep(...models: CraftModel[]): void;
  setLevel(level: number): void;
  /** How long each took to build (ms), for looking inside. */
  readonly took: Record<Craft, number>;
}

/** So long may be painted in one picture while somebody waits for it (ms). */
const SOON = 10;
/** `worn`: the sail each of them wears, or null for the cloth it was built with. */
export function createHangar(scene: Scene, renderer: WebGLRenderer, level: number, worn: (kind: Craft) => SailId | null = () => null): Hangar {
  const here = new Map<Craft, CraftModel>(), wears = new Map<Craft, SailId | null>();
  /** A sail that is still being painted. */
  let painting: { kind: Craft; work: { cancel(): void } } | null = null;
  const lay = (kind?: Craft): void => { if (painting && (!kind || painting.kind === kind)) { painting.work.cancel(); painting = null; } };
  let coming: { kind: Craft; work: Coming } | null = null;
  const place = (kind: Craft, model: Model, sail: SailId | null): CraftModel => {
    wears.set(kind, sail);
    const m = shaded(model);
    m.group.rotation.order = "YXZ"; m.group.visible = false;
    m.setLevel(level);
    here.set(kind, m); scene.add(m.group);
    if (sail !== worn(kind)) hangar.rig(kind); // (another one was chosen while it was being built)
    return m;
  };
  /** Those whose sail had to wait because another one's was wanted at once. */
  const owing = new Set<Craft>();
  const stop = (): void => { coming?.work.cancel(); coming = null; };
  const next = (): void => { for (const k of owing) { owing.delete(k); hangar.rig(k); return; } };
  const hangar: Hangar = {
    get: (kind) => here.get(kind) ?? null, get busy() { return coming !== null; },
    build(kind) { if (coming?.kind === kind) stop(); const from = performance.now(), sail = worn(kind), m = here.get(kind) ?? place(kind, createCraft(kind, { level, sail }), sail); hangar.took[kind] = Math.round(performance.now() - from); return m; },
    took: { swift: 0, heron: 0, lammer: 0, shrike: 0, fulmar: 0, kestrel: 0 },
    fill(first) {
      const kind = first && !here.has(first) ? first : CRAFTS.find((c) => !here.has(c));
      if (!kind || coming?.kind === kind || coming && !first) return;
      stop();
      const sail = worn(kind), mine = coming = { kind, work: bringCraft(kind, renderer, { level, sail }) };
      void mine.work.ready.then((model) => { if (!model) return; if (coming !== mine) { model.dispose(); return; } coming = null; place(kind, model, sail); hangar.fill(); });
    },
    fetch(kind) {
      if (here.has(kind)) return true;
      if (coming?.kind === kind) return false;
      stop();
      const sail = worn(kind), mine = coming = { kind, work: bringCraft(kind, renderer, { level, sail }) };
      void mine.work.ready.then((model) => { if (!model) return; if (coming !== mine) { model.dispose(); return; } coming = null; place(kind, model, sail); });
      return false;
    },
    rig(kind, soon) {
      const m = here.get(kind), sail = worn(kind);
      owing.delete(kind);
      if (!m) return;
      if (painting && painting.kind !== kind) owing.add(painting.kind);
      lay();
      if (wears.get(kind) === sail) { next(); return; }
      const work = changeSail(m, sail, soon ? SOON : undefined), mine = painting = { kind, work };
      void work.ready.then((done) => { if (done) wears.set(kind, sail); if (painting === mine) { painting = null; next(); } });
    },
    keep(...models) {
      stop();
      for (const [kind, m] of here) if (!models.includes(m)) { lay(kind); owing.delete(kind); here.delete(kind); scene.remove(m.group); m.dispose(); }
    },
    setLevel(l) { level = l; for (const m of here.values()) m.setLevel(l); },
  };
  return hangar;
}
