// The board of the game with stones, as somebody once cut it out of one piece of dark wood: its form, and what its surface looks like, painted once.
//
// The surface is laid out flat like a cloth: the top as it is, the sides folded outwards round it (`fold`). So form and picture know the same place, and there is no seam anywhere.
import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, RGBAFormat } from "three";
import { BOWL_L, BOWL_R, BOWL_X, LONG, midX, midZ, outward, PITCH, ROUND, ROW, TOP, WIDE, wood } from "../../inside/pebbles";
import { isBowl, PLACES } from "../../inside/stones";
import { rand2 } from "../../world/noise";

const TAU = Math.PI * 2, clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v, mix = (a: number, b: number, t: number): number => a + (b - a) * t;
const smooth = (a: number, b: number, v: number): number => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/** How round the upper edge is, and the corners as seen from above; how far the sides reach when they are folded outwards (m). */
const EDGE = 0.0075, CORNER = 0.030, ARC = EDGE * Math.PI / 2, FOLD = ARC + TOP - EDGE;
const IX = LONG / 2 - EDGE, IZ = WIDE / 2 - EDGE, IR = CORNER - EDGE;
/** What the painted cloth covers (m, to both sides of the middle), and how many points it has. */
export const CLOTH_X = IX + FOLD + 0.002, CLOTH_Z = IZ + FOLD + 0.002, SIZE = [1024, 498] as const;

/** Where the little boat lies: a shallow dish in the middle. */
export const DISH = 0.0335, DISH_DEEP = 0.0032;
const dish = (x: number, z: number): number => { const s = (x * x + z * z) / (DISH * DISH); if (s > 1.6) return 0; const a = DISH_DEEP * (1 - s); return -0.5 * (a + Math.sqrt(a * a + 6e-7)); };

export interface Folded { x: number; y: number; z: number; nx: number; ny: number; nz: number; /** How far down over the edge (m), below 0 on the top; and which way it folds. */ s: number; ox: number; oz: number }
/** Where a place of the cloth lies on the board, and which way the board looks there (without its hollows). */
export function fold(u: number, v: number, o: Folded): Folded {
  const ax = Math.abs(u) - (IX - IR), az = Math.abs(v) - (IZ - IR), bx = ax > 0 ? ax : 0, bz = az > 0 ? az : 0, l = Math.sqrt(bx * bx + bz * bz), s = (l > 0 ? l : Math.max(ax, az)) - IR; o.s = s;
  if (s <= 0) { o.x = u; o.y = TOP; o.z = v; o.nx = o.nz = o.ox = o.oz = 0; o.ny = 1; return o; }
  const nx = Math.sign(u) * bx / l, nz = Math.sign(v) * bz / l, a = Math.min(s / EDGE, Math.PI / 2), h = Math.sin(a), c = Math.cos(a); o.ox = nx; o.oz = nz;
  o.x = u - nx * s + nx * EDGE * h; o.z = v - nz * s + nz * EDGE * h; o.y = TOP - EDGE + EDGE * c - Math.max(0, s - ARC); o.nx = nx * h; o.nz = nz * h; o.ny = c; return o;
}

