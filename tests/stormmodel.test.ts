import { Vector3, type IUniform } from "three";
import { describe, expect, it } from "vitest";
import { createStorm, stormUniforms } from "../src/render/storm";
import { billows, SIDE } from "../src/render/storm/billows";
import { back, createFront, outline, REACH, rowAt, stand, top } from "../src/render/storm/front";
import { LATEST, lightning, PIECE } from "../src/render/storm/lightning";
import { height } from "../src/world/dunes";
import { before, move, type Storm } from "../src/world/storm";

const storm: Storm = { x: 1200, z: -3400, heading: 0.7 }, sh = Math.sin(storm.heading), ch = Math.cos(storm.heading);

describe("the drawn storm", () => {
  it("stands where it hurts", () => {
    const shape = billows(), most = Math.max(shape.mean, 1 - shape.mean), front = createFront(217), out = { y: 0, back: 0 };
    // What stands out of the wall and what is missing from it, over nearly all of the block.
    const heights = Array.from({ length: SIDE ** 3 / 64 }, (_, i) => shape.data[i * 256] / 255 - shape.mean).sort((a, b) => a - b);
    const usual = Math.max(-heights[Math.floor(heights.length * 0.03)], heights[Math.floor(heights.length * 0.97)]);
    expect(most).toBeLessThan(0.75);
    for (const t of [0, 37, 612]) {
      front.update(storm, 1500, -3900, 400, t);
      const data = front.texture.image.data as Float32Array;
      for (let i = 0; i < front.columns; i += 6) {
        const a = front.across + data[i * 4], bulge = data[i * 4 + 1], ground = data[i * 4 + 2], high = data[i * 4 + 3];
        for (let j = 0; j <= 80; j += 2) {
          outline(rowAt(j, 80), ground, high, out);
          if (out.y > 330) break;
          const ahead = bulge - out.back, x = storm.x + ch * a + sh * ahead, z = storm.z + sh * a - ch * ahead;
          const off = Math.abs(before(storm, x, out.y, z, t)) + usual * (stand(out.y, 0) + stand(out.y, 1)) * (out.y < 150 ? 1 : 0);
          expect(off).toBeLessThan(25);
        }
      }
    }
  });
  it("leans back as the storm does, and is 850 to 1550 m high", () => {
    for (const y of [0, 200, 700, 1400]) expect(back(y)).toBeCloseTo(before(storm, 0, y, 0, 5) - before(storm, 0, 0, 0, 5), 3);
    for (let a = -20000; a < 20000; a += 170) { expect(top(a, 90)).toBeGreaterThan(850); expect(top(a, 90)).toBeLessThan(1550); }
  });
  it("reaches past the haze on both sides, finest before the eye", () => {
    const front = createFront(181);
    front.update(storm, 0, 0, 120, 3);
    expect(front.place(1)).toBeCloseTo(REACH, 0); expect(front.place(-1)).toBeCloseTo(-REACH, 0);
    expect(front.step).toBeLessThan(8);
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
    at(8000); expect(model.sun).toBe(1); expect(model.gloom).toBeCloseTo(0);
    at(600); expect(model.sun).toBeLessThan(0.1);
    lamp.negate().setY(0.4).normalize();
    at(600); expect(model.sun).toBeCloseTo(1);
    at(-600); expect(model.sun).toBeLessThan(0.05); expect(model.gloom).toBeGreaterThan(0.6);
    move(s, 1);
    model.update(null, 0, 0, 0, 0, 0, origin, 21, 1 / 60);
    expect(model.group.visible).toBe(false); expect(stormUniforms.uStorm.value.w).toBe(0);
    model.dispose();
  });
});
