// What makes one aircraft fly differently from another. All forces are per kilogram (m/s²).

export interface Spec {
  name: string;
  /** Height of the shoulders above the sand when it stands (m). */
  stand: number;
  span: number;
  /** How large its body is, 1 is the Heron's, where the wings are longer than it lets one expect. */
  body?: number;
  /** Close above the sand it leans no farther than its wingtips have room: long wings on short legs. */
  skims?: boolean;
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

  // What the Heron does not have to say about itself: for it these are as they always were.
  /** Speeds between which the nose rests with hands off (m/s), and where it then points (radians). */
  calmFrom: number; calmTo: number; calmNose: number;
  /** How quickly the wings open, close and take up a beat; how steeply it throws itself down folded. */
  nimble: number; plunge: number;
  /** How it turns on the spot when it hardly moves (rad/s). */
  pivot: number;
  /** How much of rising air it catches. */
  soar: number;
  /** A stall throws it over one wing, this far (radians), and gusts tug at it. */
  snap: number; restless: number;
  /** What it stands in blows, hard touches and the storm: less than 1 breaks sooner. */
  sturdy: number;
  /** From how far off the helping hand takes the approach, and how firmly it brakes. */
  approach: number; braking: number;
  /** Top and bottom of a full wingbeat at the shoulder, and how the arm is held in a glide (radians). */
  beatTop: number; beatLow: number; held: number;
  /** Which cargo it is made for. "half": everything, for half the pay. */
  takes: "all" | "light" | "heavy" | "half";
  /** Darts it carries, new ones at every haven. */
  darts: number;
  /** It can stand still in the air. */
  hangs?: Hangs;
}
/** How one of them stands still in the air. Slow and beating, its wings go over into quick small beats by themselves. */
export interface Hangs {
  /** So slow it has to be for that, and so fast until it flies on (m/s). */
  from: number; to: number;
  /** So long rested wings last for it (s), and how many beats a second they make then. */
  lasts: number; rate: number;
  /** With the stick over: how fast it drifts to the side and ahead, climbs (m/s), and turns on the spot (rad/s). */
  aside: number; ahead: number; climbs: number; turns: number;
  /** Wings that rest let it down softly: so fast on the last metre (m/s), and so much faster for every metre there still is. */
  sinks: number; sinksMore: number;
  /** Lower than this (m) folded wings only let it down faster, for there is no room to fall; and lower than that it does not set off without a beat. */
  room: number; off: number;
  /** The wind it holds out against (m/s). What is more carries it along. */
  wind: number;
  /** How hard its claws hold on to the sand (m/s²): what has been let down on a steep face stays there. (The feet of the others hold half as well, and slide.) */
  claws: number;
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
  calmFrom: 36, calmTo: 43, calmNose: -0.058,
  nimble: 1, plunge: 1, pivot: 0.95, soar: 1, snap: 0, restless: 0, sturdy: 1, approach: 1, braking: 1,
  beatTop: 0.74, beatLow: -0.42, held: 0.1,
  takes: "all", darts: 0,
};

/** Light and nervous: turns on a wingtip and pays for it with speed, tires fast and recovers fast, breaks easily. */
export const SWIFT: Spec = {
  name: "Swift",
  stand: 2.18,
  span: 11,
  stall: 16.5,
  maxLoad: 7.5,
  drag: 1.55e-4, dragFast: 2.5e-6,
  dragLift: 3.6,
  foldLift: 0.24, foldDrag: 0.36,
  power: 285, push: 11, hover: 1.75,
  rate: 3, rateFull: 4.3,
  maxBank: 1.33, maxUp: 1.0, maxDown: 1.1,
  rollQuick: 5.2, pitchQuick: 3.9,
  follow: 0.29,
  turn: 1.25,
  strainBeat: 0.135, coolGlide: 0.2, coolFold: 0.28,
  tire: 1,
  strainLoad: 4.3,
  crash: 8.5,
  calmFrom: 38, calmTo: 41, calmNose: -0.07,
  nimble: 1.45, plunge: 1.3, pivot: 1.25, soar: 0.9, snap: 0.95, restless: 1.4, sturdy: 0.72, approach: 0.9, braking: 1.1,
  beatTop: 0.84, beatLow: -0.42, held: 0.02,
  takes: "light", darts: 0,
};

