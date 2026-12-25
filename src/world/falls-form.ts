// The rock behind the falling water, as plain sums like the caves (cave-form.ts): the foot of the wall with the ledge that runs along
// it, the hollow the spray has worn over that ledge, and in it the way into a hall and to a small room behind.
//
// In the space of the fall (falls-site.ts), y up from the ledge. The common wall of the canyon goes on where this rock dives behind it.
import { along, bed, block, carve, join, noise3, rubble, smooth, vault, type Form, type Wall, type Way } from "./cave-form";
import { FACE, faceAt } from "./falls-site";
import { rand2 } from "./noise";

const { abs, hypot, max, min } = Math;

/** The ledge from bank to bank: x, z, half its width. */
export const PATH: readonly (readonly [number, number, number])[] = [[-25, -21.6, 2.2], [-18.5, -18.4, 2.1], [-12.5, -14.1, 2.5], [0, -12.9, 3.0], [12.5, -14.1, 2.5], [18.5, -18.4, 1.9], [25, -21.6, 2.0]];
/** Metres outside of the ledge, less than 0 on it. */
export function offPath(x: number, z: number): number {
  let d = 1e3;
  for (let i = 0; i + 1 < PATH.length; i++) {
    const [ax, az, aw] = PATH[i], [bx, bz, bw] = PATH[i + 1], ex = bx - ax, ez = bz - az, t = min(1, max(0, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez)));
    d = min(d, hypot(x - ax - ex * t, z - az - ez * t) - aw - (bw - aw) * t);
  }
  return d;
}
/** The hollow over the ledge, the way in, the great room, the way on and the small room (x, z, how far, how high). */
const GALLERY: Way = [[-15.5, -15.8, 2.5, 3.7], [-11, -13.2, 3.1, 4.5], [0, -12.4, 3.6, 5.6], [11, -13.2, 3.1, 4.7], [15.5, -15.8, 2.4, 3.7]];
const IN: Way = [[0.5, -11.0, 3.7, 5.9], [0.2, -8.0, 3.0, 5.3], [0.8, -4.6, 3.3, 5.6]], ON: Way = [[-3.4, 6.0, 1.7, 3.2], [-5.2, 9.6, 1.35, 2.75], [-4.0, 13.2, 1.45, 2.8]];
export const HALL = [1.0, 1.9, 6.9, 6.9] as const, ROOM = [-1.9, 16.4, 3.35, 3.5] as const;
/** From here on inwards sand lies on the floor of the cave. */
export const SANDY = -6.2;
/** How high that lies, a little uneven (m); before it the rock is bare. */
export const sandAt = (x: number, z: number, seed: number): number => 0.03 + 0.10 * noise3(x / 3.1, seed * 9, z / 3.1) + 0.05 * noise3(x / 1.1, seed * 5, z / 1.1) - 0.75 * smooth(SANDY + 1.6, SANDY - 1.4, z);

