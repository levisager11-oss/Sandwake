// The storm as one sees it: a cloud of sand from horizon to horizon, real from ten kilometres away
// until it has swallowed the eye, and what it does to the light on the land.
import { cloudUniforms } from "../clouds";
import { Group, Vector3, Vector4, type IUniform } from "three";
import { before, lead, type Storm } from "../../world/storm";
import type { StormModel } from "../api";
import type { LandscapeStage } from "../stage";
import { skyLeft, sunLeft } from "./air.glsl";
import { createFront, FAR, outward, top } from "./front";
import { lightning, type Flash } from "./lightning";
import { createRace } from "./race";
import { createVeil, type Clouding, type CloudVeil } from "./veil";
import { createVolume } from "./volume";

export { STORM_AIR_GLSL } from "./air.glsl";

/**
 * The storm's own values for shaders that want to stand in its shadow (see STORM_AIR_GLSL). One set
 * for all, so that the stage can take them before the storm is made.
 */
export const stormUniforms = {
  uStorm: { value: new Vector4(0, -1, 1e6, 0) }, uStormSlope: { value: new Vector4(0, 0, -1, 0) }, uStormGlow: { value: new Vector4() }, uStormThin: { value: 1 }, uStormSky: { value: 1 },
  ...cloudUniforms,
};

export type Storming = StormModel & {
  /** Hangs before the scene: give it to the stage (`stage.veil`). */
  readonly veil: CloudVeil;
  /** Coarser or finer, at once and without a hitch: nothing has to be made anew. */
  setLevel(level: 0 | 1 | 2 | 3): void;
  /** Share of the sky's light the storm takes at the eye's place: 0 none, about 0.7 inside. */
  readonly gloom: number;
  /** Share of the sun's (or the moon's) light that is left there: 1 all of it, 0 in the wall's shadow. */
  readonly sun: number;
  /** How bright the lightning is right now, 0 to 1: thunder follows it. */
  readonly flash: number;
};

const smooth = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export function createStorm(uniforms: LandscapeStage["uniforms"], { level = 1 }: { level?: 0 | 1 | 2 | 3 } = {}): Storming {
  const front = createFront(), volume = createVolume(), flashAt = new Vector4();
  const own: Record<string, IUniform> = { uFront: { value: front.texture }, uFrontAt: { value: 0 }, uClose: { value: 0 }, uNearly: { value: 0 }, uRacing: { value: 0 }, uShaded: { value: 0 }, uFlash: { value: flashAt }, uStormThin: stormUniforms.uStormThin, uStill: { value: 0 } };
  const veil = createVeil(uniforms, own, volume, level), race = createRace(uniforms, level), group = new Group();
  veil.after = race.draw;
  const heading = { x: 0, z: -1 }, flash: Flash = { strong: 0, aside: 0, high: 0 };
  const now: Clouding = { across: 0, y: 0, lead: 0, ahead: 0, heading, gone: 0, x: 0, z: 0, ex: 0, ez: 0, t: 0, most: 0, within: front.within };
  let gloom = 0, sun = 1;

  return {
    group, veil,
    get gloom() { return gloom; }, get sun() { return sun; }, get flash() { return stormUniforms.uStorm.value.w > 0 ? flash.strong : 0; },
    update(storm: Storm | null, _ahead, _inside, x, y, z, origin, t, dt, thin = 1, indoors = 0) {
      const air = stormUniforms.uStorm.value;
      veil.active = false;
      if (!storm) { air.w = 0; stormUniforms.uStormGlow.value.w = 0; stormUniforms.uStormSky.value = 1; gloom = 0; sun = 1; return; }
      stormUniforms.uStormThin.value = thin; own.uStill.value = 26 * indoors;
      heading.x = Math.sin(storm.heading); heading.z = -Math.cos(storm.heading);
      // All that follows is about the eye, which hangs a little behind the aircraft.
      const near = before(storm, x, y, z, t), e = 110;
      front.update(storm, x, z, t);
      const high = top(front.across, t);
      air.set(heading.x, heading.z, near, high);
      // Nobody sees the sky from deep within. It goes dark behind the dust, or every outline before it would glitter with it.
      stormUniforms.uStormSky.value = 1 - 0.96 * smooth(-70, -150, near) * smooth(0.55, 0.95, thin);
      // (In the dusk, when neither sun nor moon shines, there is no shadow either.)
      const direct = (uniforms.uDirect?.value as number | undefined) ?? 1;
      // Over a good way to both sides: a small bulge right here says little about the next hundred metres.
      stormUniforms.uStormSlope.value.set(
        (before(storm, x + e, y, z, t) - before(storm, x - e, y, z, t)) / (2 * e), (before(storm, x, y + e, z, t) - near) / e * 0.6,
        (before(storm, x, y, z + e, t) - before(storm, x, y, z - e, t)) / (2 * e),
        // By moonlight one has to see where one flies, even in the shadow of the wall.
        1 + (0.02 + 0.33 * (uniforms.uNight.value as number) - 1) * direct);

      // Lightning: a little behind the front, somewhere in the part of it one can see.
      lightning(t, flash);
      const night = uniforms.uNight.value as number, off = flash.aside * Math.min(2600, 260 + Math.abs(near) * 0.8), cx = -heading.z, cz = heading.x;
      const fx = x + cx * off, fz = z + cz * off, fy = 90 + 900 * flash.high, from = before(storm, fx, fy, fz, t), into = near > 40 ? from - outward(front.across + off, fy, 80, t) + 25 : -120 + 240 * flash.high;
      const own_ = lead(storm, x, z);
      flashAt.set(off, fy, own_ - into, flash.strong * (0.95 + 0.75 * night));
      stormUniforms.uStormGlow.value.set(fx - heading.x * into - origin.x, fy, fz - heading.z * into - origin.z, flash.strong * (0.12 + 0.46 * night));

      own.uFrontAt.value = front.at; own.uClose.value = smooth(1300, 60, near); own.uNearly.value = 0.16 * smooth(190, 0, near); own.uRacing.value = smooth(10, -70, near);
      now.across = front.across; now.y = y; now.lead = own_; now.ahead = near; now.gone = storm.x * heading.x + storm.z * heading.z;
      now.x = origin.x; now.z = origin.z; now.ex = x; now.ez = z; now.t = t; now.most = front.most;
      veil.place(now);
      veil.active = near < FAR;
      race.update(heading, x, y, z, t, dt, smooth(-10, -80, near) * thin * (1 - indoors));

      const lamp = uniforms.uLamp.value as Vector3;
      const facing = -(lamp.x * heading.x + lamp.z * heading.z);
      own.uShaded.value = 0.92 * direct * (1 - sunLeft(Math.max(near * 0.4, 0), y, high, facing, lamp.y));
      gloom = (1 - skyLeft(near)) * thin; sun = Math.max(stormUniforms.uStormSlope.value.w, 1 - thin, sunLeft(near, y, high, facing, lamp.y));
    },
    setLevel(l) { veil.setLevel(l); race.setLevel(l); },
    dispose() { veil.dispose(); race.dispose(); volume.dispose(); front.texture.dispose(); },
  };
}
