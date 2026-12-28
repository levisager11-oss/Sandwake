// The great room of a haven in the salt: a long white house of salt blocks under the ribs and the backbone of a whale. Daylight comes through panes of salt, sawn thin. Down its middle lie four pools and a deep basin, each a little lower
// than the one before; water runs from one into the next when the sluices are open, and then the basin runs empty. Steps lead down into it, to a hatch that is under water at all other times.
import { arch, ASHLAR, between, clamp, COURSES, LIMED, mix, onFloor, smooth, TAU, WORN, type Lamp, type Opening, type P3, type Room, type Stuff, type Surface } from "../form";
import { behind, CLOTH, CURTAIN, DOOR } from "../dunes/door";
import { BRASS, IRON, keepIn, LINEN, maker, of, PALE_WOOD, WOOD, woven } from "../things";

/** Half its width, its two ends, how high the walls are and how much higher the vault over them; so far apart stand the ribs (m). */
export const SALT = { w: 5.6, z0: -17, z1: 17, wall: 4.4, rise: 4.6, bay: 4.25, gate: 1.15, tall: 2.9, deep: 2.2 } as const;
/** The pools: half as wide, from where to where, how high the water stands in them and how deep they are. The last one is the basin with the steps. */
export const POOL = 2.1, POOLS = [0, 1, 2, 3].map((k) => ({ z0: 9.1 - 5 * k, z1: 12.6 - 5 * k, level: -0.10 - 0.2 * k, floor: -0.62 - 0.2 * k }));
export const BASIN = { z0: -15.2, z1: -7.4, level: -0.90, floor: -3.12, /** The steps: how many, how high, how deep; where the first goes down. */ steps: 13, high: 0.24, run: 0.40, from: -8.0, /** Half the width of the hatch, how high it is. */ hatch: 0.80, tall: 1.95 } as const;
/** The curb round them: how wide, how high. */
export const CURB = { wide: 0.30, high: 0.15 } as const;
/** The three doors in its long walls: on which side, and where. */
export const SIDES = [{ side: 1, z: 6.375 }, { side: -1, z: -2.125 }, { side: 1, z: -6.375 }] as const;
/** The wheel that opens the sluices: beside the basin, on its right. */
export const SLUICE = { x: 3.0, z: -8.45, high: 1.02 } as const;
/** The window: how far to the left of the gate, its sill, half its width, its height. */
export const VIEW = { x: -3.55, sill: 1.05, half: 0.62, high: 1.75 } as const;
export const PANE = { half: 0.85, sill: 0.78, high: 3.05, deep: 0.40 } as const, ROSE = { y: 4.85, r: 2.15 } as const, FAN = { y: 6.35, r: 1.25 } as const;

export const BLOCK: Stuff = of(ASHLAR, [0.885, 0.884, 0.876], 1, 0.05), CRUST: Stuff = of(WORN, [0.865, 0.863, 0.853], 0.9, 0.09), VAULT: Stuff = of(COURSES, [0.89, 0.889, 0.882], 0.8, 0.04), SMOOTH: Stuff = of(LIMED, [0.885, 0.884, 0.876], 1, 0.06), CUT: Stuff = of(WORN, [0.885, 0.884, 0.876], 0.8, 0.10, 0);
const SINTER: Stuff = of(WORN, [0.93, 0.925, 0.91], 0.55, 0.22);
export const BONE: Stuff = of(WORN, [0.71, 0.645, 0.545], 0.55, 0.18), LUCENT: Stuff = of(LIMED, [0.84, 0.825, 0.78], 0.5, 0.12), GREY_WOOD: Stuff = { skin: 2, size: 1.5, tint: [0.40, 0.355, 0.30], shine: 0.05, rough: 0.9 }, BED: Stuff = of(WORN, [0.85, 0.85, 0.83], 1.2, 0.02);
/** So much daylight comes through a pane: of white salt, a little warm. */
export const THROUGH: P3 = [0.70, 0.68, 0.635];
/** What the brine of each pool gives back at night of the light it has drunk by day, in its own colour (the last is that of the basin): the ground of the water glows, and the house stands in its light. */
const SHINES: readonly P3[] = [[0.05, 0.33, 0.27], [0.02, 0.35, 0.27], [0.05, 0.36, 0.20], [0.34, 0.10, 0.12], [0.03, 0.22, 0.16]];
export const BLUE: P3 = [0.070, 0.135, 0.330];

/** Round every opening stand small blocks of rose salt; what lies behind them is as white as all else. For all rooms of the house, once their walls are up. */
const PINK: P3 = [0.875, 0.755, 0.690], EDGED: Stuff = of(COURSES, PINK, 0.8, 0.06), EDGE: Stuff = of(WORN, PINK, 0.7, 0.10);
export function salted(surfaces: Surface[]): void { for (const s of surfaces) if (/ frame$/.test(s.name)) s.stuff = EDGED; else if (/ frame (edge|lip)$/.test(s.name)) s.stuff = EDGE; else if (/ way$/.test(s.name) && s.stuff.skin === COURSES) s.stuff = VAULT; }

