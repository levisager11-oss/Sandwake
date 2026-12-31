// Whoever is stranded beside the way, as the game sees it: waits by a fire until somebody comes, is fetched on the second seat and brought home; the flares that go up on the way; a lost
// load; a trap. The rules are in run/rescue.ts (where), run/stranded.ts (how they go) and run/flares.ts; here all of that meets the course, the picture and the ear. And the signs from
// the air for what lies hidden (render/signs), which are there in every kind of flight.
import { Vector3, type IUniform, type Object3D } from "three";
import type { Course } from "./course";
import type { Flight } from "./flight/flight";
import type { Craft } from "./flight/spec";
import { gateOf, tableSolid } from "./inside/table";
import { footprint, type Berth, type Craft as Model } from "./render/craft";
import { createFlares, BURNS, type Burning, type Flares } from "./render/flare";
import { createPilots, type Pilots, type PilotPose, type Shown } from "./render/pilot";
import { createSigns, type Column } from "./render/signs";
import type { Chase } from "./render/camera";
import type { LandscapeStage } from "./render/stage";
import type { Tracks } from "./render/tracks";
import { calling, flies, goesUp, SHINES, STARTLES, trapStep, type Call, type Trap } from "./run/flares";
import { landingBy, lineOf, lookBeside, type By, type Camp, type Line } from "./run/rescue";
import { climbing, foothold, wayUp } from "./run/climb";
import { become, BEHIND, comesHome, holds, homeStep, strandedAt, strandedStep, WAVES, type Homecoming, type Hull, type Mood, type Stranded } from "./run/stranded";
import { LIFTS, SLOW } from "./run/together";
import type { Solid, Step, Walker } from "./walk/walker";
import type { Animal } from "./animal";
import { T } from "./ui/texts";
import { createWitness, type View } from "./witness";
import type { Haven } from "./world/havens";
import { floorAt } from "./world/lands";
import { rand2 } from "./world/noise";
import type { Find } from "./world/places";

/** Somebody else's aircraft in a group, as far as whoever waits has to do with it. */
export interface Other { id: string; /** Which place of the group it is: of two who say they have them, the lower one is right. */ seat: number; f: Flight; kind: Craft; body: Model | null; /** Somebody sits on the second seat; the stranded one does, as that game says; and it stands in the haven. */ taken: boolean; guest: boolean; arrived: boolean; /** The whale has it: nobody can get in there, but whoever sits in it still does. */ eaten?: boolean }
export interface Strangers {
  /** Once a picture, before the steps of the flight. */
  frame(dt: number): void;
  /** With every step of the flight. */
  step(dt: number): void;
  /** Once a picture, after the camera has its place and the aircraft are where they are seen. */
  show(dt: number): void;
  /** Keeps whoever walks out there out of them, and out of the fire. */
  readonly solid: Solid;
  /** Somebody who was stranded sits behind one just now; and one fetches them, so that the storm waits. */
  readonly aboard: boolean; readonly fetches: boolean;
  /** The camera leaves its place for them (witness.ts): every picture, once it is where it would be; gives back its angle of view. The head turns to them, in the cabin. And whether buttons and marks step aside for that. */
  films(v: View): number; glance(chase: Chase, inside: boolean): void; readonly filmed: boolean;
  setLevel(level: number): void;
  /** For checks: how dangerous ways are taken to be that do not say so themselves; somebody waits there from now on; what there is on this leg. */
  danger: 0 | 1 | 2; wait(camp: Camp): void; call(c: Call): void;
  readonly now: { stranded: Stranded | null; call: Call | null; trap: Trap | null; home: Homecoming | null; carrier: string; looking: boolean; signs: { columns: number; glints: number; birds: boolean }; figures: Pilots | null };
}

