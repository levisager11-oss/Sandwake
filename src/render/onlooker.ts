// The camera that looks on. Somebody comes running over the sand, climbs up behind one, is met by their own at the haven: from the place behind the aircraft one would see next to nothing of it.
// So for as long as that lasts the camera leaves its place and does what somebody would do who stands beside it with a lens: it goes to where whoever comes and the aircraft are in one picture,
// stays there, low, turns with them, and comes near for the climb. At the first touch, and as soon as they sit, it goes back round the aircraft to where it belongs.
//
// Where it stands is looked for once, among some twenty places round where they climb up: none in sand, rock or the aircraft, none that sees nothing. No picture in here, only where the eye is.
import { Euler, type Quaternion, type Vector3 } from "three";

export interface Spot { x: number; y: number; z: number }
export interface Scene {
  /** Which story it is a part of: whoever has turned away from it once is not asked again. */ of: object;
  /** They run to the aircraft; climb up; climb down at the haven and go to whoever comes out to them; stand before each other, and wave. */
  act: "comes" | "climbs" | "home" | "meets";
  /** The aircraft: the middle of what it stands on, the oval it takes up there (see run/stranded.ts), and how high its back is over that (m). */
  craft: Spot & { heading: number; long: number; wide: number; back: number; high: number };
  /** On which side of it: 1 the right one. */ side: 1 | -1;
  /** Round what the camera stands: where they climb up, or where they meet. */ pivot: Spot;
  seat: Spot;
  /** Their feet; where they come from (or whoever meets them does); and the feet of the other one. */ who: Spot; from: Spot; also: Spot | null;
}
/** What is in its way: what one stands on there, and how far the nearest thing is that one cannot go through (m). */
export interface Room { ground(x: number, z: number): number; stone(x: number, y: number, z: number): number }
export interface Screen { width: number; height: number; /** Towards the light. */ sun: Spot; /** Only a little turning, for those who get sick from more. */ calm: boolean; /** The plate with the result covers a part of it. */ plate: boolean }
export interface Onlooker {
  /** 0: all behind the aircraft, 1: all beside it. */ readonly share: number;
  /** Where it stands. */ readonly at: Spot;
  /** Somebody has touched something: for this story it is over. */ leave(): void;
  /** Once a picture. `scene`: what there is to be seen, if anything. `chase`: where the camera behind the aircraft is. `goes`: it may go there now; until then it only looks for a place to stand. */
  update(scene: Scene | null, room: Room, screen: Screen, chase: Spot, dt: number, goes?: boolean): void;
  /** From where the camera would be to where it is; gives back the angle of view (degrees). `craft`: the aircraft, as it is in this picture. */
  place(eye: Vector3, turn: Quaternion, fov: number, craft: { x: number; z: number; heading: number }): number;
}

const { min, max, abs, hypot, sin, cos, tan, atan: arc, atan2, PI } = Math;
const clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v, mix = (a: number, b: number, k: number): number => a + (b - a) * k;
const smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, soft = (t: number): number => min(1, t * t * t * (10 - 15 * t + 6 * t * t));
const wrap = (a: number): number => atan2(sin(a), cos(a)), RAD = PI / 180;

/** So long it takes to get there and back again, longer the farther it is round the aircraft: never faster than this (m/s); and back when somebody wants to fly (s). */
const GOES = [2.2, 3.8] as const, ARRIVES = 2.5 /* (at the haven: they climb down meanwhile) */, COMES = [1.7, 3.4] as const, PACE = 15, HURRIES = 1.3;
/** Its eye over the sand (m): as low as can be; higher only where a dune lies before them. */
const LIFTS = [1.35, 2.5, 4.2] as const;
/** So far it keeps from the hull, from rock, and from the sand when it goes round (m). */
const HULL = 1.7, ROCK = 1.3, SAND = 1.15;
/** With calm: so far the view turns at most (radians), and so slowly (rad/s). */
const TURNS = 0.5, SLOWLY = 0.35;
/** So much time in every picture goes into looking for a place (ms). */
const WORKS = 1.2;

interface Stand { way: number; lift: number; far: number; near: number; /** It begins to come nearer when they are so near (m). */ from: number }
/** How near it has come (0 to 1) when they are so far off. */
const nears = (s: Stand, away: number): number => 1 - smooth(s.from > 12 ? 3 : 0, s.from, away);

