// What havens are built with: surfaces, openings, poles, ropes, cloth, written into one long list of
// points. One haven is one mesh, so everything it is made of shares one kind of point.
import { noise, rand2 } from "../../world/noise";

/** What things are made of. The shader knows them by these numbers. */
export const ROCK = 0, WASH = 1, WOOD = 2, IRON = 3, CLAY = 4, CLOTH = 5, ROPE = 6, ROOM = 7, LAMP = 8, SAND = 9, TURN = 10, POLE = 11, DRESSED = 12, SACK = 13, DEEP = 14, LIFT = 15, BOARD = 16, CRUST = 17, PALE = 18;
/** For the iron works: the flags on top of a table, what glows by itself, what goes round a level axle, what goes up and down with a beat, and lava. */
export const FLAGS = 19, HOT = 20, WHEEL = 21, BEAT = 22, LAVA = 23;
/** What lies there as lava does (instead of a dye): an old flow, a young one, slag, ore, coal. */
export const OLD = 0, YOUNG = 1, SLAG = 2, ORE = 3, COAL = 4;
/** What burns (instead of a dye): the fire in a hearth, iron that runs or slag, and light behind a slit. */
export const FIRE = 0, RUNNING = 1, STEADY = 2;
/** Leaves (see greens.ts). */
export const LEAF = 24;
/** No room behind a pane but a stair that leads down (instead of a dye of ROOM). Its places are told like those of a door: across, over the sill, half the width, height. */
export const STAIR = 1;
/** The same, but nobody lives there any more: no lamp burns on it. */
export const UNLIT = 2;
/** Boards are bare or painted in one of the dyes; these are what else lies in rows and courses: the marks of a landing table on
 * boards, reed, sheets of iron, and boards black with tar; and for those in the coast slates, slabs of stone, and the marks of a table on such. */
export const RAW_BOARD = 9, TABLE_BOARD = 10, REED = 11, SHEET = 12, TARRED = 13, SLATE = 14, PAVED = 15, TABLE_STONE = 16;
/** Iron can be brass that somebody polishes, or copper that has gone green (instead of a dye); a lamp can be the great one of cut glass. */
export const BRASS = 2, COPPER = 6, LENS = 1;
/** Rock that nobody has cut (instead of a dye): dark with varnish like the cliff. */
export const RAW = 1;
/** The rock of the canyon, in layers of red and cream (instead of a dye). */
export const RED = 2;
/** Walls of that rock: added to the dye of their plaster (see PALE in solid.ts). Dust as red as it comes splashing up on them. */
export const REDDISH = 16;
/** Slabs of it (a kind of BOARD, like PAVED). */
export const PAVED_RED = 17;
/** Great blocks of a paler, greyer stone (instead of a dye): what they are cut from by the sea. */
export const GRANITE = 1;
/** Dyes of cloth and paint. */
export const LINEN = 0, INDIGO = 1, OCHRE = 2, MADDER = 3, NIGHT = 4, ROSE = 5, SAGE = 6, BROWN = 7, BARE = 8;

export const clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v;
export const mix = (a: number, b: number, k: number): number => a + (b - a) * k;
export const smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const TAU = Math.PI * 2;

/** A lamp: where it is, how strong, how far it reaches (m), and how large its star is from afar (0: none). */
export interface Lamp { x: number; y: number; z: number; power: number; reach: number; star: number; dice: number;
  /** It stands out on the sand where nothing else is lit: only what is under it gets its light, and so high lies the ground there. */ ground?: (x: number, z: number) => number }
/** Somebody: where they stand, where they look, what they do and wear. */
export interface Person { x: number; y: number; z: number; turn: number; size: number; dice: number; dye: number; does: number; toX: number; toZ: number;
  /** What they carry (0: nothing). */
  bears: number;
  /** How high the place lies they go to; on a bridge also where its supports stand (shares of the way) and its
   * length (m). For an animal that walks: the height of the sand at one and two thirds of its way, and at its end. */
  run: [number, number, number, number] }
/** What people do: stand, walk to and fro, wave, sit, stand quite still until somebody has come, run to
 * meet them, hop about, keep the last lamp. */
export const STANDS = 0, WALKS = 1, WAVES = 2, SITS = 3, STARES = 4, RUNS = 5, HOPS = 6, KEEPS = 7;
export const BEARS_WATER = 1, BEARS_BUNDLE = 2, BEARS_LAMP = 3, BEARS_STAFF = 4, BEARS_LANCE = 5;
/** Where a bird sits. */
export interface Perch { x: number; y: number; z: number; size: number; dice: number }

