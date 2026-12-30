import { describe, expect, it } from "vitest";
import { createConductor, type Piece, type Scene } from "../src/audio/music";

const LENGTH = { calm: 116, danger: 118, golden: 95, night: 120, salt: 115, black: 115, canyon: 115, coast: 115, rest: 115, sea: 108 };
/** Plays a flight and notes what was heard when. */
function play(seconds: number, scene: (t: number) => Partial<Scene>): { t: number; piece: Piece }[] {
  const c = createConductor(), heard: { t: number; piece: Piece }[] = [];
  let since = 0, last: Piece = null;
  for (let t = 0; t < seconds; t += 0.1) {
    const over = last !== null && since > LENGTH[last], p = c.step({ flying: true, landed: false, ahead: 1500, ...scene(t) }, 0.1, over);
    if (p !== last || over) { heard.push({ t: Math.round(t), piece: p }); since = 0; last = p; }
    since += 0.1;
  }
  return heard;
}

describe("the music", () => {
  it("leaves much silence on a quiet flight", () => {
    const h = play(600, () => ({}));
    expect(h[0]).toMatchObject({ piece: "calm" });
    expect(h[0].t).toBeGreaterThan(25);
    for (let i = 2; i < h.length; i += 2) expect(h[i].t - h[i - 1].t).toBeGreaterThan(60);
  });
  it("comes in when the storm is close and goes when it is left behind, without flickering", () => {
    const h = play(200, (t) => ({ ahead: t < 10 ? 1200 : t < 80 ? 400 + 120 * Math.sin(t * 2) : 1300 }));
    expect(h[0]).toMatchObject({ piece: "danger" });
    expect(h[0].t).toBeLessThan(20);
    expect(h[1]).toMatchObject({ piece: null });
    expect(h[1].t).toBeGreaterThan(80);
    expect(h.filter((x) => x.piece === "danger").length).toBe(1);
  });
  it("comes back after a rest when the storm simply stays", () => {
    const h = play(400, () => ({ ahead: 300 })).filter((x) => x.piece === "danger");
    expect(h.length).toBeGreaterThan(1);
    expect(h[1].t - h[0].t).toBeGreaterThan(LENGTH.danger + 20);
    expect(h[1].t - h[0].t).toBeLessThan(LENGTH.danger + 60);
  });
  it("a land with a piece of its own: the old one fades, a few breaths of quiet, then it begins; and back over the dunes theirs", () => {
    const h = play(400, (t) => ({ land: t > 60 && t < 260 ? "salt" : null }));
    expect(h[0]).toMatchObject({ piece: "calm" }); expect(h[1]).toMatchObject({ piece: null, t: 64 }); expect(h[2].piece).toBe("salt"); expect(h[2].t).toBeGreaterThan(68); expect(h[2].t).toBeLessThan(75);
    expect(h.filter((x) => x.t > 266 && x.piece).every((x) => x.piece === "calm")).toBe(true);
    // Whoever only cuts a corner of it hears nothing of that, and the storm comes before everything.
    expect(play(100, (t) => ({ land: t > 40 && t < 43 ? "salt" : null })).some((x) => x.piece === "salt")).toBe(false);
    expect(play(100, (t) => ({ land: t > 40 ? "salt" : null, ahead: 200 })).some((x) => x.piece === "salt")).toBe(false);
  });
  it("greets a landing", () => {
    const h = play(60, (t) => ({ landed: t > 20 }));
    expect(h[0]).toMatchObject({ t: 22, piece: "calm" }); // a breath after it
  });
  it("lets go of the storm at once when one lands, and greets the pilot then too", () => {
    const h = play(80, (t) => ({ ahead: 300, landed: t > 20 }));
    expect(h.map((x) => x.piece)).toEqual(["danger", null, "calm"]);
    expect(h[1].t).toBe(20); expect(h[2].t).toBe(22);
  });
  it("has a piece of its own for the nights, also as a welcome", () => {
    expect(play(60, () => ({ night: true }))[0]).toMatchObject({ piece: "night" });
    expect(play(60, (t) => ({ night: true, landed: t > 20 }))[0]).toMatchObject({ t: 22, piece: "night" });
  });
  it("plays that on the title too, a few breaths after it has come, and lets go of it when one sets out", () => {
    const h = play(120, (t) => ({ flying: t > 40 })); expect(h[0]).toMatchObject({ t: 3, piece: "night" }); expect(h[1]).toMatchObject({ t: 40, piece: null }); expect(h[2].piece).toBe("calm"); expect(h[2].t).toBeGreaterThan(65);
    const rests = play(400, () => ({ flying: false })); expect(rests[2].t - rests[1].t).toBeGreaterThan(40);
  });
  it("once the storm has gone over one: silence, then the warm one, also on foot, until it has ended", () => {
    const h = play(140, (t) => ({ ahead: t < 30 ? 100 : t < 125 ? 1e9 : 2700, golden: t >= 30 && t < 125, foot: { pace: 0 } as Scene["foot"] }));
    expect(h[0]).toMatchObject({ t: 36, piece: "golden" }); expect(h[1].t).toBeGreaterThan(120); expect(h.filter((x) => x.piece).length).toBe(1);
  });
});
