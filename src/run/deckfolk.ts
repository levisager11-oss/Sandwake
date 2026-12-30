// Who lives on the trader's ship: eight people and a goat. Everybody has something to do there and a place for it, looks up when somebody lands and when they come near, and goes on. One of them goes about with water, and fetches and carries whatever is traded.
// Everything in the ship's own space (world/trader-form.ts); whoever draws them asks `people`, whoever lets them speak `said`. No picture and no sound in here.
import type { Does, Mask, Somebody } from "../inside/folk";
import type { Mood } from "../inside/life";
import { DECK } from "../world/ship-way";
import { keepOff, TABLE } from "../world/trader-form";

/** Somebody who has landed: where they are, and which way they look; or their aircraft: where it stands, how it is turned, how long and how wide its body is. */
export interface Guest { x: number; z: number; yaw: number }
export interface Stands { x: number; z: number; turn: number; long: number; wide: number }
export interface Goat { x: number; z: number; yaw: number; /** How far the head is down, how fast it walks and where in a step it is. */ down: number; pace: number; gait: number }
/** Something carried: a crate in somebody's arms. */
export interface Borne { x: number; y: number; z: number; turn: number; dye: number }
export interface DeckLife {
  readonly people: readonly Somebody[]; readonly goat: Goat; readonly borne: Borne | null;
  /** What has been said since it was last asked. */
  readonly said: { who: number; mood: Mood }[];
  /** `guest` null: nobody is on foot; `craft` null: none stands there. */
  step(dt: number, guest: Guest | null, craft: Stands | null): void;
  /** What has been agreed on is done: a crate is carried off the aircraft, another one to it, or somebody mends it. */
  fetch(gives: boolean, brings: "load" | "mend" | null): void;
  /** How far the mending has got, 0 to 1; -1: nobody mends. */
  readonly mends: number;
  /** The trader speaks to the guest, and points at what lies there. */
  speak(mood: Mood): void; deals: boolean;
  /** Nobody is walked through. */
  solid(at: { x: number; z: number }): void;
}
export const TRADER = 0, COOK = 1, HELM = 2, MENDER = 3, PORTER = 4, HERD = 5, LOOKOUT = 6, SLEEPER = 7;
/** What each of them wears before the face, and which voice they have. */
const WHO: readonly { mask: Mask; voice: number; id: number }[] = [{ mask: "veil", voice: 3, id: 41 }, { mask: "glass", voice: 1, id: 12 }, { mask: "leather", voice: 2, id: 25 }, { mask: "veil", voice: 5, id: 23 }, { mask: "leather", voice: 4, id: 35 }, { mask: "glass", voice: 5, id: 57 }, { mask: "brass", voice: 0, id: 64 }, { mask: "veil", voice: 0, id: 83 }];
export const voiceOn = (who: number): number => WHO[who].voice;

type Place = { x: number; z: number; yaw: number; does: Does; y?: number; seat?: number; at?: [number, number, number] };
const HOMES: readonly Place[] = [
  { x: TABLE.x + 0.1, z: TABLE.z - 1.02, yaw: Math.PI, does: "stands" }, { x: 8.02, z: -18.62, yaw: 1.95, does: "stirs", at: [8.92, 1.40, -18.98] }, { x: 0.02, z: 33.55, yaw: 0, does: "turns", at: [0, 1.06, 33.0] },
  { x: -4.62, z: 23.22, yaw: -1.45, does: "sews", y: 0.42, seat: 0.42 }, { x: 10.55, z: -15.25, yaw: 2.4, does: "carries" }, { x: 6.55, z: -31.75, yaw: 1.0, does: "squats" }, { x: 3.05, z: -DECK.long / 2 + 0.24, yaw: 0.12, does: "sits", y: 0, seat: 0.46 }, { x: 9.68, z: 27.1, yaw: 0.05, does: "sleeps", y: 0.74 },
];
/** Where one can walk: places and the ways between them. The middle of the deck belongs to whoever lands: one goes round it. */
const NODES: readonly [number, number][] = [[-1.2, -24.5], [-1.0, -15.2], [-11.2, -11.4], [-11.3, 11.6], [11.2, -11.4], [11.3, 11.6], [1.0, 15.2], [1.5, 30], [2.2, -34.5], [6.0, -28.2], [4.4, -18.9], [-3.1, -20.2], [-2.6, 20.6], [-9.4, 14.6]], EDGES: readonly [number, number][] = [[0, 1], [1, 2], [1, 4], [2, 3], [4, 5], [3, 6], [5, 6], [6, 7], [0, 8], [0, 9], [8, 9], [0, 10], [1, 10], [0, 11], [1, 11], [6, 12], [7, 12], [3, 13], [6, 13]];
/** Where the one with the water goes, and for how long they stay (s). */
const ROUND: readonly (Place & { stays: number })[] = [
  { x: 10.55, z: -15.25, yaw: 2.4, does: "stands", stays: 9 }, { x: 5.9, z: -19.1, yaw: 1.3, does: "carries", stays: 7 }, { x: 7.3, z: -28.9, yaw: 2.6, does: "carries", stays: 8 }, { x: -4.9, z: -20.0, yaw: -2.0, does: "stands", stays: 6 },
  { x: -3.3, z: 21.6, yaw: -2.6, does: "carries", stays: 9 }, { x: 1.7, z: 32.3, yaw: 2.2, does: "carries", stays: 8 }, { x: -8.8, z: 15.6, yaw: 3.0, does: "stands", stays: 10 },
];
/** Where crates come from and go to; so fast one walks, and with something in the arms; so near nobody comes to the guest by themselves (m). */
const STACK = { x: -4.1, z: -22.2, yaw: -1.35 }, PACE = 1.12, HURRIES = 1.55, CLOSE = 0.95, STAKE = { x: 8.6, z: -30.6 };