export interface Spot { x: number; y: number; z: number; a: number; b: number; c: number; d: number; open: number }

/** Room for one haven: enough for the finest level. */
export const POINTS = 64500, CORNERS = 285000;

export class Kit {
  /** Of each point: its place; four numbers that mean something else for each stuff; the way it faces and
   * how open it lies to the sky (less than 0: the same, but of something small that fades early); and stuff, dice, lamplight, dye. */
  readonly places: Float32Array<ArrayBuffer>; readonly on: Float32Array<ArrayBuffer>; readonly faces: Int8Array<ArrayBuffer>; readonly how: Uint8Array<ArrayBuffer>; readonly index: Uint16Array<ArrayBuffer>;
  points = 0;
  /** Corners of what is always drawn, filled from the front, and of small things, filled from the back. */
  big = 0; small = 0;
  /** So many of the big ones are enough from very far away (0: all of them). */
  core = 0;
  /** So many of them, the first ones, are only there from very far away: rock that others draw better close by. */
  under = 0;
  /** Small things are left out from afar; but not those that stand on the table (from here on, out of the wall):
   * they are close to whoever has landed. */
  tiny = false; table = 1e9;
  /** Holes in the drawn rock: places and corners (see portal.ts). */
  readonly holes = new Float32Array(9000); readonly holeIndex = new Uint16Array(18000);
  holePoints = 0; holeCorners = 0;
  readonly lamps: Lamp[] = []; readonly people: Person[] = []; readonly beasts: Person[] = [];
  /** Places where birds like to sit, and where they circle when they have been startled. */
  readonly perches: Perch[] = []; readonly circle = { x: 0, y: 24, z: 40, r: 30 };
  /** The fire of a works whose lamps are white: it has a light of its own colour (see solid.ts). */
  readonly hearths: { x: number; y: number; z: number; power: number }[] = [];
  /** Threads of smoke: where each rises, how strong. */
  readonly smokes: { x: number; y: number; z: number; strong: number; steam?: boolean; /** From a great chimney: so wide where it begins (m). */ great?: number }[] = [];
  /** Flames over a furnace: how high. And sparks: how far they fly. */
  readonly flames: { x: number; y: number; z: number; high: number }[] = []; readonly sparks: { x: number; y: number; z: number; far: number; many: number }[] = [];
  /** Sand that trickles over edges: from, how wide, how deep it falls. */
  readonly falls: { x: number; y: number; z: number; wide: number; deep: number; /** It is water. */ wet?: boolean }[] = [];
  /** Where the rock has been cut away (across, up), and where something stands on the sand (across, up, out). */
  readonly cut: ((x: number, y: number) => boolean)[] = []; readonly built: ((x: number, y: number, z: number) => boolean)[] = [];
  /** How finely things are made: 0 to 2. */
  fine = 1;
  private at = 0; private shaken = 0;
  /** Cloth from now on is old and torn (1) or whole (0). */
  torn = 0;
  /** What the next pieces are made of. */
  stuff = ROCK; dice = 0; dye = 0;
  readonly spot: Spot = { x: 0, y: 0, z: 0, a: 0, b: 0, c: 0, d: 0, open: 1 };
  private readonly net = new Float32Array(9 * 4096);

