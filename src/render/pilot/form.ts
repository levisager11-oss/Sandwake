// The pilot's body in numbers: which joints it has, and where they are while it stands straight with its arms a little out,
// as it was cut and sewn. x to the right, y up, z back: like all that flies here it looks along -z. Metres.
//
// It is 1.76 m tall in its boots and cap, and its head is an eighth of that.

export const PELVIS = 0, BELLY = 1, CHEST = 2, NECK = 3, HEAD = 4, FLARE = 5;
/** The first joint of the right side; those of the left one follow `EACH` later. */
export const SIDE = 6, EACH = 16;
/** Joints of a side. Where cloth has to bend round a corner there is one more in the corner, which turns half as far. */
export const COLLAR = SIDE, SHOULDER = SIDE + 1, UPPER = SIDE + 2, ELBOW = SIDE + 3, FORE = SIDE + 4, CUFF = SIDE + 5, HAND = SIDE + 6, FINGERS = SIDE + 7, TIPS = SIDE + 8, THUMB = SIDE + 9;
export const HIP = SIDE + 10, THIGH = SIDE + 11, KNEE = SIDE + 12, SHIN = SIDE + 13, FOOT = SIDE + 14, TOES = SIDE + 15;
export const JOINTS = SIDE + 2 * EACH;

/** So far the arms are held out (radians), and how long their two parts are, and those of the legs. */
export const OUT = 24 * Math.PI / 180, ARM = 0.278, FOREARM = 0.252, LEG = 0.428, SHANK = 0.404;
/** From the wrist to the knuckles, and on to the middle joint of the fingers. */
export const PALM = 0.092, FINGER = 0.042;
/** How high the ankle is over the ground, and how far the ball of the foot lies before it. */
export const ANKLE = 0.10, BALL = 0.128, SOLE = 0.030;

const s = Math.sin(OUT), c = Math.cos(OUT);
/** Which way the right arm points. */
export const ALONG = [s, -c, 0] as const;
/** Where the joints of the middle and of the right side are; the left one is its mirror image. */
export const REST = new Float64Array(JOINTS * 3);
const put = (joint: number, x: number, y: number, z: number): void => {
  REST.set([x, y, z], joint * 3);
  if (joint >= SIDE) REST.set([-x, y, z], (joint + EACH) * 3);
};
const arm = (joint: number, far: number, z = 0): void => put(joint, SHOULDERS[0] + s * far, SHOULDERS[1] - c * far, SHOULDERS[2] + z);
export const SHOULDERS = [0.166, 1.402, 0.016] as const;
put(PELVIS, 0, 0.965, 0.004); put(BELLY, 0, 1.07, 0.008); put(CHEST, 0, 1.20, 0.014); put(NECK, 0, 1.468, 0.024); put(HEAD, 0, 1.548, 0.012); put(FLARE, 0, 0, 0);
put(COLLAR, 0.03, 1.425, 0.01); arm(SHOULDER, 0); arm(UPPER, 0); arm(ELBOW, ARM); arm(FORE, ARM);
arm(CUFF, ARM + FOREARM); arm(HAND, ARM + FOREARM); arm(FINGERS, ARM + FOREARM + PALM); arm(TIPS, ARM + FOREARM + PALM + FINGER); arm(THUMB, ARM + FOREARM + 0.022, -0.026);
put(HIP, 0.092, 0.935, 0.004); put(THIGH, 0.092, 0.935, 0.004); put(KNEE, 0.094, 0.507, -0.004); put(SHIN, 0.094, 0.507, -0.004); put(FOOT, 0.094, ANKLE + 0.003, 0.012); put(TOES, 0.094, SOLE, 0.012 - BALL);

/**
 * The two loose things: the skirts of the coat, a panel round each leg, and the long end of the scarf. Each is a net of
 * points that the processor lets swing (cloth.ts); the graphics card lays a smooth sheet through them.
 */
export const COLS = 7, ROWS = 6, TAIL_COLS = 2, TAIL_ROWS = 9;
/** Their numbers where a point of the body names its joint. */
export const SKIRT = 60, TAIL = 62;
/** So far one point is from the next: down the skirts, and along the scarf. */
export const DROP = 0.122, REACH = 0.118;

/** A row of numbers in the texture belongs to each pilot: where it stands, the joints, what throws its shadow, the nets. */
export const LIMBS = 20;
/** Of these the shins and the thighs, the right one of each (see index.ts). */
export const LEG_LIMBS = [10, 12] as const;
export const AT_JOINTS = 4, AT_LIMBS = AT_JOINTS + JOINTS * 3, AT_SKIRT = AT_LIMBS + LIMBS * 2, SKIRT_WIDE = COLS + 2, AT_TAIL = AT_SKIRT + 2 * SKIRT_WIDE * (ROWS + 2), TAIL_WIDE = TAIL_COLS + 2, WIDTH = AT_TAIL + TAIL_WIDE * (TAIL_ROWS + 2);

export const clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v;
export const ease = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
/** A hill of height 1 round 0 that ends at -1 and 1. */
export const bell = (x: number): number => { const q = 1 - x * x; return q > 0 ? q * q : 0; };
/** Reads a table (rows that begin with where they stand, in order) smoothly in between, without going past its rows. */
export function table(rows: readonly (readonly number[])[], x: number, out: number[]): number[] {
  let i = 0;
  while (i < rows.length - 2 && x > rows[i + 1][0]) i++;
  const a = rows[i], b = rows[i + 1], h = b[0] - a[0], t = clamp((x - a[0]) / h, 0, 1), p = rows[i - 1] ?? a, q = rows[i + 2] ?? b;
  for (let k = 1; k < a.length; k++) {
    const d = (b[k] - a[k]) / h, d0 = i ? (a[k] - p[k]) / (a[0] - p[0]) : d, d1 = q !== b ? (q[k] - b[k]) / (q[0] - b[0]) : d;
    const m0 = d0 * d > 0 ? 2 * d0 * d / (d0 + d) : 0, m1 = d1 * d > 0 ? 2 * d1 * d / (d1 + d) : 0, t2 = t * t, t3 = t2 * t;
    out[k - 1] = a[k] * (2 * t3 - 3 * t2 + 1) + m0 * h * (t3 - 2 * t2 + t) + b[k] * (3 * t2 - 2 * t3) + m1 * h * (t3 - t2);
  }
  return out;
}
