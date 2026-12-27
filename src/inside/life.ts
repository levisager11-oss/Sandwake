// Who lives in a haven, and what they do: everybody has a place and a reason to be there, looks up when somebody comes near, and goes on. One of them notices a guest who has seen everything but the one thing worth seeing, gets up, beckons, and
// walks ahead. No picture and no sound in it: it only says who is where, does what, looks at whom and speaks.
import { BENCH, HALL } from "./dunes/hall";
import { HEARTH } from "./dunes/hearth";
import { HIDDEN } from "./dunes/hidden";
import { LOFT } from "./dunes/loft";
import { REST } from "./dunes/rest";
import type { Does, Mask, Somebody } from "./folk";
import { clamp, type P3 } from "./form";
import type { House } from "./house";

export type Mood = "greets" | "mutters" | "calls" | "laughs" | "hums" | "hushes" | "thinks" | "agrees";
export interface Guest { x: number; y: number; z: number; yaw: number; pace: number }
export interface Said { who: number; mood: Mood }
export interface Life {
  /** Always the same people at the same places of the list; `null`: not here at this hour. */
  readonly people: readonly (Somebody | null)[];
  /** What has been said since the last step. */
  readonly said: Said[];
  /** The guest has been in the hidden room. */
  readonly found: boolean;
  /** Who is beckoning or leading the way just now (their place in the list), or -1. */
  readonly leads: number;
  step(dt: number, guest: Guest): void;
  /** A storm passes over the roof, 0 to 1: they look up for a moment, and speak less. */
  over: number;
  /** Nobody is walked through: keeps the guest out of whoever stands there. */
  solid(at: { x: number; z: number }, y: number): void;
  /** Who plays against the guest sits at the board, and does what the game says (or nothing in particular: null). */
  readonly player: number; plays(how: Partial<Pick<Somebody, "at" | "does" | "looks" | "nods">> | null): void;
}
/** Somebody's place: in which part, where, what they do there. `way`: they go about, from one place to the next, and do something at each for so many seconds. */
interface Place { part: number; x: number; z: number; y?: number; yaw: number; does: Does; seat?: number; at?: P3 }
interface One { me: Somebody; home: Place; round: readonly (Place & { stays: number })[]; to: number; left: number; path: { x: number; z: number }[]; looksFor: number; greeted: number; says: number; /** How long they have been going after something else than their work. */ idle: number }
/** After so many seconds somebody beckons who has not been near the hidden room; so long they wait for one to follow; and so near one has to be. */
export const PATIENCE = 120, WAITS = 34, NEAR = 4.2;
/** Nobody comes nearer to the guest than that by themselves (m); and so far before a seat one stands up. */
const CLOSE = 0.98, BEFORE = 0.58;
/** So much room somebody takes, with cloak and elbows: nearer than that the guest does not get (m). */
export const ROOM = 0.86;
const PACE = 1.05, turn = (from: number, to: number, most: number): number => { const d = Math.atan2(Math.sin(to - from), Math.cos(to - from)); return from + clamp(d, -most, most); }, toward = (dx: number, dz: number): number => Math.atan2(dx, -dz);

/** Round the well, on the way everybody takes: places one can walk between in a straight line. */
const RING = [[0, 11.0], [4.8, 8.2], [8.2, 1.7], [6.4, -5.6], [1.2, -8.0], [-6.8, -4.9], [-8.6, 0.6], [-5.6, 6.9]] as const;
/** Through the loft: round the ends of the sails, to the last one. */
export const WEAVE = [[0, 13.0], [0, 14.9], [1.35, 16.05], [-1.65, 17.55], [1.75, 19.05], [-1.15, 20.45], [1.35, 21.15]] as const;