  /** `most`, `corners`: room for so many of them (without it: for the largest haven). */
  constructor(readonly seed: number, private readonly most = POINTS, private readonly corners = CORNERS) {
    this.places = new Float32Array(most * 3); this.on = new Float32Array(most * 4); this.faces = new Int8Array(most * 4); this.how = new Uint8Array(most * 4); this.index = new Uint16Array(corners);
  }
  clear(seed: number, fine: number): void {
    (this as { seed: number }).seed = seed; this.fine = fine;
    this.gate = this.points = this.big = this.small = this.core = this.under = this.holePoints = this.holeCorners = this.at = this.shaken = this.other = 0; this.hoist = this.spin = this.wheel = this.beat = null;
    this.hearths.length = this.lamps.length = this.people.length = this.beasts.length = this.perches.length = this.smokes.length = this.flames.length = this.sparks.length = this.falls.length = this.cut.length = this.built.length = 0; this.tiny = false; this.torn = 0;
  }
  /** The next number of this haven's dice, 0 to 1. */
  roll(): number { return this.beside ? rand2(this.other++, this.seed, 887) : rand2(this.at++, this.seed, 881); }
  private other = 0; private beside = false;
  /** Does something with dice of its own, so that whatever is added to a haven leaves the rest of it as it was. */
  aside<T>(f: () => T): T { const before = this.beside; this.beside = true; try { return f(); } finally { this.beside = before; } }
  /** The same for something that is built in small steps after all the rest: not one number of what comes after it changes. */
  *apart(work: Generator<void>): Generator<void> { const { beside, other, shaken, dice, tiny, torn } = this; this.beside = true; this.other = 7000; this.shaken = 900000; this.tiny = false; try { yield* work; } finally { Object.assign(this, { beside, other, shaken, dice, tiny, torn }); } }
  /** What is built now hangs on a rope that goes up and down: from `low` upwards it is the rope itself, up to
   * where that is fast (`high`); it is pulled up by `way` metres. */
  hoist: { low: number; high: number; way: number; phase: number; /** So far out of the wall it goes on the way (m). */ out?: number } | null = null;
  /** What is built now goes round an upright axle at x, z, so many radians a second. (It throws no shadow: that would jump.) */
  spin: { x: number; z: number; speed: number; phase: number } | null = null;
  /** What is built now goes round a level axle through this place that points to (sin turn, cos turn), so many radians a second. */
  wheel: { x: number; y: number; z: number; turn: number; speed: number } | null = null;
  /** What is built now goes up by `way` metres and down again, `speed` times a second; `share`: how much of that each place does. */
  beat: { share: (x: number, y: number, z: number) => number; way: number; speed: number; phase: number } | null = null;
  /** Dice for what does not matter: how often it is asked hangs on how finely things are made. */
  shake(): number { return rand2(this.shaken++, this.seed, 883); }
  between(a: number, b: number): number { return a + (b - a) * this.roll(); }
  pick<T>(list: readonly T[]): T { return list[Math.floor(this.roll() * list.length) % list.length]; }
  chance(p: number): boolean { return this.roll() < p; }
  /** Unevenness that belongs to a place, about -1 to 1. */
  uneven(x: number, y: number, size: number, n = 0): number { return noise(x / size + 71.3 * n, y / size + this.seed % 97, 882); }
  use(stuff: number, dye = this.dye, dice = this.shake()): this { this.stuff = stuff; this.dye = dye; this.dice = dice; return this; }

  point(x: number, y: number, z: number, nx: number, ny: number, nz: number, a = 0, b = 0, c = 0, d = 0, open = 1): number {
    const n = this.points;
    if (n >= this.most) return n - 1;
    const o = n * 3, q = n * 4, l = 127 / (Math.hypot(nx, ny, nz) || 1);
    this.places[o] = x; this.places[o + 1] = y; this.places[o + 2] = z;
    this.faces[q] = nx * l; this.faces[q + 1] = ny * l; this.faces[q + 2] = nz * l; this.faces[q + 3] = this.tiny && z < this.table ? -1 - Math.round(clamp(open, 0, 1) * 127) : clamp(open, 0, 1) * 127;
    this.on[q] = a; this.on[q + 1] = b; this.on[q + 2] = c; this.on[q + 3] = this.stuff === CLOTH ? d + 4 * this.torn : d;
    this.how[q] = this.stuff; this.how[q + 1] = this.dice * 255; this.how[q + 2] = 0; this.how[q + 3] = this.dye;
    const up = this.hoist;
    if (up) { this.on[q] = y <= up.low ? 1 : clamp((up.high - y) / (up.high - up.low), 0, 1); this.on[q + 1] = up.way; this.on[q + 2] = up.phase; this.on[q + 3] = up.out ?? 0; this.how[q] = LIFT; this.how[q + 3] = this.stuff === POLE ? this.dye : this.stuff; }
    const round = this.spin;
    if (round) { this.on[q] = round.x; this.on[q + 1] = round.z; this.on[q + 2] = round.speed; this.on[q + 3] = round.phase; this.how[q] = TURN; this.how[q + 3] = this.stuff === POLE ? this.dye : this.stuff + 32 * Math.min(7, this.dye); }
    const wheel = this.wheel, beat = wheel ? null : this.beat;
    if (wheel) { this.on[q] = Math.cos(wheel.turn) * wheel.x - Math.sin(wheel.turn) * wheel.z; this.on[q + 1] = wheel.y; this.on[q + 2] = wheel.speed; this.on[q + 3] = wheel.turn; }
    if (beat) { this.on[q] = beat.share(x, y, z); this.on[q + 1] = beat.way; this.on[q + 2] = beat.speed; this.on[q + 3] = beat.phase; }
    if (wheel || beat) { this.how[q] = wheel ? WHEEL : BEAT; this.how[q + 3] = this.stuff === POLE ? this.dye : this.stuff + 32 * Math.min(7, this.dye); }
    this.points = n + 1;
    return n;
  }
  corner(a: number, b: number, c: number): void {
    if (this.big + this.small + 3 > this.corners || a === b || b === c || a === c) return;
    if (this.tiny && this.places[a * 3 + 2] < this.table) { const o = this.corners - this.small - 3; this.index[o] = a; this.index[o + 1] = b; this.index[o + 2] = c; this.small += 3; }
    else { const o = this.big; this.index[o] = a; this.index[o + 1] = b; this.index[o + 2] = c; this.big += 3; }
  }
  /** a, b, c, d go round the piece, against the clock as seen from its front. */
  quad(a: number, b: number, c: number, d: number): void { this.corner(a, b, c); this.corner(a, c, d); }

