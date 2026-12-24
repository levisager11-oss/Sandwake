import { DataUtils, Vector3, type IUniform } from "three";
import { describe, expect, it } from "vitest";
import { createStorm, stormUniforms } from "../src/render/storm";
import { MEAN, STAND } from "../src/render/storm/cloud.glsl";
import { APART, back, createFront, CROWN, FAR, LOOSE, outward, PLACES, shape, top, WIDE } from "../src/render/storm/front";
import { LATEST, lightning, PIECE } from "../src/render/storm/lightning";
import { height } from "../src/world/dunes";
import { before, move, type Storm } from "../src/world/storm";

const storm: Storm = { x: 1200, z: -3400, heading: 0.7 }, sh = Math.sin(storm.heading), ch = Math.cos(storm.heading);

describe("the drawn storm", () => {
  it("stands where it hurts", () => {
    // What the graphics card reads between two places of the strip, against the rule one flies by.
    const front = createFront(), data = front.texture.image.data as Uint16Array, s = { ...storm };
    for (const t of [0, 1 / 60, 2 / 60, 3 / 60, 4 / 60, 37]) {
      front.update(s, 1500, -3900, t);
      for (let off = -9000; off < 9000; off += 61.7) {
        const u = ((front.at + off / WIDE) % 1 + 1) % 1 * PLACES - 0.5, i = Math.floor(u), f = u - i;
        const read = (j: number): number => DataUtils.fromHalfFloat(data[((j % PLACES) + PLACES) % PLACES * 4]);
        const a = front.across + off, bulge = -before(s, s.x + ch * a, 0, s.z + sh * a, t);
        expect(Math.abs(read(i) * (1 - f) + read(i + 1) * f - bulge)).toBeLessThan(4);
      }
      move(s, 1 / 60);
    }
    // Its lumps stand out near the sand by less than what the rules allow: nearly all lie within this.
    const usual = Math.hypot(...STAND.low.map((v) => v * 0.17)) * 2;
    expect(usual + 4).toBeLessThan(25);
    expect(Math.max(...MEAN) - Math.min(...MEAN)).toBeLessThan(0.1);
  });
  it("leans back as the storm does, and is 600 to 2000 m high", () => {
    for (const y of [0, 200, 700, 1400]) expect(back(y)).toBeCloseTo(before(storm, 0, y, 0, 5) - before(storm, 0, 0, 0, 5), 3);
    for (let a = -20000; a < 20000; a += 170) { expect(top(a, 90)).toBeGreaterThan(600); expect(top(a, 90)).toBeLessThan(2000); }
  });
  it("has heads that rise and topple, never with a jump", () => {
    const s = { top: 0, lean: 0, belly: 0, at: 0 };
    let least = 9999, most = 0, last = { ...shape(400, 0, s) }, moved = 0;
    for (let t = 1 / 60; t < 240; t += 1 / 60) {
      shape(400, t, s);
      expect(Math.abs(s.top - last.top)).toBeLessThan(2.5); expect(Math.abs(s.lean - last.lean)).toBeLessThan(2.5);
      expect(Math.abs(s.belly - last.belly)).toBeLessThan(2); if (s.belly > 8 && last.belly > 8) expect(Math.abs(s.at - last.at)).toBeLessThan(12);
      moved += Math.abs(s.top - last.top); least = Math.min(least, s.top); most = Math.max(most, s.top);
      last = { ...s };
    }
    expect(most - least).toBeGreaterThan(350); expect(moved / 240).toBeGreaterThan(8); // metres a second
    // Along the wall too it is one smooth line.
    for (let a = -9000; a < 9000; a += APART) expect(Math.abs(top(a + APART, 33) - top(a, 33))).toBeLessThan(90);
  });
  it("is left out of the picture only where none of it can be seen", () => {
    // How far ahead of its line dust can hang, by the sums of the shader, at every few metres of height.
    const smooth = (a: number, b: number, x: number): number => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
    const w = { top: 0, lean: 0, belly: 0, at: 0 }, front = createFront(), s = { ...storm };
    const farthest = (a: number, t: number): number => {
      shape(a, t, w);
      const z = height(s.x + ch * a, s.z + sh * a);
      let most = -1e4;
      for (let y = 0; y < 2600; y += 11) {
        const h = y / w.top, r = Math.sqrt(y / 420), g = 0.3214 * r - 2 * w.lean * Math.min(h, 1) / w.top + CROWN * 6 * h ** 5 / w.top, over = y - z;
        const reach = 75 + 175 * smooth(LOOSE[0], LOOSE[1], over) + 90 * (1 - smooth(50, 110, over));
        most = Math.max(most, outward(a, y, z, t) + reach * Math.sqrt(1 + g * g) - back(y) - CROWN * h ** 6);
      }
      return most;
    };
    let seen = 0, not = 0;
    for (const t of [3, 61, 140, 222]) {
      for (let k = 0; k < 20; k++) front.update(s, 1500, -3900, t + k / 60);
      const now = t + 19 / 60, places: [number, number][] = [];
      for (let off = -11000; off < 11000; off += 137) places.push([off, farthest(front.across + off, now) - before(s, s.x + ch * (front.across + off), 0, s.z + sh * (front.across + off), now)]);
      for (const [, z] of places) expect(z).toBeLessThan(front.most);
      for (let lead = 150; lead < 1500; lead += 90) for (const turn of [-0.6, -0.3, 0, 0.2, 0.5]) {
        // A view about as wide as that of a phone held sideways, turned a little off the way straight ahead.
        const right = Math.tan(Math.min(1.5, 0.98 + turn)), left = Math.tan(Math.min(1.5, 0.98 - turn));
        if (front.within(lead, left, right)) { seen++; continue; }
        not++;
        for (const [off, z] of places) expect(z).toBeLessThan(lead + Math.abs(off) / (off > 0 ? right : left));
      }
    }
    expect(seen).toBeGreaterThan(40); expect(not).toBeGreaterThan(40);
  });
  it("fades out before its strip comes back", () => {
    expect(FAR).toBeLessThan(WIDE / 2); expect(APART * PLACES).toBe(WIDE);
  });
  it("never flashes twice within three seconds, and never suddenly", () => {
    const f = { strong: 0, aside: 0, high: 0 }, starts: number[] = [];
    let last = 0;
    for (let t = 0; t < 1200; t += 1 / 60) {
      const s = lightning(t, f).strong;
      expect(Math.abs(s - last)).toBeLessThan(0.13);
      if (last === 0 && s > 0) starts.push(t);
      last = s;
    }
    expect(starts.length).toBeGreaterThan(80);
    expect(Math.min(...starts.slice(1).map((t, i) => t - starts[i]))).toBeGreaterThan(3);
    expect(PIECE - LATEST).toBeGreaterThan(3);
  });
  it("shades the eye when the sun stands behind it, and is gone without a storm", () => {
    const lamp = new Vector3(-Math.sin(storm.heading), 0.4, Math.cos(storm.heading)).normalize(), uniforms: Record<string, IUniform> = { uLamp: { value: lamp }, uNight: { value: 0 } };
    const model = createStorm(uniforms, { level: 1 }), origin = { x: 0, z: 0 }, s = { ...storm };
    const at = (lead: number): void => { const x = s.x + sh * lead, z = s.z - ch * lead; model.update(s, lead, 0, x, height(x, z) + 40, z, origin, 20, 1 / 60); };
    at(8000); expect(model.sun).toBe(1); expect(model.gloom).toBeCloseTo(0); expect(model.veil.active).toBe(true);
    at(600); expect(model.sun).toBeLessThan(0.1);
    lamp.negate().setY(0.4).normalize();
    at(600); expect(model.sun).toBeCloseTo(1);
    at(-600); expect(model.sun).toBeLessThan(0.05); expect(model.gloom).toBeGreaterThan(0.6);
    move(s, 1);
    model.update(null, 0, 0, 0, 0, 0, origin, 21, 1 / 60);
    expect(model.veil.active).toBe(false); expect(stormUniforms.uStorm.value.w).toBe(0);
    model.dispose();
  });
});