export function newLife(house: House, seed: number, hour: number): Life {
  let s = (Math.abs(seed) % 2147483646) + 1; const dice = (): number => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 4; i++) dice();
  const at = (name: string): number => house.parts.findIndex((p) => p.name === name), LO = at("loft"), HE = at("hearth"), RE = at("rest"), HI = at("hidden"), o = { x: 0, z: 0 }, night = hour < 6.2 || hour > 20.5, put = (k: number, x: number, z: number): { x: number; z: number } => { house.back(k, x, z, o); return { x: o.x, z: o.z }; };
  let by: Guest = { x: 1e9, y: 0, z: 1e9, yaw: 0, pace: 0 };
  const all: (One | null)[] = [], said: Said[] = [], masks: Mask[] = ["veil", "leather", "brass", "veil", "glass", "leather"];
  const place = (p: Place): { x: number; z: number; yaw: number; at: P3 | null } => { const q = put(p.part, p.x, p.z), t = house.parts[p.part].turn; let a: P3 | null = null; if (p.at) { const w = put(p.part, p.at[0], p.at[2]); a = [w.x, p.at[1], w.z]; } return { ...q, yaw: p.yaw - t, at: a }; };
  function add(home: Place, more: { mask?: Mask; round?: One["round"]; there?: boolean } = {}): number {
    if (more.there === false) { all.push(null); return all.length - 1; }
    const h = place(home), id = Math.floor(dice() * 1e6); all.push({ me: { id, mask: more.mask ?? masks[Math.floor(dice() * masks.length)], x: h.x, y: home.y ?? 0, z: h.z, yaw: h.yaw, does: home.does, pace: 0, looks: null, at: h.at, seat: home.seat ?? 0, speaks: 0, nods: 0 }, home, round: more.round ?? [], to: 0, left: 3 + dice() * 9, path: [], looksFor: 0, greeted: 0, says: 4 + dice() * 20, idle: 0 }); return all.length - 1;
  }
  const polar = (a: number, r: number, yaw = 0): Pick<Place, "part" | "x" | "z" | "yaw"> => ({ part: 0, x: Math.sin(a) * r, z: Math.cos(a) * r, yaw: Math.PI - a + yaw }), D = Math.PI / 180;
  // --- Who is there ---------------------------------------------------------------------------------------------------------
  const zf = HEARTH.z1 - 0.98; add({ part: HE, x: -0.42, z: zf - 0.42, yaw: Math.PI - 0.16, does: "stirs", at: [0, 1.16, HEARTH.z1 - 0.50] });
  add({ part: HE, x: 0.98, z: 16.60, yaw: Math.PI / 2, does: "kneads", at: [1.60, 0.86, 16.55] }, { there: !night }); add({ part: HE, x: -1.75, z: 18.25, yaw: Math.PI - 0.95, does: "tends", seat: 0.42, at: [-0.95, 0.45, HEARTH.z1 - 0.85] });
  const mender = add({ part: LO, x: -2.35, z: 15.15, yaw: Math.PI / 2 - 0.25, does: "sews", seat: 0.34 });
  add({ part: LO, x: 2.35, z: 15.32, yaw: 0, does: "stands", at: [2.35, 0.8, 14.6] }, { there: !night });
  const [tx, tz] = REST.table, player = add({ part: RE, x: tx, z: tz - 0.70, yaw: Math.PI, does: "squats", y: 0.15 }); add({ part: RE, x: tx - 1.22, z: tz + 0.28, yaw: Math.PI / 2, does: "squats", y: 0.14 }, { there: dice() < 0.7 }); add({ part: RE, x: REST.w + 0.66, z: 17.18, yaw: 0, does: "sleeps", y: 0.60 });
  // In the hall: somebody carries water from the basin to the hearth and comes back for more; two stand and talk; one sits under the arcade; one leans on the gallery's rail.
  const door = house.parts[HE].turn, basin: Place & { stays: number } = { part: 0, x: 0.95, z: -5.05, yaw: 0, does: "stands", stays: 5 };
  add({ part: 0, x: 0.95, z: -5.05, yaw: 0, does: "carries" }, { round: [basin, { ...polar(door, 11.0), does: "carries", stays: 0.2 }, { part: HE, x: -1.95, z: 15.9, yaw: -Math.PI / 2, does: "carries", stays: 6 }, { ...polar(door, 11.0), does: "carries", stays: 0.2 }] });
  /* (By the well, off the way that everybody takes.) */ const talk = 121 * D; add({ ...polar(talk, 5.35), yaw: Math.PI - talk + 1.35, does: "stands" }, { there: !night }); add({ ...polar(talk + 0.185, 5.2), yaw: Math.PI - talk - 1.55, does: "stands" }, { there: !night });
  const free = [1, 3, 4, 6, 7, 9], bay = free[Math.floor(dice() * free.length)], ab = (57 + 24.818 * (bay + 0.5)) * D, sitter = add({ ...polar(ab + 0.035, HALL.r - BENCH.deep * 0.55), yaw: -ab - 0.035, does: "sits", seat: BENCH.high });
  add({ ...polar(210 * D, HALL.inner + 0.42), y: HALL.floor, yaw: -210 * D, does: "stands" });
  // The one with the mask of green glass is in one haven of three, and never where one would look for them.
  if (Math.floor(dice() * 3) === 0) { const k = Math.floor(dice() * 3); add(k === 0 ? { part: HI, x: HIDDEN.x - 1.9, z: HIDDEN.z + 1.35, yaw: Math.PI + 0.9, does: "studies", at: [HIDDEN.x - 2.45, 1.5, HIDDEN.z + 1.75] } : k === 1 ? { ...polar(-14.5 * D, 11.9), y: HALL.floor, yaw: Math.PI + 14.5 * D, does: "stands" } : { part: HE, x: -2.35, z: 17.25, yaw: Math.PI - 1.0, does: "stands" }, { mask: "green" }); } else all.push(null);

  // --- How they get from one place to another -------------------------------------------------------------------------------------
  const nearest = (x: number, z: number): number => RING.reduce((b, p, i) => Math.hypot(p[0] - x, p[1] - z) < Math.hypot(RING[b][0] - x, RING[b][1] - z) ? i : b, 0);
  function pathTo(m: { x: number; z: number }, to: Place): { x: number; z: number }[] {
    const from = house.part(m.x, m.z), end = put(to.part, to.x, to.z), out: { x: number; z: number }[] = []; let x = m.x, z = m.z;
    const go = (q: { x: number; z: number }): void => { out.push(q); x = q.x; z = q.z; };
    if (from === to.part && from !== 0) { if (from === LO) { house.into(LO, x, z, o); const a = weaveAt(o.z), b = weaveAt(to.z); for (let i = a; i !== b; i += Math.sign(b - a)) go(put(LO, WEAVE[i][0], WEAVE[i][1])); } go(end); return out; }
    if (from !== 0) { if (from === LO) { house.into(LO, x, z, o); for (let i = weaveAt(o.z); i >= 1; i--) go(put(LO, WEAVE[i][0], WEAVE[i][1])); } else if (from === RE) go(put(RE, 0.75, 15.3)); go(put(from, 0, 14.7)); go(put(from, 0, 8.3)); } else if (Math.hypot(x, z) > 8.9) { const k = 8.3 / Math.hypot(x, z); go({ x: x * k, z: z * k }); }
    // (Between the pillars one goes straight in and out.)
    const goal = to.part === 0 ? end : put(to.part, 0, 11.0), far = Math.hypot(goal.x, goal.z), entry = far > 8.9 ? { x: goal.x * 8.3 / far, z: goal.z * 8.3 / far } : goal; { const a = nearest(x, z), b = nearest(entry.x, entry.z), n = RING.length, way = (b - a + n) % n <= n / 2 ? 1 : -1; if (Math.hypot(entry.x - x, entry.z - z) > 2.6) for (let i = a, k = 0; k <= n; k++, i = (i + way + n) % n) { go({ x: RING[i][0], z: RING[i][1] }); if (i === b) break; } }
    go(entry); if (entry !== goal) go(goal); if (to.part !== 0) { go(put(to.part, 0, 14.7)); if (to.part === LO) for (let i = 2; i <= weaveAt(to.z); i++) go(put(LO, WEAVE[i][0], WEAVE[i][1])); go(end); } return out;
  }
  const weaveAt = (z: number): number => { let b = 1; for (let i = 1; i < WEAVE.length; i++) if (WEAVE[i][1] <= z + 0.35) b = i; return b; };
  /** One step along their way; true once they are there. They wait for whoever stands before them, but not for long: then they go round them. */
  /** Two who meet pass each other on the right, and nobody walks through anybody. */
  function aside(p: One, dt: number): void {
    const { me } = p, fx = Math.sin(me.yaw), fz = -Math.cos(me.yaw);
    for (const q of all) {
      if (!q || q === p || Math.abs(q.me.y - me.y) > 1.2 || q.me.does === "sleeps") continue; const dx = q.me.x - me.x, dz = q.me.z - me.z, d = Math.hypot(dx, dz) || 1e-6; if (d > 1.7) continue; const ahead = (dx * fx + dz * fz) / d, right = -dx * fz + dz * fx;
      if (ahead > 0.2 && Math.abs(right) < 0.7) { const k = 0.9 * dt * (1 - d / 1.9) * (right > 0.25 ? -1 : 1); me.x -= fz * k; me.z += fx * k; } if (d < 0.62) { const k = Math.min(1.3 * dt, 0.62 - d); me.x -= dx / d * k; me.z -= dz / d * k; }
    }
  }
  function walkOn(p: One, dt: number, guest: Guest, pace = PACE): boolean {
    const { me } = p; { /* (If the guest stands just where they wanted to go by, they go by elsewhere.) */ let n = p.path[0]; while (p.path.length > 1 && Math.hypot(guest.x - n.x, guest.z - n.z) < 1.1 && Math.hypot(me.x - n.x, me.z - n.z) < 2.6) { p.path.shift(); n = p.path[0]; } }
    const q = p.path[0]; if (!q) { me.pace = 0; return true; } const dx = q.x - me.x, dz = q.z - me.z, d = Math.hypot(dx, dz), gx = guest.x - me.x, gz = guest.z - me.z, g = Math.hypot(gx, gz), blocked = g < 1.25 && Math.abs(guest.y - me.y) < 1.5 && (gx * dx + gz * dz) / Math.max(g * d, 1e-6) > 0.35;
    p.idle = blocked ? p.idle + dt : Math.max(0, p.idle - 0.6 * dt);
    if (p.idle > 0.7 && d > 0.3 && g < 1.5) {
      // To the side on which they pass anyway, and forwards; and not into a wall.
      const side = gx * dz - gz * dx > 0 ? 1 : -1, k = g < 1.15 ? 1.7 : 0.7, ax = dx / d - side * dz / d * k, az = dz / d + side * dx / d * k, l = Math.hypot(ax, az); me.yaw = turn(me.yaw, toward(ax, az), 4 * dt); me.pace += (0.75 - me.pace) * (1 - Math.exp(-5 * dt)); me.x += ax / l * me.pace * dt; me.z += az / l * me.pace * dt; if (g < CLOSE) { me.x -= gx / Math.max(g, 1e-6) * Math.min(1.4 * dt, CLOSE - g); me.z -= gz / Math.max(g, 1e-6) * Math.min(1.4 * dt, CLOSE - g); } house.solid(me, me.y, () => true); return false;
    }
    me.yaw = turn(me.yaw, toward(dx, dz), 3.4 * dt); const ahead = Math.max(0, Math.cos(me.yaw - toward(dx, dz))), want = blocked ? 0 : pace * ahead ** 2 * (p.path.length === 1 ? clamp(d / 0.5, 0.25, 1) : 1); me.pace += (want - me.pace) * (1 - Math.exp(-5 * dt)); const step = Math.min(d, me.pace * dt); if (d > 1e-6) { me.x += dx / d * step; me.z += dz / d * step; } { const ex = me.x - guest.x, ez = me.z - guest.z, e = Math.hypot(ex, ez); if (e < CLOSE && Math.abs(guest.y - me.y) < 1.5) { const k = Math.min(1.4 * dt, CLOSE - e) / Math.max(e, 1e-3); me.x += ex * k; me.z += ez * k; } } aside(p, dt); me.y = Math.max(0, house.floor(me.x, me.z, me.y));
    if (d < (p.path.length > 1 ? 0.30 : 0.06)) { p.path.shift(); if (!p.path.length) { me.pace = 0; return true; } } return false;
  }
  const before = (h: Place): Place => (h.seat ?? 0) > 0.15 ? { ...h, x: h.x + Math.sin(h.yaw) * BEFORE, z: h.z - Math.cos(h.yaw) * BEFORE } : h;
  const settle = (p: One, h: Place, dt: number): void => { const g = place(h), { me } = p; /* (Where the guest stands they do not go; they do it from where they are.) */ if (p.round.length && Math.hypot(by.x - g.x, by.z - g.z) < CLOSE && Math.hypot(me.x - g.x, me.z - g.z) > 0.05) { g.x = me.x; g.z = me.z; } me.x += (g.x - me.x) * Math.min(1, 3 * dt); me.z += (g.z - me.z) * Math.min(1, 3 * dt); me.yaw = turn(me.yaw, g.yaw, 2.6 * dt); me.does = h.does; me.at = g.at; me.seat = h.seat ?? 0; me.y = h.y ?? 0; me.pace = 0; };
  const speak = (n: number, mood: Mood): void => { said.push({ who: n, mood }); all[n]!.me.speaks = 1; };

  // --- The one who shows the way -----------------------------------------------------------------------------------------------------
  let time = 0, found = false, leads = -1, stage: "off" | "gets up" | "leads" | "points" | "goes home" = "off", since = 0, asked = 0, playing: Partial<Pick<Somebody, "at" | "does" | "looks" | "nods">> | null = null, plays = false, heard = false, up = 0;
  const last: Place = { part: LO, x: 1.35, z: 21.10, yaw: Math.PI - 1.1, does: "points", at: [HIDDEN.x, 1.45, LOFT.z1 - 0.25] };
  function show(dt: number, guest: Guest): void {
    const p = all[leads]!, { me } = p, far = Math.hypot(guest.x - me.x, guest.z - me.z), face = toward(guest.x - me.x, guest.z - me.z); since += dt; me.looks = [guest.x, guest.y + 1.5, guest.z];
    if (stage === "gets up") { me.does = since > 0.9 ? "beckons" : "stands"; me.at = null; me.seat = 0; me.y = 0; me.pace = 0; { const f = place(before(p.home)), k = 1 - Math.exp(-4 * dt); me.x += (f.x - me.x) * k; me.z += (f.z - me.z) * k; } if (since > 0.6) me.yaw = turn(me.yaw, face, 2.4 * dt); if (since > 3.6 && far < 7) { stage = "leads"; since = 0; p.path = pathTo(me, last); } else if (since > WAITS) { stage = "goes home"; since = 0; p.path = pathTo(me, before(p.home)); } return; }
    if (stage === "leads") {
      // (They go ahead, and wait, and beckon once more, whenever the guest falls behind.)
      if (far > NEAR) { me.pace += (0 - me.pace) * (1 - Math.exp(-6 * dt)); me.yaw = turn(me.yaw, face, 2.4 * dt); me.does = "beckons"; if (since > WAITS) { stage = "goes home"; since = 0; p.path = pathTo(me, before(p.home)); } return; }
      me.does = "stands"; me.looks = null; since = 0; if (walkOn(p, dt, guest)) { stage = "points"; since = 0; speak(leads, "hushes"); } return;
    }
    if (stage === "points") { settle(p, last, dt); me.looks = since % 5 < 2.5 ? [guest.x, guest.y + 1.5, guest.z] : null; if (found || since > 26) { stage = "goes home"; since = 0; p.path = pathTo(me, before(p.home)); } return; }
    me.does = "stands"; me.at = null; me.looks = null; if (walkOn(p, dt, guest)) { settle(p, p.home, dt); if (since > 0.5 && Math.abs(turn(me.yaw, place(p.home).yaw, 9) - me.yaw) < 0.1) { stage = "off"; leads = -1; } }
  }
  const life: Life = {
    get people() { return all.map((p) => p && p.me); }, said, get found() { return found; }, get leads() { return leads; }, player,
    over: 0, plays(how) { playing = how; plays = how !== null; },
    solid(at, y) {
      for (const p of all) {
        if (!p) continue; const { me } = p; if (Math.abs(me.y - y) > 1.2 || me.does === "sleeps") continue;
        // (Whoever sits has their knees before them.)
        const low = me.does === "squats" || me.does === "plays" || me.does === "sits" || me.does === "sews" || me.does === "tends", x = me.x + (low ? Math.sin(me.yaw) * 0.18 : 0), z = me.z - (low ? Math.cos(me.yaw) * 0.18 : 0), dx = at.x - x, dz = at.z - z, d = Math.hypot(dx, dz) || 1e-6;
        if (d < ROOM) { at.x = x + dx / d * ROOM; at.z = z + dz / d * ROOM; }
      }
    },
    step(dt, guest) {
      said.length = 0; time += dt; by = guest; if (life.over > 0.22 && !heard) { heard = true; up = 6.5; const n = all.findIndex((p, i) => !!p && i !== leads && house.part(p.me.x, p.me.z) === house.part(guest.x, guest.z) && p.me.does !== "sleeps" && p.me.mask !== "green"); if (n >= 0) speak(n, "hushes"); } else if (life.over < 0.05) heard = false; up -= dt; const k = house.part(guest.x, guest.z); if (k === HI) { house.into(HI, guest.x, guest.z, o); if (o.z > HIDDEN.z - HIDDEN.r) found = true; }
      house.into(LO, guest.x, guest.z, o); const near = k === HI || k === LO && o.z > 20.6;
      // Whoever has been in here for two minutes and has not come near it is shown the way; and once more, by whoever is there, if they are about to leave. Whoever pays no heed is left alone.
      if (!found && !near && leads < 0 && !plays && (asked === 0 && time > PATIENCE || asked === 1 && time > PATIENCE + 100 && k === 0 && Math.hypot(guest.x, guest.z - 11) < 3.5)) {
        const list = [mender, sitter].filter((n) => all[n]).sort((a, b) => Math.hypot(all[a]!.me.x - guest.x, all[a]!.me.z - guest.z) - Math.hypot(all[b]!.me.x - guest.x, all[b]!.me.z - guest.z)), n = list[0];
        if (n !== undefined && Math.hypot(all[n]!.me.x - guest.x, all[n]!.me.z - guest.z) < 9 && Math.abs(guest.y) < 1.5) { leads = n; stage = "gets up"; since = 0; asked++; speak(n, "calls"); }
      }
      for (const [n, p] of all.entries()) {
        if (!p) continue; const { me } = p; me.speaks = Math.max(0, me.speaks - dt / 1.6); me.nods = Math.max(0, me.nods - dt / 0.9); if (n === leads) { show(dt, guest); continue; }
        if (n === player && plays) { settle(p, { ...p.home, does: "plays" }, dt); me.does = playing?.does ?? "plays"; me.at = playing?.at ?? null; me.looks = playing?.looks ?? null; me.nods = playing?.nods ?? 0; continue; }
        if (p.round.length) {
          if (p.path.length) { me.does = p.round[p.to].does === "stands" ? "stands" : "carries"; me.at = null; if (walkOn(p, dt, guest, 0.92)) p.left = p.round[p.to].stays; }
          else { settle(p, p.round[p.to], dt); if ((p.left -= dt) < 0) { p.to = (p.to + 1) % p.round.length; p.path = pathTo(me, p.round[p.to]); } }
        } else settle(p, p.home, dt);
        // They look up when somebody comes near, some nod, one or two say something; then they go on.
        const d = Math.hypot(guest.x - me.x, guest.z - me.z), here = Math.abs(guest.y - me.y) < 1.6 && house.part(me.x, me.z) === k; if (me.does === "sleeps") continue;
        if (here && d < 3.4 && p.greeted <= 0) { p.greeted = 45 + 40 * dice(); p.looksFor = 1.8 + 2.2 * dice(); const q = dice(); if (q < 0.45) me.nods = 1; if (q > 0.25 && q < 0.75) speak(n, me.mask === "green" ? "thinks" : q < 0.62 ? "greets" : "mutters"); if (me.mask === "green") { said.pop(); me.speaks = 0; } }
        p.greeted -= dt; p.looksFor -= dt; me.looks = p.looksFor > 0 ? [guest.x, guest.y + 1.55, guest.z] : null;
        // (Up there something goes over them. One after the other they look, and go on.)
        if (up > 0 && up < 6 - 0.23 * n && up > 1.4 - 0.1 * n) me.looks = [me.x * 0.75, me.y + 9, me.z * 0.75];
        if ((p.says -= dt * (1 - 0.75 * life.over)) < 0) { p.says = 11 + 26 * dice(); if (here && d < 17 && me.mask !== "green") speak(n, (["mutters", "hums", "thinks", "agrees", "laughs"] as const)[Math.floor(dice() * (night ? 3 : 5))]); }
      }
      // (The two who talk look at each other.)
      const a = all[talkers[0]]?.me, b = all[talkers[1]]?.me; if (a && b) { if (!a.looks) a.looks = [b.x, b.y + 1.55, b.z]; if (!b.looks) b.looks = [a.x, a.y + 1.55, a.z]; }
    },
  };
  const talkers = [9, 10] as const; return life;
}
