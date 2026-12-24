import { describe, expect, it } from "vitest";
import { createConductor, type Piece, type Scene } from "../src/audio/music";

const LENGTH = { calm: 116, danger: 118 };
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
  it("greets a landing", () => {
    const h = play(60, (t) => ({ landed: t > 20 }));
    expect(h[0]).toMatchObject({ t: 22, piece: "calm" }); // a breath after it
  });
  it("lets go of the storm at once when one lands, and greets the pilot then too", () => {
    const h = play(80, (t) => ({ ahead: 300, landed: t > 20 }));
    expect(h.map((x) => x.piece)).toEqual(["danger", null, "calm"]);
    expect(h[1].t).toBe(20); expect(h[2].t).toBe(22);
  });
});
