// Goods for the ship: when a way asks for that and what it brings, that the ship is there, to where one is led, and that one is paid once, on its deck or at the haven.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Group, PerspectiveCamera, Scene, Vector3 } from "three";
import type { Controls } from "../src/core/types";
import { createCourse, type Course, type Given } from "../src/course";
import { createFlight, type Flight } from "../src/flight/flight";
import { CRAFTS, SPECS, type Craft } from "../src/flight/spec";
import { TALK } from "../src/net/word";
import { newWalker, type Walker } from "../src/walk/walker";
import type { Afoot } from "../src/run/afoot";
import { DARES, hasten } from "../src/run/dares";
import { crossesAt, EASES, errandStep, holdsBack, meetsIn, newErrand } from "../src/run/goods";
import { brings, fitted, MISSED, newJourney, offered, onDeck, wayOf, type Danger, type Offer, type Way } from "../src/run/journey";
import { comesOn, meetsOn, meetsSoon } from "../src/run/passage";
import { advance, fresh as facts, meet, setOff } from "../src/run/together";
import { askFor, askOf, ASKS, numberOf, ships, stranded, taskOf, worthOf } from "../src/run/tasks";
import { bargain, givesOf, strike } from "../src/run/trade";
import { createTrader, type Trader } from "../src/trader";
import type { HavenUi } from "../src/ui/haven";
import { chartOf } from "../src/ui/haven";
import type { LegUi } from "../src/ui/leg";
import { fresh, type Settings } from "../src/ui/settings";
import { T } from "../src/ui/texts";
import { havensNear, type Haven } from "../src/world/havens";
import { rand2 } from "../src/world/noise";
import { newShipPose, shipAt } from "../src/world/ship-way";
import { TABLE } from "../src/world/trader-form";
import { flyGoods } from "./goodsgames";

const SHIP = ASKS.indexOf("ship"), quiet = (): Controls => ({ x: 0, y: 0, beat: 0, fold: 0 }), havens = havensNear(0, 0, 60000);
/** A haven and one some ten kilometres from it. */
const pair = (n: number): [Haven, Haven] => { const from = havens[n * 7 % havens.length]; return [from, havensNear(from.x, from.z, 17000).find((h) => h !== from && Math.hypot(h.x - from.x, h.z - from.z) > 6500) ?? havens[0]]; };
/** A way that leads to the ship, whatever its dice would have asked for. */
function shipWay(n: number, danger: Danger = 1, seed = 40 + n, leg = 3, takes: Parameters<typeof wayOf>[6] = "all"): { way: Way; from: Haven; to: Haven; seed: number; leg: number } { for (;; n++) { const [from, to] = pair(n), way = wayOf(to, danger, [to.x, to.z, danger, SHIP], seed, leg, from, takes); if (way.task.type === "ship") return { way, from, to, seed, leg }; } }
const lineOf = (w: Way) => w.task.type === "ship" ? w.task.line : null!;

