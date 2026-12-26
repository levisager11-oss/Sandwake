// Flying together, as the game sees it: opens a group on the title, takes everybody to where a leg begins, shows the others, and in a haven asks what is next.
// The rules are in run/together.ts, one's own part in convoy.ts, who is there in net/crew.ts; here all of that meets the picture.
import type { Scene, WebGLRenderer } from "three";
import { createConvoy, havenAt, waysFrom, type Convoy, type Place } from "./convoy";
import type { Controls, World } from "./core/types";
import type { Course } from "./course";
import type { Flight } from "./flight/flight";
import { SPECS, type Craft } from "./flight/spec";
import { createFriends } from "./friends";
import { createCrew, type Crew, type Person } from "./net/crew";
import type { Friend } from "./net/friend";
import type { Line } from "./net/line";
import type { OnFoot } from "./net/stroller";
import type { SailId } from "./render/craft/sails";
import { wayTo } from "./run/journey";
import { again } from "./run/together";
import { called, createCrewUi, type Mate, type Row } from "./ui/crew";
import { createSignalUi } from "./ui/signals";
import { C, inRow } from "./ui/crew-texts";
import type { HavenUi } from "./ui/haven";
import { createMeeting } from "./ui/meeting";
import { later } from "./world/day";

/** Letters and figures nobody mixes up. */
const SIGNS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const newCode = (): string => Array.from(crypto.getRandomValues(new Uint8Array(5)), (v) => SIGNS[v % SIGNS.length]).join("");
/** Speed at which all fly on by themselves until the word is given (m/s). */
const AHEAD = 38;
/** Where the others fly beside one on the title: to the right, away from the eye, up (m). */
const BESIDE = [[-19, 13, 1], [23, 20, 2], [-4, 42, 6]] as const;

export interface Company {
  /** There is a group, and one flies with it (or looks on). */
  readonly on: boolean; readonly aloft: boolean;
  /** How many of the others are drawn. */
  readonly inSight: number;
  /** Through whose eyes one looks. */
  readonly watched: Friend | null;
  /** The player may hold the stick already. */
  readonly free: boolean;
  readonly crew: Crew | null;
  /** The way "together" is chosen on the title: a group is opened, or the one with this code is looked for. */
  open(code?: string): Promise<void>; close(): void;
  /** What stands on the plate of the title, and the word on its button. */
  plate(): { line: string; go: string; ready: boolean };
  /** The button of the title. */
  press(): void;
  frame(now: number, dt: number, at: { origin: { x: number; z: number }; view: number; title: boolean }): void;
  step(now: number, dt: number): void;
  /** One's own aircraft lies in the sand, and the dust has settled. True: one looks on now. */
  fallen(): boolean;
  /** The hour of the day, the same for all. */
  readonly hour: number;
  /** Hands that beat once more on the table of a haven. */
  out(): void;
  /** A signal to the others: 0 follow me, 1 danger, 2 I need help, 3 thanks. */
  sign(which: number): void;
  setLevel(level: number): void;
}