  /** A surface over a net of nu by nv pieces: `f` gives the spot for u, v from 0 to 1. Its front is where
   * u runs to the right while v runs up. It is shaded as one smooth piece. */
  sheet(nu: number, nv: number, f: (u: number, v: number, p: Spot) => void, around = false): void {
    const p = this.spot, net = this.net, W = nu + 1;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      p.a = p.b = p.c = p.d = 0; p.open = 1;
      f(i / nu, j / nv, p);
      const o = (j * W + i) * 8;
      net[o] = p.x; net[o + 1] = p.y; net[o + 2] = p.z; net[o + 3] = p.a; net[o + 4] = p.b; net[o + 5] = p.c; net[o + 6] = p.d; net[o + 7] = p.open;
    }
    const first = this.points;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const o = (j * W + i) * 8, l = (j * W + (i > 0 ? i - 1 : around ? nu - 1 : 0)) * 8, r = (j * W + (i < nu ? i + 1 : around ? 1 : nu)) * 8, d = (Math.max(0, j - 1) * W + i) * 8, u = (Math.min(nv, j + 1) * W + i) * 8;
      let ux = net[r] - net[l], uy = net[r + 1] - net[l + 1], uz = net[r + 2] - net[l + 2], vx = net[u] - net[d], vy = net[u + 1] - net[d + 1], vz = net[u + 2] - net[d + 2];
      // At a tip, where one side has shrunk to nothing, the neighbour row tells the direction.
      if (ux * ux + uy * uy + uz * uz < 1e-8) { const q = j < nv / 2 ? W * 8 : -W * 8; ux = net[r + q] - net[l + q]; uy = net[r + q + 1] - net[l + q + 1]; uz = net[r + q + 2] - net[l + q + 2]; }
      if (vx * vx + vy * vy + vz * vz < 1e-8) { const q = i < nu / 2 ? 8 : -8; vx = net[u + q] - net[d + q]; vy = net[u + q + 1] - net[d + q + 1]; vz = net[u + q + 2] - net[d + q + 2]; }
      this.point(net[o], net[o + 1], net[o + 2], uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx, net[o + 3], net[o + 4], net[o + 5], net[o + 6], net[o + 7]);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = first + j * W + i; this.quad(a, a + 1, a + 1 + W, a + W); }
  }

  /** A box: middle, half its size along its own axes, turned about the upright axis, then tipped forwards. The
   * grain runs along the longest side. `worn`: how much its corners are out of line. */
  box(x: number, y: number, z: number, hx: number, hy: number, hz: number, turn = 0, tip = 0, lean = 0, bottom = false): void {
    const c = Math.cos(turn), s = Math.sin(turn), ct = Math.cos(tip), st = Math.sin(tip), cl = Math.cos(lean), sl = Math.sin(lean);
    const put = (a: number, b: number, d: number, out: number[]): void => { const a1 = a * cl - b * sl, b1 = a * sl + b * cl, b2 = b1 * ct - d * st, d2 = b1 * st + d * ct; out[0] = c * a1 + s * d2; out[1] = b2; out[2] = -s * a1 + c * d2; };
    const p = [0, 0, 0], n = [0, 0, 0], along = hx >= hy && hx >= hz ? 0 : hy >= hz ? 1 : 2, h = [hx, hy, hz];
    for (let side = 0; side < 6; side++) {
      const ax = side >> 1, way = side & 1 ? 1 : -1;
      if (ax === 1 && way < 0 && !bottom) continue;
      const e = [0, 0, 0]; e[ax] = way; put(e[0], e[1], e[2], n);
      // Two axes across this side, so that it is seen from outside against the clock.
      const u = (ax + 1) % 3, v = (ax + 2) % 3, first = this.points;
      for (let k = 0; k < 4; k++) {
        const q = [0, 0, 0], su = (k === 1 || k === 2 ? 1 : -1) * way, sv = k > 1 ? 1 : -1; q[ax] = way * h[ax]; q[u] = su * h[u]; q[v] = sv * h[v];
        put(q[0], q[1], q[2], p);
        const m = u === along ? v : v === along ? u : u;
        this.point(x + p[0], y + p[1], z + p[2], n[0], n[1], n[2], along === ax ? q[u] : q[along], q[m] + side * 0.7, y + p[1], 0, ax === 1 && way < 0 ? 0.35 : 0.9);
      }
      this.quad(first, first + 1, first + 2, first + 3);
    }
  }

  /** A round pole through some places, its radius at each. It is never thinner than a hair in the picture. */
  pole(path: readonly (readonly [number, number, number])[], radius: readonly number[] | number, sides = 5, sway = 0, cap = false): void {
    let long = 0;
    const first = this.points, R = (i: number): number => typeof radius === "number" ? radius : radius[i], stuff = this.stuff, N = sides + 1;
    // Stuff and dye share a byte with what a pole is made of.
    this.stuff = POLE; const dye = this.dye; this.dye = stuff;
    let bx = 0, by = 0, bz = 0;
    for (let i = 0; i < path.length; i++) {
      const p = path[i], a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = Math.hypot(dx, dy, dz) || 1, tx = dx / l, ty = dy / l, tz = dz / l;
      if (i > 0) long += Math.hypot(p[0] - path[i - 1][0], p[1] - path[i - 1][1], p[2] - path[i - 1][2]);
      // Two directions across it, turned as little as possible from piece to piece.
      if (i === 0) { if (Math.abs(ty) < 0.8) { bx = tz; by = 0; bz = -tx; } else { bx = 0; by = -tz; bz = ty; } }
      const k = bx * tx + by * ty + bz * tz; bx -= tx * k; by -= ty * k; bz -= tz * k; const m = Math.hypot(bx, by, bz) || 1; bx /= m; by /= m; bz /= m;
      const cx = ty * bz - tz * by, cy = tz * bx - tx * bz, cz = tx * by - ty * bx, r = R(i);
      for (let q = 0; q <= sides; q++) { const g = q / sides * TAU, c = Math.cos(g), s = Math.sin(g), nx = bx * c + cx * s, ny = by * c + cy * s, nz = bz * c + cz * s; this.point(p[0] + nx * r, p[1] + ny * r, p[2] + nz * r, nx, ny, nz, r, long, sway * i / Math.max(1, path.length - 1), q / sides, 0.9); }
      if (i > 0) for (let q = 0; q < sides; q++) { const o = first + i * N + q; this.quad(o - N, o - N + 1, o + 1, o); }
    }
    if (cap) { const o = first + (path.length - 1) * N; for (let q = 1; q < sides - 1; q++) this.corner(o, o + q, o + q + 1); }
    this.stuff = stuff; this.dye = dye;
  }

  /** Something turned on a wheel: radius and height, from below upwards. */
  turned(x: number, y: number, z: number, rings: readonly (readonly [number, number])[], sides: number, open = 0.85, squash = 1, turn = 0): void {
    const n = rings.length - 1, c0 = Math.cos(turn), s0 = Math.sin(turn);
    this.sheet(sides, n, (u, v, p) => {
      const [r, h] = rings[Math.round(v * n)], a = -u * TAU, cx = Math.cos(a) * r, cz = Math.sin(a) * r * squash;
      p.x = x + cx * c0 - cz * s0; p.y = y + h; p.z = z + cx * s0 + cz * c0; p.a = u * TAU * r; p.b = h; p.c = h; p.open = open * (0.55 + 0.45 * Math.min(1, h * 1.6));
    }, true);
  }

  /** A rope through some places. It is drawn as a band that turns to the eye. */
  rope(path: readonly (readonly [number, number, number])[], half = 0.03, sway = 0): void {
    const first = this.points, stuff = this.stuff; this.stuff = ROPE;
    for (let i = 0; i < path.length; i++) {
      const p = path[i], a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)], t = i / (path.length - 1), amp = sway * 4 * t * (1 - t);
      for (const e of [-1, 1]) this.point(p[0], p[1], p[2], b[0] - a[0], b[1] - a[1], b[2] - a[2], e, half, amp, this.dice, 1);
      if (i > 0) { const o = first + i * 2; this.quad(o - 2, o - 1, o + 1, o); }
    }
    this.stuff = stuff;
  }
  /** A line that hangs between two places. */
  hang(a: readonly [number, number, number], b: readonly [number, number, number], sag: number, n: number): [number, number, number][] {
    return Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return [mix(a[0], b[0], t), mix(a[1], b[1], t) - sag * 4 * t * (1 - t), mix(a[2], b[2], t)]; });
  }

  lamp(x: number, y: number, z: number, power = 1, reach = 7, star = 1): void { this.lamps.push({ x, y, z, power, reach, star, dice: this.roll() }); }

  /** A piece of the drawn rock that is taken away: a net of places just before it (see portal.ts). */
  hole(nu: number, nv: number, f: (u: number, v: number, p: Spot) => void): void {
    const first = this.holePoints, p = this.spot, W = nu + 1;
    if ((first + W * (nv + 1)) * 3 > this.holes.length || this.holeCorners + nu * nv * 6 > this.holeIndex.length) return;
    // The same net once more, dark and behind everything: where one can look past what is built into the
    // hole, there is deep shade.
    const stuff = this.stuff, back = this.points; this.stuff = DEEP;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { f(i / nu, j / nv, p); this.holes.set([p.x, p.y, p.z], this.holePoints++ * 3); this.point(p.x, p.y, p.z, 0, 0, 1, 9, 9, 0, 0, 0.16); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const n = j * W + i, a = first + n; this.holeIndex.set([a, a + 1, a + 1 + W, a, a + 1 + W, a + W], this.holeCorners); this.holeCorners += 6; this.quad(back + n, back + n + 1, back + n + 1 + W, back + n + W); }
    this.stuff = stuff;
  }

  /** The corners of the gate on the table: they lie behind those of `under`. Whoever stands near it sees a finer one instead (doorway.ts). */
  gate = 0;
  /** Puts the small things right behind the big ones, so that both can be drawn in one go; and before them those of the gate, the last ones that were built. */
  close(): void {
    const { index, under, big, gate } = this;
    if (gate) { const last = index.slice(big - gate, big); index.copyWithin(under + gate, under, big - gate); index.set(last, under); if (this.core) this.core += gate; }
    index.copyWithin(big, this.corners - this.small);
  }

  /** Lets the lamps shine on everything that has been built, a little at a time. `from`: only on the points from there on. */
  *light(from = 0): Generator<void> {
    // (Many are only seen, and give no light.)
    const { places, faces, how } = this, lamps = this.lamps.filter((l) => l.power > 0);
    for (let n = from; n < this.points; n++) {
      if ((n & 255) === 255) yield;
      const q = n * 4, o = n * 3, stuff = how[q];
      if (stuff === ROOM || stuff === LAMP || stuff === DEEP || stuff === HOT) continue;
      const x = places[o], y = places[o + 1], z = places[o + 2], soft = stuff === ROPE || stuff === CLOTH ? 1 : 0;
      let sum = 0;
      for (const l of lamps) {
        const dx = l.x - x, dy = l.y - y, dz = l.z - z, d2 = dx * dx + dy * dy + dz * dz;
        if (d2 > l.reach * l.reach * 4) continue;
        const d = Math.sqrt(d2) + 1e-3, c = (dx * faces[q] + dy * faces[q + 1] + dz * faces[q + 2]) / 127 / d, facing = soft ? 0.35 + 0.5 * Math.abs(c) : Math.max(0, c * 0.85 + 0.15);
        const fade = 1 - Math.min(1, d / (l.reach * 2));
        sum += l.power * facing * fade * fade / (0.35 + d2 / (l.reach * l.reach) * 9);
      }
      // Kept as a root: dim light needs the finer steps.
      how[q + 2] = Math.min(255, Math.sqrt(sum * 0.5) * 255);
    }
  }
}