describe("a way that asks for goods for the ship", () => {
  it("has the last number of all, so that friends and what is written down still mean the same by the others", () => {
    expect(ASKS.slice(0, 9)).toEqual(["carry", "medicine", "ice", "glass", "animal", "bell", "mast", "rescue", "great"]); expect(SHIP).toBe(9); expect(ASKS.length).toBe(10); expect(askOf(SHIP)).toBe("ship"); expect(TALK).toBe(6);
    const { way } = shipWay(1); expect(numberOf(way.task)).toBe(SHIP);
  });
  it("comes up on a tenth to a quarter of the dangerous ways, never twice running, never on both, and only where there is room for the ship", () => {
    const real = stranded.at; stranded.at = (_s, _l, from) => ({ x: from.x, z: from.z, by: "sand" }); let many = 0, all = 0, none = 0; // (to look for somebody everywhere would take minutes, and there nearly always is somebody)
    try {
      for (let seed = 0; seed < 400; seed++) { let last = 0; for (let leg = 2; leg < 8; leg++) {
        const [from, to] = pair(seed * 5 + leg), hard = askFor(seed, leg, from, to, 1, last, 0, seed % 2 > 0), crazy = askFor(seed, leg, from, to, 2, last, hard, seed % 2 > 0); all += 2;
        for (const [d, ask] of [[1, hard], [2, crazy]] as const) if (ask === SHIP) { many++; expect(last).not.toBe(SHIP); const line = meetsOn(seed, leg, from, to, d); expect(line).not.toBeNull(); if (!line) none++; }
        expect(hard === SHIP && crazy === SHIP).toBe(false); last = rand2(seed, leg, 3) < 0.5 ? hard : crazy;
      } }
    } finally { stranded.at = real; }
    console.log(`${(100 * many / all).toFixed(1)} of 100 dangerous ways ask for it`); expect(none).toBe(0); expect(many / all).toBeGreaterThan(0.1); expect(many / all).toBeLessThan(0.25);
  }, 60000);
  it("is never offered where there is no line for the ship; and if such an offer came all the same, it is plain cargo", () => {
    const real = ships.at, lost = stranded.at; ships.at = () => null; stranded.at = () => null; try { for (let seed = 0; seed < 300; seed++) { const [from, to] = pair(seed); for (const d of [1, 2] as const) expect(askFor(seed, 4, from, to, d, 0, 0, true)).not.toBe(SHIP); } const [from, to] = pair(3); expect(taskOf(SHIP, 5, 3, from, to, 1, 9000)).toEqual({ type: "carry" }); const w = wayOf(to, 1, [to.x, to.z, 1, SHIP], 5, 3, from); expect(w.pays).toBe(w.cargo.worth); expect(w.pays).toBeGreaterThan(200); } finally { ships.at = real; stranded.at = lost; }
  });
  it("is never the safe one, and the ship is on it exactly once", () => {
    const real = stranded.at; stranded.at = () => null; let met = 0;
    try { for (let n = 0; n < 30; n++) { const [at] = pair(n), j = { ...newJourney(n * 31 + 5, at), legs: 2 + n % 5 }, all = offered(j, at.x, at.z, n); expect(all[0][3]).toBe(0); const on = all.filter((o) => o[3] === SHIP); expect(on.length).toBeLessThan(2); met += on.length; } } finally { stranded.at = real; }
    expect(met).toBeGreaterThan(3);
  }, 60000);
  it("is the same for all friends, down to the line of the ship; only what hangs under narrow wings is lighter", () => {
    const kinds = new Set<string>();
    for (let n = 0; n < 40; n++) for (const danger of [1, 2] as const) {
      const [from, to] = pair(n), offer = JSON.parse(JSON.stringify([to.x, to.z, danger, SHIP])) as Offer, a = wayOf(to, 1, offer, n, 4, from), b = wayOf(to, 1, offer, n, 4, from, "light"), c = wayOf(to, 1, offer, n, 4, from, "heavy"); if (a.task.type !== "ship") continue;
      expect(b.task).toEqual(a.task); expect(c.task).toEqual(a.task); expect(b.cargo.what).toBe("cloth"); expect(c.cargo.what).toBe(a.cargo.what); expect(b.pays).toBe(a.pays); kinds.add(a.cargo.what);
    }
    expect([...kinds].sort()).toEqual(["cloth", "oil", "water"]);
  });
  it("brings a quarter more than glass does, all of it on deck, about a third of it at the haven, both by how whole it is", () => {
    for (const danger of [1, 2] as const) { const { way: w, from, to, seed, leg } = shipWay(4, danger); expect(w.pays).toBe(w.cargo.worth); expect(w.pays / DARES[danger].pays / worthOf("glass", w.far, w.rock)).toBeCloseTo(1.25, 1); const half = wayOf(to, 1, [to.x, to.z, danger, SHIP], seed, leg, from, "half"); expect(half.pays / w.pays).toBeCloseTo(0.5, 1); w.cargo.state = 0.8; expect(onDeck(w.cargo)).toBe(Math.round(0.8 * w.pays)); expect(brings(w, w.cargo, 3000) / onDeck(w.cargo)).toBeCloseTo(MISSED, 2); }
  });
  it("nobody trades them away: before they are handed over only a crate one has found can be given, and afterwards too", () => {
    const { way } = shipWay(2), j = { ...newJourney(5), cargo: way.cargo }; expect(givesOf(j, way)).toBeNull(); expect(givesOf({ ...j, crates: [300, 200] }, way)).toEqual({ what: "crate", n: 1, worth: 200 });
    const k = { ...j, cargo: null, crates: [300] }, g = givesOf(k, way)!, load = bargain(k, 1, g, 5, 3, "all").find((o) => o.type === "load")!; strike(k, { hull: 1, leg: 3 }, g, load); expect(k.cargo).toBeNull(); expect(k.crates[0]).toBeGreaterThan(300); expect(givesOf({ ...k, crates: [] }, way)).toBeNull();
  });
  it("has a slower storm than other dangerous ways, for one has to land on the way; with friends as well", () => {
    for (const c of [...CRAFTS, "friends"] as const) for (const d of [1, 2] as const) { expect(hasten(d, c, "ship")).toBeLessThan(hasten(d, c)); expect(hasten(d, c, "ship")).toBeGreaterThan(1); }
    const on = (ask: number): number => { const [from, to] = pair(3), t = 10, all = new Map([["a", { ...facts(), leg: 1, doing: "arrived" as const, fixed: true, vote: 0 }]]); let s = setOff(meet(5, 9), ["a"], { x: from.x, z: from.z, heading: 0 }, [to.x, to.z], 0); const go = (at: number): void => { s = advance(s, all, at, () => [[from.x, from.z, 2, ask]]); }; for (let k = 0; k < 60 && s.leg!.n === 1; k++) go(t + k); expect(s.leg!.ask).toBe(ask); return s.leg!.haste; };
    expect(on(SHIP)).toBeLessThan(on(ASKS.indexOf("glass"))); expect(on(SHIP) / on(ASKS.indexOf("glass"))).toBeCloseTo(hasten(2, "friends", "ship") / hasten(2, "friends"), 6);
  });
});

