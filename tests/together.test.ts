import { describe, expect, it } from "vitest";
import { advance, again, burning, fresh, meet, rove, setOff, stormOf, type Facts, type Great, type Shared, type Spot, LIFTS, SLOW } from "../src/run/together";
import { hasten } from "../src/run/dares";
import { haste, type Offer } from "../src/run/journey";
import { ASKS } from "../src/run/tasks";
import { lead, PACE } from "../src/world/storm";

const TO: Spot = [0, -9500], NEXT: Offer[] = [[-4000, -17000, 0, 0], [1000, -19000, 1, 3], [6000, -18000, 2, 1]], ways = (): Offer[] => NEXT, spotOf = ([x, z]: Offer): Spot => [x, z];
/** Some who play by hand: what each says is set, and time goes on in steps of a tenth of a second. */
function game(who: string[]) {
  const facts = new Map<string, Facts>(who.map((w) => [w, fresh()]));
  let s = setOff(meet(5, 9), who, { x: 0, z: 0, heading: 0 }, TO, 10), t = 10;
  const g = { get s() { return s; }, set s(n: Shared) { s = n; }, get t() { return t; }, facts,
    say(w: string, f: Partial<Facts>) { facts.set(w, { ...facts.get(w)!, leg: s.leg?.n ?? 0, ...f }); },
    run(seconds: number) { for (let i = 0; i < Math.round(seconds * 10); i++) { t += 0.1; s = advance(s, facts, t, ways); } return s; } };
  for (const w of who) g.say(w, { doing: "flies" });
  return g;
}
const ahead = (s: Shared, t: number, [x, z]: Spot = TO): number => lead(stormOf(s, t), x, z);

