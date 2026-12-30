// What the parts of Sandwake share. Metres, seconds, radians. y is up.
//
// Directions follow Three.js: with heading 0 and level wings an aircraft looks along -z and its
// right wing points along +x. Heading grows to the right, pitch with the nose up, roll with the
// right wing down. As a Three.js rotation (order "YXZ") that is (pitch, -heading, -roll).

export interface Vec3 { x: number; y: number; z: number }

/** What the pilot asks for. x: right is +1. y: nose up is +1. beat and fold: 0 to 1. */
export interface Controls { x: number; y: number; beat: number; fold: number; /** Where somebody else holds the stick (the hand that flies where one points): how much the pilot means to hold the nose up, 0 to 1. */ pulls?: number; /** And how that hand turns one that stands still in the air on the spot, -1 to 1, without leaning. (It counts only together with `pulls`.) */ spins?: number }
/** A direction in the world one points at. */
export interface Aimed { yaw: number; pitch: number }

/** The world as the flight model knows it. */
export interface World {
  /** Height of the sand (m). */
  ground(x: number, z: number): number;
  /** How fast the ground itself rises there (m/s): a wave goes through it. */
  lifts?(x: number, z: number): number;
  /** The moving air (m/s) at a place and time, written into `out`. */
  wind(x: number, y: number, z: number, t: number, out: Vec3): Vec3;
}

/** Joint angles of one wing. Both wings use the same signs: the model mirrors the left one. */
export interface WingSide {
  /** The arm at the shoulder: up is positive. */
  flap: number;
  /** The arm at the shoulder: back is positive. */
  sweep: number;
  /** The whole wing turned about its length: leading edge up is positive. */
  twist: number;
  /** Elbow and wrist: 0 is stretched out, 1 is folded along the body. The skin follows. */
  fold: number;
  /** The hand against the arm: tips up is positive (load bends them up, the upstroke lets them droop). */
  hand: number;
  /** How full the skin stands: 1 is pressed up hard by the air, 0 hangs flat, -1 is pressed down. */
  billow: number;
}

/** The whole aircraft's moving parts for one picture. */
export interface Pose {
  left: WingSide;
  right: WingSide;
  /** Tail fan: 0 closed, 1 spread wide. */
  tailSpread: number;
  /** Tail: trailing edge up is positive. */
  tailPitch: number;
  /** Tail turned about its length: right side down is positive. */
  tailRoll: number;
  /** Legs: 0 tucked away, 1 out for the sand. */
  legs: number;
  /** Where in a wingbeat (0 to 1; the wings press down from 0 to 0.5 and lift from 0.5 to 1). */
  phase: number;
  /** How hard the wings beat, 0 to 1. */
  power: number;
  /** Shivering of skin and ribs, 0 to 1 (speed, strain, a stall). */
  shiver: number;
  /** How strained the wings are, 0 to 1. */
  strain: number;
  /** Where the head looks, measured from the body: right, up, and right side down are positive. */
  headYaw: number; headPitch: number; headRoll: number;
  /** How much of the weight stands on the legs, 0 to 1. */
  stand: number;
  /** How far the wings have gone over into the small quick beats with which it stands still in the air, 0 to 1. */
  hang?: number;
}