describe("the line it comes along", () => {
  it("crosses the way before its middle on a crazy one, about there on a hard one, and is found in small steps while one still flies", () => {
    const steps: number[] = []; let none = 0; const at: number[][] = [[], [], []];
    for (let n = 0; n < 60; n++) for (const danger of [1, 2] as const) { const [from, to] = pair(n); let k = 0; for (;; k++) { const was = performance.now(), known = meetsSoon(900 + n, 5, from, to, danger, 0); steps.push(performance.now() - was); if (known) break; } expect(k).toBeGreaterThan(5); const line = meetsOn(900 + n, 5, from, to, danger); if (!line) { none++; continue; } at[danger].push(crossesAt(line, from, to)); /* (And then it is the very same one, with its heights: nothing has to be worked out again.) */ expect(meetsOn(900 + n, 5, from, to, danger)).toBe(line); }
    steps.sort((a, b) => a - b); console.log(`${steps.length} steps, 99 of 100 under ${steps[Math.floor(steps.length * 0.99)].toFixed(2)} ms`); expect(steps[Math.floor(steps.length * 0.99)]).toBeLessThan(2); expect(none).toBeLessThan(6);
    for (const [d, lo, hi] of [[1, 0.34, 0.65], [2, 0.28, 0.49]] as const) { expect(Math.min(...at[d])).toBeGreaterThan(lo); expect(Math.max(...at[d])).toBeLessThan(hi); }
  }, 60000);
  it("is drawn on the small map over the cards", () => { const { way, from } = shipWay(6), plain = { ...way, task: { type: "carry" } as const, danger: 0 as const }; expect(chartOf(from.x, from.z, 0, [plain, way], 300, 100).match(/class="meets r1"/g)).toHaveLength(1); expect(chartOf(from.x, from.z, 0, [plain, plain], 300, 100)).not.toContain("meets"); });
});

