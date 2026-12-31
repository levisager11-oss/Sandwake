// The frightened animal, as one sees it: a calf in a basket behind the pilot that shows how it is (render/craft/pet.ts; how it is stands in run/freight.ts), and whoever waits for it at the haven (run/welcome.ts).
import { Vector3, type IUniform } from "three";
import type { Course } from "./course";
import type { Flight } from "./flight/flight";
import type { Craft } from "./flight/spec";
import { gateOf, tableSolid } from "./inside/table";
import { footprint, type Berth, type Craft as Model } from "./render/craft";
import { createPilots, type Pilots } from "./render/pilot";
import type { LandscapeStage } from "./render/stage";
import { LASTS, UNEASY, type Freight } from "./run/freight";
import type { Hull } from "./run/stranded";
import { inArms, welcomeAt, welcomeStep, type Welcome } from "./run/welcome";
import { T } from "./ui/texts";
import type { Haven } from "./world/havens";

/** From so near one sees them stand there (m), and from so near they wave. */
const THERE = 1400, WAVES = 420;
/** Of mantle and hood: dyes that the sun has had for years. */
const DYE = 0x9a5a3c;

export interface Animal { /** Every picture, once the aircraft is where one sees it. */ show(dt: number): void; readonly now: Welcome | null }
export function createAnimal(o: {
  stage: LandscapeStage; sand: Record<string, IUniform>; course: Course; seen(): Flight; body(): Model; kind(): Craft; /** Somebody flies. */ on(): boolean; wind(x: number, z: number): { x: number; z: number };
  /** Says something for some seconds. */ tell(text: string, seconds: number): void;
}): Animal {
  const { stage, course } = o, berth: Berth = { hip: new Vector3(), eye: new Vector3(), boots: [new Vector3(), new Vector3()], grips: [new Vector3(), new Vector3()], lean: 0 }, head = { x: 0, y: 0, z: 0 };
  let on: Freight | null = null, told = false, mood = 0, asked = false, figures: Pilots | null = null, wears: Model | null = null, met: { c: Welcome; h: Haven } | null = null;
  function hull(f: Flight, body: Model): Hull {
    body.berth?.(berth); berth.hip.applyMatrix4(body.group.matrixWorld);
    return { x: f.x, z: f.z, heading: f.heading, ...footprint(o.kind()), hip: { x: berth.hip.x + stage.origin.x, z: berth.hip.z + stage.origin.z }, vx: f.vx, vz: f.vz, above: f.above, stands: course.run.end === "landed" && f.onSand && f.rest > 0.5 };
  }
  return {
    get now() { return met?.c ?? null; },
    show(dt) {
      const { run, freight, way } = course, f = o.seen(), body = o.body(), q = o.on() && freight?.task.type === "animal" && (!run.end || run.end === "landed" || f.crashed) ? freight : null; if (q !== on) { on = q; told = false; mood = q?.mood ?? 0; if (q) met = null; }
      if (wears && wears !== body) wears.pet?.(null, 0, 0); wears = body;
      // Somebody stands at the haven and waits for it.
      const h = way?.to ?? null, far = h ? Math.hypot(h.x - f.x, h.z - f.z) : Infinity;
      if (q && !asked) { asked = true; const p = createPilots(o.sand, true); void p.ready.then(() => { stage.scene.add(p.group); return stage.early(p.group); }).then(() => { figures = p; }); }
      if (q && h && far < THERE && !met) { const g = gateOf(h); met = { c: welcomeAt({ x: g.x, z: g.z, atX: g.at.x, atZ: g.at.z }, h, { ground: () => h.table.top }), h }; }
      if (met) { const { c, h: at } = met, floor = { ground: () => at.table.top, firm: () => 1 }; if (dt > 0) welcomeStep(c, q ? hull(f, body) : null, f, floor, [tableSolid(at)], Math.min(dt, 0.1)); c.w.steps.length = 0; if (c.mood === "gone" && !q || Math.hypot(at.x - f.x, at.z - f.z) > THERE * 1.2) met = null; }
      const c = met?.c ?? null, much = q ? inArms(c) : 0, hands = c && { x: c.w.x + Math.sin(c.w.yaw) * 0.36, y: c.w.y + 1.1, z: c.w.z - Math.cos(c.w.yaw) * 0.36 };
      // At home it calms down by itself. (Across their arms, its head at their left shoulder.)
      if (q) { mood += ((run.end === "landed" ? 0.12 : q.mood) - mood) * (run.end ? 1 - Math.exp(-0.9 * dt) : 1); if (!told && !run.end && mood > UNEASY) { told = true; o.tell(T.animalFears, 5); } }
      const from = (p: { x: number; y: number; z: number }): { x: number; y: number; z: number } => ({ x: p.x - stage.origin.x, y: p.y, z: p.z - stage.origin.z });
      body.pet?.(q && { mood, warns: q.warns > 0 && !run.end, kicks: q.kicks > 0 && !run.end ? Math.sin(Math.PI * Math.min(1, 1.15 - q.kicks / LASTS)) : 0, side: q.side, sees: c?.mood === "calls" && hands ? from({ ...hands, y: hands.y + 0.4 }) : null, held: much > 0 && hands ? { ...from(hands), yaw: Math.atan2(Math.cos(c!.w.yaw), -Math.sin(c!.w.yaw)), much } : null, gone: c?.mood === "gone" }, f.t, dt, head);
      if (!figures) return;
      const seen = c && c.mood !== "gone" && far < THERE; figures.group.visible = !!seen; if (!seen) return;
      const { w } = c, holds = q && (much > 0 || c.mood === "calls"), waves = c.mood === "waits" && far < WAVES && c.been % 7 < 5, at = much > 0 ? hands! : { x: head.x + stage.origin.x, y: head.y, z: head.z + stage.origin.z };
      figures.show([{ colour: DYE, bare: true, pose: { x: w.x, y: w.y, z: w.z, yaw: w.yaw, pitch: w.pitch, pace: w.pace, gait: w.gait, slide: w.slide, breath: w.breath, wind: o.wind(w.x, w.z), deed: holds ? "mend" : waves ? "wave" : "none", done: holds || waves ? 1 : 0, at: holds ? at : undefined } }], stage.origin, stage.light, stage.camera as never, () => met!.h.table.top, f.t, dt);
    },
  };
}
