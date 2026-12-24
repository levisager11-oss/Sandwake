// What the parts of the picture promise each other.
//
// The scene is drawn relative to an origin that moves along with the flight, so that nothing
// trembles however far out you are: scene position = world position - origin. Only x and z are
// shifted, y stays the height above zero.
import type { Color, Object3D, PerspectiveCamera, Scene, Texture, Vector3, WebGLRenderer } from "three";
import type { Flight } from "../flight/flight";
import type { Pose } from "../core/types";
import type { Rock } from "../world/rocks";
import type { Storm } from "../world/storm";

/** The light at the moment, for everything that is lit by its own shader (dust, trails). */
export interface Light {
  /** Points from the ground to the sun (unit length). */
  dir: Vector3;
  /** Sunlight as it arrives here, linear, already dimmed and coloured by the air. */
  sun: Color;
  /** Light from the open sky, linear. */
  sky: Color;
  /** Light coming back up from the sand, linear. */
  bounce: Color;
  /** Whether sun or moon count at all beside the sky: 1 by day and by moonlight, 0 at the moment in the
   * dusk when one takes over from the other. What hangs on where the light comes from fades with it. */
  direct: number;
}

export interface Stage {
  renderer: WebGLRenderer;
  scene: Scene;
  camera: PerspectiveCamera;
  light: Light;
  /** World position of the scene's zero point. Read it every frame after `begin`. */
  origin: { x: number; z: number };
  /** Hour of the day, 0 to 24. */
  time: number;
  /** The thing that throws its shadow on the sand (the aircraft). */
  caster: Object3D | null;
  /** Moves the origin if needed. Call once a frame, before anything is placed in the scene. */
  begin(eyeX: number, eyeZ: number): void;
  /** Draws one picture. The camera and everything else have been placed. */
  draw(t: number, dt: number): void;
  resize(width: number, height: number): void;
  dispose(): void;
}

export interface AircraftModel {
  /** Nose along -z, y up, zero point at the middle of the shoulders. Metres. */
  group: Object3D;
  /** Where the wingtips are now, in the group's own space (for dust and trails). */
  tips: { left: Vector3; right: Vector3 };
  /** Moves every joint and the skin to the pose. `speed` is the airspeed in m/s. */
  update(pose: Pose, speed: number, t: number, dt: number): void;
  dispose(): void;
}

export type { Flight, Pose };

/**
 * Something that hangs in the air between the eye and the scene and is drawn coarser than the rest:
 * the storm. It is laid over the finished picture, sharp where something stands in front of it.
 */
export interface Veil {
  /** False while there is nothing of it in the picture: then nothing is drawn or read. */
  active: boolean;
  /** Its light (already multiplied) and, in alpha, the share of the scene's light that comes through. */
  readonly texture: Texture;
  /**
   * For each of its pixels, in metres along the view: where it begins and how far on it has mostly
   * closed (both times one minus alpha), where the view ended, and whether that is an edge (0 to 1).
   */
  readonly depth: Texture;
  /**
   * Works it out for this picture. `scene.depth` is the scene's depth buffer in full size. It may
   * find that nothing of it is in the view, and turns `active` off for this picture then.
   */
  render(renderer: WebGLRenderer, scene: { depth: Texture; width: number; height: number }, camera: PerspectiveCamera, frame: number): void;
  /** What flies right before the lens, drawn over the finished picture on the canvas. */
  after?(renderer: WebGLRenderer, camera: PerspectiveCamera): void;
}

/** The storm's wall as one sees it, from the horizon until one is inside it. */
export interface StormModel {
  /** In the scene's space (see Stage.origin). */
  group: Object3D;
  /**
   * `storm` as in world/storm.ts, or null when there is none. `inside`: how deep the aircraft is in
   * it, 0 to 1. `ahead`: metres before the wall. `x`, `z`: where the eye is in the world. `thin`: 1 as it comes, less when it has raged and moves on.
   */
  update(storm: Storm | null, ahead: number, inside: number, x: number, y: number, z: number, origin: { x: number; z: number }, t: number, dt: number, thin?: number, indoors?: number): void;
  dispose(): void;
}

/** The rock islands, wrecks and landing tables around the aircraft. */
export interface RocksModel {
  /** In the scene's space (see Stage.origin). */
  group: Object3D;
  /**
   * Shows what stands around a place in the world, and lets go of what is far behind. `tables` are
   * the landing places of this flight. Called every frame; new islands are built a piece at a time.
   */
  update(x: number, z: number, origin: { x: number; z: number }, tables: readonly Rock[], t: number, dt: number): void;
  dispose(): void;
}