describe("where one is led", () => {
  const { way, from, to } = shipWay(9), line = lineOf(way), fly = (x: number, z: number, t: number, vx = 0, vz = 0): Pick<Flight, "x" | "y" | "z" | "vx" | "vz" | "t"> => ({ x, z, y: 200, vx, vz, t });
  it("is where the ship will be: whoever flies there at an ordinary pace meets it without a bend, and near by it is the ship itself", () => {
    for (const pace of [36, 42, 50]) { const f = fly(from.x, from.z, 100), at = newShipPose(), s = newShipPose(), first = { ...meetsIn(line, 100, f, at) }; let bent = 0, far = 1e9; for (let n = 0; n < 400 * 4 && far > 60; n++) { meetsIn(line, 100, f, at); const a = Math.atan2(at.x - f.x, -(at.z - f.z)); far = Math.hypot(shipAt(line, f.t - 100, s).x - f.x, s.z - f.z); if (far > 900) bent = Math.max(bent, Math.hypot(at.x - first.x, at.z - first.z)); f.x += Math.sin(a) * pace / 4; f.z -= Math.cos(a) * pace / 4; f.t += 0.25; } expect(far).toBeLessThan(61); expect(bent, pace + " m/s").toBeLessThan(400); }
    const s = shipAt(line, 90, newShipPose()), at = meetsIn(line, 0, fly(s.x + 150, s.z, 90), newShipPose()); expect(Math.hypot(at.x - s.x, at.z - s.z)).toBeLessThan(1);
  });
  it("is the haven again for whoever has flown past and does not turn round, and the ship after all for whoever does", () => {
    const e = newErrand(), a = Math.atan2(to.x - from.x, -(to.z - from.z)), ux = Math.sin(a), uz = -Math.cos(a), f = fly(from.x, from.z, 0, ux * 42, uz * 42), s = newShipPose(); let past = -1, gone = -1;
    for (; f.t < 230; f.t += 0.1) { f.x += f.vx * 0.1; f.z += f.vz * 0.1; shipAt(line, f.t, s); errandStep(e, s, f, to, null, 0.1); const d = Math.hypot(s.x - f.x, s.z - f.z); if (past < 0 && d > 600 && (s.x - f.x) * ux + (s.z - f.z) * uz < 0) past = f.t; if (e.missed) { gone = f.t; break; } }
    expect(past).toBeGreaterThan(20); expect(gone - past).toBeGreaterThan(4); expect(gone - past).toBeLessThan(25);
    f.vx *= -1; f.vz *= -1; for (let n = 0; n < 900 && e.missed; n++) { const d = Math.hypot(s.x - f.x, s.z - f.z); f.vx = (s.x - f.x) / d * 42; f.vz = (s.z - f.z) / d * 42; f.x += f.vx * 0.1; f.z += f.vz * 0.1; f.t += 0.1; shipAt(line, f.t, s); errandStep(e, s, f, to, null, 0.1); } expect(e.missed).toBe(false);
  });
  it("is not into the storm: once that has the ship nobody is led there any more, unless they stand on it", () => {
    const s = shipAt(line, 120, newShipPose()), h = 1, over = (d: number) => ({ x: s.x + Math.sin(h) * d, z: s.z - Math.cos(h) * d, heading: h }), f = fly(s.x + Math.sin(h) * 2500, s.z - Math.cos(h) * 2500, 120, 0, 0), told = (storm: ReturnType<typeof over>, at = f): boolean => { const e = newErrand(); f.vx = s.x - f.x; f.vz = s.z - f.z; for (let n = 0; n < 100; n++) errandStep(e, s, at, to, storm, 0.1); return e.missed; };
    expect(told(over(-900))).toBe(false); expect(told(over(900))).toBe(true); expect(told(over(900), fly(s.x + 5, s.z, 120))).toBe(false);
  });
  it("the storm holds back near the ship and on its deck, and nowhere else", () => { expect(holdsBack({ x: 0, z: 0 }, { x: 300, z: 0 }, false)).toBe(true); expect(holdsBack({ x: 0, z: 0 }, { x: 900, z: 0 }, false)).toBe(false); expect(holdsBack({ x: 0, z: 0 }, { x: 900, z: 0 }, true)).toBe(true); expect(EASES).toBeLessThan(0.5); });
});