describe("a journey together", () => {
  it("a leg: the storm comes at its pace, both arrive, both vote, and on it goes", () => {
    const g = game(["a", "b"]); expect(g.s.stage).toBe("flies"); expect(g.s.leg!.n).toBe(1); expect(ahead(g.s, 10, [0, 0])).toBeCloseTo(750, 3);
    g.run(10); expect(ahead(g.s, g.t, [0, 0])).toBeCloseTo(750 - 10 * PACE, 0); expect(ahead(g.s, g.t + 1, [0, 0])).toBeCloseTo(750 - 11 * PACE, 0);
    g.say("a", { doing: "arrived", points: 1000 }); g.run(3); expect(g.s.stage).toBe("flies"); expect(g.s.offers).toEqual(NEXT);
    g.say("b", { doing: "arrived", points: 400 }); g.run(0.2); expect(g.s.stage).toBe("haven"); expect(g.s.tally).toEqual({ a: 700, b: 700 }); expect(g.s.until - g.t).toBeGreaterThan(29);
    const at = ahead(g.s, g.t); g.run(5); expect(ahead(g.s, g.t)).toBeCloseTo(at, 3); // (it waits, as it does alone)
    g.say("a", { fixed: true, vote: 2 }); g.run(3); expect(g.s.stage).toBe("haven"); g.say("b", { fixed: true, vote: 2 }); g.run(2);
    expect(g.s.stage).toBe("flies"); expect(g.s.leg!.n).toBe(2); expect(g.s.leg!.to).toEqual(spotOf(NEXT[2])); expect(g.s.leg).toMatchObject({ pick: 2, danger: 2, ask: 1 }); expect(g.s.leg!.from).toEqual(TO); expect(ahead(g.s, g.t, TO)).toBeGreaterThan(740 - 2 * PACE * 1.1); expect(g.s.came).toEqual([]);
  });

  it("on a way that asks for somebody who is stranded the storm comes more gently, for all of them, by what the keeper says of the leg", () => {
    const paced = (ask: number): number => { const g = game(["a", "b"]), to: Offer[] = [NEXT[0], NEXT[1], [6000, -18000, 2, ask]]; g.run(5); for (const w of ["a", "b"]) g.say(w, { doing: "arrived", fixed: true, vote: 2 }); for (let i = 0; i < 40; i++) g.s = advance(g.s, g.facts, g.s.t + 0.1, () => to); expect(g.s.leg).toMatchObject({ n: 2, danger: 2, ask }); return g.s.leg!.haste; };
    expect(paced(ASKS.indexOf("rescue"))).toBeCloseTo(haste(1) * hasten(2, "friends", "rescue"), 6); expect(paced(ASKS.indexOf("glass"))).toBeCloseTo(haste(1) * hasten(2, "friends"), 6); expect(paced(ASKS.indexOf("rescue"))).toBeLessThan(paced(ASKS.indexOf("glass")) - 0.1);
  });

  it("waits at the very beginning until everybody is there", () => {
    let s = setOff(meet(5, 9), ["a"], { x: 0, z: 0, heading: 0 }, TO, 10, 6); const f = new Map([["a", { ...fresh(), leg: 1, doing: "flies" as const }]]); expect(ahead(s, 14, [0, 0])).toBeCloseTo(750, 3); expect(ahead(s, 18, [0, 0])).toBeCloseTo(750 - 2 * PACE, 3);
    for (let t = 10; t <= 18.001; t += 0.1) s = advance(s, f, t, ways); expect(ahead(s, s.t, [0, 0])).toBeCloseTo(750 - 2 * PACE, 0);
  });

  it("only a burning flare holds the storm back, or everybody on the ground", () => {
    const g = game(["a", "b", "c"]); g.run(1); expect(g.s.pace).toBe(1);
    g.say("a", { doing: "lands" }); g.run(1); expect(g.s.pace).toBe(1);
    g.say("a", { doing: "down" }); g.run(1); expect(g.s.pace).toBe(1);
    g.say("a", { flare: g.t }); g.run(1); expect(g.s.pace).toBe(SLOW); const at = ahead(g.s, g.t); g.run(10); expect(at - ahead(g.s, g.t)).toBeCloseTo(10 * PACE * SLOW, 0);
    expect(burning(g.facts.get("a")!, g.t)).toBe(true); g.run(80); expect(burning(g.facts.get("a")!, g.t)).toBe(false); expect(g.s.pace).toBe(1);
    // Picked up: whoever rides sits where the pilot is.
    g.say("a", { doing: "rides", of: "b", flare: 0 }); g.say("b", { doing: "lands" }); g.run(1); expect(g.s.pace).toBe(1); g.say("c", { doing: "lands" }); g.run(1); expect(g.s.pace).toBe(SLOW);
    g.say("c", { doing: "arrived" }); g.run(1); expect(g.s.pace).toBe(SLOW); g.say("b", { doing: "flies" }); g.run(1); expect(g.s.pace).toBe(1);
  });

  it("a rescue pays when both are there, once for each friend, for all alike", () => {
    const g = game(["a", "b"]); g.say("a", { doing: "down", points: 300 }); g.run(1); g.say("a", { doing: "rides", of: "b" }); g.run(1); g.say("b", { doing: "arrived", points: 500 }); g.say("a", { doing: "arrived", of: "b" }); g.run(0.2);
    expect(g.s.tally).toEqual({ a: 700, b: 700 }); // (300 + 500 + 600) / 2
    expect(g.s.log).toEqual([{ what: "rescue", who: "a", by: "b", leg: 1 }]);
    for (const w of ["a", "b"]) g.say(w, { fixed: true, vote: 0 }); g.run(2); g.say("a", { doing: "rides", of: "b", points: 0 }); g.say("b", { doing: "flies", of: "", points: 0 }); g.run(1); g.say("a", { doing: "arrived", of: "b" }); g.say("b", { doing: "arrived" }); g.run(0.2);
    expect(g.s.tally).toEqual({ a: 700, b: 700 });
  });

  it("who is lost is there again at the next haven, and costs everybody a quarter", () => {
    const g = game(["a", "b", "c", "d"]); for (const w of ["a", "b", "c", "d"]) g.say(w, { points: 1000 });
    g.say("d", { doing: "lost" }); g.run(1); expect(g.s.stage).toBe("flies"); expect(g.s.lost).toEqual(["d"]);
    for (const w of ["a", "b", "c"]) g.say(w, { doing: "arrived" }); g.run(0.2); expect(g.s.tally).toEqual({ a: 750, b: 750, c: 750, d: 750 }); expect(g.s.log.at(-1)).toMatchObject({ what: "lost", who: "d" });
    g.run(31); expect(g.s.stage).toBe("flies"); expect(g.s.crew).toEqual(["a", "b", "c", "d"]); expect(g.s.lost).toEqual([]);
  });

  it("ends when nobody has arrived and nobody can fly, and that costs nothing", () => {
    const g = game(["a", "b"]); g.say("a", { doing: "down", points: 600 }); g.run(1); expect(g.s.stage).toBe("flies"); g.say("b", { doing: "down", points: 200 }); g.run(0.2); expect(g.s.stage).toBe("over"); expect(g.s.tally).toEqual({ a: 400, b: 400 });
    // But not while somebody stands in the haven, even one who came on foot: they can fly out again.
    const h = game(["a", "b"]); h.say("a", { doing: "arrived" }); h.run(1); h.say("b", { doing: "down" }); h.run(5); expect(h.s.stage).toBe("flies"); h.say("a", { doing: "flies" }); h.run(1); expect(h.s.stage).toBe("flies"); h.say("a", { doing: "down" }); h.run(0.2); expect(h.s.stage).toBe("over");
    // And together again.
    const n = again(h.s); expect(n.stage).toBe("meets"); expect(n.tally).toEqual({}); expect(n.epoch).toBe(h.s.epoch + 1); expect(n.seed).not.toBe(h.s.seed);
  });

  it("no leg lasts for ever", () => {
    const g = game(["a", "b"]); g.say("a", { doing: "arrived", points: 800 }); g.run((750 + 9500) / PACE + 20); expect(g.s.stage).toBe("flies"); g.run(14); expect(g.s.stage).toBe("haven"); expect(g.s.lost).toEqual(["b"]); expect(g.s.tally.a).toBe(300);
    // Nobody there at all: then it is simply over.
    const h = game(["a", "b"]); h.run((750 + 9500) / PACE + 34); expect(h.s.stage).toBe("over"); expect(h.s.lost).toEqual([]);
  });

  it("votes: the most win, in a tie whoever landed first, and nobody has to", () => {
    const go = (votes: Record<string, number>, order: string[]) => { const g = game(["a", "b", "c", "d"]); for (const w of order) { g.say(w, { doing: "arrived" }); g.run(0.5); } for (const [w, v] of Object.entries(votes)) g.say(w, { vote: v }); g.run(32); return g.s.leg!.to; };
    expect(go({ a: 0, b: 1, c: 1, d: 2 }, ["a", "b", "c", "d"])).toEqual(spotOf(NEXT[1])); expect(go({ a: 0, b: 1, c: 2, d: 2 }, ["b", "a", "c", "d"])).toEqual(spotOf(NEXT[2]));
    expect(go({ a: 0, b: 1, c: 0, d: 1 }, ["d", "a", "c", "b"])).toEqual(spotOf(NEXT[1])); expect(go({ a: 0, b: 1, c: 2 }, ["d", "c", "a", "b"])).toEqual(spotOf(NEXT[2]));
    expect(NEXT.map(spotOf)).toContainEqual(go({}, ["a", "b", "c", "d"])); expect(NEXT.map(spotOf)).toContainEqual(go({ a: 9, b: -4, c: 1.5, d: NaN }, ["a", "b", "c", "d"]));
    // A vote about the leg before is none.
    const g = game(["a", "b"]); for (const w of ["a", "b"]) g.say(w, { doing: "arrived", fixed: true }); g.run(0.2); g.facts.set("a", { ...g.facts.get("a")!, leg: 0, vote: 2 }); g.say("b", { vote: 0, fixed: true }); g.run(5); expect(g.s.stage).toBe("haven"); g.run(28); expect(g.s.leg!.to).toEqual(spotOf(NEXT[0]));
  });

  it("whoever leaves costs nothing, but not while they are down", () => {
    const g = game(["a", "b", "c"]); for (const w of ["a", "b", "c"]) g.say(w, { points: 900 }); g.run(1); g.facts.delete("c"); g.run(1); g.say("b", { doing: "arrived" }); g.say("a", { doing: "arrived" }); g.run(0.2); expect(g.s.stage).toBe("haven"); expect(g.s.tally.a).toBe(900); expect(g.s.lost).toEqual([]);
    const h = game(["a", "b"]); h.say("b", { doing: "down", points: 0 }); h.say("a", { points: 1000 }); h.run(1); h.facts.delete("b"); h.run(1); expect(h.s.lost).toEqual(["b"]); h.say("a", { doing: "arrived" }); h.run(0.2); expect(h.s.tally.a).toBe(375);
    // The last one goes on alone, and when nobody is left it is over.
    const k = game(["a", "b"]); k.facts.delete("a"); k.run(1); expect(k.s.stage).toBe("flies"); k.facts.delete("b"); k.run(1); expect(k.s.stage).toBe("over");
  });

  it("whoever comes later flies from the next haven on, and has what was earned since", () => {
    const g = game(["a", "b"]); g.run(5); g.facts.set("late", { ...fresh(), fixed: true }); g.facts.set("title", fresh()); for (const w of ["a", "b"]) g.say(w, { doing: "arrived", points: 1000 }); g.run(0.3); expect(g.s.stage).toBe("haven"); expect(g.s.tally).toEqual({ a: 1000, b: 1000 });
    for (const w of ["a", "b"]) g.say(w, { fixed: true, vote: 1 }); g.run(4); expect(g.s.crew).toEqual(["a", "b", "late"]); // (and not who only stands on the title)
    expect(g.s.many).toBe(3);
    for (const w of ["a", "b", "late"]) g.say(w, { doing: "arrived", points: 600 }); g.run(0.2); expect(g.s.tally).toEqual({ a: 1600, b: 1600, late: 600 });
    g.say("late", { doing: "arrived" }); expect(Object.values(g.s.tally).every((v) => v >= 0)).toBe(true);
  });

  it("sitting out the storm works only together: it passes once the last one is tied down, then it is calm, and another one rises behind the hindmost", () => {
    const g = game(["a", "b", "c"]); g.say("a", { doing: "lands", tied: true, ahead: -300 }); g.say("b", { doing: "lands", tied: true, ahead: -100 }); g.say("c", { doing: "flies", ahead: 900 }); g.run(80); expect(g.s.calm).toBe(0); expect(g.s.raged).toBe(0);
    g.say("c", { doing: "arrived" }); g.run(50); expect(g.s.raged).toBeGreaterThan(45); expect(g.s.calm).toBe(0); g.run(14); expect(g.s.calm).toBeGreaterThan(g.t); const at = ahead(g.s, g.t), quick = g.s.leg!.haste; g.run(40); expect(ahead(g.s, g.t + 5)).toBeCloseTo(at, 3); expect(g.s.stood).toBeLessThan(31);
    g.say("a", { doing: "flies", tied: false, ahead: 700 }); g.say("b", { doing: "flies", tied: false, ahead: 1200 }); g.run(60); expect(g.s.calm).toBe(0); expect(g.s.leg!.haste).toBeCloseTo(quick * 1.06, 6);
    // (Seen from "a": 700 m before the old front, 2,700 before the new one as it rose, and it has come some way since.)
    expect(ahead(g.s, g.t) - at).toBeGreaterThan(2000 - 7 * PACE * 1.2); expect(ahead(g.s, g.t) - at).toBeLessThan(2001);
  });

  it("the great load brings everybody the same, undivided, once it stands in the haven; and only two or more get one", () => {
    const great = (_: Shared, to: Offer): Great | null => to[0] === 1000 ? { kind: "bell", worth: 600, who: [] } : null, table = (fate: number): number[] => [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, fate, 0, 0];
    const fly = (fate: number): Shared => {
      const facts = new Map<string, Facts>(["a", "b"].map((w) => [w, { ...fresh(), leg: 1, doing: "arrived", points: 100, fixed: true, vote: 1 }])); let s = setOff(meet(5, 9), ["a", "b"], { x: 0, z: 0, heading: 0 }, TO, 0), t = 0;
      const on = (secs: number): void => { for (let i = 0; i < secs * 10; i++) { t += 0.1; s = advance(s.leg!.great ? { ...s, load: table(fate) } : s, facts, t, ways, great); } }; on(40); expect(s.leg!.n).toBe(2); expect(s.leg!.great).toEqual({ kind: "bell", worth: 600, who: ["a", "b"] });
      for (const [w, f] of facts) facts.set(w, { ...f, leg: 2, points: 50, vote: 0 }); on(40); expect(s.leg!.n).toBe(3); expect(s.leg!.great).toBe(null); return s;
    };
    const home = fly(1), lost = fly(2); expect(home.tally.a - lost.tally.a).toBe(600); expect(home.tally.b).toBe(home.tally.a); expect(home.log).toContainEqual({ what: "load", who: "bell", leg: 2 }); expect(lost.log).toEqual([]);
  });
  it("whoever has climbed in holds the storm back for as long as it takes to get off the ground, and no longer", () => {
    const g = game(["a", "b"]); g.say("a", { doing: "down", flare: g.t }); g.run(5); expect(g.s.pace).toBe(SLOW); g.say("a", { doing: "rides", of: "b", flare: g.t }); g.say("b", { doing: "flies" }); g.run(LIFTS - 2); expect(g.s.pace).toBe(SLOW); g.run(4); expect(g.s.pace).toBe(1);
  });

  it("nothing is changed in what it was given", () => { const g = game(["a", "b"]), was = g.s, text = JSON.stringify(was); g.say("a", { doing: "lost" }); advance(was, g.facts, g.t + 1, ways); expect(JSON.stringify(was)).toBe(text); expect(JSON.stringify(was).length).toBeLessThan(760); });
});