export function createCompany(o: {
  root: HTMLElement; title: HTMLElement; scene: Scene; renderer: WebGLRenderer; level: number; world: World; course: Course; havenUi: HavenUi;
  line(code: string): Promise<Line | null>; code(): string; name(): string;
  own(): { kind: Craft; sail: SailId | null; f: Flight; hands: Controls };
  /** Oneself on foot, and what the hands do. */
  afoot(): OnFoot | null;
  hour(): number;
  /** Somewhere else, behind a veil if it is far: calls `there` once one's aircraft flies or stands there. */
  take(at: () => Place, hour: number, far: boolean, there: () => void): void;
  /** One looks on: one's own aircraft is not seen, and goes where the friend goes. */
  watch(on: boolean): void;
  /** A signal is heard: from oneself (0 m), or from somebody there. */
  sound(which: number, at: { x: number; y: number; z: number } | null): void;
  /** Where something is on the screen. */
  project(x: number, y: number, z: number): { x: number; y: number; front: boolean };
  /** The group's code, for Toki; null: there is none any more. */
  told(code: string | null): void;
  /** The end of a journey: points together, havens. Gives back the best so far. */
  over(points: number, havens: number): number;
  leave(): void; dress(): void; copy(code: string): Promise<boolean>;
}): Company {
  const friends = createFriends(o.scene, o.renderer, o.level), ui = createCrewUi(o.root), meeting = createMeeting(o.title);
  let crew: Crew | null = null, convoy: Convoy | null = null, code = "", note = "", opening = 0, watched: Friend | null = null, watching = "", looks = false, last = 0, asked = "", stage = "meets", plated = false, landed = 0, dressed = "";
  const beside = new Map<string, Friend & { f: Flight }>(), signed = new Map<string, number>(), signals = createSignalUi(o.root, [C.follow, C.danger, C.help, C.thanks, C.signal]);
  let since = 0; // seconds until one may signal again: a horn needs its breath
  const name = (p: Person | undefined): string => p ? called(p.name, p.seat) : "";
  const keeper = (): boolean => !!crew && crew.keeper === crew.me && !!crew.me;
  const others = (): Person[] => crew ? [...crew.people.values()].filter((p) => !p.me && p.friend?.there) : [];

  // (Pictures stop while one travels or the page is hidden. As long as somebody looks, the others go on hearing of one.)
  setInterval(() => { const now = performance.now(); if (crew && !document.hidden && now - last > 180) { crew.step(now); convoy?.frame(now); } }, 100);

  function put(at: Place, there: () => void): void {
    const s = crew!.shared, { leg } = s, now = crew!.time(performance.now()), first = !at.stands && leg;
    look(null);
    // Whoever takes longer to get there comes in where the others are by now.
    const place = (): Place => { const by = first ? AHEAD * Math.max(0, crew!.time(performance.now()) - (leg!.began - 6)) : 0; return { ...at, x: at.x + Math.sin(at.heading) * by, z: at.z - Math.cos(at.heading) * by }; };
    const { f } = o.own();
    o.take(place, hourOf(now), !!first || Math.hypot(f.x - at.x, f.z - at.z) > 2500, there);
  }
  /** The hour goes on in whole steps of ten seconds from where the group began, so that every device comes to the same. */
  let told = { from: -1, steps: 0, hour: 0 };
  function hourOf(t: number): number {
    const from = crew!.shared.hour, steps = Math.floor(t / 10);
    if (told.from !== from || steps < told.steps) told = { from, steps: 0, hour: from };
    while (told.steps < steps) { told.hour = later(told.hour, 10); told.steps++; }
    return later(told.hour, t - 10 * steps);
  }
  /** Through somebody's eyes, or through one's own again. */
  function look(who: Person | null): void {
    const f = who?.friend ?? null; watching = who?.id ?? "";
    if (!!f !== !!watched) o.watch(!!f);
    watched = f;
  }
  /** Whoever flies is the best to look at, then who has come down somewhere, then who is in the haven. */
  function choose(): void {
    const now = crew!.people.get(watching), good = (p: Person): number => ({ flies: 3, lands: 2, arrived: 1 } as Record<string, number>)[p.facts.doing] ?? 0;
    if (now?.friend && good(now) === 3) { watched = now.friend; return; }
    const best = others().filter((p) => good(p) > 0).sort((a, b) => good(b) - good(a) || (a.id === watching ? -1 : b.id === watching ? 1 : 0))[0] ?? null;
    if (best?.id !== watching || !watched) look(best); else watched = best.friend;
  }

  /** In the haven: first what to improve, then where to. */
  function ask(): void {
    const s = crew!.shared, v = convoy!, { f } = o.own(), key = s.seed + "/" + s.leg!.n, here = havenAt(s.leg!.to);
    if (!here || o.havenUi.open) return;
    if (!v.fixed) { if (asked !== key + "a" && v.offers.length) { asked = key + "a"; o.havenUi.gains(here.name, v.offers, (c) => { v.improve(c); }, SPECS[o.own().kind].name); } }
    else if (v.voted < 0 && s.offers.length && asked !== key + "b") {
      asked = key + "b"; const list = s.offers.map((at) => havenAt(at)).filter((h) => !!h).map((h) => wayTo(h, here.x, here.z, f.spec.takes));
      o.havenUi.ways(here.x, here.z, s.leg!.heading, list, (w) => { v.vote(list.indexOf(w)); });
    }
  }
  function rows(): Row[] {
    const s = crew!.shared, haven = s.stage === "haven";
    return [...crew!.people.values()].filter((p) => p.seat >= 0).sort((a, b) => a.seat - b.seat).map((p) => {
      const d = p.facts.leg === s.leg!.n ? p.facts.doing : "flies", choice = p.facts.leg === s.leg!.n && s.offers[p.facts.vote] ? havenAt(s.offers[p.facts.vote])?.name : undefined;
      return { name: p.name, seat: p.seat, done: haven ? p.facts.fixed && !!choice : d === "arrived", state: choice ?? (haven && p.facts.fixed ? C.whither : d === "arrived" || haven ? C.arrived : d === "lost" ? C.lost : d === "down" ? C.down : d === "rides" ? C.rides.replace("*", name(crew!.people.get(p.facts.of))) : C.flies) };
    });
  }
  function finish(): void {
    plated = true; const s = crew!.shared, points = s.tally[crew!.me] ?? 0, havens = Math.max(0, (s.leg?.n ?? 1) - 1), who = (id: string): string => name(crew!.people.get(id)) || "?";
    ui.plate({ head: s.many > 1 ? C.over : C.overOne, havens, points, best: o.over(points, havens), waits: C.waitsAgain.replace("*", who(crew!.keeper)),
      log: s.log.slice(-4).map((e) => e.what === "rescue" ? C.rescue.replace("*", who(e.by ?? "")).replace("#", who(e.who)) : C.lostOne.replace("*", who(e.who))),
      again: keeper() ? () => { const { f } = o.own(); crew!.change((q) => again(q)); convoy!.begin({ x: f.x, z: f.z, heading: f.heading }); } : null, leave: o.leave });
  }

  /** On the title the others fly beside one, each with what they have chosen, wherever they really are. */
  function gather(view: number, now: number): [string, Friend][] {
    const { f, hands } = o.own(), all = others(), rx = Math.cos(view), rz = Math.sin(view);
    for (const id of [...beside.keys()]) if (!all.some((p) => p.id === id)) beside.delete(id);
    return all.slice(0, 3).map((p, k) => {
      let c = beside.get(p.id); const { kind, sail } = p.friend!;
      if (!c || c.kind !== kind || c.sail !== sail) beside.set(p.id, c = { kind, sail, there: true, f: { ...f }, hands, silent: 0, off: 0, jumped: false, hear() {}, step() {} });
      const [right, away, up] = BESIDE[k], t = now / 1000 + 7 * k, g = c.f;
      Object.assign(g, f); g.spec = SPECS[kind]; g.events = [];
      g.x += rx * right + rz * away + 1.6 * Math.sin(t * 0.31); g.z += rz * right - rx * away + 1.6 * Math.cos(t * 0.27); g.y += up + 1.2 * Math.sin(t * 0.45);
      g.phase = (f.phase + 0.29 * (k + 1)) % 1; g.roll = 0.8 * f.roll + 0.05 * Math.sin(t * 0.38);
      return [p.id, c];
    });
  }
  function names(list: readonly (readonly [string, Friend])[], everywhere: boolean, dt: number): void {
    const me = watched?.f ?? o.own().f, all: Mate[] = [];
    for (const [id, c] of list) { const p = crew?.people.get(id); if (!p || c === watched) continue; const { f } = c; all.push({ id, name: p.name, seat: p.seat, ...o.project(f.x, f.y, f.z), far: everywhere ? 401 : Math.hypot(f.x - me.x, f.y - me.y, f.z - me.z) }); }
    ui.mates(all, dt);
  }

  const it: Company = {
    get on() { return !!crew; }, get aloft() { return !!convoy?.on || !!watched; }, get inSight() { return friends.many; }, get watched() { return watched; }, get crew() { return crew; },
    get free() { const { leg } = crew?.shared ?? {}; return !!convoy?.on && !!leg && crew!.time(performance.now()) >= leg.began; },
    get hour() { return crew ? hourOf(crew.time(performance.now())) : 0; },
    async open(wanted) {
      it.close(); const mine = ++opening; code = wanted ?? o.code(); note = C.joining; o.dress();
      const line = await o.line(code); if (mine !== opening) { line?.close(); return; }
      note = line ? "" : C.unreachable;
      if (line) {
        crew = createCrew(line, { world: o.world, name: o.name(), seed: 1 + Math.floor(Math.random() * 1e6), hour: o.hour(), ways: waysFrom, flight: o.own, afoot: o.afoot });
        convoy = createConvoy({ crew, course: o.course, flight: () => o.own().f, put, onLeg: () => { asked = ""; landed = 0; looks = false; look(null); } }); o.told(code);
      }
      dressed = ""; o.dress();
    },
    close() { opening++; if (crew) { crew.close(); o.told(null); } crew = convoy = null; look(null); looks = plated = false; stage = "meets"; asked = note = ""; ui.rows(null); ui.plate(null); ui.mates([], 0); signals.show(false); signed.clear(); friends.show([], { x: 0, z: 0 }, 0); meeting.show(null); beside.clear(); },
    plate() {
      const all = others(), busy = !!crew && crew.shared.stage !== "meets" && crew.shared.stage !== "over";
      return { line: !crew ? note : all.length ? C.with.replace("*", inRow(all.map(name))) : C.nobody, go: busy ? C.join : keeper() ? C.setOff : crew?.people.has(crew.keeper) && all.length ? C.waits.replace("*", name(crew.people.get(crew.keeper))) : "…", ready: !!crew && (busy || keeper()) };
    },
    press() { if (!crew || !convoy) return; if (crew.shared.stage === "meets" || crew.shared.stage === "over") { if (keeper()) { const { f } = o.own(); if (crew.shared.stage === "over") crew.change((q) => again(q)); convoy.begin({ x: f.x, z: f.z, heading: f.heading }); } } else looks = true; },
    step(now, dt) { convoy?.step(now, dt); },
    fallen() { if (!crew || !convoy) return false; choose(); return !!watched; },
    out() { if (convoy?.doing === "arrived" && crew!.shared.stage === "flies" && convoy.fixed && convoy.voted >= 0) o.course.resume(); },
    sign(which) { if (!crew || since > 0 || !it.aloft) return; since = 0.7; crew.sign(which); o.sound(which, null); },
    setLevel: friends.setLevel,
    frame(now, dt, { origin, view, title }) {
      last = now;
      if (!crew || !convoy) { if (title) meeting.show(code ? { code, people: [], note } : null); return; }
      crew.step(now); convoy.frame(now);
      const s = crew.shared, me = crew.people.get(crew.me), aloft = convoy.on;
      if (s.stage !== stage) { stage = s.stage; if (plated && stage !== "over") { plated = false; ui.plate(null); } }
      // Whoever has come late, or is lost, looks on.
      const lost = aloft && convoy.doing === "lost";
      if ((looks || watched && lost) && s.leg && (stage === "flies" || stage === "haven")) choose(); else if (watched && !lost) look(null);
      convoy.joins = looks && !aloft;

      if (title) {
        signals.show(false); const list = gather(view, now); friends.show(list, origin, dt); names(list, true, dt); ui.rows(null);
        meeting.show({ code, note: "", people: [...crew.people.values()].map((p) => ({ name: p.name, seat: p.seat, me: p.me })) });
        const p = it.plate(), key = p.line + p.go; if (key !== dressed) { dressed = key; o.dress(); }
        return;
      }
      meeting.show(null); since = Math.max(0, since - dt); signals.show(it.aloft && !plated && !o.havenUi.open);
      for (const p of others()) { const was = signed.get(p.id); signed.set(p.id, p.sign[0]); if (was !== undefined && p.sign[0] > was) { ui.sign(p.id, p.sign[1]); o.sound(p.sign[1], p.friend!.f); } }
      const list = others().filter((p) => p.facts.doing !== "lost" && p.facts.doing !== "rides" && p.facts.doing !== "meets" || p.friend === watched).map((p) => [p.id, p.friend!] as const);
      friends.show(list, origin, dt); names(list, false, dt);
      if (stage === "over") { if (!plated && !(o.own().f.crashed)) finish(); ui.rows(null); return; }
      if (!s.leg || !me) return;
      landed = convoy.doing === "arrived" || stage === "haven" ? landed + dt : 0;
      if (aloft && landed > 1.1) ask();
      const left = Math.max(0, Math.ceil(s.until - crew.time(now)));
      ui.rows(landed > 1.1 || watched ? rows() : null, stage === "haven" ? C.goes.replace("*", String(left)) : watched ? C.watch.replace("*", name(crew.people.get(watching))) : "");
    },
  };
  signals.onSign = (which) => it.sign(which);
  meeting.onJoin = (c) => { void it.open(c); };
  meeting.onCopy = () => o.copy(code);
  return it;
}
