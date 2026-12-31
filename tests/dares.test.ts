// Safe, hard, crazy: how often each is survived and what it brings, in numbers alone; which way asks for what; and strong parts.
import { describe, expect, it } from "vitest";
import { CRAFTS, HERON, SPECS, type Craft } from "../src/flight/spec";
import { dared, DARES, hasten, STRONG, strongPart } from "../src/run/dares";
import { darkOn, gap, haste, newJourney, type Journey, offered, plainWays, wayOf, ways, type Danger, type StrongId, type Way } from "../src/run/journey";
import { raidersOn } from "../src/run/raiders";
import { HOLDS } from "../src/run/run";
import { askOf, ASKS, numberOf, stranded } from "../src/run/tasks";
import { SLOW } from "../src/run/together";
import { havenIn, havensNear } from "../src/world/havens";
import { rand2 } from "../src/world/noise";
import { depth, edge, PACE } from "../src/world/storm";
import { flyLeg } from "./waygames";
import { walks } from "./ways-before";

/**
 * A pilot of middling skill. What they are like was measured with two hundred real flights over these ways (30 December 2026: the practice pilot that flies low over the dunes, never quite straight on, looks the wrong way for
 * five to thirteen seconds once a minute and gets out of the way of every second dart): the metres they win in a second, and how that spreads from leg to leg; how often they fly into rock; how many darts hit them, by how many raiders wait.
 * With these numbers and with real flights (a hundred legs each, with the landing: waygames.ts) the same comes out, within some ten legs in a hundred: see docs/decisions.md.
 */
const SPEED: Record<Craft, number> = { swift: 46.5, heron: 46, lammer: 39.5, shrike: 51.5, fulmar: 45, kestrel: 43 }, SPREAD = 5.4, ROCK = (rock: number): number => 0.04 + 0.2 * Math.max(0, rock - 0.35), HITS = [[1, 1, 1], [0.71, 0.98, 1], [0.65, 0.94, 1]] as const;
/** The last seven hundred metres and the landing (s; in the storm somewhat longer), what a dart takes, and what flying brings for every metre. */
const LANDS: Record<Craft, number> = { swift: 33, heron: 34, lammer: 53, shrike: 36, fulmar: 37, kestrel: 33 }, DART = 0.17, POINTS = 0.1 * 2;
/** Whoever fetches somebody comes in to them, waits and gets up again: that takes so long, and the storm waits for most of it (s); and they come on meanwhile, though not straight (m). One in four flies past and has to turn round first; and whoever has the storm over them before they are down does not get
 * down. (From some five hundred real flights to them, rescuing.ts, 31 December 2026.) */
