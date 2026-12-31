// What one carries alone on a rope, as one sees and hears it: built while one stands in a haven from which it could come along, a little in every picture, and shown as long as it hangs there. Its
// movement comes from run/tow.ts, its look from render/load.ts, as with what friends carry together.
import { Vector3 } from "three";
import type { Course } from "./course";
import type { Heard } from "./hauling";
import type { Craft as Model } from "./render/craft";
import type { LoadModel } from "./render/load";
import type { LandscapeStage } from "./render/stage";
import type { Load } from "./run/load";
import { stands, taken, type Tow } from "./run/tow";
import { T } from "./ui/texts";

/** From here on it is told how one brings it down (m). */
const NEAR = 1000;
export interface Towed { /** Every picture. */ show(body: Model, t: number, dt: number): void }
export function createTowed(o: { stage: LandscapeStage; course: Course; build(what: "bell" | "mast"): LoadModel; wind(x: number, z: number): { x: number; z: number }; hauls(at: { x: number; y: number; z: number }, h: Heard, dt: number): void; /** Says something for some seconds. */ tell(text: string, seconds: number): void }): Towed {
  const { stage, course } = o, spot = new Vector3(); let model: LoadModel | null = null, ready = false, asked = false, shown: Load | null = null, told: Tow | null = null, much = 0;
  /** Three times on a way it is said what to do with it, in a few words: once it hangs there, when the haven is near, and when it stands. */
  function says(q: Tow): void {
    if (q !== told) { told = q; much = 0; } const { run } = course; if (run.end || much > 2) return;
    if (stands(q)) { if (q.load.up) { much = 3; o.tell(T.towStands, 4); } } else if (much < 1 && q.load.up) { much = 1; o.tell(T.towUp, 6); } else if (much < 2 && q.load.up && run.left < NEAR) { much = 2; o.tell(T.towDown, 9); }
  }
  return {
    show(body, t, dt) {
      const kind = course.ropes, load = course.tow?.load ?? null; if (course.tow) says(course.tow);
      if (model && model.kind !== kind) { model.dispose(); model = null; }
      if (kind && !model) { model = o.build(kind); model.group.visible = ready = asked = false; stage.scene.add(model.group); }
      if (!model) return;
      const there = model.build(1.5), mine = model; if (there && !asked) { asked = true; void stage.early(mine.group).then(() => { if (model === mine) ready = true; }); }
      mine.group.visible = ready && !!load; if (load !== shown) { shown = load; mine.clear(); } if (!load) return;
      if (ready) {
        const { origin: at } = stage, cam = stage.camera.position; body.hitch(2, spot); const a = { x: spot.x + at.x, y: spot.y, z: spot.z + at.z }; body.hitch(3, spot);
        mine.show({ load, hooks: [{ id: load.ropes[0].id, ax: a.x, ay: a.y, az: a.z, bx: spot.x + at.x, by: spot.y, bz: spot.z + at.z }], dress: body.textures, eye: { x: cam.x + at.x, y: cam.y, z: cam.z + at.z }, origin: at, wind: o.wind(load.x, load.z), ground: course.world.ground, light: stage.uniforms.uLamp.value as Vector3, t, dt });
      }
      o.hauls(load, taken(course.tow!), dt);
    },
  };
}
