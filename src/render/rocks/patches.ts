// Chooses which patches of which rocks are drawn, and how finely. A rock's surface is a sheet
// rolled round it; the sheet is cut into patches of 8 by 8 quads that halve in size as the eye
// comes closer; far away one patch of 4 by 4 has to do for half a rock. Between two sizes the points
// glide into place, so nothing jumps.
import { Frustum, Matrix4, Vector3, type PerspectiveCamera } from "three";
import { CORE, LEVELS, PATCH, type Sheet } from "./forms";
import type { Stand } from "./stands";

export interface Patches {
  /** Slot, level, column and row of every patch. */
  data: Uint16Array;
  count: number;
  /** The same for whole sides of rocks far away, which are drawn with a quarter of the triangles. */
  far: Uint16Array;
  distant: number;
  /** Distance at which quads double, in widths of a quad. */
  near: number;
  begin(camera: PerspectiveCamera): void;
  /** Whether a ball can be in the picture. */
  sees(x: number, y: number, z: number, r: number): boolean;
  /** Adds the patches of one rock. x, y, z: its axis at the foot, in the scene. */
  add(s: Stand, sheet: Sheet, x: number, y: number, z: number): void;
}

export function createPatches(most: number): Patches {
  const frustum = new Frustum(), m = new Matrix4(), eye = new Vector3(), planes = new Float32Array(24);
  let ex = 0, ey = 0, ez = 0, bx = 0, by = 0, bz = 0; // the eye, in the scene and in the bare form
  let s!: Stand, sheet!: Sheet, X = 0, Y = 0, Z = 0, stretch = 1;
  let nodes!: Float32Array, core!: Float32Array;

  /** Whether the body of the rock itself hides a patch. Straight lines stay straight in the bare form. */
  function hidden(o: number): boolean {
    const px = nodes[o], py = nodes[o + 1], pz = nodes[o + 2], wide = nodes[o + 3], half = nodes[o + 4];
    const dx = px - bx, dz = pz - bz, l2 = dx * dx + dz * dz, t = -(bx * dx + bz * dz) / (l2 + 1e-9);
    if (t <= 0 || t >= 1) return false;
    const cx = bx + dx * t, cz = bz + dz * t, off = Math.sqrt(cx * cx + cz * cz) + wide, y = by + (py - by) * t;
    // Over the top one looks past it.
    const hi = Math.max(py, y) + half, lo = Math.min(py, y) - half;
    if (hi > 0.98) return false;
    const a = Math.max(0, Math.floor(lo * CORE)), b = Math.min(CORE - 1, Math.floor(hi * CORE));
    for (let i = a; i <= b; i++) if (off > core[i] * 0.97) return false;
    return true;
  }

  function visit(level: number, a: number, b: number): void {
    const o = (sheet.first(level) + b * sheet.across(level) + a) * 5, u = nodes[o + 1];
    const wx = X + s.m[0] * nodes[o] + s.m[1] * nodes[o + 2] + s.rock.leanX * u * u, wy = Y + u * s.tall, wz = Z + s.m[2] * nodes[o] + s.m[3] * nodes[o + 2] + s.rock.leanZ * u * u;
    const r = Math.hypot(nodes[o + 3] * stretch, nodes[o + 4] * s.tall) + 1;
    for (let i = 0; i < 24; i += 4) if (planes[i] * wx + planes[i + 1] * wy + planes[i + 2] * wz + planes[i + 3] < -r) return;
    if (hidden(o)) return;
    const d = Math.sqrt((wx - ex) ** 2 + (wy - ey) ** 2 + (wz - ez) ** 2) - r;
    if (level > 0 && d < s.fine * self.near * (1 << (level - 1))) {
      const w = sheet.across(level - 1), h = sheet.up(level - 1);
      for (let q = 0; q < 2; q++) for (let p = 0; p < 2; p++) if (a * 2 + p < w && b * 2 + q < h) visit(level - 1, a * 2 + p, b * 2 + q);
      return;
    }
    if (level === LEVELS - 1 && d > s.fine * self.near * (1 << level)) {
      if (self.distant >= most) return;
      const n = self.distant++ * 4, size = PATCH << level;
      self.far[n] = s.slot; self.far[n + 1] = level; self.far[n + 2] = a * size; self.far[n + 3] = b * size;
      return;
    }
    if (self.count >= most) return;
    const n = self.count++ * 4, size = PATCH << level;
    self.data[n] = s.slot; self.data[n + 1] = level; self.data[n + 2] = a * size; self.data[n + 3] = b * size;
  }

  const self: Patches = {
    data: new Uint16Array(most * 4), count: 0, far: new Uint16Array(most * 4), distant: 0, near: 100,
    begin(camera) {
      frustum.setFromProjectionMatrix(m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      frustum.planes.forEach((p, i) => { planes[i * 4] = p.normal.x; planes[i * 4 + 1] = p.normal.y; planes[i * 4 + 2] = p.normal.z; planes[i * 4 + 3] = p.constant; });
      eye.setFromMatrixPosition(camera.matrixWorld);
      ex = eye.x; ey = eye.y; ez = eye.z;
      self.count = self.distant = 0;
    },
    sees(x, y, z, r) {
      for (let i = 0; i < 24; i += 4) if (planes[i] * x + planes[i + 1] * y + planes[i + 2] * z + planes[i + 3] < -r) return false;
      return true;
    },
    add(stand, from, x, y, z) {
      const form = from.forms[stand.layer];
      if (!form) return;
      // The rock as a whole first.
      const r = Math.hypot(stand.wide, stand.tall / 2), my = y + stand.tall / 2;
      if (!self.sees(x, my, z, r)) return;
      s = stand; sheet = from; X = x; Y = y; Z = z; nodes = form.nodes; core = form.core;
      stretch = s.rock.r * s.rock.long;
      const [m0, m1, m2, m3] = s.m, det = m0 * m3 - m1 * m2, dx = ex - x, dz = ez - z;
      bx = (m3 * dx - m1 * dz) / det; bz = (m0 * dz - m2 * dx) / det; by = (ey - y) / s.tall;
      const top = LEVELS - 1;
      for (let a = 0; a < sheet.across(top); a++) visit(top, a, 0);
    },
  };
  return self;
}
