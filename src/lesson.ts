// A lesson of the flying school as one sees it: the old courier in its much-mended Heron ahead, one line of words, and one is
// put behind it again whenever something went wrong.
import type { Object3D, Scene, WebGLRenderer } from "three";
import type { Pose, World } from "./core/types";
import type { CraftModel } from "./craft";
import type { Flight } from "./flight/flight";
import { newPose, poseWings } from "./flight/wings";
import { put } from "./formation";
import type { Light } from "./render/api";
import { bringCraft, type Craft } from "./render/craft";
import { createTrails } from "./render/trails";
import type { Run } from "./run/run";
import { LESSONS, newSchool, rejoin, schoolStep, type LessonId, type School, type Word } from "./run/school";
import { T } from "./ui/texts";

const said = (w: Word, source: string): string => ({
  steer: source === "touch" ? T.saySteerTouch : source === "mouse" ? T.saySteerMouse : T.saySteerKeys, beat: T.sayBeat, glide: T.sayGlide, lean: T.sayLean, rock: T.sayRock,
  fold: source === "touch" ? T.sayFoldTouch : T.sayFold, open: T.sayOpen, dust: T.sayDust, circle: T.sayCircle, slow: T.saySlow, table: T.sayTable, round: T.sayRound, edge: T.sayEdge, down: T.sayDown, ropes: T.sayRopes, stay: T.sayStay,
})[w];
export const nameOf = (id: LessonId): string => T[`${id}Name`];
export const textOf = (id: LessonId): string => T[`${id}Text`];

export interface Teaching {
  /** The lesson that is flown now, or null. */
  readonly now: School | null;
  begin(id: LessonId, ground: (x: number, z: number) => number, t: number): void;
  end(): void;
  /** One has fallen, or is lost: the teacher comes. */
  fetch(f: Flight): void;
  /** True in the step in which the lesson is over. */
  step(f: Flight, run: Run, world: World, ropes: number, dt: number): boolean;
  /** A picture: the teacher in it. `mix` finds the moment between two steps. */
  show(mix: (seen: Flight, last: Flight, f: Flight) => void, origin: { x: number; z: number }, dim: { sun: number; sky: number }, dt: number): void;
  /** What is said now, and how much of it is done (null: nothing to do). */
  line(source: string): string;
  readonly got: number | null;
  /** Gets the teacher's aircraft ready, a little in each picture. */
  prepare(): void;
  /** The school is over: the teacher's aircraft is given back. */
  release(): void;
  readonly model: Craft | null;
}

/** `over`: where threads in the air are drawn. */
export function createTeaching(o: { scene: Scene; over: Object3D; light: Light; renderer: WebGLRenderer; level(): number }): Teaching {
  // It draws a thin thread behind it: against rock and dunes one would lose it out of sight.
  const thread = createTrails(o.light, 1.7); o.over.add(thread.mesh); thread.mesh.visible = false;
  let now: School | null = null, model: Craft | null = null, coming = false, seen: Flight | null = null, pose: Pose = newPose();
  let wanted = false;
  const prepare = (): void => {
    wanted = true;
    if (model || coming) return;
    coming = true;
    void bringCraft("heron", o.renderer, { level: o.level() as 0 }).ready.then((m) => {
      coming = false;
      if (!m) return;
      if (!wanted) { m.dispose(); return; }
      model = m; m.group.rotation.order = "YXZ"; m.group.visible = false; m.setLevel(o.level() as 0); o.scene.add(m.group);
      // Long mended, every place of it.
      m.sores.forEach((_, k) => m.harm(k, 0));
    });
  };
  return {
    get now() { return now; }, get model() { return model; }, prepare,
    release() { wanted = false; if (!model) return; o.scene.remove(model.group); model.dispose(); model = null; },
    begin(id, ground, t) { prepare(); thread.clear(); now = newSchool(id, ground, t); seen = { ...now.t }; pose = newPose(); },
    end() { now = null; thread.mesh.visible = false; if (model) model.group.visible = false; },
    fetch(f) { if (now) { rejoin(now, f); thread.clear(); } },
    step(f, run, world, ropes, dt) { return !!now && schoolStep(now, f, run, world, ropes, dt); },
    show(mix, origin, dim, dt) {
      if (!model) return;
      model.group.visible = !!now;
      if (!now || !seen) return;
      mix(seen, now.last, now.t);
      if (dt > 0) poseWings(seen, now.hands, pose, dt);
      put(model as CraftModel, seen, pose, origin, dt);
      model.group.updateMatrixWorld();
      if (dt > 0) thread.update(seen, model.tips, model.group, origin, dim, seen.t);
    },
    line(source) { return !now ? "" : now.done > 0 ? now.done < 1.2 ? "" : now.id === LESSONS[LESSONS.length - 1] ? T.lastLesson : T.nextLesson : said(now.word, source); },
    get got() { return now && !now.done ? now.got : null; },
  };
}
