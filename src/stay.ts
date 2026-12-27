// Somebody is a guest in a haven: what is made ready while they stand on the table, going in through the gate and out again, and all they can do inside: walk about, turn the wheel over the well, sit down, look out of the window at their aircraft.
import { Matrix4, Quaternion, Vector3, type PerspectiveCamera, type Texture } from "three";
import { LOFT, SAILS } from "./inside/dunes/loft";
import { newWheel, turnWheel, type Wheel } from "./inside/dunes/wheel";
import { allHeard, heardFrom, type Heard } from "./inside/heard";
import { dunesHouse, type House } from "./inside/house";
import { keepOut } from "./inside/keep";
import { newLife, type Guest, type Life, type Said } from "./inside/life";
import { dunesSpots, type Seat, type Spots } from "./inside/spots";
import { roomOf } from "./inside/table";
import type { Input } from "./input";
import { newGust, stepGust, type Gust } from "./inside/gust";
import { showTrickles } from "./render/inside/trickle";
import { createFinding, type Finding } from "./find";
import { PIECES } from "./inside/tiles";
import { createDwellers, type Dwellers } from "./dwellers";
import { createMatch, type Match } from "./match";
import { raiseInside, type Inside, type Raising } from "./render/inside";
import { showWheel, type WheelShown } from "./render/inside/wheel";
import type { LandscapeStage } from "./render/stage";
import { look, sightFor } from "./walk/eyes";
import { newWalker, walk, type Walker } from "./walk/walker";
import type { Haven } from "./world/havens";

export interface StayOptions {
  stage: LandscapeStage; input: Input; skins(): Texture; calm(): boolean;
  /** Covers the picture (1) or uncovers it (0) in so many milliseconds; `bright`: with light instead of darkness. */
  veil(to: number, ms: number, bright?: boolean): Promise<void>;
  /** Everything outside is hushed (true) or back (false). */
  within(on: boolean): void;
  /** One looks out of the window (true), or not any more; one has sat still for a while: words and buttons go. */
  gazes(on: boolean): void; rests(on: boolean): void;
  /** Which way the haven's wall lies from its table, and how far off it is. */
  wall(h: Haven): { face: number; far: number };
  ear: Ear;
  /** Where fingers and the mouse are caught while one plays; whether somebody still has to show the guest how the game goes, and that somebody has. */
  glass: HTMLElement; knows(): number; learned(much: number): void;
  /** Whether the guest has that tile already; and now they have it. */
  has(piece: number): boolean; found(piece: number): void;
}
/** What can be done just now with the button: its word (a key of the texts), and doing it. */
export interface Offer { says: "goOut" | "sitDown" | "getUp" | "play" | "oneMore" | "howTo"; act(): void }
export interface Stay {
  /** One is inside. */
  readonly on: boolean;
  /** One is inside, but looks out of the window: the desert is drawn, seen from there. */
  readonly gazing: boolean;
  readonly walker: Walker | null; readonly life: Life | null; readonly house: House | null;
  /** That part of the house is there. */
  ready(k: number): boolean;
  /** The room of this haven is ready to be walked into. */
  open(h: Haven): boolean;
  /** Once a picture while one stands on the table of a haven, or null: the rooms behind its gate are made ready, a little at a time. */
  near(h: Haven | null, hour: number): void;
  enter(h: Haven): void;
  readonly offer: Offer | null;
  /** The game, while one plays it. */
  readonly match: Match | null;
  /** The storm that passes over the roof now and then. */
  readonly gust: Gust; readonly inside: Inside | null;
  /** And something else, on a second button. */
  readonly also: Offer | null;
  /** What one can hold on to: the wheel, or what lies on the pillar; and how far one has got with it, 0 to 1. */
  readonly clasp: { says: "turnIt" | "pickUp"; much: number } | null;
  /** Out again; `then`: at the moment when nothing can be seen. */
  leave(then?: () => void): void;
  /** What one hears all the time where one is, and how large the room sounds; whether one has sat still for a while (then there is music). */
  readonly room: { size: number; sources: Heard[] } | null; readonly resting: boolean;
  /** One picture inside. */
  frame(dt: number, hour: number): void;
  /** One picture at the window: where the eye is in the world, and where it looks. */
  look(eye: Vector3, turn: Quaternion, dt: number): number;
  /** How bright it is to eyes that come from inside: more than 1 for a moment. */
  readonly dazzled: number; blink(dt: number): void;
  /** Back at once, without a fade: somebody has started something else. */
  drop(): void;
}
/** What is to be heard of a visit: whatever happens once, and who speaks. (It is what the sound of the game offers: see audio/index.ts.) */
export interface Ear { says(voice: number, mood: Said["mood"], far: number, side: number): number; once(what: "cloth" | "pour" | "sit" | "rise" | "tile" | "wood" | "stone" | "lift" | "catch", far: number, side: number, hard?: number): void }
/** How fast eyes get used to another room (1/s); how long it takes to sit down (s); after how long words and buttons go. */
const USED = 1.1, SITS = 1.15, STILL = 4.5;
const smooth = (t: number): number => { const k = Math.max(0, Math.min(1, t)); return k * k * (3 - 2 * k); }, near = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v;