/** Undyed, and dyes that the sun has had for years: of mantle and hood. */
const DYES = [0xcfc2a6, 0x8f6a4e, 0x6b7078, 0xa89468, 0x7a4a3c] as const;
/** So near they are drawn at all, and so near everything is made ready for them (m). */
const DRAWN = 900, READY = 4200;
/** From so near one is helped down to them (m): from farther off than that nobody is, however fast they come. */
const HELPS = 560;
/** So long the fire still smokes after they have gone (s); and so long the word of another game may be missing before one no longer believes that they sit there (s). */
const DIES = 45, DOUBTS = 4;

/** What the way itself says of it, once ways say such things: how dangerous it is, and whom one has set out to fetch. (See `Way` in run/journey.ts.) */
interface Told { danger?: 0 | 1 | 2; task?: { type: string; at?: { x: number; z: number }; by?: By }; great?: string }

export function createStrangers(o: {
  stage: LandscapeStage; sand: Record<string, IUniform>; course: Course; tracks: Tracks;
  /** One's own flight, as it is and as it is seen; its model, and which it is. */
  flight(): Flight; seen(): Flight; body(): Model; kind(): Craft;
  /** Somebody flies, on a journey: nobody waits for whoever looks at the title, learns or roams. */
  on(): boolean;
  /** Oneself on foot; and the light by which one flies: towards the sun or the moon. */
  foot(): Walker | null; sun(): Vector3; hour(): number;
  /** The sand alone, what keeps somebody on foot out of rock and wrecks, and the wind at the ground. */
  soil(x: number, z: number): number; solids: readonly Solid[]; wind(x: number, z: number): { x: number; z: number };
  /** Something lies there to be picked up from now on. */
  drops(q: Find): void; camp(): { group: Object3D };
  /** They call: so far away (m), on that side. */
  calls(x: number, z: number): void;
  /** One line for whoever has never brought anybody home: how one gets to them. */ tell?(text: string, seconds: number): void; first?(): boolean;
  /** The hands of the pilot: whoever wants to fly on does not have to look. */ input?: Parameters<typeof createWitness>[0]["input"];
  /** The others of a group. */
  others?(): readonly Other[]; /** A friend sits behind oneself. */ taken?(): boolean; /** One's own place in the group (9: there is none). */ seat?(): number; /** One sits at one's own stick: one's aircraft is not lost, and one is not on a friend's second seat. */ flies?(): boolean;
  /** What else the camera that looks on may show, if there is nothing of theirs; it is told where that stands now. */ more?: Animal["films"];
}): Strangers {
  const { stage, course } = o, signs = createSigns(stage), berth: Berth = { hip: new Vector3(), eye: new Vector3(), boots: [new Vector3(), new Vector3()], grips: [new Vector3(), new Vector3()], lean: 0 };
  let of: object | null = null, looking: Generator<undefined, void> | null = null, way: Line | null = null, s: Stranded | null = null, call: Call | null = null, trap: Trap | null = null, carrier = "", doubt = 0, trodden = false, brought = false, stood: Call | null = null;
  /** What has gone up: from where, for how long it has been in the air (s); and a light that burns on the sand beside a lost load. */
  /* (Two can hang there at once: that of whoever one has set out for, and one that calls from somewhere else.) */ const shots: [Shot | null, Shot | null] = [null, null]; let lies: { x: number; y: number; z: number; t: number } | null = null;
  /** The fire, and for how long nobody has sat there (s). */
  let fire: { x: number; y: number; z: number; left: number } | null = null;
  let home: { c: Homecoming; h: Haven; by: string; dye: number; kin: number } | null = null;
  let figures: Pilots | null = null, flares: Flares | null = null, fetched = false, hearth: Object3D | null = null, dye = 0;
  const witness = createWitness({ course, seen: o.seen, solids: o.solids, sun: o.sun, input: o.input }), climbs = { x: 0, y: 0, z: 0, at: -9 }, seats = new Map<Model, number>(), burning: (Burning | null)[] = [null, null, null], world = { ground: o.soil };
  const others = (): readonly Other[] => o.others?.() ?? [], grouped = (): boolean => (o.seat?.() ?? 9) < 9;

  /** (Their shaders are built while one stands in the first haven and reads: before that nobody waits anywhere. Whoever flies on at once has them a little later.) */
  function fetch(): void {
    if (fetched) return; fetched = true; const lights = createFlares(stage.uniforms), p = createPilots(o.sand, true);
    stage.over.add(lights.mesh); void stage.early(lights.mesh, true).then(() => { flares = lights; });
    void p.ready.then(() => { stage.scene.add(p.group); return stage.early(p.group); }).then(() => { figures = p; });
  }
  /** The seat tells where it is on the aircraft: from there into the world. */
  function settle(body: Model): boolean { if (!body.berth) return false; body.berth(berth); const e = body.group.matrixWorld; for (const v of [berth.hip, berth.eye, ...berth.grips]) { v.applyMatrix4(e); v.x += stage.origin.x; v.z += stage.origin.z; } return true; }
  function hull(f: Flight, kind: Craft, body: Model | null, taken: boolean): Hull {
    // (Whoever has just been put somewhere else has not been drawn there yet.)
    const there = !!body && settle(body) && Math.hypot(berth.hip.x - f.x, berth.hip.z - f.z) < 5, sn = Math.sin(f.heading), cs = Math.cos(f.heading);
    return { x: f.x, z: f.z, heading: f.heading, ...footprint(kind), hip: there ? { x: berth.hip.x, z: berth.hip.z } : { x: f.x - sn * 0.6, z: f.z + cs * 0.6 }, vx: f.vx, vz: f.vz, above: f.above, climbs: wayUp(kind).lasts, stands: f.onSand && f.rest > 0.9 && !f.crashed, taken };
  }
  const mine = (): Hull => hull(o.flight(), o.kind(), o.body(), !!o.taken?.());
  /** The aircraft of whoever carries them, or the nearest one; and whose that is ("" for one's own). */
  function nearest(x: number, z: number): { h: Hull; y: number; who: string } | null {
    const f = o.flight(); let best: { f: Flight; q: Other | null } | null = f.crashed || course.run.end || o.flies?.() === false ? null : { f, q: null }, least = best ? Math.hypot(f.x - x, f.z - z) - (o.taken?.() ? -1e5 : 0) : Infinity;
    for (const q of others()) { const d = Math.hypot(q.f.x - x, q.f.z - z) + (q.taken ? 1e5 : 0); if (!q.f.crashed && !q.arrived && !q.eaten && d < least) { least = d; best = { f: q.f, q }; } }
    return best && { h: best.q ? hull(best.f, best.q.kind, best.q.body, best.q.taken) : mine(), y: best.f.y, who: best.q?.id ?? "" };
  }

  function wait(camp: Camp): void {
    const ground = landingBy(camp); if (!ground) return; const { seed, n } = course.leg ?? { seed: 1, n: 1 };
    s = strandedAt(camp, ground, world); carrier = ""; doubt = 0; dye = DYES[Math.floor(rand2(seed, n, 661) * DYES.length)]; fire = { x: camp.x, y: o.soil(camp.x, camp.z), z: camp.z, left: DIES }; trodden = false;
  }
  function begins(c: Call): void { call = c; if (c.kind === "trap") trap = course.snare(c); else if (c.kind === "stranded") wait(c); }
  /** What there is on this leg, worked out a little in every picture. */
  function* look(leg: NonNullable<Course["leg"]>): Generator<undefined, void> {
    const { danger = it.danger, task, great } = leg.way as Told; if (great) return;
    const camp: Camp | null = task?.type === "rescue" && task.at ? { x: task.at.x, z: task.at.z, by: task.by ?? "sand" } : null; if (camp) wait(camp);
    while (!lookBeside(leg.from, leg.to, 0.5)) yield;
    const c = yield* calling(leg.seed, leg.n, leg.from, leg.to, danger, camp); /* (No trap for whoever has something on board that is afraid of raiders.) */ if (c && !call && !(c.kind === "trap" && task?.type === "animal")) { begins(c); }
  }
  /** (Salt and wood show no prints, and water none for long.) */
  const print = (p: Step, by: { yaw: number; pace: number }): void => { if (floorAt(p.x, p.z, o.soil(p.x, p.z)) === "sand") o.tracks.step(p, by); };
  /** Where somebody has sat for days the sand is trodden, round the fire and out to where they look about: whoever comes low sees that before they land. */
  function tread(c: Camp): void {
    trodden = true; const dice = (k: number, n: number): number => rand2(Math.round(c.x * 10) + k, Math.round(c.z * 10), 664 + n);
    for (let k = 0; k < 90; k++) { const a = 6.283 * dice(k, 0), r = k < 56 ? 1.1 + 2.6 * dice(k, 1) : 3 + 11 * dice(k, 1) ** 1.5, yaw = a + (k % 2 ? 1.5 : -1.4) + dice(k, 2); print({ x: c.x + Math.sin(a) * r, z: c.z - Math.cos(a) * r, yaw, left: k % 2 === 0, deep: 0.15 + 0.4 * dice(k, 3) }, { yaw, pace: 1.6 }); }
  }
  const lightUp = (k: 0 | 1, x: number, y: number, z: number): void => { shots[k] = { x, y, z, t: 0 }; o.calls(x, z); };

  /** They go to whoever stands there, sit behind them, and are brought home: all of that is the same in every game, but for who has them, which that game itself says. */
  function waits(dt: number): void {
    const { run } = course; if (!s) return;
    const all = others(), says = all.filter((q) => q.guest).sort((a, b) => a.seat - b.seat)[0], me = course.guest;
    if (says && (!me || says.seat < (o.seat?.() ?? 9))) { if (me) course.host(false); if (carrier !== says.id || s.mood !== "rides") { carrier = says.id; become(s, "rides"); } doubt = 0; }
    else if (s.mood === "rides" && carrier && (doubt += dt) > DOUBTS) returns(s);
    if (s.mood === "rides") {
      const q = carrier ? all.find((p) => p.id === carrier) : null, f = q?.f ?? o.seen(), landed = q ? q.arrived : run.end === "landed"; s.been += dt; if (carrier && !q) return;
      if (landed && course.way && f.onSand) arrives(q ?? null);
      // (Whoever has them is down, and they with them: alone that is the end of it. In a group they are by their fire again, as in every other game, which only hears that nobody has them any more.)
      else if (!q && run.end) { if (grouped()) { course.host(false); returns(s); } else s = null; }
      return;
    }
    const near = nearest(s.w.x, s.w.z), had = s.mood, lit = s.lit; if (near && carrier !== near.who && had !== "boards") carrier = near.who;
    // (Whoever calls from far aside is seen from farther off than somebody one has set out to fetch.)
    if (call?.kind === "stranded" && s.mood === "sits" && near && way && goesUp(s.w, way, near.h)) { s.lit = 0; become(s, "stands"); }
    strandedStep(s, near?.h ?? null, near?.y ?? 0, world, o.solids, dt);
    if (lit < 0 && s.lit >= 0) { lightUp(0, s.w.x, s.w.y + 2.1, s.w.z); if (o.first?.()) o.tell?.(T.landThere, 8); }
    for (const p of s.w.steps) print(p, s.w); s.w.steps.length = 0;
    if (rides(s) && !carrier) course.host(true);
  }
  /** Nobody has them any more: they stand by their fire again, and can be fetched once more. */
  function returns(q: Stranded): void { const at = strandedAt(q.camp, q.ground, world); Object.assign(q, { w: at.w, mood: "stands", been: 0 }); if (fire) fire.left = DIES; carrier = ""; doubt = 0; }
  const rides = (q: Stranded): boolean => q.mood === "rides";
  function arrives(q: Other | null): void {
    const { to: h } = course.way!, g = gateOf(h), at = q ? hull(q.f, q.kind, q.body, true) : mine(), { seed, n } = course.leg ?? { seed: 1, n: 1 };
    home = { c: comesHome(at, { x: g.x, z: g.z, atX: g.at.x, atZ: g.at.z }, { ground: () => h.table.top }), h, by: q?.id ?? "", dye, kin: DYES[Math.floor(rand2(seed, n, 662) * DYES.length)] }; if (home.kin === dye) home.kin = DYES[(DYES.indexOf(dye as never) + 2) % DYES.length]; s = null; brought = true; if (!q && grouped()) course.host(false); // (whoever flies out again has a seat for a friend)
  }

  const it: Strangers = {
    danger: 0, wait, call: begins, get aboard() { return course.guest; }, get fetches() { return holds(s, LIFTS) && !carrier; },
    get now() { return { stranded: s, call, trap, home: home?.c ?? null, carrier, looking: !!looking, signs: signs.numbers, figures }; },
    setLevel: signs.setLevel,
    glance(chase, inside) {
      witness.glance(chase, inside); const r = trap && trap.shut >= 0 && trap.shut < STARTLES && !o.foot() && !course.run.end ? course.raid?.raiders.find((q) => !q.done) : null; if (!r) return;
      // The trap shuts: one looks to where they come from, out of the sun, and knows it before they are there. (Whoever stands looks round at them past their own aircraft; whoever flies only a little: they have to see where they fly.)
      const f = o.seen(), dx = r.f.x - f.x, dz = r.f.z - f.z, to = Math.atan2(dx, -dz) - (inside ? f.heading : chase.heading), aside = Math.atan2(Math.sin(to), Math.cos(to)), stands = f.onSand && f.rest > 0.3, most = chase.calm ? 0.5 : stands ? inside ? 2.05 : 2.6 : 0.42, up = Math.atan2(r.f.y - f.y, Math.hypot(dx, dz)) - (inside ? 0 : chase.look);
      chase.gentle = chase.calm; chase.glanceX = Math.max(-most, Math.min(most, aside * (stands ? 1 : 0.6))) / (inside ? 1.9 : 1); chase.glanceY = Math.max(-0.2, Math.min(0.32, up)) * (stands ? 1 : 0.4) / (inside ? 1.6 : 1); if (stands && !inside) chase.round = 0.88;
    },
    get filmed() { return witness.on; },
    /* (Nobody looks at where somebody would be who is not made yet.) */ films: (v) => witness.films(v, { s: carrier || !figures ? null : s, home: home && !home.by && figures ? home : null, hull: mine, seat: () => Math.abs(berth.hip.y - o.seen().y) < 4 ? berth.hip.y : o.seen().y, figure: o.seen().t - climbs.at < 0.2 ? climbs : null, more: o.more?.(witness.at) }),
    solid(at) { const out = (x: number, z: number, r: number): void => { const dx = at.x - x, dz = at.z - z, d = Math.hypot(dx, dz) || 1e-6; if (d < r) { at.x = x + dx / d * r; at.z = z + dz / d * r; } }; if (s && s.mood !== "rides" && s.mood !== "boards") out(s.w.x, s.w.z, 0.55); if (home) for (const p of [home.c.one, home.c.kin]) if (p.mood !== "gone") out(p.w.x, p.w.z, 0.55); if (fire) out(fire.x, fire.z, 0.62); },
    frame(dt) {
      const { run } = course, leg = o.on() ? course.leg : null;
      if (run !== of || !o.on()) {
        of = o.on() ? run : null; s = null; call = trap = lies = fire = null; shots[0] = shots[1] = null; carrier = ""; brought = false; way = leg && lineOf(leg.from, leg.to); looking = leg ? look(leg) : null; flares?.clear(); if (!o.on()) home = null;
      }
      if (looking) for (const until = performance.now() + 0.8; looking && performance.now() < until;) if (looking.next().done) looking = null;
      const f = o.flight(); if (dt <= 0) return;
      for (const q of shots) if (q) q.t += dt; if (lies) lies.t += dt;
      waits(dt);
      // (Every game counts how long the storm has waited, whoever it is that fetches them.)
      if (holds(s, LIFTS)) s!.waited += dt;
      // A flare goes up over a load that somebody has lost, and over a wreck where nobody is.
      if (call && way && !shots[1] && call.kind !== "stranded" && [f, ...others().map((q) => q.f)].some((q) => !q.crashed && goesUp(call!, way!, q))) {
        const y = o.soil(call.x, call.z); lightUp(1, call.x, y + 1.5, call.z);
        if (call.kind === "load") { lies = { x: call.x + 1.6, y: y + 0.35, z: call.z + 0.9, t: 0 }; o.drops({ x: call.x, y: y + 0.21, z: call.z, kind: "cargo", turn: rand2(Math.round(call.x), Math.round(call.z), 663) * 6.28, tilt: 0.07 }); }
      }
      // One is helped down to whoever waits, as to a friend, and to a load that lies there, until one has stood beside it; and the storm is held back while one fetches somebody.
      const load = lies && call?.kind === "load" ? landingBy(call) : null; if (load && f.onSand && f.rest > 0.9 && Math.hypot(load.x - f.x, load.z - f.z) < 140) stood = call;
      const to = s ? s.mood !== "rides" && s.mood !== "sits" ? s.ground : null : load && stood !== call ? load : null, near = to && !run.end && Math.hypot(to.x - f.x, to.z - f.z) < HELPS && !o.taken?.(); if (near) run.waits ??= to; else if (run.waits && (run.waits === s?.ground || run.waits === load)) run.waits = null;
      run.eases = it.fetches ? SLOW : undefined;
      if (fire && (!s || s.mood === "rides")) fire.left = Math.max(0, fire.left - dt);
      // (Whoever lands there by themselves has brought them home too, whoever carried them, and also if that was long before.)
      if (brought && run.end === "landed") course.saves();
      if (home) {
        const { h, by } = home, q = by ? others().find((p) => p.id === by) : null, g = q?.f ?? f, there = g.onSand && Math.hypot(g.x - h.x, g.z - h.z) < h.table.r + 4, at = there ? q ? hull(q.f, q.kind, q.body, true) : mine() : null;
        homeStep(home.c, at, !by && witness.at || g, { ground: () => h.table.top, firm: () => 1 }, [tableSolid(h)], dt); home.c.one.w.steps.length = home.c.kin.w.steps.length = 0;
        if (home.c.one.mood === "gone" && home.c.kin.mood === "gone" || Math.hypot(f.x - h.x, f.z - h.z) > DRAWN) home = null;
      }
    },
    // (In a group it lies in wait for the others still when one has landed oneself, or whoever moves the raiders would keep it open.)
    step(dt) { const { raid, run } = course; if (trap && raid && (!run.end || grouped())) trapStep(trap, raid, o.flight(), o.foot(), o.sun(), dt); },
    show(dt) {
      const f = o.seen(), { origin, dim, light } = stage, cam = stage.camera, t = f.t, out = new Map<Model, boolean>();
      const far = s ? Math.hypot(s.w.x - f.x, s.w.z - f.z) : home ? 0 : Infinity; if (far < READY || call || course.guest || o.on() && course.run.end === "landed") fetch();
      const shown: (Shown | null)[] = [null, null, null, null], air = o.wind(f.x, f.z);
      const pose = (w: Walker, more: Partial<PilotPose> = {}): PilotPose => ({ x: w.x, y: w.y, z: w.z, yaw: w.yaw, pitch: w.pitch, pace: w.pace, gait: w.gait, slide: w.slide, breath: w.breath, wind: air, deed: "none", done: 0, ...more });
      /** Climbing up (`u` 0 to 1) or down on the side `side` of somebody's aircraft (climb.ts), or sitting there. */
      const seated = (w: Walker, colour: number, body: Model, g: Flight, k: Craft, side: number, u: number, down = false): Shown => {
        out.set(body, u >= 1); if (!settle(body)) return { colour, pose: pose(w) }; const { hip, grips: [a, b] } = berth, faces = g.heading + Math.PI, sn = Math.sin(g.heading), cs = Math.cos(g.heading), base = g.y - g.spec.stand;
        if (u < 1) {
          const { wide } = footprint(k), up = wayUp(k), ahead = (hip.x - g.x) * sn - (hip.z - g.z) * cs - BEHIND, c = climbing(up, hip.y - base, wide + 0.47, u), there = (far0: number, high: number): { x: number; y: number; z: number } => ({ x: g.x + cs * far0 * side + sn * ahead, y: base + high, z: g.z + sn * far0 * side - cs * ahead });
          const on = c.part === "up" ? { x: w.x, y: w.y, z: w.z } : there(c.out, c.high), to = c.part === "over" ? { x: hip.x, y: hip.y, z: hip.z } : there(c.to[0], c.to[1]), yaw = g.heading - side * Math.PI / 2; Object.assign(climbs, on, { at: t });
          return { colour, pose: pose(w, { ...on, yaw, pitch: 0, pace: c.part === "along" ? 1.2 : 0, gait: (down ? 1 - u : u) * 16, slide: 0, climbs: true, deed: c.part === "along" ? "mend" : "board", done: c.done, at: to, faces: c.part === "over" ? faces : yaw, seat: 0.4 }), ground: c.part === "up" ? undefined : (x, z) => base + foothold(up, Math.abs((x - g.x) * cs + (z - g.z) * sn), c.high) };
        }
        // Both hands hold on, and the body leans against the bend; now and then they look down, or back to where they have been.
        const bend = Math.max(-0.22, Math.min(0.22, g.headingRate * 0.16)), look = 0.9 * Math.sin(t * 0.19) * Math.sin(t * 0.071 + 1);
        return { colour, pose: pose(w, { x: hip.x, y: hip.y, z: hip.z, yaw: faces + look, pitch: -0.12 + 0.1 * Math.sin(t * 0.13), pace: 0, gait: 0, slide: 0, wind: { x: air.x - g.vx, z: air.z - g.vz }, deed: "sit", done: g.onSand && g.rest > 0.9 ? 0.35 : 1, faces, seat: 0.4, up: -g.pitch, roll: -g.roll + bend, at: { x: a.x, y: a.y, z: a.z }, also: { x: b.x, y: b.y, z: b.z } }) };
      };
      if (s) {
        const { w, mood, been } = s, q = carrier ? others().find((p) => p.id === carrier) ?? null : null, body = carrier ? q?.body ?? null : o.body(), g = q?.f ?? f;
        if (mood === "boards" || mood === "rides") { if (body) shown[0] = seated(w, dye, body, g, q?.kind ?? o.kind(), s.side, mood === "rides" ? 1 : Math.min(0.999, been / wayUp(q?.kind ?? o.kind()).lasts)); } // (an aircraft that is not to be seen has them out of sight as well)
        else if (mood === "sits") shown[0] = { colour: dye, pose: pose(w, { deed: "sit", seat: 0, faces: w.yaw, y: w.y + 0.02 }) };
        else if (far < DRAWN) { const waves = mood === "stands" && s.lit > 2 && far < WAVES && been > 1.4 && been % 8.5 < 5.6; shown[0] = { colour: dye, pose: pose(w, waves ? { deed: "wave", done: 1 } : {}) }; if (mood === "runs" && body && Math.hypot(w.x - g.x, w.z - g.z) < 14) out.set(body, false); }
      }
      if (home) {
        const { c, by, h } = home, q = by ? others().find((p) => p.id === by) ?? null : null, body = by ? q?.body ?? null : o.body(), g = q?.f ?? f, { one, kin } = c, both = (p: { w: Walker; mood: Mood; been: number }, w: Walker): PilotPose => p.mood === "greets" && Math.hypot(w.x - p.w.x, w.z - p.w.z) < 1.3 ? pose(p.w, { deed: "embrace", done: Math.min(1, p.been / 0.7), at: { x: w.x, y: h.table.top, z: w.z } }) : pose(p.w, p.mood === "waves" ? { deed: "wave", done: 1 } : {});
        if (one.mood !== "gone") shown[0] = one.mood === "leaves" && body ? seated(one.w, home.dye, body, g, q?.kind ?? o.kind(), c.side, Math.max(0, Math.min(0.999, 1 - one.been / c.climbs)), true) : { colour: home.dye, pose: both(one, kin.w) };
        if (kin.mood !== "gone") shown[1] = { colour: home.kin, bare: true, pose: both(kin, one.w) };
      }
      // The second seat folds out while somebody comes, and in again when they have gone. (A friend's seat is the crowd's business.)
      for (const body of out.keys()) if (!seats.has(body)) seats.set(body, 0);
      for (const [body, wide] of seats) { const on = out.has(body), now = Math.max(0, Math.min(1, wide + (on ? dt : -dt) / 1.5)); if (!o.taken?.() || body !== o.body()) body.seat?.(now, out.get(body) ?? false); if (now || on) seats.set(body, now); else seats.delete(body); }

      const night = Math.max(0, 1 - (light.dir.y > 0 && o.hour() > 6 && o.hour() < 18 ? 1 : 0));
      if (figures) figures.show(shown, origin, light, cam as never, home ? (x, z) => Math.hypot(x - home!.h.x, z - home!.h.z) < home!.h.table.r + 1 ? home!.h.table.top : o.soil(x, z) : o.soil, t, dt, fire && fire.left > 0 ? { x: fire.x, y: fire.y + 0.45, z: fire.z, much: 0.05 + 0.30 * night } : null);
      const smokes: (Column | null)[] = [null, null]; if (fire && fire.left > 0) smokes[0] = { x: fire.x, y: fire.y, z: fire.z, much: Math.min(1, fire.left / DIES * 1.4), dark: 0.8, large: 1, fire: Math.min(1, fire.left / DIES * 2) };
      if (s && !trodden && far < 460) tread(s.camp);
      if (fire && !hearth && Math.hypot(fire.x - f.x, fire.z - f.z) < READY) { hearth = o.camp().group; stage.scene.add(hearth); }
      if (hearth) { hearth.visible = !!fire && Math.hypot(fire.x - f.x, fire.z - f.z) < DRAWN; if (fire) hearth.position.set(fire.x - origin.x, fire.y, fire.z - origin.z); }
      shots.forEach((shot, k) => { if (!shot) { burning[k] = null; return; } const y = shot.y + flies(shot.t), drift = 0.55 * Math.max(0, shot.t - 1.5), wx = o.wind(shot.x, shot.z), on = shot.t < SHINES && y > o.soil(shot.x, shot.z) + 0.5; burning[k] = { x: shot.x + wx.x * drift, y, z: shot.z + wx.z * drift, burns: on ? BURNS - shot.t : -1, aloft: true }; });
      burning[2] = lies && { x: lies.x, y: lies.y, z: lies.z, burns: lies.t < BURNS ? BURNS - lies.t : -1 };
      if (flares && (burning.some((q) => q) || flares.mesh.visible)) flares.show(burning.map((q) => q ?? OUT), origin, cam as never, air, dim, t, dt);
      signs.update({ x: f.x, y: f.y, z: f.z, speed: Math.hypot(f.vx, f.vy, f.vz), t, dt, hour: o.hour(), waits: smokes });
    },
  };
  return it;
}
interface Shot { x: number; y: number; z: number; t: number }
const OUT: Burning = { x: 0, y: 0, z: 0, burns: -1 };
