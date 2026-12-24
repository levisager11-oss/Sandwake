// The seam between the flight and what one sees of it: where the models of the aircraft are kept. Only what
// can be seen costs memory: beside the one that is flown the others are there on the title and after a journey.
import { type Color, type Material, type Mesh, type Scene, type WebGLRenderer } from "three";
import { bringCraft, createCraft, type Coming, type Craft as Model } from "./render/craft";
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
  /** One is being made ready just now. */
  readonly busy: boolean;
  /** Lets go of all but these. */
  keep(...models: CraftModel[]): void;
  setLevel(level: number): void;
  /** How long each took to build (ms), for looking inside. */
  readonly took: Record<Craft, number>;
}

export function createHangar(scene: Scene, renderer: WebGLRenderer, level: number): Hangar {
  const here = new Map<Craft, CraftModel>();
  let coming: { kind: Craft; work: Coming } | null = null;
  const place = (kind: Craft, model: Model): CraftModel => {
    const m = shaded(model);
    m.group.rotation.order = "YXZ"; m.group.visible = false;
    m.setLevel(level);
    here.set(kind, m); scene.add(m.group);
    return m;
  };
  const stop = (): void => { coming?.work.cancel(); coming = null; };
  const hangar: Hangar = {
    get: (kind) => here.get(kind) ?? null, get busy() { return coming !== null; },
    build(kind) { if (coming?.kind === kind) stop(); const from = performance.now(), m = here.get(kind) ?? place(kind, createCraft(kind, { level })); hangar.took[kind] = Math.round(performance.now() - from); return m; },
    took: { swift: 0, heron: 0, lammer: 0, shrike: 0 },
    fill(first) {
      const kind = first && !here.has(first) ? first : CRAFTS.find((c) => !here.has(c));
      if (!kind || coming?.kind === kind || coming && !first) return;
      stop();
      const mine = coming = { kind, work: bringCraft(kind, renderer, { level }) };
      void mine.work.ready.then((model) => { if (!model) return; if (coming !== mine) { model.dispose(); return; } coming = null; place(kind, model); hangar.fill(); });
    },
    keep(...models) {
      stop();
      for (const [kind, m] of here) if (!models.includes(m)) { here.delete(kind); scene.remove(m.group); m.dispose(); }
    },
    setLevel(l) { level = l; for (const m of here.values()) m.setLevel(l); },
  };
  return hangar;
}