/** The form: places on the cloth and in space. Hollows are rings within rings, everything between them is flat, and the sides hang from the rim. */
export function* carve(): Generator<undefined, { at: Float32Array; lay: Float32Array; index: Uint16Array; /** The same from across a room: few of its points, and no others. */ far: Uint16Array }> {
  const at: number[] = [], lay: number[] = [], index: number[] = [], rough: number[] = [], f: Folded = { x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 0, s: 0, ox: 0, oz: 0 };
  const add = (u: number, v: number, y?: number): number => { fold(u, v, f); at.push(f.x, y ?? f.y, f.z); lay.push(u, v); return lay.length / 2 - 1; };
  // (Seen from above, every ring goes round against the clock: x to the right, z towards one.)
  const ring = (outer: number[], inner: number[], index_ = index): void => { const n = outer.length; for (let i = 0; i < n; i++) { const j = (i + 1) % n; if (outer[i] !== outer[j]) index_.push(outer[i], outer[j], inner[j]); if (lay[inner[i] * 2] !== lay[inner[j] * 2] || lay[inner[i] * 2 + 1] !== lay[inner[j] * 2 + 1]) index_.push(outer[i], inner[j], inner[i]); } };
  /** Which points of an outline are enough from far away: every fifth, and those where it turns. */
  const few = (b: readonly [number, number][]): ((all: number[]) => number[]) => { const n = b.length, keep = b.map((p, i) => { const a = b[(i + n - 1) % n], c = b[(i + 1) % n]; return i % 5 === 0 || Math.abs((p[0] - a[0]) * (c[1] - p[1]) - (p[1] - a[1]) * (c[0] - p[0])) > 1e-9; }); return (all) => all.filter((_, i) => keep[i]); };
  const line = (a: [number, number], b: [number, number], n: number, out: [number, number][]): void => { for (let i = 0; i < n; i++) out.push([mix(a[0], b[0], i / n), mix(a[1], b[1], i / n)]); };
  /** A piece of the top with one hollow in it: from its border to the rim, and down. `spine`: the middle nearest to a place; `way`: how far it is from there to the rim. */
  const cell = (border: [number, number][], spine: (x: number, z: number) => [number, number], rim: (cx: number, cz: number, dx: number, dz: number) => number, rings: number[], y: (x: number, z: number, q: number) => number): void => {
    const some = few(border); let before = border.map(([x, z]) => add(x, z, TOP)), last = before; for (const q of rings) { const now = border.map(([x, z]) => { const [cx, cz] = spine(x, z), l = Math.hypot(x - cx, z - cz), dx = (x - cx) / l, dz = (z - cz) / l, r = rim(cx, cz, dx, dz) * q, px = cx + dx * r, pz = cz + dz * r; return add(px, pz, y(px, pz, q)); }); ring(before, now); before = now; if (q === 1 || q === 0.96 || q === 0.70 || q === 0) { ring(some(last), some(now), rough); last = now; } }
  };
  const strip = 0.036, far = IZ, side = 3 * PITCH, N = 10, RINGS = [1.13, 1.05, 1, 0.95, 0.86, 0.70, 0.48, 0.24, 0];
  for (let h = 0; h < PLACES; h++) {
    const mx = midX(h), mz = midZ(h), b: [number, number][] = [], g = Math.sign(mz);
    if (!isBowl(h)) { const l = mx - PITCH / 2, r = mx + PITCH / 2, z0 = g > 0 ? strip : -far, z1 = g > 0 ? far : -strip; line([l, z1], [r, z1], N, b); line([r, z1], [r, z0], N, b); line([r, z0], [l, z0], N, b); line([l, z0], [l, z1], N, b); }
    else {
      const e = Math.sign(mx), c = IX - IR, d = far - IR, P = (x: number, z: number): [number, number] => [x * e, z * e], round = (a0: number, z: number): void => { for (let i = 0; i < 6; i++) { const a = a0 + i / 6 * Math.PI / 2; b.push(P(c + Math.cos(a) * IR, z - Math.sin(a) * IR)); } };
      // (From the corner next to the guest's row, along their side, up at the end and back again; on the inner side it has the same points as its neighbours.)
      line(P(side, far), P(c, far), 5, b); round(-Math.PI / 2, d); line(P(IX, d), P(IX, -d), 20, b); round(0, -d); line(P(c, -far), P(side, -far), 5, b); line(P(side, -far), P(side, -strip), N, b); line(P(side, -strip), P(side, strip), 4, b); line(P(side, strip), P(side, far), N, b);
    }
    cell(b, (x, z) => [mx, isBowl(h) ? clamp(z, -BOWL_L, BOWL_L) : mz], (cx, cz, dx, dz) => { const r = isBowl(h) ? BOWL_R : ROUND; return r / Math.sqrt(outward(h, cx + dx * r, cz + dz * r)); }, RINGS, (x, z) => wood(h, x, z)); yield;
  }
  { const b: [number, number][] = [], w = PITCH / 2; line([-w, strip], [w, strip], N, b); line([w, strip], [w, -strip], 4, b); line([w, -strip], [-w, -strip], N, b); line([-w, -strip], [-w, strip], 4, b); cell(b, () => [0, 0], () => DISH, [1.06, 0.96, 0.82, 0.5, 0], (x, z) => TOP + dish(x, z)); }
  for (const e of [-1, 1]) { const n = 25, x = (i: number): number => e * mix(PITCH / 2, side, i / n); const rows = [0, 1, 2, 3, 4].map((j) => Array.from({ length: n + 1 }, (_, i) => add(x(i), strip * (j / 2 - 1), TOP))); const four = (a: number, b: number, c: number, d: number, to: number[]): void => { if (e > 0) to.push(a, d, c, a, c, b); else to.push(a, c, d, a, b, c); }; for (let j = 0; j < 4; j++) for (let i = 0; i < n; i++) four(rows[j][i], rows[j][i + 1], rows[j + 1][i + 1], rows[j + 1][i], index); four(rows[0][0], rows[0][n], rows[4][n], rows[4][0], rough); }
  yield; // The sides, all round.
  { const b: [number, number][] = [], c = IX - IR, d = IZ - IR, round = (x: number, z: number, a0: number): void => { for (let i = 0; i < 6; i++) { const a = a0 - i / 6 * Math.PI / 2; b.push([x + Math.cos(a) * IR, z + Math.sin(a) * IR]); } };
    line([-side, IZ], [side, IZ], N * 6, b); line([side, IZ], [c, IZ], 5, b); round(c, d, Math.PI / 2); line([IX, d], [IX, -d], 20, b); round(c, -d, 0); line([c, -IZ], [side, -IZ], 5, b); line([side, -IZ], [-side, -IZ], N * 6, b); line([-side, -IZ], [-c, -IZ], 5, b); round(-c, -d, -Math.PI / 2); line([-IX, -d], [-IX, d], 20, b); round(-c, d, -Math.PI); line([-c, IZ], [-side, IZ], 5, b);
    const some = few(b); let before = b.map(([x, z]) => add(x, z, TOP)), last = before; for (const s of [ARC * 0.25, ARC * 0.5, ARC * 0.75, ARC, FOLD]) { const now = b.map(([x, z]) => { fold(x * (1 + 1e-6), z * (1 + 1e-6), f); let ox = f.ox, oz = f.oz; if (!ox && !oz) { if (Math.abs(x) > c && Math.abs(z) <= d + 1e-9) ox = Math.sign(x); else oz = Math.sign(z); } return add(x + ox * s, z + oz * s); }); ring(now, before); before = now; if (s === ARC * 0.5 || s === ARC || s === FOLD) { ring(some(now), some(last), rough); last = now; } } }
  return { at: new Float32Array(at), lay: new Float32Array(lay), index: new Uint16Array(index), far: new Uint16Array(rough) };
}