export function fallsForm(seed: number): Form {
  const id = Math.floor(seed * 4096), o = rand2(id, 1, 907) * 60;
  // The painted wall is what one sees first, coming in: the light of the water falls on it from the front.
  const nx = -0.50, nz = -0.866, wall: Wall = { x: HALL[0] - nx * 6.05, y: 1.95, z: HALL[1] - nz * 6.05, nx, nz, wide: 8.0, high: 2.69 };
  const fallen = [
    // At the edge of the pool and in it, where the water strikes; and what has come down from the brow.
    block(-7.6, -2.3, -22.6, 1.5, 1.35, 1.2, 0.5, 0.2, 0.1, 0.5), block(-10.2, -2.0, -20.6, 1.1, 1.2, 1.4, 1.2, -0.2, 0.15, 0.4), block(8.8, -2.2, -21.6, 1.7, 1.25, 1.3, 0.3, 0.15, -0.2, 0.5), block(4.6, -2.5, -23.6, 1.0, 0.95, 1.25, 0.9, -0.1, 0.1, 0.4), block(-3.4, -2.6, -24.2, 0.9, 0.8, 0.8, 0.2, 0.2, 0, 0.35),
    block(6.9, 0.25, -10.6, 0.75, 0.55, 0.6, 0.7, 0.2, 0.1, 0.2), block(8.2, 0.12, -11.3, 0.42, 0.36, 0.5, 1.9, -0.15, 0.2, 0.15), block(-8.8, 0.2, -10.9, 0.6, 0.5, 0.85, 2.2, 0.1, 0.25, 0.2),
    block(19.4, 0.4, -14.6, 1.6, 1.4, 1.2, 0.6, 0.3, 0.1, 0.4), block(-20.6, 0.3, -14.9, 1.9, 1.2, 1.4, 2.1, -0.2, 0.15, 0.4), block(6.4, 0.05, 5.2, 0.62, 0.42, 0.55, 1.1, 0.2, 0.1, 0.18), block(5.6, 0.0, 6.4, 0.34, 0.28, 0.42, 0.4, -0.2, 0.1, 0.12),
  ];
  const beds = (x: number, y: number, z: number): number => y + 0.03 * x + 0.55 * noise3(x / 13 + o, 2.2, z / 13);
  /** The outside: the face of the wall, a brow over the ledge, and the ledge. It dives behind the common wall towards its ends. */
  const shell = (x: number, y: number, z: number): number => {
    const ax = abs(x), h = beds(x, y, z), crown = 14.2 - 2.6 * noise3(x / 8.5, o, 1.7) - 0.008 * ax * ax, arm = smooth(16.5, 18.5, ax) * smooth(23.5, 21, ax), brow = smooth(19.5, 9, ax) * smooth(-1, 3.5, y) * smooth(crown, 5.2, y), out = 0.9 + 2.9 * brow + 1.1 * arm - 4.4 * smooth(21.2, 25, ax + 0.5 * noise3(y / 5, o, 6.1)) - 4.4 * smooth(crown - 2.5, crown + 2, y);
    let d = faceAt(x) - out - z;
    // (Where it meets the common wall it stands a little before it, everywhere.)
    if (d < 4) d += (1 - 0.65 * arm) * (0.75 * noise3(x / 5.4 + o, y / 4.4, z / 5.4) + 0.28 * noise3(x / 2.1, y / 2.1 + o, z / 2.1) - bed(h) * (0.14 + 0.24 * smooth(-0.3, 0.5, noise3(x / 7 + o, y / 4, z / 7))) + (0.35 - 1.3 * abs(noise3(x / 3.4, y / 13, z / 3.4 + o))) * 0.4);
    const side = offPath(x, z);
    if (side < 5) { const edge = side + 0.55 * noise3(x / 2.3 + o, y / 1.6, z / 2.3) + 0.16 * bed(h * 1.7), top = y + 0.06 + 0.10 * noise3(x / 1.4, o, z / 1.4) + 0.35 * smooth(-0.9, 0.3, edge); d = join(d, -join(-max(edge, -9), -top, 0.35), 0.5); }
    return d;
  };
  const hollow = (x: number, y: number, z: number): number => {
    let d = 1e3;
    // (Before the ledge there is no rock left under the brow, or it would hang down there in thin rags.)
    if (z < -5) d = along(GALLERY, x, y, max(z, -12.4 - 0.0142 * x * x), 1.2);
    if (z < 6) d = join(d, along(IN, x, y, z, 0.8), 1.0);
    if (z > -9) d = join(d, vault(hypot((x - HALL[0]) * 0.96, z - HALL[1]), y, HALL[2], HALL[3]), 1.2);
    if (z > 2) { d = join(d, along(ON, x, y, z, 0.8), 0.7); d = join(d, vault(hypot(x - ROOM[0], (z - ROOM[1]) * 1.05), y, ROOM[2], ROOM[3]), 0.7); }
    if (d < 3) {
      const painted = smooth(1.7, 0.9, abs((x - wall.x) * wall.nx + (z - wall.z) * wall.nz)) * smooth(5.3, 4.2, abs((x - wall.x) * wall.nz - (z - wall.z) * wall.nx)) * smooth(4.4, 3.4, y);
      d += (0.15 - 0.60 * abs(noise3(x / 1.7, y / 1.15, z / 1.7 + o))) * (1 - 0.86 * painted) + 0.30 * noise3(x / 4.2 + o, y / 4.2, z / 4.2) + 0.17 * bed(beds(x, y, z) * 1.2) * (1 - 0.7 * painted);
    }
    // The ledge and the way in stand on bare rock, trodden smooth.
    return max(d, -0.04 + 0.05 * noise3(x / 0.9 + o, 1.3, z / 0.9) - 1.5 * smooth(SANDY - 1.6, SANDY + 0.4, z) - y);
  };
  return {
    name: "falls", way: IN, rooms: [[HALL[0], HALL[1], HALL[2]], [ROOM[0], ROOM[1], ROOM[2]]], mouths: [{ x: 0.3, z: -10, nx: 0, nz: -1, wide: 5 }], holes: [], wall, r: 40, top: 30, cairn: [0, 0],
    hollow, beds,
    rock(x, y, z) {
      let d = shell(x, y, z);
      if (d < 3) d = carve(d, hollow(x, y, z), 0.4);
      return z < FACE + 4 || z > 3 ? rubble(fallen, x, y, z, d) : d;
    },
  };
}
