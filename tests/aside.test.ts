import { PerspectiveCamera, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { aside } from "../src/render/inside/aside";
import { sightFor } from "../src/walk/eyes";

describe("what lies outside of the picture", () => {
  it("is never anything one could see, on any screen and however one bends one's head", () => {
    let s = 5; const rnd = (): number => (s = (s * 16807) % 2147483647) / 2147483647, cam = new PerspectiveCamera(), way = new Vector3(), p = new Vector3(); let seen = 0, left = 0;
    for (let i = 0; i < 60000; i++) {
      const aspect = [0.46, 0.75, 1.33, 1.78, 2.17, 2.4][i % 6], pitch = (rnd() * 2 - 1) * 1.1; cam.aspect = aspect; cam.fov = sightFor(aspect) + 5 * (i % 2); cam.near = 0.1; cam.far = 100; cam.position.set(0, 1.62, 0); cam.rotation.set(pitch, rnd() * 6.283, 0, "YXZ"); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); cam.getWorldDirection(way);
      // Somebody who stands there: feet, middle, head, and an arm stretched out to any side.
      const a = rnd() * 6.283, d = 0.3 + rnd() * 24, x = Math.sin(a) * d, z = Math.cos(a) * d, b = rnd() * 6.283, out = rnd() * 0.75; let on = false;
      for (const y of [0, 0.9, 1.9]) { p.set(x + Math.sin(b) * out, y, z + Math.cos(b) * out).project(cam); if (Math.abs(p.x) <= 1 && Math.abs(p.y) <= 1 && p.z > -1 && p.z < 1) on = true; }
      const gone = aside(x, z, way, 1.4);
      // And a door, as wide as they are, with the way through its wall.
      let door = false; for (const q of [-1.35, -0.7, 0, 0.7, 1.35]) for (const y of [0, 1.2, 2.6]) { p.set(x + Math.sin(b) * q, y, z + Math.cos(b) * q).project(cam); if (Math.abs(p.x) <= 1 && Math.abs(p.y) <= 1 && p.z > -1 && p.z < 1) door = true; } if (door) expect(aside(x, z, way, 2, 1.3), `door ${aspect} ${pitch.toFixed(2)} ${x.toFixed(2)} ${z.toFixed(2)}`).toBe(false);
      if (on) { seen++; expect(gone, `${aspect} ${pitch.toFixed(2)} ${x.toFixed(2)} ${z.toFixed(2)}`).toBe(false); } else if (gone) left++;
    }
    expect(seen).toBeGreaterThan(5000); expect(left).toBeGreaterThan(20000);
  });
});