const toward = (dx: number, dz: number): number => Math.atan2(dx, -dz), wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v;
const turnTo = (from: number, to: number, most: number): number => from + clamp(wrap(to - from), -most, most);

export function newDeckLife(seed: number, night: boolean): DeckLife {
  let s = (Math.abs(Math.floor(seed)) % 2147483646) + 1; const dice = (): number => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 4; i++) dice();
  const people: Somebody[] = HOMES.map((h, n) => ({ id: WHO[n].id, mask: WHO[n].mask, x: h.x, y: h.y ?? 0, z: h.z, yaw: h.yaw, does: h.does, pace: 0, looks: null, at: h.at ? [...h.at] : null, seat: h.seat ?? 0, speaks: 0, nods: 0 }));
  const goat: Goat = { x: 9.9, z: -29.6, yaw: 0.6, down: 0, pace: 0, gait: 0 }, said: DeckLife["said"] = [], next = people.map(() => 6 + 22 * dice()), looksFor = people.map(() => 0), greeted = people.map(() => 0);
  let time = 0, landed = -1, there = 0, crate: Borne | null = null, mends = -1, warned = 0;
  // --- The one who goes about -----------------------------------------------------------------------
  let nearest = Infinity, tries = 0; let path: [number, number][] = [], stop = 0, stays = 4, errand: { what: "goes" | "takes" | "back" | "lays" | "picks" | "brings" | "gives" | "mends"; left: number }[] = [], held = 0;
  const p = people[PORTER];
  /** The way from one place to another, over the nodes. */
  function way(x0: number, z0: number, x1: number, z1: number): [number, number][] {
    if (Math.hypot(x1 - x0, z1 - z0) < 5) return [[x1, z1]]; const near = (x: number, z: number): number => NODES.reduce((b, n, i) => Math.hypot(n[0] - x, n[1] - z) < Math.hypot(NODES[b][0] - x, NODES[b][1] - z) ? i : b, 0), from = near(x0, z0), to = near(x1, z1), far = NODES.map(() => Infinity), by = NODES.map(() => -1), open = new Set(NODES.map((_, i) => i)); far[from] = 0;
    while (open.size) { let a = -1; for (const i of open) if (a < 0 || far[i] < far[a]) a = i; open.delete(a); if (a === to) break; for (const [q, r] of EDGES) { const b = q === a ? r : r === a ? q : -1; if (b < 0) continue; const d = far[a] + Math.hypot(NODES[a][0] - NODES[b][0], NODES[a][1] - NODES[b][1]); if (d < far[b]) { far[b] = d; by[b] = a; } } }
    const out: [number, number][] = [[x1, z1]]; for (let a = to; a >= 0; a = by[a]) out.unshift([...NODES[a]] as [number, number]); return out;
  }
  /** One step along the way; true once they are there. */
  function walks(dt: number, pace: number, guest: Guest | null, craft: Stands | null, room = 0.9): boolean {
    const q = path[0]; if (!q) { p.pace = 0; return true; } const dx = q[0] - p.x, dz = q[1] - p.z, d = Math.hypot(dx, dz), last = path.length === 1; let want = toward(dx, dz);
    // (Round whoever stands in the way, and round the aircraft.)
    let blocked = false; if (guest) { const gx = guest.x - p.x, gz = guest.z - p.z, g = Math.hypot(gx, gz); if (g < 1.7 && (gx * dx + gz * dz) / Math.max(g * d, 1e-6) > 0.3) { want += (gx * dz - gz * dx > 0 ? 1 : -1) * (g < 1.2 ? 1.5 : 0.8); blocked = g < CLOSE; } }
    held = blocked ? held + dt : 0; p.yaw = turnTo(p.yaw, want, 3.6 * dt); const go = blocked && held < 2 ? 0 : pace * Math.max(0, Math.cos(wrap(want - p.yaw))) * (last ? clamp(d / 0.5, 0.3, 1) : 1); p.pace += (go - p.pace) * (1 - Math.exp(-6 * dt)); const by = Math.min(d, p.pace * dt); p.x += Math.sin(p.yaw) * by; p.z -= Math.cos(p.yaw) * by;
    keepOff(p, 0.3); if (craft) outOf(p, craft, room); p.x = clamp(p.x, -DECK.wide / 2 + 0.6, DECK.wide / 2 - 0.6);
    // (Where they get no nearer for some seconds they give it up, and go on from there.)
    if (d < nearest - 0.05) { nearest = d; tries = 0; } else tries += dt;
    if (d < (last ? 0.12 : 0.6) || tries > 4) { nearest = Infinity; tries = 0; path.shift(); if (!path.length) { p.pace = 0; return true; } } return false;
  }
  const outOf = (o: { x: number; z: number }, c: Stands, room: number): void => { const sn = Math.sin(c.turn), cs = Math.cos(c.turn), dx = o.x - c.x, dz = o.z - c.z, a = dx * sn - dz * cs, b = dx * cs + dz * sn, A = c.long + room * 0.6, B = c.wide + room, q = Math.sqrt((a / A) ** 2 + (b / B) ** 2); if (q >= 1 || q < 1e-6) return; const k = 1 / q; o.x = c.x + (a * sn + b * cs) * k; o.z = c.z + (b * sn - a * cs) * k; };
  /** Where one stands to take something out of the aircraft: on the side nearer to the table. */
  const beside = (c: Stands): { x: number; z: number; yaw: number } => { const cs = Math.cos(c.turn), sn = Math.sin(c.turn); let best = { x: 0, z: 0, yaw: 0 }, least = Infinity; for (const e of [-1, 1]) { const x = c.x + cs * e * (c.wide + 0.95), z = c.z + sn * e * (c.wide + 0.95), d = Math.hypot(x - TABLE.x, z - TABLE.z); if (d < least) { least = d; best = { x, z, yaw: toward(c.x - x, c.z - z) }; } } return best; };
  function serves(dt: number, guest: Guest | null, craft: Stands | null): void {
    const e = errand[0]; if (!e) {
      // Nothing to fetch: from place to place, with a jar on the shoulder most of the time.
      const at = ROUND[stop]; if (path.length) { p.does = "carries"; p.at = null; walks(dt, PACE, guest, craft); return; }
      if (stays > 0) { stays -= dt; p.yaw = turnTo(p.yaw, at.yaw, 2.4 * dt); p.pace = 0; p.does = at.does; { const k = Math.min(1, 2 * dt), d = Math.hypot(at.x - p.x, at.z - p.z); if (d < 1) { p.x += (at.x - p.x) * k; p.z += (at.z - p.z) * k; } } return; }
      stop = (stop + 1) % ROUND.length; const to = ROUND[stop]; stays = to.stays * (0.7 + 0.6 * dice()); path = way(p.x, p.z, to.x, to.z); return;
    }
    if (!craft && e.what !== "lays" && e.what !== "back") { errand = []; crate = null; mends = -1; path = []; stays = 2; return; }
    const spot = craft && beside(craft), bears = !!crate; p.does = bears ? "bears" : "stands"; p.at = null;
    if (e.what === "goes" || e.what === "brings") { if (e.left < 0) { e.left = 0; path = way(p.x, p.z, spot!.x, spot!.z); } if (walks(dt, bears ? PACE : HURRIES, guest, craft, 0.5)) errand.shift(); }
    else if (e.what === "back" || e.what === "picks") { if (e.left < 0) { e.left = 0; path = way(p.x, p.z, STACK.x, STACK.z); } if (walks(dt, PACE, guest, craft)) errand.shift(); }
    else {
      // Hands at work for a moment: out of the hatch, down onto the stack, up from it, in under the wings.
      const to = e.what === "lays" ? STACK : spot!; p.yaw = turnTo(p.yaw, to.yaw, 3 * dt); p.pace = 0; const was = e.left; e.left -= dt; p.does = "bears";
      if (e.what === "takes" && was > 0.5 && e.left <= 0.5) crate = { x: 0, y: 0, z: 0, turn: 0, dye: 0 };
      if (e.what === "lays" && was > 0.5 && e.left <= 0.5) crate = null;
      if (e.what === "gives" && was > 0.5 && e.left <= 0.5) crate = null;
      if (e.what === "mends") { p.does = "hammers"; p.at = [to.x + Math.sin(to.yaw) * 0.72, 1.05, to.z - Math.cos(to.yaw) * 0.72]; mends = clamp(1 - e.left / MENDS, 0, 1); }
      if (e.left <= 0) { errand.shift(); if (e.what === "mends") mends = 1; if (e.what === "lays" && errand[1]?.what === "gives") crate = { x: 0, y: 0, z: 0, turn: 0, dye: 1 + Math.floor(dice() * 3) }; }
    }
    if (!errand.length) { stays = 1.5; stop = 3; path = way(p.x, p.z, ROUND[3].x, ROUND[3].z); mends = -1; }
  }
  // --- The goat --------------------------------------------------------------------------------------
  let grazes = 3, aim: [number, number] = [goat.x, goat.z];
  function goes(dt: number, guest: Guest | null): void {
    const dx = aim[0] - goat.x, dz = aim[1] - goat.z, d = Math.hypot(dx, dz), near = guest ? Math.hypot(guest.x - goat.x, guest.z - goat.z) : 99, shy = near < 1.5;
    if ((grazes -= dt) < 0 || shy && grazes < 3) { const a = shy && guest ? Math.atan2(goat.z - guest.z, goat.x - guest.x) + (dice() - 0.5) : dice() * 6.283, r = 0.9 + 1.25 * dice(); aim = [STAKE.x + Math.cos(a) * r, STAKE.z + Math.sin(a) * r]; grazes = 5 + 9 * dice(); }
    const want = d > 0.25 ? 0.55 : 0; goat.pace += (want - goat.pace) * (1 - Math.exp(-4 * dt)); if (d > 0.2) goat.yaw = turnTo(goat.yaw, toward(dx, dz), 1.8 * dt); else if (guest && near < 5) goat.yaw = turnTo(goat.yaw, toward(guest.x - goat.x, guest.z - goat.z), 0.7 * dt);
    const by = Math.min(d, goat.pace * dt * Math.max(0, Math.cos(wrap(toward(dx, dz) - goat.yaw)))); goat.x += Math.sin(goat.yaw) * by; goat.z -= Math.cos(goat.yaw) * by; goat.gait += goat.pace * dt / 0.62; const down = d < 0.3 && near > 4 && Math.sin(time * 0.31) > -0.35 ? 1 : 0; goat.down += (down - goat.down) * (1 - Math.exp(-2.2 * dt));
  }

  const life: DeckLife = {
    people, goat, said, deals: false, get borne() { return crate; }, get mends() { return mends; },
    step(dt, guest, craft) {
      if (dt <= 0) return; time += dt; landed = craft ? (landed < 0 ? 0 : landed + dt) : -1; there = guest ? there + dt : 0;
      for (const [n, q] of people.entries()) {
        q.speaks = Math.max(0, q.speaks - dt / 2.4); q.nods = Math.max(0, q.nods - dt / 0.9); if (n === SLEEPER) continue; const home = HOMES[n], far = guest ? Math.hypot(guest.x - q.x, guest.z - q.z) : 99; looksFor[n] = Math.max(0, looksFor[n] - dt);
        // An aircraft comes down among them: everybody looks. Later only at somebody who comes near, for a while, and then again at their work.
        if (craft && landed < 7 && landed > 0.4 + 0.25 * n) q.looks = [craft.x, 1.6, craft.z]; else if (guest && far < (n === TRADER ? 26 : 5.5) && (n === TRADER || looksFor[n] > 0 || greeted[n] === 0)) { q.looks = [guest.x, 1.55, guest.z]; if (greeted[n] === 0) { greeted[n] = 1; looksFor[n] = 4 + 3 * dice(); q.nods = 1; if (far < 4.2 && n !== TRADER) { said.push({ who: n, mood: n === HELM || n === LOOKOUT ? "mutters" : "greets" }); q.speaks = 1; } } } else q.looks = null;
        if (far > 9 && greeted[n]) { greeted[n] = 0; looksFor[n] = 0; }
        // Now and then somebody hums, or says something to nobody.
        if ((next[n] -= dt) < 0) { next[n] = 14 + 26 * dice(); if (!q.looks || n !== TRADER) { said.push({ who: n, mood: n === COOK || n === MENDER ? (dice() < 0.6 ? "hums" : "mutters") : dice() < 0.5 ? "mutters" : "hums" }); q.speaks = 0.8; } }
        if (n !== PORTER && n !== TRADER) { q.yaw = turnTo(q.yaw, home.yaw, 2 * dt); q.does = home.does; }
      }
      // The trader: waves whoever climbs out over to the table, and stands behind it with a hand on what lies there while one trades.
      { const q = people[TRADER], far = guest ? Math.hypot(guest.x - q.x, guest.z - q.z) : 99; if (guest && there > 0.8 && there < 14 && far > 3.4 && far < 26) { q.does = "beckons"; q.yaw = turnTo(q.yaw, toward(guest.x - q.x, guest.z - q.z), 1.6 * dt); if (warned === 0) { warned = 1; said.push({ who: TRADER, mood: "calls" }); q.speaks = 1; } } else if (life.deals && guest) { q.does = Math.sin(time * 0.7) > 0.1 ? "points" : "stands"; q.at = [TABLE.x + 0.25 + 0.5 * Math.sin(time * 0.43), 0.92, TABLE.z + 0.05]; q.yaw = turnTo(q.yaw, toward(guest.x - q.x, guest.z - q.z), 2 * dt); } else { q.does = "stands"; q.at = null; q.yaw = turnTo(q.yaw, guest && far < 6 ? toward(guest.x - q.x, guest.z - q.z) : HOMES[TRADER].yaw, 1.6 * dt); } if (!guest) warned = 0; }
      // The steersman's hands go with the tiller (see `helmOf`).
      { const q = people[HELM], a = helmOf(time), x = -Math.sin(a) * 5.6; q.x = x + 0.02; q.at = [x, 1.05, 38.6 - 5.6 * Math.cos(a)]; }
      serves(dt, guest, craft); goes(dt, guest);
      if (crate) { crate.x = p.x + Math.sin(p.yaw) * 0.40; crate.z = p.z - Math.cos(p.yaw) * 0.40; crate.y = 0.86; crate.turn = -p.yaw; }
    },
    fetch(gives, brings) { errand = []; mends = -1; if (gives) errand.push({ what: "goes", left: -1 }, { what: "takes", left: 1.1 }, { what: "back", left: -1 }, { what: "lays", left: 1.1 }); if (brings === "load") errand.push({ what: "brings", left: -1 }, { what: "gives", left: 1.1 }); else if (brings === "mend") errand.push({ what: "brings", left: -1 }, { what: "mends", left: MENDS }); path = []; crate = null; },
    speak(mood) { const q = people[TRADER]; said.push({ who: TRADER, mood }); q.speaks = 1; if (mood === "agrees" || mood === "greets") q.nods = 1; },
    solid(at) { for (const [n, q] of people.entries()) if (n !== SLEEPER && n !== LOOKOUT) push(at, q, 0.80); push(at, goat, 0.62); },
  };
  const push = (at: { x: number; z: number }, q: { x: number; z: number }, r: number): void => { const dx = at.x - q.x, dz = at.z - q.z, d = Math.hypot(dx, dz); if (d < r && d > 1e-6) { at.x = q.x + dx / d * r; at.z = q.z + dz / d * r; } };
  void night; return life;
}
/** Seconds it takes to mend a hull. */
export const MENDS = 6;
/** How the tiller stands (radians): somebody holds the ship to its line, a little this way and a little that. */
export const helmOf = (t: number): number => 0.045 * Math.sin(t * 0.23) + 0.022 * Math.sin(t * 0.61 + 1);