const STOP: Record<Craft, number> = { swift: 49, heron: 49, lammer: 61, shrike: 46, fulmar: 51, kestrel: 49 }, WAITS = 36, ON = 850, AGAIN = 0.25, ROUND = 42, TURNS = 24;
/** How whole a mission arrives with them. */
const WHOLE: Record<Way["task"]["type"], number> = { carry: 1, clock: 1, glass: 0.8, animal: 0.85, rope: 0.85, rescue: 1, ship: 1 };
interface Flown { there: boolean; brought: number; flown: number }
function flies(w: Way, leg: number, seed: number, craft: Craft, danger: Danger, won = 900): Flown {
  const luck = (k: number): number => rand2(seed, leg * 31 + k, 777), spread = Math.sqrt(-2 * Math.log(luck(1) + 1e-9)) * Math.cos(2 * Math.PI * luck(2)), v = Math.max(20, SPEED[craft] * (w.task.type === "rope" ? 0.97 : 1) + SPREAD * spread);
  const pace = PACE * haste(leg - 1) * hasten(danger, craft, w.task.type), many = dared(raidersOn(seed, leg), danger, seed, leg), hits = HITS[many].findIndex((p) => luck(3) < p), rock = luck(4) < ROCK(w.rock) ? luck(5) : 2, tough = 1.15 * SPECS[craft].sturdy, lands = LANDS[craft] + 14 * (luck(7) + luck(8) - 1);
  let ahead = gap(leg - 1, won) * DARES[danger].lead, left = w.far, hull = 1 - hits * DART / SPECS[craft].sturdy, t = 0, has = w.task.type !== "rescue";
  for (; left > 0; t++) {
    // (Seconds that are a little quicker and slower, in bends that last a quarter of a minute.)
    // Close before the storm its bow wave carries one along, and in it, too: it only gets those who have to land.
    const deep = depth(ahead), own = left > 700 ? v * (1 + 0.16 * Math.sin(t / 11 + 6 * luck(6))) + 13 * edge(ahead) + 15 * deep : 700 / lands / (1 + 0.1 * deep); left -= own; ahead += own - pace;
    hull -= deep / (HOLDS * tough);
    if (!has && left < w.far * 0.5) {
      const more = luck(9) < AGAIN ? 1 : 0, lasts = STOP[craft] + ROUND * more, held = WAITS + TURNS * more; has = true; left -= ON; ahead += ON; t += lasts; for (let s = 0; s < lasts; s++) { ahead -= pace * (s < held ? SLOW : 1); hull -= depth(ahead) / (HOLDS * tough); }
      if (depth(ahead) > 0.5) return { there: false, brought: 0, flown: (w.far - left) * POINTS };
    }
    if (hull <= 0 || 1 - left / w.far > rock) return { there: false, brought: 0, flown: (w.far - left) * POINTS };
  }
  const state = w.task.type === "clock" ? Math.max(0, 1 - t / w.task.lasts) : WHOLE[w.task.type];
  return { there: true, brought: w.task.type === "carry" ? w.cargo.worth : w.pays * state, flown: w.far * POINTS };
}
const N = 200, dealt: { j: Journey; list: Way[] }[] = [];
/** Two hundred legs of each danger, the second to the seventh of a journey. */
function legs(craft: Craft): Record<Danger, { there: number; brought: number; all: number }> {
  const out = { 0: { there: 0, brought: 0, all: 0 }, 1: { there: 0, brought: 0, all: 0 }, 2: { there: 0, brought: 0, all: 0 } };
  // (The same for every aircraft, and looking for whoever is stranded takes a while: so once is enough.)
  if (!dealt.length) { const all = havensNear(0, 0, 42000); for (let k = 0; k < N; k++) { const j = newJourney(1000 + k * 37, all[k * 7 % all.length]); j.legs = 1 + k % 6; dealt.push({ j, list: ways(j, j.at!.x, j.at!.z, k * 1.7) }); } }
  for (const { j, list } of dealt) {
    for (const w of list) { const o = out[w.danger], f = flies(w, j.legs + 1, j.seed, craft, w.danger); o.there += f.there ? 1 / N : 0; o.brought += f.brought / N; o.all += (f.brought + f.flown) / N; }
  }
  return out;
}

