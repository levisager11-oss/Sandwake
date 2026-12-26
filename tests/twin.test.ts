import { PerspectiveCamera, Quaternion, Euler, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { mirrored, type Part } from "../src/render/twin";

const eyeAt = (x: number, y: number, z: number, pitch: number, turn: number): PerspectiveCamera => { const c = new PerspectiveCamera(64, 2, 0.4, 40000); c.position.set(x, y, z); c.quaternion.copy(new Quaternion().setFromEuler(new Euler(pitch, turn, 0, "YXZ"))); c.updateMatrixWorld(); c.updateProjectionMatrix(); return c; };
const part: Part = { x: 0, y: 0, w: 0, h: 0 };

describe("the mirror image on the water", () => {
  it("is found where the light that comes from it meets the surface, and all of it lies inside", () => {
    for (let k = 0; k < 200; k++) {
      const eye = eyeAt(3, 40 + k % 37, 20, -0.1 - (k % 7) * 0.05, 0.02 * (k % 11)), dir = new Vector3(0, 0, -1).applyQuaternion(eye.quaternion), ball = { x: 3 + dir.x * 22, y: 32 + k % 30, z: 20 + dir.z * 22, r: 8 };
      const p = mirrored(ball, eye, 24, 0.005, part); if (!p) continue;
      // Seen by an eye in the same place, the ball's image is the ball as deep below the water as it is above it.
      for (const [a, b, c] of [[0, 0, 0], [8, 0, 0], [-8, 0, 0], [0, 8, 0], [0, -8, 0], [0, 0, 8]]) {
        const q = new Vector3(ball.x + a, 48 - (ball.y + b), ball.z + c).project(eye);
        if (Math.abs(q.x) > 1 || Math.abs(q.y) > 1) continue;
        expect(Math.abs(q.x - p.x)).toBeLessThanOrEqual(p.w + 1e-6); expect(Math.abs(q.y - p.y)).toBeLessThanOrEqual(p.h + 1e-6);
      }
    }
  });
  it("is not drawn where it is behind one, out of the picture or too small to be seen", () => {
    const eye = eyeAt(0, 60, 0, -0.1, 0);
    expect(mirrored({ x: 0, y: 40, z: 60, r: 8 }, eye, 24, 0.005, part)).toBeNull();
    expect(mirrored({ x: 900, y: 40, z: -60, r: 8 }, eye, 24, 0.005, part)).toBeNull();
    expect(mirrored({ x: 0, y: 40, z: -6000, r: 8 }, eye, 24, 0.008, part)).toBeNull();
    expect(mirrored({ x: 0, y: 40, z: -60, r: 8 }, eye, 24, 0.005, part)).not.toBeNull();
  });
});