/** The inside of the vault over the place x. */
export const vaultAt = (x: number): number => SALT.wall + SALT.rise * Math.sqrt(Math.max(0, 1 - (x / SALT.w) ** 2));
/** A rib: from its foot by the wall (t 0) up to the backbone (t 1), on the side `e`: how far from the middle and how high. */
export const rib = (t: number): [number, number] => { const a = t * Math.PI / 2, x = Math.cos(a) ** (2 / 2.6), y = Math.sin(a) ** (2 / 2.2); return [(SALT.w - 0.26) * x, 8.42 * y]; };

export function saltHall(): Room {
  const surfaces: Surface[] = [], lamps: Lamp[] = [], openings: Opening[] = [], beyond: NonNullable<Room["beyond"]> = [], m = maker(surfaces, lamps), { w, z0, z1, wall, rise, bay, gate, tall, deep } = SALT;
  // --- The floor: broad ways along the pools, narrow ones between them ------------------------------------------------------------
  const P = POOL, FLOOR = CRUST, C = CURB.wide; for (const e of [-1, 1]) for (let k = 0; k < 4; k++) { const a = mix(z0, z1, k / 4), b = mix(z0, z1, (k + 1) / 4); m.level(`way ${e} ${k}`, FLOOR, e > 0 ? P : -w - 0.05, e > 0 ? w + 0.05 : -P, a, b, 0, true, 1.2); }
  m.level("before the gate", FLOOR, -P, P, POOLS[0].z1, z1, 0, true, 0.9); m.level("behind the basin", FLOOR, -P, P, z0, BASIN.z0, 0, true, 0.9);
  for (let k = 0; k < 4; k++) m.level("dam " + k, FLOOR, -P, P, k < 3 ? POOLS[k + 1].z1 : BASIN.z1, POOLS[k].z0, 0, true, 0.9);
  // --- The pools ------------------------------------------------------------------------------------------------------------------
  /** Round a pool, from a corner on: x, z and which way is out. */
  const rim = (a: number, b: number, u: number, r = 0.30): [number, number, number, number] => {
    const hx = P, hz = (b - a) / 2, zm = (a + b) / 2, sx = 2 * (hx - r), sz = 2 * (hz - r), q = r * Math.PI / 2, all = 2 * (sx + sz) + 4 * q; void all; /* (Five pieces to a side, six to a corner: so it is round.) */ const at = ((u % 1) + 1) % 1 * 44, part = Math.floor(at / 11), rest = at - part * 11; let s = 0; for (let k = 0; k < part; k++) s += (k % 2 ? sz : sx) + q; { const l = part % 2 ? sz : sx; s += rest <= 5 ? l * rest / 5 : l + q * (rest - 5) / 6; } const sides: [number, number, number, number, number, number][] = [[-hx + r, hz, 1, 0, 0, 1], [hx, hz - r, 0, -1, 1, 0], [hx - r, -hz, -1, 0, 0, -1], [-hx, -hz + r, 0, 1, -1, 0]];
    for (let k = 0; k < 4; k++) { const [x, z, dx, dz, nx, nz] = sides[k], l = k % 2 ? sz : sx; if (s <= l) return [x + dx * s, zm + z + dz * s, nx, nz]; s -= l; if (s <= q) { const t = s / r, cx = x + dx * l - nx * r, cz = z + dz * l - nz * r, c = Math.cos(t), n = Math.sin(t), ox = nx * c + dx * n, oz = nz * c + dz * n; return [cx + ox * r, zm + cz + oz * r, ox, oz]; } s -= q; }
    return [-hx + r, zm + hz, 0, 1];
  };
  const uneven = (x: number, z: number): number => 0.5 * Math.sin(x * 3.1 + z * 2.3) + 0.5 * Math.sin(x * 1.7 - z * 4.1 + 1);
  POOLS.forEach(({ z0: a, z1: b, floor, level }, k) => {
    const long = 2 * (2 * P + b - a);
    m.add("curb " + k, CUT, 44, 7, (u, v) => { const [x, z, nx, nz] = rim(a, b, u), t = v * Math.PI, o = C / 2 + C / 2 * Math.cos(t) * -1, h = CURB.high * Math.sin(t) ** 0.32; return [x + nx * (C - o), h * (1 + 0.14 * uneven(x, z) + 0.05 * Math.sin(x * 11 + z * 9)), z + nz * (C - o)]; }, (_, u, v) => [u * long, v * 0.6]);
    m.add("pool wall " + k, BED, 44, 3, (u, v) => { const [x, z, nx, nz] = rim(a, b, 1 - u), y = mix(floor - 0.02, 0.01, v), o = -0.05 * (1 - v) + 0.02 * uneven(x * 2, z * 2 + y * 6) * (v < 1 ? 1 : 0); return [x + nx * o, y, z + nz * o]; }, (p, u) => [u * long, p[1]]);
    m.add("pool bed " + k, BED, 10, 8, (u, v) => { const x = mix(-P, P, u), z = mix(b, a, v); return [x, floor + 0.035 * uneven(x * 1.3, z * 1.3 + k * 5), z]; }, onFloor); surfaces[surfaces.length - 1].gives = SHINES[k]; void level;
  });
  // --- The basin with its steps ----------------------------------------------------------------------------------------------------
  { const { z0: a, z1: b, floor, steps, high, run, from, hatch, tall: ht } = BASIN, H = -floor, lay = (p: P3): [number, number] => [p[2] + p[0], p[1]];
    // (Its walls stand upright; where one goes down there is no curb.)
    for (const e of [-1, 1]) { m.add("basin wall " + e, BLOCK, 13, 5, (u, v) => [e * P, mix(floor - 0.05, 0.02, v), e > 0 ? mix(a, b, u) : mix(b, a, u)], lay);
      m.add("basin curb " + e, CUT, 14, 7, (u, v) => { const t = v * Math.PI, o = C / 2 - C / 2 * Math.cos(t), z = e > 0 ? mix(b + 0.12, a - C, u) : mix(a - C, b + 0.12, u), end = Math.min(1, (b + 0.12 - z) / 0.16 + 0.25), h = CURB.high * Math.sin(t) ** 0.32 * end; return [e * (P + C - o), h * (1 + 0.14 * uneven(P, z) + 0.05 * Math.sin(P * 11 + z * 9)), z]; }, (_, u, v) => [u * (b - a), v * 0.6]); }
    m.add("basin curb end", CUT, 10, 7, (u, v) => { const t = v * Math.PI, o = C / 2 - C / 2 * Math.cos(t), x = mix(P + 0.02, -P - 0.02, u); return [x, CURB.high * Math.sin(t) ** 0.32 * (1 + 0.14 * uneven(x, a) + 0.05 * Math.sin(x * 11 + a * 9)), a - C + o]; }, (_, u, v) => [u * 2 * P, v * 0.6]);
    m.wall("basin end", BLOCK, [-P, floor, a], [P, floor, a], H + 0.02, { half: hatch, high: ht, tip: 1.0, deep: 0.62, band: 0.18 });
    m.level("basin top step", CRUST, -P, P, from, b, 0, true, 0.9); m.level("basin floor", CRUST, -P, P, a - 0.6, from - run * (steps - 1), floor, true, 0.7);
    for (let i = 0; i < steps; i++) { const y = -high * (i + 1), zf = from - run * i; /* (Every edge is worn round, most in the middle, by whoever has gone down there.) */
      const worn = (x: number): number => 0.028 * Math.exp(-((x / 0.8) ** 2)) + 0.006 * uneven(x * 2, i); m.add("riser " + i, CUT, 10, 2, (u, v) => { const x = mix(P, -P, u); return [x, mix(y, y + high - (i ? worn(x) : 0), v), zf - 0.03 * v * v]; }, (p) => [p[0] + i * 1.7, p[1]]); if (i < steps - 1) m.add("tread " + i, CUT, 10, 2, (u, v) => { const x = mix(-P, P, u); return [x, y - worn(x) * v ** 2, mix(zf, zf - run - 0.03, v)]; }, (p) => [p[0] + i * 1.7, p[2]]); }
  }
  // --- The long walls: in most bays a niche with a pane of salt, in three a door ----------------------------------------------------------
  const { half: ph, sill, high: pt, deep: pd } = PANE;
  for (const e of [1, -1]) for (let k = 0; k < 8; k++) {
    const a = z0 + bay * k, b = a + bay, zm = (a + b) / 2, name = `bay ${e} ${k}`, A = (y: number): P3 => [e * w, y, e > 0 ? a : b], B = (y: number): P3 => [e * w, y, e > 0 ? b : a], j = SIDES.findIndex((s) => s.side === e && Math.abs(s.z - zm) < 0.1);
    /** Across (to the right as one looks at the wall), up, and out of the house. */
    const at = (x: number, y: number, q: number): P3 => [e * (w + q), y, zm + e * x];
    if (j >= 0) {
      m.wall(name, BLOCK, A(0), B(0), wall, { half: DOOR.half + 0.005, high: DOOR.high + 0.008, tip: DOOR.tip, deep: 0.66, band: 0.22 }); beyond.push(behind((x, y, q) => at(x, y, q), 0.70, -1, 0.42)); m.add(name + " floor", CRUST, 2, 2, (u, v) => at(mix(-0.95, 0.95, u), 0, mix(0.62, -0.02, v) * -1 + 0.60), onFloor);
      // (Its curtain, drawn aside: see dunes/hall.ts.)
      const { x: cx, half: ch, z: cz } = CURTAIN, q0 = cz - 12.6, top = 2.74; m.log(name + " pole", GREY_WOOD, at(cx + ch + 0.16, top, q0), at(-1.30, top, q0), 0.022); for (const x of [cx + ch + 0.08, -1.22]) m.log(name + " pole rest " + x, GREY_WOOD, at(x, top - 0.03, q0 - 0.02), at(x, top - 0.03, 0.05), 0.016, 0.016, 5);
      m.add(name + " cloth", woven([0.105, 0.20, 0.44]), 42, 6, (u, v) => { const t = u * TAU * 5.5, x = mix(cx + ch, cx - ch, u) + 0.05 * (1 - v) * (0.5 - u) + 0.012 * Math.sin(u * 23 + v * 3), q = q0 + (0.074 * Math.sin(t) + 0.018 * Math.sin(t * 0.37 + v * 2.5)) * (0.72 + 0.36 * (1 - v)); return at(x, mix(0.05, top - 0.035, v), q); }, (_, u, v) => [u * CLOTH, v * 2.7], 2 + j); continue;
    }
    const shape = arch(ph, pt, 0.95); m.wall(name + " foot", BLOCK, A(0), B(0), sill); m.wall(name, BLOCK, A(sill), B(sill), wall - sill, { half: ph, high: pt, tip: 0.95, deep: pd, band: 0.16 });
    { const s = surfaces.length; m.add("pane " + name, LUCENT, 14, 4, (u, v) => { const [x, y] = shape(1 - u), k2 = v; return at(mix(x, 0, k2), sill + mix(y, 0, k2), pd - 0.01); }, (p) => [p[2] * e, p[1]]); surfaces[s].lets = THROUGH; }
    m.add(name + " sill", CUT, 4, 2, (u, v) => at(mix(-ph - 0.05, ph + 0.05, u), sill + 0.004, mix(-0.10, pd, v)), (p) => [p[2], p[0]]); m.add(name + " sill edge", CUT, 4, 2, (u, v) => at(mix(-ph - 0.05, ph + 0.05, u), mix(sill - 0.10, sill + 0.004, v), -0.10 - 0.012 * Math.sin(Math.PI * v)), (p) => [p[2], p[1]]);
    // A bench of salt before it, worn hollow; on some lies a cloth.
    if (Math.abs(zm - 14.875) > 0.1 && (k + (e > 0 ? 0 : 1)) % 2 === 0) { m.box("bench " + name, BLOCK, e * (w - 0.30), 0, zm, 0.30, 0.44, 1.35, 0, { top: CUT, worn: 0.03 }); if (k % 4 < 2) { const f = surfaces.length; m.rug("throw " + name, woven(k % 4 ? LINEN : BLUE, k % 4 ? 0.12 : 0.22), 0, 0, 0.72, 1.1, 0, 0); surfaces[f].at = (u, v) => { const x = mix(-0.02, 0.86, u), y = x < 0.56 ? 0.452 : 0.452 - (x - 0.56) * 1.15, q = 0.012 * Math.sin(v * 9 + u * 4); return at((v - 0.5) * 1.05 + 0.15, y + 0.006 + (x < 0.56 ? 0 : q), -Math.min(x, 0.60 + (x - 0.6) * 0.10) + 0.02); }; surfaces[f].lay = (_, u, v) => [u * 0.9, v * 1.1]; } }
  }
  // --- The two ends ----------------------------------------------------------------------------------------------------------------
  /** A wall under the vault with a round hole in it (its middle at the height yc): between the hole and its outline, from `foot` up. `e`: at which end. */
  const lunette = (name: string, e: 1 | -1, foot: number, yc: number, r: number): void => {
    // (Its corners get points of their own.)
    const out = (a: number): [number, number] => { const c = Math.cos(a), s = Math.sin(a); let t = 1e9; if (s < 0) t = Math.min(t, (foot - yc) / s); if (Math.abs(c) > 1e-6) { const q = w / Math.abs(c); if (yc + s * q <= wall + 1e-6 && foot < wall - 0.01) t = Math.min(t, q); } if (yc + s * t > wall || t > 1e8 || foot >= wall - 0.01) { const A = (c / w) ** 2 + (s / rise) ** 2, h = yc - wall, B2 = h * s / rise ** 2, D = (h / rise) ** 2 - 1, q = (-B2 + Math.sqrt(Math.max(0, B2 * B2 - A * D))) / A; t = Math.min(t, q); } return [c * t, yc + s * t]; };
    const low = Math.atan2(foot - yc, w), spring = Math.atan2(wall - yc, w), keys = foot < wall - 0.01 ? [low, spring, Math.PI - spring, Math.PI - low, TAU + low] : [low, Math.PI - low, TAU + low], many = foot < wall - 0.01 ? [4, 22, 4, 10] : [24, 12], n = many.reduce((a, b) => a + b, 0);
    m.add(name, BLOCK, n, 6, (u0, v) => { let k = (1 - u0) * n, i = 0; while (i < many.length - 1 && k > many[i]) k -= many[i++]; const a = mix(keys[i], keys[i + 1], clamp(k / many[i], 0, 1)), [x, y] = out(a), px = mix(Math.cos(a) * r, x, v), py = mix(yc + Math.sin(a) * r, y, v); return [e < 0 ? px : -px, py, e < 0 ? z0 : z1]; }, (p) => [-e * p[0] + 3, p[1]]);
    m.add(name + " ring", VAULT, 40, 2, (u, v) => { const a = -TAU * u, q = r + 0.26 * v; return [(e < 0 ? 1 : -1) * Math.cos(a) * q, yc + Math.sin(a) * q, (e < 0 ? z0 : z1) - e * 0.06]; }, (_, u, v) => [v * 0.26, u * TAU * r]); m.add(name + " ring edge", CUT, 40, 1, (u, v) => { const a = -TAU * u, q = r + 0.26; return [(e < 0 ? 1 : -1) * Math.cos(a) * q, yc + Math.sin(a) * q, (e < 0 ? z0 : z1) - e * 0.06 * (1 - v)]; });
    m.add(name + " way", CUT, 40, 2, (u, v) => { const a = -TAU * u; return [(e < 0 ? 1 : -1) * Math.cos(a) * r, yc + Math.sin(a) * r, (e < 0 ? z0 : z1) + e * mix(0.50, -0.06, v)]; });
    const s = surfaces.length; m.add("pane " + name, LUCENT, 32, 7, (u, v) => { const a = TAU * u, q = r * (1 - v) * 1.01; return [(e < 0 ? 1 : -1) * Math.cos(a) * q, yc + Math.sin(a) * q, (e < 0 ? z0 : z1) + e * 0.48]; }, (p) => [p[0], p[1]]); surfaces[s].lets = THROUGH;
  };
  lunette("far end", -1, 0, ROSE.y, ROSE.r); lunette("over the gate", 1, wall, FAN.y, FAN.r);
  { const { x: vx, sill: vs, half: vh, high: vt } = VIEW, g = 2.0, A = (x: number, y: number): P3 => [x, y, z1];
    m.wall("gate", BLOCK, A(g, 0), A(-g, 0), wall, { half: gate, high: tall, tip: 1, deep, band: 0.30 }); m.add("gate leaf", WOOD, 2, 2, between([1.3, 0, z1 + deep - 0.02], [-1.3, 0, z1 + deep - 0.02], [1.3, 3.2, z1 + deep - 0.02], [-1.3, 3.2, z1 + deep - 0.02])); m.level("gate floor", CRUST, -1.25, 1.25, z1 - 0.02, z1 + deep, 0, true);
    m.wall("beside the gate", BLOCK, A(w, 0), A(g, 0), wall); m.wall("under the window", BLOCK, A(-g, 0), A(-w, 0), vs); m.wall("window", BLOCK, A(-g, vs), A(-w, vs), wall - vs, { half: vh, high: vt, tip: 0.9, aside: -vx - (g + w) / 2, deep: 1.1, band: 0.16 });
    openings.push({ kind: "window", turn: 0, near: z1, far: z1 + 1.1, wide: 2 * vh, low: vs, high: vs + vt - 0.12, aside: -vx }); m.add("window sill", CUT, 4, 2, (u, v) => [mix(vx + vh + 0.05, vx - vh - 0.05, u), vs + 0.004, mix(z1 - 0.12, z1 + 1.1, v)], (p) => [p[0], p[2]]); m.add("window sill edge", CUT, 4, 1, (u, v) => [mix(vx + vh + 0.05, vx - vh - 0.05, u), mix(vs - 0.10, vs + 0.004, v), z1 - 0.12], (p) => [p[0], p[1]]); }
  // --- The vault, the ribs, the backbone ------------------------------------------------------------------------------------------------
  const arc = (t: number): P3 => { const a = t * Math.PI / 2; return [w * Math.cos(a), wall + rise * Math.sin(a), 0]; };
  for (const e of [1, -1]) for (const h of [0, 1]) m.add(`vault ${e} ${h}`, VAULT, 16, 11, (u, v) => { const [x, y] = arc(v), za = h ? 0 : z0, zb = h ? z1 : 0; return [e * x, y, e > 0 ? mix(za, zb, u) : mix(zb, za, u)]; }, (p, _, v) => [p[2] * e, wall + v * 8.05]);
  for (const [z, a] of [[12.75, 1.24], [4.25, -1.30], [-4.25, 1.28]] as const) { const x = w * Math.sin(Math.abs(a) - 0.88) * Math.sign(a), y = vaultAt(x), nx = x / w ** 2, ny = (y - wall) / rise ** 2, l = Math.hypot(nx, ny); openings.push({ kind: "hole", at: [x, y, z + bay / 2], n: [nx / l, ny / l, 0], r: 0.34 }); }
  const RIDGE = 8.38; for (let k = 1; k < 8; k++) for (const e of [1, -1]) {
    // A rib is flat and turns a little on its way; at its foot it stands on a block of salt.
    const z = z0 + bay * k, lean = 0.10 * Math.sin(k * 2.3 + e), turnOf = (t: number): number => 0.25 * Math.sin(t * 2.6 + k) * e, wide = (t: number): number => mix(0.17, 0.20, Math.sin(Math.PI * Math.min(1, t * 1.4))) * (1 - 0.42 * t), thick = (t: number): number => mix(0.105, 0.052, t);
    m.add(`rib ${e} ${k}`, BONE, 9, 16, (u, v) => { const t = 0.02 + 0.965 * v, [x, y] = rib(t), [x2, y2] = rib(Math.min(1, t + 0.01)), [x1, y1] = rib(t - 0.01), l = Math.hypot(x2 - x1, y2 - y1), nx = -(y2 - y1) / l, ny = (x2 - x1) / l, a = e * TAU * u + Math.PI, p = Math.cos(a) * thick(t), q = Math.sin(a) * wide(t), c = Math.cos(turnOf(t)), s = Math.sin(turnOf(t)), o = p * c - q * s, f = p * s + q * c; return [e * (x + nx * o), y + ny * o, z + f + lean * t * (1 - t) * 4 * 0.5]; }, (_, u, v) => [u * 0.9, v * 10.6]);
    m.box(`rib foot ${e} ${k}`, BLOCK, e * (w - 0.27), 0, z, 0.27, 0.40, 0.34, 0, { top: CUT, worn: 0.05 });
  }
  { const n = 50, step = (z1 - z0) / n, body = (f: number): number => 0.155 + 0.075 * Math.abs(2 * f - 1) ** 2.2 - (f < 0.05 || f > 0.95 ? 0.05 : 0); // (a waist in the middle of each bone, and a gap between two of them)
    m.add("backbone", BONE, 10, n * 5, (u, v) => { const s = v * n, f = s - Math.floor(s - 1e-9 * (v >= 1 ? 1 : 0)), r = body(clamp(f, 0, 1)), a = TAU * u; return [Math.sin(a) * r, RIDGE + Math.cos(a) * r, mix(z1 - 0.05, z0 + 0.05, v)]; }, (_, u, v) => [u * 1.2, v * 34]);
    for (const e of [1, -1]) m.add(`fins ${e}`, BONE, n * 5, 2, (u, v) => { const s = u * n, f = s - Math.floor(s), l = 0.10 + 0.46 * Math.max(0, Math.cos((f - 0.5) * Math.PI * 1.25)) ** 1.6, q = v, x = mix(0.12, 0.12 + l, q); return [e * x, RIDGE - 0.03 - 0.10 * q * l / 0.56, e > 0 ? mix(z1, z0, u) : mix(z0, z1, u)]; }, (_, u, v) => [v * 0.5, u * 34]); void step; }
  // --- What people have put there: cones of salt drying on boards, blocks that have been cut, rakes, a sledge ----------------------------------------
  const cone = (name: string, x: number, z: number, s: number, y = 0): void => m.turned(name, CUT, x, y, z, [[0.205 * s, 0], [0.200 * s, 0.05 * s], [0.115 * s, 0.34 * s], [0.040 * s, 0.56 * s], [0.004, 0.60 * s]], { round: 13, fine: 2 });
  for (const [k, x, z, n] of [[0, -4.75, 11.0, 5], [1, 4.72, -2.1, 4], [2, -4.66, -14.35, 4]] as const) { m.box("board " + k, GREY_WOOD, x, 0.06, z, 0.42, 0.04, 0.30 * n, 0, { worn: 0.01 }); for (const f of [-1, 1]) m.box(`board foot ${k} ${f}`, GREY_WOOD, x, 0, z + f * 0.24 * n, 0.40, 0.06, 0.05, 0, { top: null }); for (let i = 0; i < n * 2; i++) { const row = i % 2 ? 0.20 : -0.20; if ((i * 7 + k * 3) % 9 === 4) continue; cone(`cone ${k} ${i}`, x + row + 0.02 * Math.sin(i * 5), z + (Math.floor(i / 2) - (n - 1) / 2) * 0.52 + 0.03 * Math.sin(i * 3 + k), 0.92 + 0.14 * Math.sin(i * 2.7 + k)); } }
  for (const [k, x, y, z, t] of [[0, 4.85, 0, 13.5, 0.10], [1, 4.80, 0, 14.25, -0.14], [2, 4.84, 0.30, 13.85, 0.30], [3, 4.9, 0, -10.2, 0.2], [4, 4.85, 0, -10.95, -0.1], [5, 4.88, 0.30, -10.55, 0.5]] as const) m.box("cut block " + k, BLOCK, x, y, z, 0.24, 0.30, 0.34, t, { top: CUT, worn: 0.03 });
  { const tool = (k: number, foot: P3, head: P3, rake: boolean): void => { m.log("shaft " + k, PALE_WOOD, foot, head, 0.017, 0.015, 6); const h: P3 = [foot[0], foot[1] + 0.03, foot[2]]; if (rake) { m.log("rake " + k, GREY_WOOD, [h[0], h[1], h[2] - 0.34], [h[0], h[1], h[2] + 0.34], 0.028, 0.028, 6); } else m.box("shovel " + k, GREY_WOOD, h[0], 0.004, h[2], 0.025, 0.34, 0.13, 0, { worn: 0.01 }); }; tool(0, [4.75, 0.02, 12.7], [5.52, 2.05, 12.55], true); tool(1, [4.95, 0.02, 11.95], [5.52, 1.9, 12.15], false); tool(2, [-4.9, 0.02, -5.0], [-5.5, 2.0, -5.15], true); tool(3, [-5.0, 0.02, -8.2], [-5.5, 1.85, -8.35], false); }
  for (const [k, x, z] of [[0, 3.35, -0.2], [1, -3.1, 6.2]] as const) { m.turned("tub " + k, GREY_WOOD, x, 0, z, [[0.20, 0], [0.25, 0.30], [0.262, 0.32]], { round: 18, fine: 1 }); m.turned("tub in " + k, GREY_WOOD, x, 0, z, [[0.001, 0.20], [0.225, 0.20], [0.245, 0.32]], { round: 18, fine: 1, inner: true }); for (const y of [0.07, 0.24]) m.turned(`tub hoop ${k} ${y}`, IRON, x, y, z, [[0.205 + y * 0.165, 0], [0.210 + y * 0.165, 0.012], [0.208 + y * 0.165, 0.026]], { round: 18, fine: 1 }); }
  // --- The sluices: in every dam a board between two posts, and a rope that runs to the wheel ------------------------------------------------------
  for (let k = 0; k < 4; k++) { const z = POOLS[k].z0 + 0.10; for (const e of [-1, 1]) m.box(`post ${k} ${e}`, GREY_WOOD, e * 0.56, POOLS[k].floor, z, 0.055, 1.02 - POOLS[k].floor, 0.055, 0, { worn: 0.012 }); m.box("lintel " + k, GREY_WOOD, 0, 0.90, z, 0.72, 0.09, 0.05, 0, { below: true, worn: 0.012 });
    // (Where the water comes out on the other side: a lip of stone under the dam.)
    if (k < 3) m.box("lip " + k, CUT, 0, POOLS[k].level - 0.13, POOLS[k + 1].z1 - 0.07, 0.50, 0.05, 0.13, 0, { worn: 0.02, below: true }); }
  for (const e of [-1, 1]) m.box("spout " + e, CUT, e * (P - 0.05), -0.70, -14.35, 0.13, 0.06, 0.24, 0, { worn: 0.02, below: true });
  { const { x, z, high } = SLUICE; for (const e of [-1, 1]) m.box("wheel post " + e, GREY_WOOD, x, 0, z + e * 0.17, 0.075, high + 0.16, 0.06, 0, { worn: 0.015 }); m.box("wheel foot", BLOCK, x, 0, z, 0.24, 0.10, 0.36, 0, { top: CUT, worn: 0.03 }); void BRASS; }
  // --- Lamps: on the curbs, where the water doubles them; on long chains from the backbone ----------------------------------------------------------
  for (let k = 0; k < 4; k++) for (const e of [-1, 1]) m.lamp([e * (P + 0.13), CURB.high + 0.185, (POOLS[k].z0 + (k < 3 ? POOLS[k + 1].z1 : BASIN.z1)) / 2 + e * 0.12], 0.85, 0, true);
  for (const e of [-1, 1]) m.lamp([e * (P + 0.13), CURB.high + 0.185, BASIN.z0 - 0.13], 0.85, 0, true);
  for (const [z, y] of [[14.6, 3.5], [8.35, 3.3], [3.35, 3.5], [-1.65, 3.3], [-6.65, 3.5]] as const) for (const e of [-1, 1]) if ((Math.round(z * 2) + (e > 0 ? 0 : 1)) % 2 === 0 || Math.abs(z - 14.6) < 0.1 && e < 0) m.lamp([e * 3.55, y, z], 0.85, rib(0.62)[1] - y - 0.1);
  m.lamp([0, 3.0, z0 + 1.0], 0.8, RIDGE - 3.25);
  // (And by night one burns on the sill of every second window.)
  for (const e of [-1, 1]) for (let k = 0; k < 8; k++) if ((k + (e > 0 ? 1 : 0)) % 2 === 0 && !SIDES.some((s) => s.side === e && Math.abs(s.z - z0 - bay * (k + 0.5)) < 0.1)) m.lamp([e * (w + 0.13), sill + 0.19, z0 + bay * (k + 0.5) + e * 0.42], 0.62, 0, true);
  // --- Where the roof has let water through for a hundred years, salt has come down the wall with it: folds that hang one over the other, and a mound at their foot --------------------
  for (const [k, [e, zc, top, wide]] of ([[1, -9.17, 3.85, 0.34], [1, -0.66, 4.30, 0.27], [-1, 3.58, 4.34, 0.38], [-1, 9.17, 3.5, 0.30], [-1, -13.44, 4.1, 0.36]] as const).entries()) m.add("flow " + k, SINTER, 22, 22, (u, v) => {
    const s = k * 2.7, x = 2 * u - 1, y = top * v ** 1.15, h = y / top, half = wide * (0.50 + 0.30 * Math.sin(h * 5 + s) * h + 0.62 * Math.exp(-h * 6.5) + 0.22 * (1 - h)) * (1 - 0.72 * smooth(0.72, 1, h)) * (1 + 0.10 * Math.sin(h * 23 + s + x * 2)), round_ = Math.max(0, 1 - x * x);
    // (Folds that run down and swing a little; and steps, where it has set for a while.)
    const folds = 0.5 + 0.5 * Math.cos(x * 9.5 + 1.2 * Math.sin(h * 4.1 + s) + s), step = (h * 7 + 0.35 * Math.sin(x * 4 + s)) % 1, out = round_ ** 0.55 * (0.026 + 0.050 * folds * (1 - 0.6 * h) + 0.022 * (1 - step) ** 2 + 0.17 * Math.exp(-h * 9)) - 0.012;
    return [e * (w - out), y, zc + e * (x * half + 0.05 * Math.sin(h * 3 + s))]; }, (p) => [p[2] * 0.9 + k, p[1] * 0.45]);
  salted(surfaces);
  // --- For whoever walks ------------------------------------------------------------------------------------------------------------------
  const boxes: [number, number, number, number, number?][] = [], ways: [number, number, number, number][] = [[-w, z0, w, z1], [-gate, z1 - 0.9, gate, z1 + deep - 0.1]], feet: [number, number, number][] = []; for (let k = 1; k < 8; k++) for (const e of [-1, 1]) feet.push([e * (w - 0.30), z0 + bay * k, 0.36]);
  for (const { z0: a, z1: b } of POOLS) boxes.push([0, (a + b) / 2, P + C, (b - a) / 2 + C]);
  for (const s of surfaces) { const q = /^bench bay (-?1) (\d)$/.exec(s.name); if (q) boxes.push([+q[1] * (w - 0.30), z0 + bay * (+q[2] + 0.5), 0.30, 1.35]); }
  boxes.push([-4.75, 11.0, 0.44, 1.52], [4.72, -2.1, 0.44, 1.22], [-4.66, -14.35, 0.44, 1.22], [4.84, 13.85, 0.34, 0.75], [4.88, -10.58, 0.34, 0.75], [5.2, 12.3, 0.45, 0.6], [-5.25, -5.05, 0.35, 0.30], [-5.25, -8.25, 0.35, 0.25], [SLUICE.x, SLUICE.z, 0.24, 0.36]); feet.push([3.35, -0.2, 0.27], [-3.1, 6.2, 0.27]);
  const keep = keepIn({ free: ways, round: feet, boxes });
  return {
    name: "salt-hall", beyond, surfaces, lamps, openings, gate: { x: 0, z: z1 + 0.8, yaw: 0 }, side: 1024, bounces: 5, eyes: [4.3, 4.3], burn: [0.06, 0.42], white: [0.90, 1.0, 1.24], probes: { from: [-5.2, -2.6, -16.4], to: [5.2, 7.4, 18.4], step: 1.3, up: 1.7 },
    floor(x, z, y) {
      if (Math.abs(x) <= P && z < BASIN.from && z > BASIN.z0 - (y < -0.12 ? 0.62 : 0)) return Math.max(BASIN.floor, -BASIN.high * Math.ceil((BASIN.from - z) / BASIN.run)); if (Math.abs(x) < P && POOLS.some((q) => z > q.z0 && z < q.z1)) return -Infinity; return 0;
    },
    solid(at, y) {
      const B = 0.3, { z0: a, z1: b, from } = BASIN, down = y < -0.12;
      // On the steps and at the bottom of the basin.
      if (down) { at.x = clamp(at.x, -P + B, P - B); if (at.z < a + B) { if (Math.abs(at.x) < BASIN.hatch - 0.02) { at.x = clamp(at.x, -BASIN.hatch + B * 0.85, BASIN.hatch - B * 0.85); } else at.z = a + B; } return; }
      keep(at);
      // Round the basin, or in from the side of the gate: there one stands on its topmost step.
      if (at.z < b + 0.02 && Math.abs(at.x) < P - B + 0.02 && at.z > from - 0.6) return; const hx = P + C + B, za = a - C - B, zb = b + 0.12 + B * 0.5; if (Math.abs(at.x) < hx && at.z > za && at.z < zb) { const dx = hx - Math.abs(at.x), d0 = at.z - za, d1 = zb - at.z, enters = Math.abs(at.x) < P - B + 0.30; if (d1 < 0.35 && enters) { at.x = clamp(at.x, -P + B, P - B); return; } if (dx <= d0 && dx <= d1) at.x = Math.sign(at.x || 1) * hx; else if (d0 < d1) at.z = za; else at.z = zb; }
    },
  };
}