describe("what one dares", () => {
  it("safe is survived nine times in ten, hard eight times, crazy every second time; and crazy brings more than safe", () => {
    const { 0: safe, 1: hard, 2: crazy } = legs("heron");
    expect(safe.there).toBeGreaterThan(0.86); expect(hard.there).toBeGreaterThan(0.75); expect(hard.there).toBeLessThan(0.94); expect(crazy.there).toBeGreaterThan(0.42); expect(crazy.there).toBeLessThan(0.6);
    // (What one gets for flying is the same for all three here, and whoever crashes on the way has the points of the way so far.)
    expect(hard.all).toBeGreaterThan(1.15 * safe.all); expect(crazy.all).toBeGreaterThan(1.15 * safe.all); expect(crazy.brought).toBeGreaterThan(2 * safe.brought);
  }, 60000);
  it("and with real flights: whoever flies a safe way has forgotten the storm when they land, on a crazy one it is over them", () => {
    const fly = (d: Danger) => [401, 402, 404, 406, 407].map((k) => flyLeg(k, d)), mean = (l: { lead: number }[]): number => l.reduce((a, b) => a + b.lead, 0) / l.length, safe = fly(0), crazy = fly(2);
    expect(safe.filter((l) => l.end === "landed").length).toBeGreaterThan(3); expect(mean(safe)).toBeGreaterThan(1500); expect(mean(crazy)).toBeLessThan(500); expect(crazy.filter((l) => l.caught > 0).length).toBeGreaterThan(2); expect(crazy.reduce((n, l) => n + l.points, 0)).toBeGreaterThan(0);
  }, 90000);
  it("every aircraft has a chance on a crazy way, and none has it for nothing", () => {
    for (const c of CRAFTS) { const { 0: safe, 2: crazy } = legs(c); expect(crazy.there, c).toBeGreaterThan(0.33); expect(crazy.there, c).toBeLessThan(0.72); expect(crazy.there, c).toBeLessThan(safe.there - 0.1); expect(crazy.all, c).toBeGreaterThan(safe.all); }
  }, 90000);
  it("whoever sets out for somebody who is stranded brings them home about as often as they would have brought anything else, with every aircraft", () => {
    if (!dealt.length) legs("heron"); const rescue: Way["task"] = { type: "rescue", at: { x: 0, z: 0 }, by: "sand" }, share = (c: Craft, d: Danger, task?: Way["task"]): number => dealt.reduce((n, { j, list }) => { const w = list.find((q) => q.danger === d)!; return n + (flies({ ...w, task: task ?? w.task }, j.legs + 1, j.seed, c, d).there ? 1 / N : 0); }, 0);
    for (const c of CRAFTS) { const hard = share(c, 1, rescue), crazy = share(c, 2, rescue), other = share(c, 1, { type: "glass" }); expect(Math.abs(hard - other), c).toBeLessThan(0.17); expect(hard, c).toBeGreaterThan(c === "lammer" ? 0.66 : 0.84); expect(hard, c).toBeLessThan(0.97); expect(crazy, c).toBeGreaterThan(0.5); expect(crazy, c).toBeLessThan(0.68); }
  }, 60000);
  it("leaves the safe way as it is, and has more raiders the more one dares", () => {
    const many = (d: Danger, leg: number): number => { let n = 0; for (let s = 0; s < 1000; s++) n += Math.min(1, dared(raidersOn(s, leg), d, s, leg)) / 1000; return n; };
    for (let s = 0; s < 300; s++) for (const leg of [2, 3, 5, 8]) { expect(dared(raidersOn(s, leg), 0, s, leg)).toBe(raidersOn(s, leg)); expect(dared(raidersOn(s, leg), 2, s, leg)).toBe(leg < 4 ? Math.max(1, raidersOn(s, leg)) : 2); }
    for (const c of CRAFTS) expect(hasten(0, c)).toBe(1); expect(hasten(0, "friends")).toBe(1);
    expect(many(1, 2)).toBeCloseTo(0.6, 1); expect(many(1, 6)).toBeCloseTo(0.6, 1); expect(many(2, 2)).toBeCloseTo(1, 6);
  });
});

