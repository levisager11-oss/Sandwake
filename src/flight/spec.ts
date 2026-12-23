// What makes one aircraft fly differently from another. All forces are per kilogram (m/s²).

export interface Spec {
  name: string;
  /** Height of the shoulders above the sand when it stands (m). */
  stand: number;
  span: number;
  /** The slowest it can fly level with spread wings (m/s). */
  stall: number;
  /** The most the wings can pull, in times its own weight. */
  maxLoad: number;
  /** Drag of the body and wings: grows with the square and the cube of the speed. */
  drag: number; dragFast: number;
  /** Drag that comes with lift: slow flight and tight turns cost speed. */
  dragLift: number;
  /** How much wing is left when it is folded, and how much of the drag. */
  foldLift: number; foldDrag: number;
  /** Beating: work per second, the most push at low speed, and lift when hardly moving. */
  power: number; push: number; hover: number;
  /** Wingbeats a second, starting and in full swing. */
  rate: number; rateFull: number;
  /** Lean at full stick, and nose up and down at full stick (radians). */
  maxBank: number; maxUp: number; maxDown: number;
  /** How quickly it rolls and pitches (1/s): lower is heavier. */
  rollQuick: number; pitchQuick: number;
  /** How tightly it turns when it leans. */
  turn: number;
  /** Seconds until the flight path has followed the nose. */
  follow: number;
  /** Strain a second at full beating, and cooling a second in a glide and folded. */
  strainBeat: number; coolGlide: number; coolFold: number;
  /** How fast the wings tire, for everything that strains them. */
  tire: number;
  /** Load (times weight) from which a pull strains the wings. */
  strainLoad: number;
  /** Hardest touch it survives (m/s into the sand). */
  crash: number;
}

export const GRAVITY = 11;

/** The balanced courier: heavy, with strong wings, the way the owner tuned it by flying (23 December 2026). */
export const HERON: Spec = {
  name: "Heron",
  stand: 2.9,
  span: 15,
  stall: 17,
  maxLoad: 6,
  drag: 1.6e-4, dragFast: 3.6e-6,
  dragLift: 2.5,
  foldLift: 0.35, foldDrag: 0.55,
  power: 214.5, push: 8, hover: 1.7103,
  rate: 1.9, rateFull: 2.5,
  maxBank: 1.2214, maxUp: 0.85, maxDown: 1.0,
  rollQuick: 3.2143, pitchQuick: 2.5714,
  follow: 0.42597,
  turn: 0.99,
  strainBeat: 0.07, coolGlide: 0.1, coolFold: 0.16,
  tire: 0.95,
  strainLoad: 3.2,
  crash: 11,
};

/** What the tuning sheet changes: factors around 1. */
export interface Tuning { weight: number; power: number; turning: number; strain: number; assist: number }
export const NEUTRAL: Tuning = { weight: 1, power: 1, turning: 1, strain: 1, assist: 1 };
