// The storm as one sees it: a wall of boiling sand from horizon to horizon, what its foot throws
// up, and the murk inside. Four draw calls at most, all lit by the stage's own light.
import { DoubleSide, FrontSide, Group, Vector3, Vector4, type IUniform } from "three";
import { before, type Storm } from "../../world/storm";
import type { StormModel } from "../api";
import type { LandscapeStage } from "../stage";
import { billows, billowTexture, LEAN } from "./billows";
import { skyLeft, sunLeft } from "./air.glsl";
import { createFoot } from "./foot";
import { createFront, PERIOD, PERIOD_UP, TILES, top } from "./front";
import { createInside, DEEP } from "./inside";
import { lightning, type Flash } from "./lightning";
import { BEHIND, createWall, GONE } from "./wall";

export { STORM_AIR_GLSL } from "./air.glsl";

/** What the levels mean: columns and rows of the wall, clouds at its foot (near and far), racing sheets. */
const LEVELS = [
  { columns: 130, rows: 52, near: 60, far: 40, sheets: 36 },
  { columns: 181, rows: 68, near: 90, far: 60, sheets: 64 },
  { columns: 217, rows: 80, near: 100, far: 70, sheets: 80 },
  { columns: 217, rows: 80, near: 110, far: 80, sheets: 90 },
] as const;
/** Nearer than this (m) the murk of the inside is drawn too. */
const CLOSE = 300;
/** How fast the billows roll down the front (m/s), and how long each layer's domes take to turn over once (s). */
const ROLL = 7.5, BOIL = [300, 105, 40, 15] as const;

/**
 * The storm's own values for shaders that want to stand in its shadow and its murk (see
 * STORM_AIR_GLSL). One set for all, so that the stage can take them before the storm is made.
 */
export const stormUniforms = {
  uStorm: { value: new Vector4(0, -1, 1e6, 0) }, uStormSlope: { value: new Vector4(0, 0, -1, 0) }, uStormGlow: { value: new Vector4() },
};

export type Storming = StormModel & {
  /** Share of the sky's light the storm takes at the eye's place: 0 none, about 0.7 inside. */
  readonly gloom: number;
  /** Share of the sun's (or the moon's) light that is left there: 1 all of it, 0 in the wall's shadow. */
  readonly sun: number;
  readonly numbers: { triangles: number; calls: number; build: number };
};

export function createStorm(uniforms: LandscapeStage["uniforms"], { level = 1 }: { level?: 0 | 1 | 2 | 3 } = {}): Storming {
  const began = performance.now(), size = LEVELS[level], shape = billows(), texture = billowTexture(shape), front = createFront(size.columns);
  const eye = new Vector3(), foot3 = new Vector3(), way = new Vector4(), shift = TILES.map(() => new Vector3()), clock = { value: 0 };
  const own: Record<string, IUniform> = {
    ...uniforms, ...stormUniforms,
    uBillow: { value: texture }, uMean: { value: shape.mean }, uShift: { value: shift }, uFront: { value: front.texture },
    uEye: { value: eye }, uFoot: { value: foot3 }, uWay: { value: way }, uTime: clock,
  };
  const wall = createWall(own, size.columns, size.rows, level), foot = createFoot(own, size.near, size.far), inside = createInside(own, size.sheets);
  const group = new Group(), heading = { x: 0, z: -1 }, flash: Flash = { strong: 0, aside: 0, high: 0 };
  group.add(wall.mesh, foot.mesh, inside.shells, inside.sheets);
  group.visible = false;
  const cut = (v: number, period: number): number => ((v % period) + period) % period;
  const numbers = { triangles: 0, calls: 0, build: performance.now() - began };
  let gloom = 0, sun = 1;

  return {
    group, numbers,
    get gloom() { return gloom; }, get sun() { return sun; },
    update(storm: Storm | null, ahead, deep, x, y, z, origin, t) {
      group.visible = storm !== null;
      const air = stormUniforms.uStorm.value;
      if (!storm) { air.w = 0; gloom = 0; sun = 1; return; }
      heading.x = Math.sin(storm.heading); heading.z = -Math.cos(storm.heading);
      // All that follows is about the eye, which hangs a little behind the aircraft.
      const near = before(storm, x, y, z, t), e = 110;
      front.update(storm, x, z, near, t);
      eye.set(x - origin.x, y, z - origin.z);
      const high = top(front.across, t);
      air.set(heading.x, heading.z, near, high);
      // Over a good way to both sides: a small bulge right here says little about the next hundred metres.
      stormUniforms.uStormSlope.value.set(
        (before(storm, x + e, y, z, t) - before(storm, x - e, y, z, t)) / (2 * e), (before(storm, x, y + e, z, t) - near) / e * 0.6,
        (before(storm, x, y, z + e, t) - before(storm, x, y, z - e, t)) / (2 * e),
        // By moonlight one has to see where one flies, even in the shadow of the wall.
        0.02 + 0.33 * (uniforms.uNight.value as number));

      const cx = -heading.z, cz = heading.x;
      foot3.set(storm.x + cx * front.across - origin.x, 0, storm.z + cz * front.across - origin.z);
      way.set(heading.x, heading.z, front.step, 1 / (front.near * front.near));
      const a0 = cut(front.across, PERIOD), roll = cut(ROLL * t, PERIOD_UP);
      for (let i = 0; i < TILES.length; i++) {
        const u = a0 / TILES[i], v = roll / TILES[i];
        shift[i].set(cut(u, 1) + i * 0.29, cut(v, 1) + i * 0.53, cut(u * LEAN[0] + v * LEAN[1], 1) + cut(t / BOIL[i], 1) + i * 0.37);
      }
      clock.value = t % 6000;

      lightning(t, flash);
      const wide = Math.min(2600, 500 + Math.abs(near) * 0.8), off = flash.aside * wide, night = uniforms.uNight.value as number;
      const s = near > 0 ? near : 60;
      stormUniforms.uStormGlow.value.set(eye.x - heading.x * (s + 60) + cx * off, 1100 * flash.high, eye.z - heading.z * (s + 60) + cz * off, flash.strong * (0.12 + 0.46 * night));

      // From afar the wall is drawn right after sky and sand, and all that floats in the air lies before
      // it. Close by the murk behind its fading front has to be there first, or it would have a hole.
      const close = near < CLOSE;
      wall.mesh.renderOrder = close ? 4.2 : 1.2; wall.mesh.material.side = near < BEHIND ? DoubleSide : FrontSide; foot.mesh.renderOrder = close ? 4.4 : 3.5;
      wall.mesh.visible = near > GONE;
      foot.mesh.visible = near > GONE;

      foot.update(storm, x, z, front.across, origin, t);
      inside.update(heading, close, near, x, y, z, t);
      const lamp = uniforms.uLamp.value as Vector3;
      gloom = 1 - skyLeft(near); sun = Math.max(stormUniforms.uStormSlope.value.w, sunLeft(near, y, high, -(lamp.x * heading.x + lamp.z * heading.z), lamp.y));
      numbers.triangles = (wall.mesh.visible ? (size.columns - 1) * size.rows * 2 : 0) + (size.near + size.far) * 2 + (inside.shells.visible ? near < DEEP ? 1920 : 2880 : 0) + (inside.sheets.visible ? size.sheets * 2 : 0);
      numbers.calls = Number(foot.mesh.visible) + Number(wall.mesh.visible) + Number(inside.shells.visible) + Number(inside.sheets.visible);
    },
    dispose() { wall.dispose(); foot.dispose(); inside.dispose(); texture.dispose(); front.texture.dispose(); },
  };
}
