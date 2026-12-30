import { describe, expect, it } from "vitest";
import { createFootsteps, type Foot } from "../src/audio/foot";
import type { Samples } from "../src/audio/samples";

interface Heard { vol: number; from: number; len: number; q: number; delay: number }
const samples = { loop: () => null, has: () => false, play: () => {} } as unknown as Samples;
/** Everything one step sounds of. */
function heard(f: Partial<Foot>, steps = 1): Heard[] {
  const out: Heard[] = [], feet = createFootsteps();
  for (let i = 0; i < steps; i++) feet.step({ pace: 2, breath: 0, slide: 0, steps: 1, deep: 0.5, floor: "sand", works: null, indoors: 0, ...f }, samples, (vol, from, _over, _to, len, q, delay = 0) => out.push({ vol, from, len, q, delay }), () => {}, 1 / 60);
  return out;
}
/** Clear short tones: drops. */
const drops = (h: Heard[]): Heard[] => h.filter((p) => p.q > 8);

describe("steps in shallow water", () => {
  it("first the sole, then the water, then the drops that fall back", () => {
    const h = heard({ floor: "water" }); expect(h[0].delay).toBe(0); expect(h[0].len).toBeLessThan(0.08); expect(drops(h).length).toBeGreaterThanOrEqual(2); for (const d of drops(h)) { expect(d.delay).toBeGreaterThan(0.08); expect(d.delay).toBeLessThan(0.7); }
    expect(h.length).toBeLessThan(13);
  });
  it("louder and wetter when one runs", () => { const loud = (h: Heard[]): number => h.filter((p) => p.q < 8).reduce((a, p) => a + p.vol, 0); expect(loud(heard({ floor: "water", pace: 4.9 }))).toBeGreaterThan(loud(heard({ floor: "water", pace: 2 })) * 1.2); });
  it("on dry crust and on sand nothing of it; wet soles squelch once more on the crust", () => { for (const floor of ["sand", "salt"] as const) expect(drops(heard({ floor }, 9)).length).toBe(0); expect(heard({ floor: "salt", wet: 0.8 }).length).toBe(heard({ floor: "salt" }).length + 1); });
});