// --- With the course and the ship as the game has them, without a screen ------------------------
vi.mock("../src/render/trader", () => ({ SEEN: 7200, createTraderModel: () => ({ group: new Group(), over: new Group(), build: () => true, show() {}, setLevel() {}, numbers: { points: [] } }) }));
const el = (): HTMLElement => { const e: Record<string, unknown> = { className: "", hidden: false, innerHTML: "", style: {}, classList: { add() {}, remove() {}, toggle() {} }, append() {}, setAttribute() {}, addEventListener() {}, querySelector: () => el(), querySelectorAll: () => [], getBoundingClientRect: () => ({ width: 0, height: 0 }), offsetWidth: 0 }; return e as unknown as HTMLElement; };
interface Plate { brought: number; sold: number | null; total: number }
interface Game { f: Flight; course: Course; trader: Trader; settings: Settings; told: string[]; plate: Plate | null; /** What the leg before has brought, and what the app was told of. */ before: number; paid: number[]; mode: string; afoot: Afoot | null;
  /** Pictures of the game, without its hands. */ run(seconds: number, hands?: Partial<Controls>): void; lands(): void; out(ahead?: number): Walker; atTable(): void; in(): void; home(): void }
/** A leg that leads to the ship: alone, from a haven on (`given` null), or with friends. */
function game(kind: Craft, n = 11, danger: 1 | 2 = 1, friends = false, seed = 40 + n): Game {
  const spec = SPECS[kind], { way, from, to, leg } = shipWay(n, danger, seed, 3, spec.takes), settings = fresh(), g = { told: [], paid: [], plate: null, settings, mode: friends ? "together" : "journey", afoot: null } as unknown as Game; let cards: Way[] = [], pick: (w: Way) => void = () => {}, open = "", next: () => void = () => {};
  g.f = createFlight(spec, { x: from.x, z: from.z, y: from.table.top + 60, heading: 1, speed: 40 });
  const legUi: LegUi = { frame() {}, hide() {}, result(_r, total, _b, haven, _n, sold) { g.plate = { brought: haven?.brought ?? 0, sold: sold ? sold.much : null, total }; } }, havenUi: HavenUi = { get open() { return !!open; }, steer() {}, hide() { open = ""; }, gains(_p, list, take) { open = "gains"; next = () => { open = ""; take(list[0]); }; }, ways(_x, _z, _s, list, take) { open = "ways"; cards = list; pick = (w) => { open = ""; take(w); }; } };
  g.course = createCourse({ flight: () => g.f, craft: () => spec, onEarned() {}, settings, legUi, havenUi, onLanded() {}, onAgain() {}, onOut() {}, onRetry() {}, onPaid: (total) => g.paid.push(total), onOver: () => ({ best: 0, name: "" }) });
  g.trader = createTrader({ scene: new Scene(), over: new Scene(), root: el(), uniforms: {} as never, skins: null as never, renderer: null as never, level: 2, course: g.course, input: { walk() {}, controls: quiet(), source: "keys" } as never, flight: () => g.f, early: () => Promise.resolve(), eye: () => new Vector3(g.f.x, g.f.y, g.f.z), looks: (o) => o.set(0, 0, -1), size: () => ({ long: 4, wide: 1.5 }), nose() {}, says: () => 0, heard() {}, knock() {}, dark: () => 0, tell: (text) => g.told.push(text), first: () => true, stood() {}, project: () => ({ x: 0, y: 0, front: false }) });
  let clock = 0; const at = { x: 0, y: 0, z: 0 };
  Object.assign(g, {
    run(seconds: number, hands: Partial<Controls> = {}) {
      for (let i = 0; i < seconds * 30 - 1e-6; i++) {
        clock += 1 / 30; g.course.run.eases = undefined; g.trader.frame(1 / 30, { mode: g.mode, afoot: g.afoot, roams: null, decks: [] });
        for (let k = 0; k < 4; k++) { if (friends) g.course.blow({ ...g.course.run.storm }, clock); if (g.afoot && !g.course.run.end) g.course.stand(g.afoot.walker, 0, true, 1 / 120); else if (!g.course.run.end) g.course.step({ ...quiet(), ...hands }, 1 / 120); g.f.events.length = 0; } g.trader.carry(g.f.t);
      }
    },
    lands() { const s = g.trader.ship!.to(g.f.t); Object.assign(g.f, { x: s.x, z: s.z, y: s.y + g.f.spec.stand + 0.05, vx: s.vx, vy: s.vy, vz: s.vz, heading: s.way, power: 0, roll: 0, rollRate: 0, pitch: 0, pitchRate: 0, headingRate: 0, speed: 9, onSand: false, crashed: false }); g.run(2); expect(g.trader.holds(g.f)).toBe(true); },
    out() { const w = newWalker(g.f.x + 4, g.f.z, 0, { ground: () => g.f.y }); g.afoot = { walker: w, deed: null, done: 0, solids: [], caught: 0 }; g.trader.takes(g.afoot, g.f); g.course.leave(); return w; },
    atTable() { g.trader.ship!.outof(TABLE.x, 0, TABLE.z + 1.4, at); Object.assign(g.afoot!.walker, at); }, in() { g.afoot = null; },
    home() { const t = g.course.run.goal; Object.assign(g.f, { x: t.x, z: t.z, y: t.top + g.f.spec.stand + 0.4, vx: 0, vy: 0, vz: 0, power: 0, roll: 0, rollRate: 0, pitch: 0, pitchRate: 0, onSand: false }); g.run(3); expect(g.course.run.end).toBe("landed"); vi.advanceTimersByTime(3000); },
  });
  if (friends) { g.course.join({ n: leg, seed, to, from, gap: 1400, haste: 1, x: from.x, z: from.z, many: 2, way } satisfies Given, true); return g; }
  // (Alone: landed at the haven before, and there this card and no other.)
  const real = stranded.at; stranded.at = () => null; try {
    g.course.begin(); const { run } = g.course; Object.assign(run.goal, from.table); Object.assign(g.course.way!, { to: from }); Object.assign(g.f, { x: from.table.x, z: from.table.z, y: from.table.top + g.f.spec.stand + 0.4, vx: 0, vy: 0, vz: 0, power: 0 }); g.run(3); expect(run.end).toBe("landed"); vi.advanceTimersByTime(3000);
    for (let i = 0; i < 60; i++) g.course.wait(quiet(), 1 / 60, 0.08); g.course.wait({ ...quiet(), beat: 1 }, 1 / 60, 0.08); next(); expect(cards.length).toBeGreaterThan(0);
  } finally { stranded.at = real; }
  const { seed: dice, legs } = g.course.journey, mine = wayOf(to, 1, [to.x, to.z, danger, SHIP], dice, legs + 1, from, spec.takes, g.f); if (mine.task.type !== "ship") return game(kind, n + 1, danger, friends, seed); pick(mine); g.told.length = 0; g.before = g.plate!.total; g.plate = null; return g;
}