describe("the three ways", () => {
  it("are safe, hard and crazy, the dangerous ones through wilder land; at most one carries plain cargo, and no mission comes twice running", () => {
    const seen = new Map<string, number>(); let rock = [0, 0, 0], n = 0, twice = 0, night = 0, wrong = 0;
    for (const { j, at, heading, leg } of walks(plainWays, 40)) {
      j.last = Math.floor(rand2(leg, j.seed, 5) * 7); const w = ways(j, at.x, at.z, heading), kind = (t: Way["task"]): string => t.type; n++;
      expect(w.map((q) => q.danger)).toEqual([0, 1, 2]); expect(w.map((q) => q.n)).toEqual([0, 1, 2]); expect(w[0].task.type).toBe("carry");
      expect(w[1].task.type).not.toBe("carry"); expect(w[2].task.type).not.toBe("carry"); if (kind(w[1].task) === kind(w[2].task)) twice++;
      const before = askOf(j.last), like = before === "ice" || before === "medicine" ? "clock" : before === "bell" || before === "mast" ? "rope" : before; for (const q of w.slice(1)) { if (q.task.type === like && like !== "carry") wrong++; seen.set(q.task.type, (seen.get(q.task.type) ?? 0) + 1); }
      w.forEach((q, i) => { rock[i] += q.rock + (q.to.land ? 0.4 : 0); }); if (w[2].dark) night++; expect(w[0].dark || w[1].dark).toBeFalsy();
      expect(w[1].pays / w[1].far).toBeGreaterThan(1.2 * w[0].pays / w[0].far); if (w[2].far > 6000) expect(w[2].pays).toBeGreaterThan(1500);
    }
    expect(wrong).toBe(0); expect(twice).toBe(0); /* (The safe one is not always the most open: it also keeps away from where the storm comes from.) */ expect(rock[1]).toBeGreaterThan(1.1 * rock[0]); expect(rock[2]).toBeGreaterThan(1.1 * rock[1]); expect(night / n).toBeGreaterThan(0.35); expect(night / n).toBeLessThan(0.55);
    for (const t of ["clock", "glass", "animal", "rope"]) expect(seen.get(t), t).toBeGreaterThan(0.12 * n);
  }, 180000);
  it("lead to somebody who is stranded once there is somebody", () => {
    const real = stranded.at; let many = 0, all = 0; stranded.at = (_s, _l, from, to) => ({ x: Math.round((from.x + to.x) / 2), z: Math.round((from.z + to.z) / 2), by: "sand" });
    try {
      for (const { j, at, heading } of walks(plainWays, 30)) for (const w of ways(j, at.x, at.z, heading).slice(1)) { all++; if (w.task.type !== "rescue") continue; many++; expect(w.task.by).toBe("sand"); expect(Math.hypot(w.task.at.x - at.x, w.task.at.z - at.z)).toBeLessThan(w.far); expect(w.pays).toBeGreaterThan(w.cargo.worth * 1.5); expect(w.cargo.worth).toBeGreaterThan(200); }
    } finally { stranded.at = real; }
    expect(many / all).toBeGreaterThan(0.12); expect(many / all).toBeLessThan(0.45);
  }, 60000);
  it("are the same for everybody who has the same dice: what an offer says is enough to work the way out again", () => {
    for (const { j, at, heading, leg } of walks(plainWays, 25)) {
      const mine = offered(j, at.x, at.z, heading, "all", false), theirs = offered({ ...newJourney(j.seed, at), legs: leg, last: j.last }, at.x, at.z, heading, "all", false); expect(theirs).toEqual(mine);
      mine.forEach((o, n) => { const to = havensNear(o[0], o[1], 60)[0], a = wayOf(to, n, o, j.seed, leg + 1, at, "all"), b = wayOf(to, n, JSON.parse(JSON.stringify(o)), j.seed, leg + 1, at, "light"); expect(a.task).toEqual(b.task); expect(a.dark).toBe(b.dark); expect(a.dark ?? false).toBe(darkOn(j.seed, leg + 1, a.danger)); expect(numberOf(a.task)).toBe(o[3]); expect(["bell", "mast"]).not.toContain(ASKS[o[3]]); });
    }
  }, 60000);
  it("ask the Shrike for the same things for half the pay, and everybody for every mission", () => {
    const at = havenIn(0, 0)!, j = newJourney(77, at); j.legs = 3; const all = ways(j, at.x, at.z, 1), half = ways(j, at.x, at.z, 1, "half"), light = ways(j, at.x, at.z, 1, "light");
    expect(half.map((w) => w.task)).toEqual(all.map((w) => w.task)); half.forEach((w, i) => expect(Math.abs(w.pays - all[i].pays / 2)).toBeLessThan(5 * DARES[w.danger].pays + 16)); expect(light.map((w) => w.task)).toEqual(all.map((w) => w.task)); 
    // (Whoever sets out for somebody has plain cargo on board as well, and that is what their wings can carry: what is paid for them is the same.)
    const asked = (w: Way): number => w.task.type === "rescue" ? w.pays - w.cargo.worth : w.pays; expect(asked(light[2])).toBe(asked(all[2]));
  });
});

describe("strong parts", () => {
  it("come one of each, in an order of the journey's own, and then no more", () => {
    const orders = new Set<string>();
    for (let s = 0; s < 40; s++) { const j = newJourney(s), got: StrongId[] = []; for (let leg = 2; leg < 7; leg++) { const p = strongPart(j, leg); if (p) { got.push(p); j.strong.push(p); } } expect([...got].sort()).toEqual([...STRONG].sort()); orders.add(got.join()); }
    expect(orders.size).toBeGreaterThan(10); expect(HERON.crash).toBe(11);
  });
});
