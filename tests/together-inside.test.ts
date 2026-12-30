import { describe, expect, it } from "vitest";
import { advance, CHOOSES, fresh, meet, setOff, type Facts, type Spot } from "../src/run/together";
import type { Offer } from "../src/run/journey";

const TO: Spot = [0, -9500], NEXT: Offer[] = [[-4000, -17000, 0, 0], [1000, -19000, 1, 3], [6000, -18000, 2, 1]];
/** A group that has just arrived: what each says is set by hand, and time goes on in steps of a tenth of a second. */
function haven(who: string[], inside: string[] = []) {
  const facts = new Map<string, Facts>(who.map((w) => [w, { ...fresh(), leg: 1, doing: "arrived", inside: inside.includes(w) }])); let s = setOff(meet(5, 9), who, { x: 0, z: 0, heading: 0 }, TO, 10), t = 10;
  const g = { get s() { return s; }, get t() { return t; }, facts, get left() { return s.until ? s.until - t : null; }, say(w: string, f: Partial<Facts>) { facts.set(w, { ...facts.get(w)!, ...f }); }, run(seconds: number) { for (let i = 0; i < Math.round(seconds * 10); i++) { t += 0.1; s = advance(s, facts, t, () => NEXT); } return s; } };
  g.run(0.2); expect(s.stage).toBe("haven"); return g;
}
const chosen = { fixed: true, vote: 0 };

describe("choosing the way while somebody is inside", () => {
  it("begins at once if nobody is, as ever", () => { const g = haven(["a", "b"]); expect(g.left).toBeGreaterThan(CHOOSES - 1); g.run(CHOOSES + 1); expect(g.s.leg!.n).toBe(2); });
  it("waits until everybody is out again, however long that takes, and then thirty seconds are left", () => {
    const g = haven(["a", "b"], ["b"]); expect(g.left).toBe(null); g.say("a", chosen); g.run(400); expect(g.s.stage).toBe("haven"); expect(g.left).toBe(null);
    g.say("b", { inside: false }); g.run(0.1); expect(g.left).toBeGreaterThan(CHOOSES - 0.5); g.run(20); expect(g.s.stage).toBe("haven"); g.run(11); expect(g.s.leg!.n).toBe(2);
  });
  it("or once more than half want to fly on; then whoever is inside has thirty seconds as well", () => {
    const g = haven(["a", "b", "c", "d"], ["d"]); g.say("a", chosen); g.run(5); expect(g.left).toBe(null); g.say("b", chosen); g.run(5); expect(g.left).toBe(null); // (two of four are not more than half)
    g.say("c", chosen); g.run(0.1); expect(g.left).toBeGreaterThan(CHOOSES - 0.5); g.run(29); expect(g.s.stage).toBe("haven"); g.run(1.2); expect(g.s.stage).toBe("flies"); expect(g.s.leg!.n).toBe(2); expect(g.s.crew).toContain("d"); // (they come along)
  });
  it("in a group of two nobody is dragged out by the other one", () => { const g = haven(["a", "b"], ["b"]); g.say("a", chosen); g.run(120); expect(g.s.stage).toBe("haven"); });
  it("whoever has chosen and then goes in does not want to fly on just now", () => {
    const g = haven(["a", "b", "c"], ["c"]); g.say("a", chosen); g.say("b", { ...chosen, inside: true }); g.run(60); expect(g.left).toBe(null); g.say("b", { inside: false }); g.run(0.1); expect(g.left).toBeGreaterThan(29);
    // All have chosen, but not all are out: that does not begin sooner.
    g.say("c", chosen); g.run(5); expect(g.s.stage).toBe("haven"); expect(g.left).toBeGreaterThan(20); g.say("c", { inside: false }); g.run(2); expect(g.s.leg!.n).toBe(2);
  });
  it("whoever goes in before it is time stops the clock, and it begins anew", () => {
    const g = haven(["a", "b"]); g.run(12); expect(g.left).toBeLessThan(19); g.say("b", { inside: true }); g.run(60); expect(g.left).toBe(null); expect(g.s.stage).toBe("haven"); g.say("b", { inside: false }); g.run(0.1); expect(g.left).toBeGreaterThan(29);
  });
  it("whoever leaves the group, or has been silent for too long, is not waited for", () => { const g = haven(["a", "b", "c"], ["c"]); g.run(30); expect(g.left).toBe(null); g.facts.delete("c"); g.run(0.1); expect(g.left).toBeGreaterThan(29); });
  it("somebody goes in while the others are still on the way: the leg ends as ever, and the choosing waits", () => {
    const facts = new Map<string, Facts>([["a", { ...fresh(), leg: 1, doing: "arrived", inside: true }], ["b", { ...fresh(), leg: 1, doing: "flies" }]]); let s = setOff(meet(5, 9), ["a", "b"], { x: 0, z: 0, heading: 0 }, TO, 10), t = 10; const run = (n: number): void => { for (let i = 0; i < n * 10; i++) { t += 0.1; s = advance(s, facts, t, () => NEXT); } };
    run(30); expect(s.stage).toBe("flies"); expect(s.pace).toBe(1); facts.set("b", { ...facts.get("b")!, doing: "arrived" }); run(1); expect(s.stage).toBe("haven"); expect(s.until).toBe(0); expect(s.lost).toEqual([]);
    // (Also if the storm has had the other one.)
    facts.set("b", { ...facts.get("b")!, doing: "lost" }); run(40); expect(s.until).toBe(0); facts.set("a", { ...facts.get("a")!, inside: false }); run(0.1); expect(s.until - t).toBeGreaterThan(29);
  });
});