/** Smooth noise out of one table, quick to work out: about -1 to 1. `seed`: another piece of it. */
const TABLE = new Float32Array(65536);
function* shuffle(): Generator<undefined, void> { for (let i = 0; i < 65536; i++) { TABLE[i] = rand2(i & 255, i >> 8, 3) * 2 - 1; if ((i & 8191) === 8191) yield; } }
const clouds = (seed: number) => { const dx = seed * 37 + 0.5 | 0, dy = seed * 91 | 0; return (x: number, y: number): number => { const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const a = (j + dy & 255) << 8, b = (j + dy + 1 & 255) << 8, i0 = i + dx & 255, i1 = i0 + 1 & 255, p = TABLE[a | i0], q = TABLE[b | i0], m = p + (TABLE[a | i1] - p) * u; return m + (q + (TABLE[b | i1] - q) * u - m) * v; }; };

/** What time and many hands have made of it: two pictures over the cloth. The first: colour (as its root, so that dark wood has enough steps) and how much of the light of the room gets there; the second: which way it looks (x, z), how smooth it is, and how much dust lies there. */
export function* paintBoard(): Generator<undefined, [DataTexture, DataTexture]> {
  const [W, H] = SIZE, high = new Float32Array(W * H), look = new Uint8Array(W * H * 4), turn = new Uint8Array(W * H * 4), n1 = clouds(3), n2 = clouds(7), n3 = clouds(19), f: Folded = { x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 0, s: 0, ox: 0, oz: 0 }; yield* shuffle();
  const DX = 2 * CLOTH_X / W, DZ = 2 * CLOTH_Z / H;
  /** Waves as a child draws them, one row over the other: round troughs, and crests that lean the way they run. How far a place is from the next line (m); y goes down. */
  const wave = (t: number): number => { t -= Math.floor(t); return 0.5 - Math.sin(Math.PI * Math.pow(t, 1.45)); }, waves = (x: number, y: number, long: number, tall: number, apart: number, rows: number): number => {
    let best = 1; const j = Math.round(y / apart + (rows - 1) / 2); for (let k = Math.max(0, j - 1); k <= Math.min(rows - 1, j + 1); k++) { const t = x / long + k * 0.16, a = -tall * wave(t), slope = tall / long * (wave(t + 0.02) - wave(t - 0.02)) / 0.04, d = Math.abs(y - (k - (rows - 1) / 2) * apart - a) / Math.sqrt(1 + Math.min(slope * slope, 30)); if (d < best) best = d; } return best; };
  /** Two keys of brass hold a crack together that runs in from the end. */
  const crackAt = (x: number): number => 0.1315 + 0.0016 * n1(x * 31, 4.5) + 0.0006 * n1(x * 140, 9.5), KEYS = [0.312, 0.236];
  for (let j = 0; j < H; j++) {
    const v = (j + 0.5) * DZ - CLOTH_Z;
    for (let i = 0; i < W; i++) {
      const u = (i + 0.5) * DX - CLOTH_X, k = j * W + i, o = k * 4; fold(u, v, f); let { x, y, z } = f; const { s } = f; let deep = 0, worn = 0, foul = 0, free = 1, cut = 0, h = 0, brass = 0, gouge = 0;
      if (s <= 0.004) {
        const p = Math.abs(u) > 3 * PITCH ? u > 0 ? 6 : 13 : v > 0 ? clamp(Math.floor(u / PITCH + 3), 0, 5) : 12 - clamp(Math.floor(u / PITCH + 3), 0, 5), q = outward(p, u, v);
        if (q < 2.2) {
          deep = TOP - wood(p, u, v); h = -deep; y -= deep; const l = Math.sqrt(q);
          // Cut with a round gouge, bite by bite towards the middle; long since worn smooth, most of all at the bottom and on the rim.
          if (q < 1.1) { const g = 0.0118, a = u / g + 0.35 * n2(u * 60, v * 60), b = v / g, ai = Math.floor(a), bi = Math.floor(b); let d1 = 9, d2 = 9; for (let m = -1; m <= 1; m++) for (let n = -1; n <= 1; n++) { const e = a - ai - m - rand2(ai + m, bi + n, 71), w = b - bi - n - rand2(ai + m, bi + n, 72), d = e * e + w * w; if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; } gouge = smooth(1.02, 0.86, l) * (0.35 + 0.65 * smooth(0.2, 0.75, l)); h += 0.00125 * gouge * (Math.min(d1, 0.8) - 0.35); cut = 0.22 * gouge * smooth(0.12, 0, Math.sqrt(d2) - Math.sqrt(d1)); }
          worn = Math.exp(-(((l - 1.03) / 0.085) ** 2)) + 0.5 * smooth(0.55, 0.1, l); foul = smooth(0.62, 0.86, l) * smooth(1.0, 0.92, l); free = 1 - 0.40 * smooth(0.0005, 0.011, deep) + 0.07 * smooth(0.6, 0, l);
        }
        if (Math.abs(v) < 0.04) { const e = dish(u, v); h += e; y += e; const r = Math.sqrt(u * u + v * v); worn = Math.max(worn, Math.exp(-(((r - DISH) / 0.003) ** 2))); free -= 0.12 * smooth(DISH, DISH - 0.004, r); foul = Math.max(foul, 0.5 * smooth(0.029, 0.0325, r) * smooth(0.0345, 0.0325, r)); }
        // Between the rows lies the sea.
        const band = smooth(0.0385, 0.0405, Math.sqrt(u * u + v * v)) * smooth(0.2525, 0.2505, Math.abs(u)); if (band > 0 && Math.abs(v) < 0.021) { const d = waves(u, v, 0.030, 0.0050, 0.0098, 3), left = 0.55 + 0.45 * smooth(-0.5, 0.35, n1(u * 17 + 3, v * 40)), g = band * left * smooth(0.00105, 0.0002, d); h -= 0.00075 * g; cut = Math.max(cut, g); }
        // Along the edge a double line, scratched in with a rule.
        if (s > -0.016) { const d = Math.min(Math.abs(s + 0.0085 + 0.0003 * n1(u * 40, v * 40)), Math.abs(s + 0.0110 + 0.0003 * n1(u * 40 + 9, v * 40))), g = smooth(0.0007, 0.0002, d) * smooth(-0.75, 0.1, n2(u * 23, v * 23 + 5)); h -= 0.0005 * g; cut = Math.max(cut, g * 0.9); }
        if (v > 0.11 && u > 0.17) { const c = v - crackAt(u), w = 0.0009 * smooth(0.175, 0.30, u); for (const b of KEYS) { const a = Math.abs(u - b - 0.09 * (v - crackAt(b))), e = Math.abs(v - crackAt(b)), i = Math.min(0.0080 - e, (0.0020 + 0.40 * e - a) * 0.93); if (i > -0.0014) { brass = smooth(-0.0004, 0.0005, i); h -= 0.00025 * smooth(0.0009, 0.0001, Math.abs(i + 0.0003)); cut = Math.max(cut, 0.8 * smooth(0.0010, 0.0002, Math.abs(i + 0.0004))); } } if (brass < 0.5 && w > 0) { const g = smooth(w, w * 0.35, Math.abs(c)); h -= 0.0016 * g; cut = Math.max(cut, g); free *= 1 - 0.6 * g; } }
      } else if (Math.abs(f.oz) > 0.98 && Math.abs(u) < IX - 0.022) {
        // On both long sides the same waves, larger.
        const d0 = s - 0.0315; if (Math.abs(d0) < 0.0140) { const d = waves(u, d0, 0.0465, 0.0066, 0.0118, 2), g = smooth(0.0018, 0.0005, d) * (0.65 + 0.35 * smooth(-0.6, 0.2, n1(u * 15, d0 * 60 + 8))); h -= 0.0015 * g; cut = Math.max(cut, g); }
        const d = Math.abs(Math.abs(d0) - 0.0155), g = smooth(0.0008, 0.0002, d) * 0.8; h -= 0.0006 * g; cut = Math.max(cut, g);
      }
      // The edge was knocked about: it is round, a little different everywhere, and here and there something has broken off.
      const lip = Math.exp(-(((s - 0.005) / 0.0065) ** 2)); if (lip > 0.02) { worn = Math.max(worn, lip); const e = n1(u * 55, v * 55), b = smooth(0.62, 0.95, n2(u * 38 + 17, v * 38)); h -= lip * (0.0005 * e * e + 0.0016 * b); foul = Math.max(foul, 0.5 * b * lip); }
      h += 0.00030 * n1(u * 21, v * 27) + 0.00011 * n2(u * 60, v * 95);
      // The wood itself: a trunk that lay along the board, its middle below and behind. Whatever is cut into it cuts through its rings, and so they run round in every hollow.
      const bend = 0.010 * n1(x * 5.1, 2.5) + 0.0035 * n1(x * 17, z * 9 + 7), a = y + 0.085 + 0.12 * x * x + bend, b = z + 0.055 - 0.05 * x + 0.6 * bend, r = Math.sqrt(a * a + b * b) + 0.0011 * n2(x * 26, (y + z) * 60), at = r / 0.0043 + 1.6 * n1(r * 48, 3.5), year = Math.floor(at), t = at - year, dark = rand2(year, 5, 9), late = smooth(0.35, 0.92, t) * smooth(1.0, 0.95, t);
      const g = b / (a + 0.4 * Math.abs(b)) * 0.11, fibre = n3(x * 13, r * 1500) * 0.6 + n1(x * 34 + 40, g * 2100 + r * 900) * 0.4, pore = smooth(0.52, 0.80, n2(x * 75, g * 1300 + r * 1700)) * (1 - 0.5 * late), slow = n2(x * 4.2, r * 45 + 3) * 0.6 + n1(u * 9, v * 12 + 31) * 0.4;
      h -= 0.00010 * pore + 0.00005 * late; const c0 = u * 0.94 + v * 0.34, c1 = v * 0.94 - u * 0.34, e0 = u * 0.62 - v * 0.78, e1 = v * 0.62 + u * 0.78, hair = s < 0 ? Math.max(smooth(0.80, 0.92, n3(c0 * 11, c1 * 1100)), smooth(0.84, 0.94, n3(e0 * 15 + 90, e1 * 1000))) : 0;
      let tone = 0.47 + 0.24 * slow - (0.12 + 0.19 * dark) * late + 0.20 * fibre - 0.20 * pore - 0.13 * smooth(0.05, 0.75, n1(u * 7.3 + 60, v * 9.1)) + 0.13 * hair; if (worn > 0.02) tone += 0.22 * worn * (0.7 + 0.5 * n1(u * 70, v * 70)); tone -= 0.24 * foul + 0.07 * smooth(0.002, 0.016, deep); tone = clamp(tone, 0, 1.15);
      let R = mix(0.024, 0.182, tone), G = mix(0.0142, 0.108, tone * (0.93 + 0.07 * tone)), B = mix(0.0102, 0.0625, tone * tone * 0.4 + tone * 0.6);
      // Pale dust has settled in whatever was cut.
      const dust = cut < 0.01 ? 0 : clamp(cut * (0.34 + 0.35 * n1(u * 45, v * 45 + 77)) * (gouge > 0 ? 0.22 : 1), 0, 1), shut = 1 - 0.62 * cut * (gouge > 0 ? 0.25 : 1); R = mix(R * mix(1, 0.6, cut * 0.6), 0.36, dust * 0.55); G = mix(G * mix(1, 0.55, cut * 0.6), 0.265, dust * 0.55); B = mix(B * mix(1, 0.5, cut * 0.6), 0.170, dust * 0.55);
      if (brass > 0) { const m = 0.62 + 0.38 * n1(u * 90, v * 90), p = brass * (1 - 0.8 * smooth(0.5, 1, cut)); R = mix(R, 0.285 * m, p); G = mix(G, 0.195 * m, p); B = mix(B, 0.092 * m, p); }
      high[k] = h; look[o] = 255 * Math.sqrt(clamp(R, 0, 1)); look[o + 1] = 255 * Math.sqrt(clamp(G, 0, 1)); look[o + 2] = 255 * Math.sqrt(clamp(B, 0, 1)); look[o + 3] = 255 * clamp(free * shut, 0, 1);
      turn[o + 2] = 255 * (brass > 0.5 ? 0.66 : clamp(0.34 + 0.40 * worn + 0.14 * smooth(0.6, 0.1, foul) + 0.10 * n1(u * 26, v * 30 + 5) - 0.45 * cut - 0.25 * pore - 0.35 * dust - 0.12 * hair, 0.05, 0.86)); turn[o + 3] = 255 * 0.8 * brass; if ((i & 511) === 511) yield;
    }
  }
  for (let j = 0; j < H; j++) {
    const v = (j + 0.5) * DZ - CLOTH_Z, up = Math.min(H - 1, j + 1), down = Math.max(0, j - 1);
    for (let i = 0; i < W; i++) {
      const u = (i + 0.5) * DX - CLOTH_X, k = j * W + i, gu = (high[j * W + Math.min(W - 1, i + 1)] - high[j * W + Math.max(0, i - 1)]) / (2 * DX), gv = (high[up * W + i] - high[down * W + i]) / ((up - down) * DZ); fold(u, v, f); let nx: number, ny: number, nz: number;
      if (f.s <= 0) { nx = -gu; ny = 1; nz = -gv; } else { const go = gu * f.ox + gv * f.oz, gt = -gu * f.oz + gv * f.ox, tx = f.ox * f.ny, ty = -Math.sqrt(f.nx * f.nx + f.nz * f.nz), tz = f.oz * f.ny; nx = f.nx - go * tx + gt * f.oz; ny = f.ny - go * ty; nz = f.nz - go * tz - gt * f.ox; }
      const l = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz); turn[k * 4] = 127.5 + 127.5 * nx * l; turn[k * 4 + 1] = 127.5 + 127.5 * nz * l;
    }
    if ((j & 3) === 3) yield;
  }
  const made = [look, turn].map((d) => { const t = new DataTexture(d, W, H, RGBAFormat); t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t; }) as [DataTexture, DataTexture]; return made;
}