/** A huge slow glider: hardly loses height and lives on rising air, but only has a few strong strokes and needs room. */
export const LAMMER: Spec = {
  name: "Lammer",
  stand: 4.93,
  span: 26,
  stall: 16,
  maxLoad: 3.4,
  drag: 0.35e-4, dragFast: 3.9e-6,
  dragLift: 1.2,
  foldLift: 0.45, foldDrag: 0.7,
  power: 128, push: 6, hover: 1.15,
  rate: 0.8, rateFull: 1.05,
  maxBank: 0.92, maxUp: 0.62, maxDown: 0.75,
  rollQuick: 1.75, pitchQuick: 1.75,
  follow: 0.62,
  turn: 0.95,
  strainBeat: 0.115, coolGlide: 0.035, coolFold: 0.055,
  tire: 1,
  strainLoad: 2.2,
  crash: 13,
  calmFrom: 35, calmTo: 41, calmNose: -0.028,
  nimble: 0.55, plunge: 0.72, pivot: 0.55, soar: 1.5, snap: 0, restless: 0, sturdy: 1.45, approach: 1.5, braking: 0.8,
  beatTop: 0.66, beatLow: -0.38, held: 0.13,
  takes: "heavy", darts: 0,
};

/** Nervous and strong: accelerates like no other and keeps its speed in a turn, but it does not float. Flown with its
 * wings, not with the air; it trembles, comes in fast, and drops like a stone when they are tired. */
export const SHRIKE: Spec = {
  name: "Shrike",
  stand: 2.6,
  span: 13,
  stall: 19.5,
  maxLoad: 6.8,
  drag: 2.1e-4, dragFast: 3.1e-6,
  dragLift: 1.9,
  foldLift: 0.3, foldDrag: 0.45,
  power: 310, push: 13.5, hover: 1.95,
  rate: 2.5, rateFull: 3.4,
  maxBank: 1.28, maxUp: 0.95, maxDown: 1.05,
  rollQuick: 4.2, pitchQuick: 3.4,
  follow: 0.34,
  turn: 1.04,
  strainBeat: 0.098, coolGlide: 0.105, coolFold: 0.17,
  tire: 1,
  strainLoad: 4,
  crash: 10,
  calmFrom: 43, calmTo: 49, calmNose: -0.085,
  nimble: 1.25, plunge: 1.14, pivot: 1.05, soar: 0.8, snap: 0.45, restless: 2.3, sturdy: 0.95, approach: 1.05, braking: 1.1,
  beatTop: 0.8, beatLow: -0.45, held: 0.06,
  takes: "half", darts: 2,
};

/** What the raiders fly: heavier and faster than all others, quick to gain speed and to lose it again with spread wings,
 * and hardly ever tired. As fast as it is it needs a lot of room to turn. */
export const RAIDER: Spec = {
  name: "Raider",
  stand: 3.2,
  span: 18,
  stall: 19,
  maxLoad: 4.8,
  drag: 2.4e-4, dragFast: 3.6e-6,
  dragLift: 2.3,
  foldLift: 0.32, foldDrag: 0.45,
  power: 650, push: 10, hover: 1.5,
  rate: 1.5, rateFull: 2,
  maxBank: 1.2, maxUp: 1.15, maxDown: 1,
  rollQuick: 2.8, pitchQuick: 2.3,
  follow: 0.48,
  turn: 1.3,
  strainBeat: 0.032, coolGlide: 0.12, coolFold: 0.2,
  tire: 0.8,
  strainLoad: 3.4,
  crash: 11,
  calmFrom: 42, calmTo: 50, calmNose: -0.06,
  nimble: 0.9, plunge: 1.1, pivot: 0.7, soar: 1, snap: 0, restless: 0, sturdy: 1, approach: 1, braking: 1,
  beatTop: 0.74, beatLow: -0.44, held: 0.12,
  takes: "all", darts: 0,
};

/** A sea bird: the longest and narrowest wings of all. It gives up hardly any height and keeps its speed, and is glad of every breath of
 * rising air; but its beat is slow and weak, it leans unwillingly, and in a gorge it has no room to turn. */