describe("roaming", () => {
  const at = { x: 0, z: 0, heading: 0 }, said = (ahead0: number, more: Partial<Facts> = {}): Facts => ({ ...fresh(), leg: 1, doing: "flies", ahead: ahead0, ...more });
  it("without a storm there is none; with one another rises behind the hindmost once it has passed all", () => {
    let s = rove(meet(3, 9), ["a", "b"], at, false, 16.6, 10, 6); expect(s.stage).toBe("roams"); expect(s.hour).toBe(16.6); expect(s.dawn).toBe(16); for (let t = 10; t < 200; t++) s = advance(s, new Map([["a", said(900)], ["b", said(900)]]), t, () => []); expect(s.come).toBe(0);
    // "a" is where it began, "b" 2 km behind (north is towards less z, and that is where the storm is heading).
    s = rove(meet(3, 9), ["a", "b"], at, true, 16.6, 0); let t = 0, least = 9999; const front = (): number => stormOf(s, t).z; expect(front()).toBeCloseTo(2000, 0);
    for (let was = front(); t < 400; was = front()) { t += 0.2; s = advance(s, new Map([["a", said(front())], ["b", said(front() - 2000)]]), t, () => []); if (front() > was + 100) break; least = front(); }
    expect(t).toBeLessThan(200); expect(least).toBeGreaterThan(-3600); expect(least).toBeLessThan(-3480); expect(Math.abs(front() - 4000)).toBeLessThan(20);
  });
  it("whoever is still at the title is not in it, and whoever leaves is gone", () => {
    let s = rove(meet(3, 9), ["a"], at, false, 9, 0); s = advance(s, new Map([["a", said(0)], ["b", fresh()]]), 1, () => []); expect(s.crew).toEqual(["a"]); s = advance(s, new Map([["a", said(0)], ["b", { ...fresh(), fixed: true }]]), 2, () => []); expect(s.crew).toEqual(["a", "b"]); s = advance(s, new Map([["b", said(0)]]), 3, () => []); expect(s.crew).toEqual(["b"]);
    // All are back at the title: they can set out again, on a journey or roaming.
    s = advance(s, new Map([["c", fresh()]]), 4, () => []); expect(s.stage).toBe("over"); expect(setOff(again(s), ["c"], at, TO, 5).stage).toBe("flies");
  });
});