/** A small tile for looking close: speckles, veins and clouds of polished stone, and the fibres of wood. */
export function* paintGrain(): Generator<undefined, DataTexture> {
  const N = 256, d = new Uint8Array(N * N * 4), at = (seed: number, nx: number, ny: number): ((x: number, y: number) => number) => (x, y) => { x = x / N * nx; y = y / N * ny; const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const r = (a: number, b: number): number => rand2(a % nx, b % ny, seed), p = mix(r(i, j), r(i + 1, j), u), q = mix(r(i, j + 1), r(i + 1, j + 1), u); return mix(p, q, v); };
  const a = at(1, 6, 6), b = at(2, 14, 14), c = at(3, 40, 40), e = at(4, 90, 90), w = at(5, 5, 5), g = at(6, 13, 13), l = at(7, 10, 128), m = at(8, 22, 128);
  for (let j = 0; j < N; j++) { for (let i = 0; i < N; i++) { const o = (j * N + i) * 4, cloud = a(i, j) * 0.5 + b(i, j) * 0.3 + c(i, j) * 0.2, s = e(i, j) * 0.55 + c(i, j) * 0.45, vein = Math.abs(w(i, j) * 0.7 + g(i, j) * 0.3 - 0.5); d[o] = 255 * smooth(0.60, 0.76, s); d[o + 1] = 255 * smooth(0.035, 0.004, vein); d[o + 2] = 255 * clamp(0.5 + (cloud - 0.5) * 1.7, 0, 1); d[o + 3] = 255 * (0.6 * l(i, j) + 0.4 * m(i, j)); } if ((j & 3) === 3) yield; }
  const t = new DataTexture(d, N, N, RGBAFormat); t.wrapS = t.wrapT = RepeatWrapping; t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