export function createStay(o: StayOptions): Stay {
  const { stage, input } = o, cam = stage.camera as PerspectiveCamera, eye = new Vector3(), turn = new Quaternion(), about = new Quaternion(), sun = new Vector3(), Y = new Vector3(0, 1, 0), X = new Vector3(1, 0, 0);
  let raising: Raising | null = null, of: Haven | null = null, on = false, moving = false, w: Walker | null = null, eyes = 1, dazzled = 1, t = 0, near0 = cam.near, before = 0;
  let spots: Spots | null = null, life: Life | null = null, wheel: Wheel = newWheel(), shown: WheelShown | null = null, making: Generator<boolean, WheelShown> | null = null, seat: Seat | null = null, sits = 0, still = 0, rests = false, gazing = false, looks = 0, bend = 0, match: Match | null = null, lies = false, crowd: Dwellers | null = null, peopled = false, finding: Finding | null = null, early: Seat | null = null, gust: Gust = newGust(Math.random), trickle: ReturnType<typeof showTrickles> | null = null;
  const guest: Guest = { x: 0, y: 0, z: 0, yaw: 0, pace: 0 };
  const rest = (yes: boolean): void => { if (yes !== rests) o.rests(rests = yes); }, gets = (): void => { if (seat) { o.ear.once("rise", 0, 0); if (seat.plays) plays(false); } seat = null; rest(false); },
    /** While one plays the mouse is free, and nobody walks. */
    plays = (yes: boolean): void => { match?.sit(yes); input.walk(!yes); if (!yes) life?.plays(null); }, heard: Heard[] = [], room = { size: 1, sources: heard };
  const from = (x: number, y: number, z: number): [number, number] => { const h = heardFrom(raising!.inside!.house, guest, x, y, z); return [h.far, h.side]; };
  /** The cloths one walks through: across the doors, and the sails of the loft. In which part, where, from one side to the other. */
  const veils: readonly (readonly [number, number, number, number])[] = [[1, LOFT.z1 - 0.2, 1.1, 3.5], ...SAILS.map(([z, x0, x1]) => [1, z, x0, x1] as const)], was = { x: 0, z: 0 }, was0 = { x: 0, z: 0 }, now0 = { x: 0, z: 0 };
  const goes = (): void => { if (seat?.plays) match?.sit(false); on = false; w = null; seat = null; sits = 0; rest(false); if (gazing) { gazing = false; o.gazes(false); } stage.room = null; stage.mood.eyes = 1; stage.mood.near = 0; stage.mood.cabin = 0; cam.near = near0; cam.updateProjectionMatrix(); input.walk(false); input.walk(true); o.within(false); };
  function letGo(): void { match?.dispose(); match = null; lies = false; finding?.dispose(); finding = null; trickle = null; gust = newGust(Math.random); crowd?.dispose(); crowd = null; peopled = false; raising?.cancel(); raising = null; of = null; spots = null; life = null; shown = null; making = null; wheel = newWheel(); }
  function gaze(yes: boolean): void {
    if (moving) return; moving = true; void o.veil(1, 170, true).then(() => { moving = false; if (!on) return; gazing = yes; o.gazes(yes); if (yes) { stage.room = null; cam.near = near0; cam.updateProjectionMatrix(); bend = 0; } else { stage.room = raising?.inside?.scene ?? null; eyes = 1.6; if (w) { w.yaw = near(w.yaw + Math.PI); const a = Math.atan2(w.x, w.z), r = Math.hypot(w.x, w.z) - 0.62; w.x = Math.sin(a) * r; w.z = Math.cos(a) * r; } } looks = 0; void o.veil(0, 420, true); });
  }
  const stay: Stay = {
    get on() { return on; }, get gazing() { return gazing; }, get walker() { return w; }, get life() { return life; }, get house() { return raising?.inside?.house ?? null; }, ready: (k) => !!raising?.inside?.ready(k), get dazzled() { return dazzled; },
    open(h) { return of === h && !!raising?.inside && peopled && !moving; },
    near(h, hour) {
      if (!h || !roomOf(h)) { if (raising && !on && !moving) letGo(); return; }
      if (of !== h) { letGo(); of = h; const kind = Math.abs(h.i * 7 + h.j * 13), house = dunesHouse(kind); raising = raiseInside(house, o.skins()); spots = dunesSpots(house); life = newLife(house, kind * 31 + 17, hour); }
      // (A tenth of a picture's time, 2.5 ms at least: with slow pictures the gate would stay shut for a minute. The rooms round the hall are made ready while one is in there.)
      const now = performance.now(), ms = Math.min(25, Math.max(2.5, (now - before) * 0.1)); before = now; const inside = raising!.inside;
      if (inside && !shown) { making ??= showWheel(inside.part(0)!); const s = making.next(); if (s.done) { shown = s.value; making = null; trickle = showTrickles(inside.part(0)!); void stage.early(inside.part(0)!.group); } return; }
      // (Then the people, before anybody comes in: nobody shall see them appear. The first time they are drawn unseen, too.)
      if (inside && !peopled) { crowd ??= createDwellers(inside); if (crowd.step(ms)) { peopled = true; const { gate } = inside.house.parts[0].room; for (let i = 0; i < 6; i++) crowd.show(life!, sun, stage.light, eye.set(gate.x, 1.6, gate.z), t, 0); void stage.early(crowd.folk.group); } return; }
      const HI = inside ? inside.house.parts.findIndex((p) => p.name === "hidden") : -1, den = HI > 0 ? inside!.part(HI) : null; if (den && !finding) { finding = createFinding(den, inside!.house, HI, PIECES.dunes, o.has(PIECES.dunes)); return; }
      // (The board comes last of all, when the room it stands in is there.)
      const RE = inside ? inside.house.parts.findIndex((p) => p.name === "rest") : -1, there = RE > 0 ? inside!.part(RE) : null; if (there && !lies && inside!.house.parts.every((_, k) => inside!.ready(k))) { match ??= createMatch({ part: there, house: inside!.house, at: RE, seed: h.i * 91 + h.j * 7 + 5, input, glass: o.glass, knows: o.knows, learned: o.learned, hears: (what, x, y, z, hard) => o.ear.once(what, ...from(x, y, z), hard) }); if (match.step(ms)) { lies = true; void stage.early(there.group); } return; }
      const part = raising!.step(ms); if (part && raising!.inside!.part(0) !== part) void stage.early(part.group);
    },
    enter(h) {
      const inside = raising?.inside; if (on || moving || of !== h || !inside) return; moving = true;
      void o.veil(1, 230).then(() => {
        moving = false; on = true; const { house } = inside, { gate } = house.parts[0].room; w = newWalker(gate.x, gate.z, gate.yaw, { ground: (x, z) => house.floor(x, z, 0) }); w.pitch = 0.05;
        near0 = cam.near; cam.near = 0.1; eyes = 1.4; stage.room = inside.scene; input.walk(false); input.walk(true); o.within(true); void o.veil(0, 420);
      });
    },
    get offer(): Offer | null {
      if (!w || moving || gazing) return null; if (seat) return sits >= 1 ? { says: "getUp" as const, act: gets } : null;
      if (Math.abs(w.x) < 1.6 && w.y < 1 && w.z > (raising?.inside?.house.parts[0].room.gate.z ?? 1e9) - 1.5) return { says: "goOut" as const, act: stay.leave };
      const s = spots?.seat(w.x, w.y, w.z, w.yaw); if (!s) return null; const game = !!s.plays && lies, offer: Offer = { says: game ? "play" : "sitDown", act: () => { seat = game ? s : { ...s, plays: false }; early = !game && s.plays ? s : null; still = 0; o.ear.once("sit", 0, 0); if (game) plays(true); } }; return offer;
    },
    get also() { if (!seat?.plays || !match || sits < 1) return null; if (match.over) return { says: "oneMore" as const, act: () => match?.again() }; return match.says === null || match.says === "stonesTurn" || match.says === "stonesDots" ? { says: "howTo" as const, act: () => match?.explains() } : null; },
    get match() { return seat?.plays && leans > 0.6 ? match : null; },
    get clasp() {
      if (!w || seat || moving || gazing) return null; if (finding?.reach(w.x, w.y, w.z, w.yaw)) return { says: "pickUp" as const, much: finding.find.held };
      return spots?.wheel(w.x, w.y, w.z, w.yaw) ? { says: "turnIt" as const, much: wheel.brought ? 1 : Math.min(1, wheel.poured / 11) } : null;
    },
    get room() { return on ? room : null; }, get resting() { return rests; }, get gust() { return gust; }, get inside() { return raising?.inside ?? null; },
    leave(then) { if (!on || moving) return; moving = true; void o.veil(1, 230).then(() => { moving = false; goes(); dazzled = 3.2; then?.(); void o.veil(0, 520); }); },
    drop() { if (on) goes(); moving = false; dazzled = 1; },
    blink(dt) { dazzled += (1 - dazzled) * (1 - Math.exp(-2.2 * dt)); if (dazzled < 1.01) dazzled = 1; },
    frame(dt, hour) {
      const inside = raising?.inside; if (!w || !inside || !of || !spots) return; const { house } = inside, me = w, { legs } = input, open = (k: number): boolean => inside.open(k); t += dt;
      // (Whoever has sat down before the board was there: as soon as it is, the game begins.)
      if (early && lies && seat && sits >= 1) { seat = early; early = null; rest(false); plays(true); } else if (!seat) early = null;
      const push = Math.hypot(legs.x, legs.y); if (finding?.holds) legs.x = legs.y = 0; if (seat && !seat.plays && sits > 0.9 && push > 0.35) gets();
      if (dt > 0) {
        if (seat) { me.yaw += legs.turn; me.pitch = clamp(me.pitch + legs.tilt, -1.1, 1.1); me.pace = 0; me.steps.length = 0; if (sits >= 1) me.yaw = seat.yaw + clamp(near(me.yaw - seat.yaw), -1.9, 1.9); still = Math.abs(legs.turn) + Math.abs(legs.tilt) > 0.002 ? Math.min(still, STILL - 2.5) : still + dt; rest(still > STILL && sits >= 1 && !seat.plays); }
        else { legs.burden = 1; was0.x = me.x; was0.z = me.z; walk(me, legs, { ground: (x, z) => { const y = house.floor(x, z, me.y); return y === -Infinity ? me.y : y; }, firm: () => 1 }, [(at, y) => keepOut(house, life, at, was0, y, open)], dt); }
        if (seat && sits < 1) { const k = 1 - Math.exp(-4.5 * dt); me.yaw += near(seat.yaw - me.yaw) * k; me.pitch += (seat.pitch - me.pitch) * k; } sits = clamp(sits + (seat ? dt : -dt) / SITS, 0, 1);
        const held = !seat && input.holds && spots.wheel(me.x, me.y, me.z, me.yaw); { const what = turnWheel(wheel, held, dt); if (what) o.ear.once(what === "brings" ? "tile" : "pour", ...from(0, 1.2, -3.6), what === "brings" ? 1 : 0.7); }
        if (!seat) for (const [k, z, x0, x1] of veils) { house.into(k, guest.x, guest.z, was); house.into(k, me.x, me.z, now0); if ((was.z - z) * (now0.z - z) < 0 && now0.x > x0 && now0.x < x1) o.ear.once("cloth", 0.4, 0, Math.min(1, me.pace / 2)); }
        guest.x = me.x; guest.y = me.y; guest.z = me.z; guest.yaw = me.yaw; guest.pace = me.pace; life?.step(dt, guest); for (const q of life?.said ?? []) { const p = life!.people[q.who]; if (p && !o.ear.says(p.id % 12, q.mood, ...from(p.x, p.y + 1.5, p.z))) p.speaks = 0; }
        room.size = allHeard(house, guest, wheel.speed / 0.62, heard);
        // Whoever stands at the window and looks out for a moment sees what is there.
        looks = !seat && !moving && spots.window(me.x, me.y, me.z, me.yaw) ? looks + dt : 0; if (looks > 0.35) gaze(true);
      }
      look(me, 0, o.calm(), eye, turn); const s = last ?? seat; if (seat) last = seat; if (s && sits > 0) { const k = smooth(sits); eye.set(eye.x + (s.eye[0] - eye.x) * k, eye.y + (s.eye[1] - eye.y) * k + 0.05 * Math.sin(Math.PI * k), eye.z + (s.eye[2] - eye.z) * k); } else if (!seat) last = null;
      // Over the board one looks as the game wants it, and comes there softly.
      let lens = sightFor(cam.aspect); if (match && lies) { const playing = seat?.plays ? 1 : 0; leans = clamp(leans + (playing ? dt : -dt) / 1.3, 0, 1); if (leans > 0) { const v = match.seen(cam.aspect, o.calm()), k = smooth(leans); eye.lerp(at.set(...v.eye), k); about.setFromRotationMatrix(M.lookAt(at, aim.set(...v.look), Y)); turn.slerp(about, k); lens += (v.fov - lens) * k; } match.frame(dt, t, cam, [eye.x, eye.y, eye.z]); const { other } = match; if (playing) life?.plays(other); }
      cam.position.copy(eye); cam.quaternion.copy(turn); wide += ((rests ? 5 : 0) - wide) * (1 - Math.exp(-0.5 * dt)); const fov = lens + wide; if (Math.abs(cam.fov - fov) > 0.01 || cam.near !== 0.1) { cam.fov = fov; cam.near = 0.1; cam.updateProjectionMatrix(); } cam.updateMatrixWorld();
      stepGust(gust, dt, Math.random); inside.over = life!.over = gust.over; trickle?.show(gust.over); shown?.show(wheel); if (finding) { const what = finding.frame(dt, input.holds && finding.reach(me.x, me.y, me.z, me.yaw), push > 0.35, cam, o.calm(), t); if (what === "takes") o.ear.once("tile", 0.3, 0, 1); else if (what === "has") o.found(PIECES.dunes); }
      // (Into the room's own space: its gate looks to the table, and away from the wall.)
      const { dir } = stage.light, c = Math.cos(of.wall), n = Math.sin(of.wall); sun.set(c * dir.x + n * dir.z, dir.y, -(n * dir.x - c * dir.z));
      const night = Math.max(0, Math.min(1, hour < 12 ? (6.6 - hour) / 0.9 : (hour - 17.4) / 0.9)); /* (Who bends over the board sees it better after a moment: it lies in the shade of the lamp above it.) */ const want = inside.update(sun, stage.light, eye, t, night, cam.getWorldDirection(aim)) * (1 + 0.85 * smooth(leans)); eyes += (want - eyes) * (1 - Math.exp(-USED * dt)); for (const k of inside.drawn) { const { turn: a } = house.parts[k]; o.ear.once("cloth", ...from(Math.sin(a) * 12.3, 1.6, Math.cos(a) * 12.3), 0.8); } crowd!.show(life!, sun, stage.light, eye, t, dt); stage.mood.eyes = eyes; stage.mood.rush = stage.mood.heat = stage.mood.dust = 0; stage.mood.near = 1;
    },
    look(to, way, dt) {
      const h = of!, { face, far } = o.wall(h), { legs } = input, me = w!; bend = clamp(bend + legs.turn, -0.55, 0.55); me.pitch = clamp(me.pitch + legs.tilt, -0.5, 0.35); looks += dt;
      // (Whoever moves steps back into the room.)
      if (looks > 0.6 && Math.hypot(legs.x, legs.y) > 0.35) gaze(false);
      /* (Before the wall and all that hangs out of it, and no farther than one can make out one's aircraft.) */ const off = Math.max(48, Math.min(far - 14, 66)), up = 10.5, breath = o.calm() ? 0 : 0.012 * Math.sin(t += dt); to.set(h.x + Math.sin(face) * off, h.table.top + up + breath, h.z - Math.cos(face) * off); way.setFromAxisAngle(Y, -(face + Math.PI + bend)).multiply(about.setFromAxisAngle(X, -Math.atan2(up - 1.5, off) + me.pitch * 0.6)); return 40;
    },
  };
  let last: Seat | null = null, wide = 0, leans = 0; const at = new Vector3(), aim = new Vector3(), M = new Matrix4(); return stay;
}
