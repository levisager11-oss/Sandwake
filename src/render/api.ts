// What the parts of the picture promise each other.
//
// The scene is drawn relative to an origin that moves along with the flight, so that nothing
// trembles however far out you are: scene position = world position - origin. Only x and z are
// shifted, y stays the height above zero.
import type { Color, Object3D, PerspectiveCamera, Scene, Vector3, WebGLRenderer } from "three";
import type { Flight } from "../flight/flight";
import type { Pose } from "../core/types";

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