export const FULMAR: Spec = {
  name: "Fulmar",
  stand: 2.78,
  span: 24, body: 0.95, skims: true,
  stall: 17,
  maxLoad: 3.6,
  drag: 0.15e-4, dragFast: 2.0e-6,
  dragLift: 1,
  foldLift: 0.3, foldDrag: 0.85,
  power: 100, push: 7.5, hover: 1.35,
  rate: 0.95, rateFull: 1.2,
  maxBank: 0.76, maxUp: 0.65, maxDown: 0.8,
  rollQuick: 1.6, pitchQuick: 2,
  follow: 0.55,
  turn: 1.38,
  strainBeat: 0.13, coolGlide: 0.055, coolFold: 0.085,
  tire: 1,
  strainLoad: 2.2,
  crash: 8.5,
  calmFrom: 42, calmTo: 50, calmNose: -0.026,
  nimble: 0.65, plunge: 0.85, pivot: 0.6, soar: 1.7, snap: 0, restless: 0, sturdy: 0.75, approach: 1.5, braking: 1.1,
  beatTop: 0.52, beatLow: -0.25, held: 0.03,
  takes: "light", darts: 0,
};

/** A small falcon that can do what none of the others can: stand still in the air. Slow and beating it hangs over one spot, turns there and sets down like a
 * feather, and its wings are tired of it soon. Fast it is a light courier, quick round a corner and slow on long ways; it breaks easily, and a storm blows it about. */
export const KESTREL: Spec = {
  name: "Kestrel",
  stand: 2.2,
  span: 12,
  stall: 14.5,
  maxLoad: 6,
  drag: 2.5e-4, dragFast: 4.6e-6,
  dragLift: 2.6,
  foldLift: 0.28, foldDrag: 0.45,
  power: 215, push: 9.5, hover: 1.85,
  rate: 2.7, rateFull: 3.7,
  maxBank: 1.3, maxUp: 0.95, maxDown: 1.05,
  rollQuick: 4.6, pitchQuick: 3.6,
  follow: 0.33,
  turn: 1.12,
  strainBeat: 0.115, coolGlide: 0.13, coolFold: 0.2,
  tire: 1,
  strainLoad: 3.9,
  crash: 8.5,
  calmFrom: 33, calmTo: 38, calmNose: -0.066,
  nimble: 1.35, plunge: 1.12, pivot: 1.25, soar: 1.05, snap: 0, restless: 1, sturdy: 0.7, approach: 0.9, braking: 1.1,
  beatTop: 0.78, beatLow: -0.42, held: 0.04,
  takes: "light", darts: 0,
  hangs: { from: 11, to: 16, lasts: 14, rate: 6.4, aside: 3.4, ahead: 7, climbs: 3.4, turns: 1.7, sinks: 1.1, sinksMore: 0.28, room: 30, off: 7, wind: 11, claws: 9 },
};

export type Craft = "heron" | "swift" | "lammer" | "shrike" | "fulmar" | "kestrel";
/** The four there were when the desert was filled: whoever lies crashed in it, and the daily run, know no others. */
export const FIRST = ["swift", "heron", "lammer", "shrike"] as const;
export type FirstCraft = (typeof FIRST)[number];
/** In the order in which they stand beside each other. */
export const CRAFTS: readonly Craft[] = [...FIRST, "fulmar", "kestrel"];
export const SPECS: Record<Craft, Spec> = { heron: HERON, swift: SWIFT, lammer: LAMMER, shrike: SHRIKE, fulmar: FULMAR, kestrel: KESTREL };
/** How large it is: 1 is the Heron. */
export const sizeOf = (s: Spec): number => s.span / 15;
/** The same for its body alone: what bumps against rock, how easily it is thrown about, and its feet. */
export const bodyOf = (s: Spec): number => s.body ?? sizeOf(s);
/** How much farther its wingtips reach than the Heron's (m). */
export const wider = (s: Spec): number => (s.span - 15) / 2;

/** What the tuning sheet changes: factors around 1. */
export interface Tuning { weight: number; power: number; turning: number; strain: number; assist: number }
export const NEUTRAL: Tuning = { weight: 1, power: 1, turning: 1, strain: 1, assist: 1 };