/** How far the edge of the hull is from its middle, that way (m), `more` farther out all round. */
function edge(c: Scene["craft"], way: number, more: number): number {
  // (The oval lies `back` behind the zero point: so far out along the way until one is through.)
  const on = cos(way - c.heading), out = sin(way - c.heading), l = c.long + more, w = c.wide + more, a = on * on / (l * l) + out * out / (w * w), b = on * c.back / (l * l), d = c.back * c.back / (l * l) - 1;
  return (-b + Math.sqrt(max(0, b * b - a * d))) / a;
}

export function createOnlooker(): Onlooker {
  let now: Scene | null = null, stand: Stand | null = null, left: object | null = null, u = 0, close = 0, room: Room = { ground: () => 0, stone: () => 99 }, screen: Screen = { width: 16, height: 9, sun: { x: 0, y: 1, z: 0 }, calm: false, plate: false }, dt = 0, hurried = false, takes = 3;
  const at: Spot = { x: 0, y: 0, z: 0 }, euler = new Euler(0, 0, 0, "YXZ"), view = { yaw: 0, pitch: 0, fov: 0, fresh: true }; let round = NaN, turns = 0, seeking: Generator<undefined, Stand | null> | null = null;

  /** Where it stands: `k` 0 as far off as at first, 1 near. */
  function eyeAt(s: Scene, { way, lift, far, near }: Stand, k: number, out: Spot): Spot { const d = mix(far, near, k); out.x = s.pivot.x + sin(way) * d; out.z = s.pivot.z - cos(way) * d; out.y = max(room.ground(out.x, out.z), s.pivot.y - 1.5) + lift; return out; }
  /** Nothing stands between the two. `through`: past the aircraft itself, too, is allowed. */
  function sees(e: Spot, p: Spot, s: Scene, through: boolean): boolean {
    const l = hypot(p.x - e.x, p.y - e.y, p.z - e.z), n = max(4, min(16, Math.ceil(l / 2.2))), { craft: c } = s, sn = sin(c.heading), cs = cos(c.heading);
    for (let k = 1; k < n; k++) {
      const t = k / n, x = mix(e.x, p.x, t), y = mix(e.y, p.y, t), z = mix(e.z, p.z, t); if (room.ground(x, z) > y - 0.12 || l * (1 - t) > 0.9 && room.stone(x, y, z) < 0.35) return false;
      if (!through) { const dx = x - c.x, dz = z - c.z; if (hypot((dx * sn - dz * cs + c.back) / (c.long * 0.85), (dx * cs + dz * sn) / (c.wide * 0.85)) < 1 && y < c.y + c.high) return false; }
    }
    return true;
  }
  /** The best place for it, or null: there is none from which one would see them. In small steps: asking for rock takes long, in a gorge above all. */
  function* look(s: Scene, chase: Spot): Generator<undefined, Stand | null> {
    const { craft: c, pivot: p, seat, from } = s, home = s.act === "home" || s.act === "meets", size = clamp((seat.y - c.y) / 2.3, 0.85, 1.75), fars = home ? [7.4] : screen.width > screen.height ? [8.8 * size] : [8.8 * size, 13 * size], near = home ? 5.6 : 5.0 * size, out = c.heading + s.side * PI / 2;
    const comes = atan2(from.x - p.x, p.z - from.z), l = hypot(from.x - p.x, from.z - p.z), behind = atan2(chase.x - c.x, c.z - chase.z), low = hypot(screen.sun.x, screen.sun.z), wide = 2 * arc(tan(RAD * (screen.width > screen.height ? 25 : 40)) * screen.width / screen.height * 0.8), e: Spot = { x: 0, y: 0, z: 0 }, all: { s: Stand; cost: number }[] = [];
    const between = (ax: number, az: number, bx: number, bz: number): number => abs(wrap(atan2(ax - e.x, e.z - az) - atan2(bx - e.x, e.z - bz)));
    // (An upright picture is narrow: there it may stand farther out, where whoever comes runs by it and on to the aircraft.)
    for (const far of fars) for (let k = -10; k <= 10; k++) {
      // On their side of the aircraft; at the haven round where they meet, between the aircraft and the gate.
      const way = home ? out + PI + k * 0.2 : out + k * 0.175, stand: Stand = { way, lift: 0, far, near, from: far > 9 * size ? 10 : 20 }; let cost = home ? 0.25 * abs(abs(k * 0.2) - 1.0) : 0.2 * abs(abs(k * 0.175) - 0.8), least = 99, there = true;
      for (const q of [0, 0.5, 1]) { eyeAt(s, stand, q, e); const a = atan2(e.x - c.x, c.z - e.z); if (hypot(e.x - c.x, e.z - c.z) < edge(c, a, HULL)) there = false; }
      if (!there) continue;
      // The aircraft and whoever comes in one picture, the nearer they are the more that counts; and never right in their way.
      for (const [d, much] of fars.length > 1 ? [[l, 0.15], [25, 0.25], [9, 3]] : [[l, 0.5], [25, 0.8], [9, 1.6]]) if (d <= l) { eyeAt(s, stand, home ? 0 : nears(stand, d), e); cost += much * max(0, between(p.x + sin(comes) * d, p.z - cos(comes) * d, seat.x, seat.z) - wide); }
      for (let d = 0; d <= l; d += 1.5) { eyeAt(s, stand, home ? 0 : nears(stand, d), e); least = min(least, hypot(e.x - p.x - sin(comes) * d, e.z - p.z + cos(comes) * d)); }
      if (least < 2.6) continue; cost += 0.28 * max(0, 5 - least);
      // Not a long way round, and not right against a low sun.
      eyeAt(s, stand, 0, e); cost += 0.22 * abs(wrap(atan2(e.x - c.x, c.z - e.z) - behind)) + 0.4 * low * max(0, -(sin(way) * screen.sun.x - cos(way) * screen.sun.z) / (low || 1));
      all.push({ s: stand, cost });
    }
    all.sort((a, b) => a.cost - b.cost);
    const chest = { x: p.x, y: p.y + 1.3, z: p.z }, start = { x: from.x, y: from.y + 1.3, z: from.z }, half = { x: (from.x + p.x) / 2, y: 0, z: (from.z + p.z) / 2 }; half.y = room.ground(half.x, half.z) + 1.3;
    for (const lift of LIFTS) {
      let best: Stand | null = null, least = Infinity;
      for (const { s: q, cost } of all) {
        if (cost >= least) break; yield; const here = { ...q, lift }; let ok = true, more = cost;
        for (const k of [1, 0]) { yield; eyeAt(s, here, k, e); if (room.stone(e.x, e.y, e.z) < ROCK || max(room.ground(e.x + 0.9, e.z), room.ground(e.x - 0.9, e.z), room.ground(e.x, e.z + 0.9), room.ground(e.x, e.z - 0.9)) > e.y - 0.7 || !sees(e, chest, s, false) || !home && !sees(e, seat, s, true)) { ok = false; break; } }
        if (!ok) continue;
        for (const k of [0.25, 0.5, 0.75]) { around(chase, e, k, c, c, along); if (room.stone(along.x, along.y, along.z) < ROCK) { ok = false; break; } }
        if (!ok) continue; yield; eyeAt(s, here, 0, e); if (!sees(e, half, s, false)) more += 0.5; if (!sees(e, start, s, false)) more += 0.25;
        if (more < least) { least = more; best = here; }
      }
      if (best) return best;
    }
    return null;
  }
  /** How long the way takes from the place behind the aircraft to where it stands, or back (s). */
  const lasts = (c: Scene["craft"], chase: Spot): number => { const a = hypot(at.x - c.x, at.z - c.z), b = hypot(chase.x - c.x, chase.z - c.z); return 1.875 * hypot(wrap(atan2(at.x - c.x, c.z - at.z) - atan2(chase.x - c.x, c.z - chase.z)) * (a + b) / 2, a - b, at.y - chase.y) / PACE; };
  const along: Spot = { x: 0, y: 0, z: 0 }, here: Spot = { x: 0, y: 0, z: 0 }, there: Spot = { x: 0, y: 0, z: 0 };
  /** From one place to another round the aircraft, never through it: `k` of the way. `by`: the angle between the two, if it is known. */
  function around(a: Spot, b: Spot, k: number, c: Scene["craft"], middle: { x: number; z: number }, out: Spot, by = NaN): number {
    const from = atan2(a.x - middle.x, middle.z - a.z), all = by === by ? by : wrap(atan2(b.x - middle.x, middle.z - b.z) - from), way = from + all * k, r = max(mix(hypot(a.x - middle.x, a.z - middle.z), hypot(b.x - middle.x, b.z - middle.z), k), edge(c, way, HULL) * min(1, k * 8));
    out.x = middle.x + sin(way) * r; out.z = middle.z - cos(way) * r; out.y = max(mix(a.y, b.y, k), room.ground(out.x, out.z) + SAND);
    // (Something has come between after all: over it.)
    for (let n = 0; n < 3; n++) { const d = room.stone(out.x, out.y, out.z); if (d < 1) out.y += (1 - d) * 1.4; } return all;
  }

  /** How much of the picture is free: its middle (-1 to 1, right and up) and half of its size. */
  function free(): { x: number; y: number; w: number; h: number } {
    const { width: W, height: H, plate } = screen; if (!plate) return { x: 0, y: 0, w: 0.84, h: W > H ? 0.80 : 0.66 };
    if (W / H > 1.25) { const p = (min(310, 0.46 * W) + 14) / W; return { x: -p, y: 0, w: (1 - p) * 0.84, h: 0.82 }; }
    const low = max(0.36, 1 - 462 / H), top = min(0.1, 72 / H); return { x: 0, y: 1 - low - top, w: 0.84, h: (low - top) * 0.92 };
  }
  /** Which way to look from there, and how wide, so that all of `who` is in the picture, and as much of `more` as fits. */
  function frame(e: Spot, who: readonly Spot[], more: readonly Spot[], least: number, most: number, out: { yaw: number; pitch: number; fov: number }): void {
    const f = free(), aspect = screen.width / screen.height, ref = atan2(who[0].x - e.x, e.z - who[0].z), box = [9, -9, 9, -9], all = [9, -9, 9, -9];
    const put = (b: number[], p: Spot): void => { const yaw = wrap(atan2(p.x - e.x, e.z - p.z) - ref), up = atan2(p.y - e.y, max(0.3, hypot(p.x - e.x, p.z - e.z))); b[0] = min(b[0], yaw); b[1] = max(b[1], yaw); b[2] = min(b[2], up); b[3] = max(b[3], up); };
    for (const p of who) { put(box, p); put(all, p); } for (const p of more) put(all, p);
    // How wide the lens has to be for that (the tangent of half its angle, up and down): what lies far aside in a picture takes up less of an angle there than in its middle.
    const span = (at: number, half: number, t: number): number => arc((at + half) * t) - arc((at - half) * t), holds = (b: number[], t: number): boolean => span(f.x, f.w, aspect * t) >= b[1] - b[0] && span(f.y, f.h, t) >= b[3] - b[2];
    const need = (b: number[], low: number, high: number): number => { if (holds(b, low)) return low; for (let k = 0; k < 12; k++) { const t = (low + high) / 2; if (holds(b, t)) high = t; else low = t; } return high; };
    const from = tan(RAD * least / 2), top = need(box, tan(RAD * most / 2), 3), t = need(all, from, top), turn = (at: number, half: number, wide: number, lo: number, hi: number, low: number, high: number): number => { const a = arc((at - half) * wide), b = arc((at + half) * wide); return clamp((low + high - a - b) / 2, min(hi - b, lo - a), max(hi - b, lo - a)); };
    out.fov = 2 * arc(t) / RAD; out.yaw = ref + turn(f.x, f.w, aspect * t, box[0], box[1], all[0], all[1]); out.pitch = turn(f.y, f.h, t, box[2], box[3], all[2], all[3]);
  }
  const one = { yaw: 0, pitch: 0, fov: 0 }, two = { yaw: 0, pitch: 0, fov: 0 }, up = (p: Spot, y: number): Spot => ({ x: p.x, y: p.y + y, z: p.z });
  function shows(s: Scene, e: Spot): void {
    const tall = screen.width < screen.height; if (s.act === "comes" || s.act === "climbs") { frame(e, [up(s.who, -0.15), up(s.who, 1.95)], [up(s.seat, 1.0), s.pivot], tall ? 46 : 33, tall ? 80 : 50, one); return; }
    // (First whoever climbs down, and the aircraft. Who comes running from the gate is waited for, not looked for: the picture opens to them as they come near, and lets go of the aircraft as whoever has climbed down walks away from it.)
    const pair = [up(s.who, -0.1), up(s.who, 2.1)], gone = smooth(3.2, 5.6, hypot(s.who.x - s.seat.x, s.who.z - s.seat.z)), seat = { x: mix(s.seat.x, s.who.x, gone), y: mix(s.seat.y + 0.6, s.who.y + 1, gone), z: mix(s.seat.z, s.who.z, gone) }, come = s.also ? smooth(13, 5, hypot(s.also.x - s.pivot.x, s.also.z - s.pivot.z)) : 0, other = s.also && { x: mix(s.who.x, s.also.x, come), y: mix(s.who.y, s.also.y, come), z: mix(s.who.z, s.also.z, come) };
    frame(e, pair, other ? [other, up(other, 1.9), seat] : [seat], tall ? 46 : 30, tall ? 72 : 48, one); if (!s.also) return;
    frame(e, [...pair, up(s.also, -0.1), up(s.also, 2.1)], [], tall ? 40 : 28, tall ? 78 : 52, two); const k = smooth(0, 1, close); one.yaw += wrap(two.yaw - one.yaw) * k; one.pitch = mix(one.pitch, two.pitch, k); one.fov = mix(one.fov, two.fov, k);
  }

  return {
    get share() { return screen.calm ? 0 : soft(u); }, at,
    leave() { if (now && left !== now.of) { left = now.of; hurried = true; } },
    update(scene, r, on, chase, step, goes = true) {
      room = r; screen = on; dt = step; if (dt <= 0) return;
      const wants = !!scene && scene.of !== left, away = goes || u > 0;
      if (scene && (wants || u > 0)) { const other = !now || now.of !== scene.of; if (other && u > 0 && now) { /* (First it goes back; then it can go to somebody else.) */ u = max(0, u - dt / COMES[0]); return; } now = scene; if (other) { stand = null; close = scene.act === "climbs" ? 1 : 0; view.fresh = true; round = NaN; turns = 0; hurried = false; seeking = screen.calm ? null : look(scene, { x: chase.x, y: chase.y, z: chase.z }); } }
      if (seeking && now) for (const until = performance.now() + WORKS; seeking && performance.now() < until;) {
        const q = seeking.next(); if (!q.done) continue; seeking = null; stand = q.value; if (!stand) { /* (There is nowhere it could stand.) */ left = now.of; break; }
        eyeAt(now, stand, 0, at); takes = lasts(now.craft, chase);
      }
      if (now) { const to = now.act === "climbs" || now.act === "meets" ? 1 : now.act === "comes" && stand ? nears(stand, hypot(now.who.x - now.pivot.x, now.who.z - now.pivot.z)) : 0; close += clamp(to - close, -0.7 * dt, 0.7 * dt); }
      if (now && stand) { eyeAt(now, stand, soft(clamp(close, 0, 1)), at); if (u === 1) takes = lasts(now.craft, chase); }
      u = clamp(u + (wants && scene.of !== left && away && (stand || screen.calm) ? dt / clamp(takes, GOES[0], now && (now.act === "home" || now.act === "meets") ? ARRIVES : GOES[1]) : -dt / (hurried ? HURRIES : clamp(takes, ...COMES))), 0, 1); if (u === 0 && !scene && abs(turns) < 1e-4) { now = null; stand = null; }
    },
    place(eye, turn, fov, craft) {
      if (!now) return fov; euler.setFromQuaternion(turn, "YXZ"); const yaw = -euler.y;
      if (screen.calm) {
        // It stays where it is, and the view goes after them a little.
        const want = u > 0 && left !== now.of ? clamp(wrap(atan2(now.who.x - eye.x, eye.z - now.who.z) - yaw) * 0.8, -TURNS, TURNS) : 0; turns += clamp((want - turns) * min(1, 1.6 * dt), -SLOWLY * dt, SLOWLY * dt); if (abs(turns) < 1e-4 && !want) return fov; euler.y -= turns; turn.setFromEuler(euler); return fov;
      }
      if (u <= 0 || !stand) return fov; const k = soft(u), c = now.craft; c.x = craft.x; c.z = craft.z; c.heading = craft.heading;
      // Round the aircraft on the side on which they are. (It may turn on its feet meanwhile: as long as nothing is left of the way back the shorter one is taken.)
      const direct = wrap(atan2(at.x - c.x, c.z - at.z) - atan2(eye.x - c.x, c.z - eye.z)); round = round === round && k < 1 ? round + wrap(direct - round) : direct; around(eye, at, k, c, c, along, round); shows(now, along);
      if (view.fresh) { view.fresh = false; view.yaw = one.yaw; view.pitch = one.pitch; view.fov = one.fov; } const ease = 1 - Math.exp(-6 * dt); view.yaw += wrap(one.yaw - view.yaw) * ease; view.pitch += (one.pitch - view.pitch) * ease; view.fov += (one.fov - view.fov) * ease;
      // Between the two it looks at what lies between what each of them looks at, as far off as the aircraft: so that stays in the picture all the way.
      const ahead = (from: Spot, a: number, b: number, far: number, out: Spot): void => { out.x = from.x + sin(a) * cos(b) * far; out.y = from.y + sin(b) * far; out.z = from.z - cos(a) * cos(b) * far; };
      ahead(eye, yaw, euler.x, hypot(eye.x - c.x, eye.z - c.z), here); ahead(along, view.yaw, view.pitch, hypot(along.x - c.x, along.z - c.z), there); const dx = mix(here.x, there.x, k) - along.x, dy = mix(here.y, there.y, k) - along.y, dz = mix(here.z, there.z, k) - along.z;
      eye.set(along.x, along.y, along.z); euler.set(atan2(dy, hypot(dx, dz)), -atan2(dx, -dz), euler.z * (1 - k), "YXZ"); turn.setFromEuler(euler); return mix(fov, view.fov, k);
    },
  };
}
