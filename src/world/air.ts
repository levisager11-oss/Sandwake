// The moving air over the dunes. It follows the sand: pushed up the windward slopes, tumbling down
// behind the crests. Over hot ground it rises in columns you can circle in.
import type { Vec3 } from "../core/types";
import { height, WIND, WIND_SPEED } from "./dunes";
import { draughtAt } from "./canyon";
import { breezeAt } from "./coast";
import { ventLift } from "./embers";
import { stillAt } from "./havens";
import { atHome, landAt } from "./lands";
import { noise, rand2 } from "./noise";

/** A column of rising warm air. `up` is how fast the air climbs in its middle (m/s). */
export interface Column { x: number; z: number; r: number; up: number; top: number }

const CELL = 1050;
/** How far a column leans with the wind per metre of height. */
export const LEAN = 0.16;

function columnIn(i: number, j: number): Column | null {
  if (rand2(i, j, 71) > 0.62 || !atHome((i + 0.5) * CELL, (j + 0.5) * CELL)) return null;
  return {
    x: (i + 0.2 + 0.6 * rand2(i, j, 72)) * CELL,
    z: (j + 0.2 + 0.6 * rand2(i, j, 73)) * CELL,
    r: 70 + 55 * rand2(i, j, 74),
    up: 6.5 + 4 * rand2(i, j, 75),
    top: 420 + 260 * rand2(i, j, 76),
  };
}

/** The columns whose foot lies within `reach` metres. */
export function columnsNear(x: number, z: number, reach: number): Column[] {
  const out: Column[] = [];
  const i0 = Math.floor((x - reach) / CELL), i1 = Math.floor((x + reach) / CELL);
  const j0 = Math.floor((z - reach) / CELL), j1 = Math.floor((z + reach) / CELL);
  for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
    const c = columnIn(i, j);
    if (c && Math.hypot(c.x - x, c.z - z) <= reach) out.push(c);
  }
  return out;
}

// The columns of the last cell looked at: the flight asks for the same few 120 times a second.
let keptI = NaN, keptJ = NaN, kept: Column[] = [];
function columnsAround(x: number, z: number): Column[] {
  const i = Math.floor(x / CELL), j = Math.floor(z / CELL);
  if (i !== keptI || j !== keptJ) {
    keptI = i; keptJ = j; kept = [];
    for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) {
      const c = columnIn(a, b);
      if (c) kept.push(c);
    }
  }
  return kept;
}

/** Over what distance the wind feels a slope (m): it skips over small dunes. */
const FEEL = 16;

/** The air's movement (m/s) at a place and time. */
export function windAt(x: number, y: number, z: number, t: number, out: Vec3): Vec3 {
  const above = Math.max(0, y - height(x, z));

  // Near the sand the wind is slowed down.
  const steady = WIND_SPEED * (0.4 + 0.6 * Math.min(1, above / 60));
  out.x = WIND.x * steady; out.z = WIND.z * steady;

  // Up the slopes and down behind them, stronger than in life so that you can feel it.
  let up = 0;
  if (above < 260) {
    const rise = (height(x + WIND.x * FEEL, z + WIND.z * FEEL) - height(x - WIND.x * FEEL, z - WIND.z * FEEL)) / (2 * FEEL);
    up = 15 * Math.max(-0.3, Math.min(0.34, rise)) * Math.exp(-above / 48);
  }

  for (const c of columnsAround(x, z)) {
    if (above > c.top) continue;
    const d = Math.hypot(x - c.x - WIND.x * above * LEAN, z - c.z - WIND.z * above * LEAN) / c.r;
    if (d >= 1.7) continue;
    // Strong in the middle, sinking in a ring around it. Weak right at the ground and near its top.
    const tall = Math.min(1, above / 45) * Math.min(1, (c.top - above) / 90);
    const ring = d < 1 ? (1 - d * d) * (1 - d * d) * c.up : 0;
    const sink = d > 0.8 ? -1.1 * Math.sin(Math.PI * Math.min(1, (d - 0.8) / 0.9)) : 0;
    up += (ring + sink) * tall;
  }

  const { land } = landAt(x, z);
  if (land === "black") up += ventLift(x, above, z, t);
  else if (land === "canyon") { const d = draughtAt(x, y, z); if (d.much > 0) { d.much *= 1 - 0.85 * stillAt(x, y, z); out.x += (d.x - out.x) * d.much; out.z += (d.z - out.z) * d.much; up *= 1 - 0.8 * d.much; } }
  else if (land === "coast") { const b = breezeAt(x, y, z); if (b.much > 0) { out.x += (b.x - out.x) * b.much; out.z += (b.z - out.z) * b.much; up += (b.y - up) * b.much; if (b.y) up *= 1 - 0.92 * stillAt(x, y, z); } }

  // Small gusts, rougher near the sand.
  const rough = 0.35 + 0.9 * Math.exp(-above / 40);
  up += rough * noise(x / 60 - t * 0.12, z / 60, 81);
  out.x += rough * noise(x / 75, z / 75 + t * 0.1, 82);
  out.z += rough * noise(x / 75 + t * 0.1, z / 75, 83);
  out.y = up;
  return out;
}