describe("the ship that a way has promised", () => {
  beforeEach(() => { vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] }); vi.stubGlobal("document", { createElement: el }); });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

  it("comes with the leg, along the line of the card, and one is led to it and told once", () => {
    const g = game("heron"), { way } = g.course; g.run(0.1); expect(g.trader.ship).not.toBeNull(); expect(g.trader.ship!.line).toBe(lineOf(way!)); const led = { ...g.trader.leads(g.f, null)! }; expect(led.name).toBe(T.theShip); expect(led.far).toBeGreaterThan(1000); expect(led.left).toBeLessThan(way!.far);
    g.run(6, { beat: 1, y: 0.2 }); expect(g.told).toEqual([T.shipCrosses]); expect(g.course.journey.cargo).toBe(way!.cargo); expect(g.course.freight!.cargo).toBe(way!.cargo);
  });
  it("takes what one has brought at the trader's table, pays there and then, and once: not again on deck, nor at the haven; and the aircraft is lighter from then on", () => {
    for (const kind of ["heron", "shrike"] as const) {
      const g = game(kind), { way, journey } = g.course, before = g.settings.deeds.loads; g.run(1, { beat: 1, y: 0.2 }); g.lands(); expect(g.course.run.eases).toBe(EASES); expect(g.trader.leads(g.f, null)!.name).toBe(T.toTable);
      const w = g.out(); g.run(0.2); expect(g.trader.offer(w)).toBeNull(); expect(g.trader.leads(g.f, w)!.far).toBeGreaterThan(8); g.atTable(); g.run(0.1); expect(g.trader.leads(g.f, w)!.far).toBeLessThan(2.5);
      const may = g.trader.offer(w)!; expect(may.says).toBe(T.handOver); const much = onDeck(journey.cargo!); expect(much).toBeGreaterThan(0.9 * way!.pays); may.act();
      expect(journey.cargo).toBeNull(); expect(g.course.freight).toBeNull(); expect(g.course.load).toBeNull(); expect(g.f.spec).toEqual(fitted(SPECS[kind], journey)); expect(g.paid).toEqual([Math.round(g.before + much)]); expect(g.settings.record).toBe(Math.round(g.before + much)); expect(g.settings.deeds.loads).toBe(before + 1); expect(g.told.at(-1)).toContain(T.shipPaid.split("*")[0]);
      may.act(); g.run(0.2); expect(g.paid).toEqual([Math.round(g.before + much)]); /* (Nothing left to give: nobody is asked for more.) */ expect(g.trader.offer(w)).toBeNull(); expect(g.trader.leads(g.f, w)).toBeNull();
      g.in(); g.home(); expect(g.plate!.sold).toBe(much); expect(g.plate!.brought).toBe(0); expect(g.plate!.total).toBeCloseTo(g.before + much + g.course.run.score.points, 3); expect(g.settings.deeds.loads).toBe(before + 1); expect(journey.last).toBe(SHIP);
    }
  }, 60000);
  it("trades as well, once that is done: a crate one has found, and nothing before", () => {
    const g = game("heron"); g.course.journey.crates.push(400); g.run(1, { beat: 1, y: 0.2 }); g.lands(); const w = g.out(); g.atTable(); g.run(0.1); expect(g.trader.offer(w)!.says).toBe(T.handOver); g.trader.offer(w)!.act(); g.run(0.1); expect(g.trader.offer(w)!.says).toBe(T.trade); expect(g.course.journey.crates).toEqual([400]);
  }, 60000);
  it("what it has paid is one's own though one crashes a moment later; what is still on board is lost", () => {
    const g = game("heron"); g.run(1, { beat: 1, y: 0.2 }); g.lands(); const w = g.out(); g.atTable(); g.run(0.1); g.trader.offer(w)!.act(); const much = Math.round(g.paid[0] - g.before); expect(much).toBeGreaterThan(1000); g.in(); g.f.crashed = true; g.run(0.1); expect(g.course.run.end).toBe("crashed"); vi.advanceTimersByTime(3000); expect(g.plate!.sold).toBe(much); expect(g.plate!.total).toBeCloseTo(g.before + much + g.course.run.score.points, 3); expect(g.settings.record).toBe(Math.round(g.plate!.total));
    const q = game("heron"); q.run(1, { beat: 1, y: 0.2 }); q.lands(); q.f.crashed = true; q.run(0.1); vi.advanceTimersByTime(3000); expect(q.course.run.end).toBe("crashed"); expect(q.plate!.sold).toBeNull(); expect(q.plate!.total).toBeCloseTo(q.before + q.course.run.score.points, 3); expect(q.course.deliver()).toBeNull();
  }, 60000);
  it("is missed by whoever flies on without landing: the haven pays a third of it, and that once", () => {
    const g = game("heron"), { way } = g.course; g.run(1, { beat: 1, y: 0.2 }); expect(g.trader.fetches).toBe(false); g.home(); expect(g.plate!.sold).toBeNull(); expect(g.plate!.brought / way!.pays).toBeCloseTo(MISSED, 1); expect(g.course.deliver()).toBeNull(); expect(g.paid).toEqual([]);
  }, 60000);
  it("is there for each of several friends, at the same place, and pays each for their own; and whoever comes back with a new page sees it where it is, and has nothing of the leg", () => {
    const a = game("heron", 21, 2, true, 77), b = game("fulmar", 21, 2, true, 77); for (const g of [a, b]) { g.run(20, { beat: 1, y: 0.1 }); } const at = (g: Game) => g.trader.ship!.to(g.f.t); expect(Math.hypot(at(a).x - at(b).x, at(a).z - at(b).z)).toBeLessThan(1); expect(lineOf(a.course.way!)).toEqual(lineOf(b.course.way!));
    for (const g of [a, b]) { g.lands(); expect(g.trader.fetches).toBe(true); const w = g.out(); g.atTable(); g.run(0.1); const brought = (): number => g.course.earned - g.course.run.score.points; expect(brought()).toBe(0); g.trader.offer(w)!.act(); const much = brought(); expect(much).toBeGreaterThan(0.9 * g.course.way!.pays); expect(g.paid).toEqual([]); g.in(); g.home(); expect(brought()).toBeCloseTo(much, 6); }
    // (A new page: it joins the leg that is flown, looks on, and is over with it at once.)
    const c = game("heron", 21, 2, true, 77); c.course.giveUp(); c.course.blow({ ...c.course.run.storm }, 90); c.trader.frame(1 / 30, { mode: "together", afoot: null, roams: null, decks: [] }); c.trader.frame(1 / 30, { mode: "together", afoot: null, roams: null, decks: [] }); const s = shipAt(lineOf(c.course.way!), 90, newShipPose()); expect(Math.hypot(c.trader.ship!.to(c.f.t).x - s.x, c.trader.ship!.at.z - s.z)).toBeLessThan(1); expect(c.trader.leads(c.f, null)).toBeNull(); expect(c.trader.fetches).toBe(false); expect(c.course.deliver()).toBeNull(); expect(c.course.earned).toBe(0);
  }, 60000);
  it("comes in the daily run as well, where that asks for it; the ship that only passes by never does", () => {
    const g = game("heron"); g.mode = "today"; g.run(1, { beat: 1, y: 0.2 }); expect(g.trader.ship!.line).toBe(lineOf(g.course.way!)); expect(g.trader.leads(g.f, null)).not.toBeNull();
    // (The same leg without the mission, on a journey on which the ship would pass here: not on the day's run.)
    for (const mode of ["journey", "today"]) { const q = game("heron"); let seed = 0; while (!comesOn(seed, q.course.run.leg)) seed++; q.course.journey.seed = seed; Object.assign(q.course.way!, { task: { type: "carry" } }); q.mode = mode; for (let k = 0; k < 90 && !q.trader.ship; k++) q.run(0.1, { beat: 1, y: 0.2 }); expect(!!q.trader.ship, mode).toBe(mode === "journey"); expect(q.trader.leads(q.f, null)).toBeNull(); }
  }, 60000);
  it("one's aircraft is lost with the goods on board: they are gone, and nobody is led there or paid any more", () => { const g = game("heron", 21, 1, true, 77); g.run(3, { beat: 1, y: 0.2 }); g.course.stay(); g.run(0.2); expect(g.trader.ship).not.toBeNull(); expect(g.trader.leads(g.f, null)).toBeNull(); expect(g.course.deliver()).toBeNull(); expect(g.course.freight).toBeNull(); }, 60000);
});

describe("with real flights", () => {
  it("every aircraft gets there before the storm on hard and on crazy ways, has time enough on deck, and most get home", () => {
    const told: string[] = []; let all = 0, paid = 0, home = 0;
    for (const kind of CRAFTS) for (const danger of [1, 2] as const) for (const k of [4, 22]) { const r = flyGoods(k, danger, kind); if (!r) continue; all++; if (r.paid) paid++; if (r.end === "landed") home++; told.push(`${kind} ${danger}: ${r.stood ? r.stood.toFixed(0) + " s, then has " + r.has.toFixed(0) + " s" : r.where}`); }
    console.log(told.join("; ")); expect(all).toBeGreaterThan(20); expect(paid / all).toBeGreaterThan(0.85); expect(home / all).toBeGreaterThan(0.6);
  }, 90000);
});
