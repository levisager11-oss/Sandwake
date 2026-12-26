import { describe, expect, it } from "vitest";
import { Matrix4, Vector3, type DataTexture } from "three";
import { createRopes, type Hook } from "../src/render/loads/ropes";
import { createShade } from "../src/render/loads/shade";
import { Shop } from "../src/render/loads/shop";
import { PIVOT } from "../src/render/loads/bell";
import { raise, REACH } from "../src/render/load";
import { Mould, WHOLE } from "../src/render/places/mould";
import { FORMS, LOADS, loadStep, LONG, newLoad, type Around, type Carrier } from "../src/run/load";

const built = Object.fromEntries(LOADS.map((kind) => { const m = new Mould(16000, 48000), work = raise(kind, m); let worst = 0, steps = 0; for (;;) { const from = performance.now(), s = work.next(); worst = Math.max(worst, performance.now() - from); steps++; if (s.done) return [kind, { m, parts: s.value, worst, steps }]; } }));

describe("the bell, the mast and the carved bird", () => {
  it("are within their limits, plain from afar, and built in small steps", () => {
    for (const kind of LOADS) {
      const { m, parts, steps } = built[kind]; expect(m.lost, kind).toBe(0); expect((parts.near[1] - parts.near[0]) / 3, kind).toBeLessThanOrEqual(9000); expect((parts.near[1] - parts.near[0]) / 3, kind).toBeGreaterThan(5000); expect((parts.plain[1] - parts.plain[0]) / 3, kind).toBeLessThan(1100);
      expect(steps, kind).toBeGreaterThan(20); for (let i = 0; i < m.corners; i++) if (m.index[i] >= m.points) throw new Error(kind + ": a corner without a point"); for (let k = 0; k < m.points * 3; k++) if (!Number.isFinite(m.at[k])) throw new Error(kind + ": a point nowhere");
    }
  });
  it("stand where the physics have their foot, and hang from where they have their ring", () => {
    for (const kind of LOADS) for (const part of ["near", "plain"] as const) {
      const { m, parts } = built[kind], [from, to] = parts[part]; let low = 1e9, high = -1e9, far = 0; for (let i = from; i < to; i++) { const k = m.index[i]; if (m.on[k * 4 + 2] < 0) continue; const y = m.at[k * 3 + 1]; low = Math.min(low, y); high = Math.max(high, y); far = Math.max(far, Math.hypot(m.at[k * 3], y, m.at[k * 3 + 2])); }
      // (The rags of the mast come near the ground, never into it.)
      expect(low, kind + part).toBeGreaterThan(-FORMS[kind].foot - 0.05); expect(low, kind + part).toBeLessThan(-FORMS[kind].foot + 0.12); expect(high, kind + part).toBeGreaterThan(FORMS[kind].ring - 0.12); expect(high, kind + part).toBeLessThan(FORMS[kind].ring + 0.3); expect(far, kind).toBeLessThan(REACH[kind] + 0.35);
    }
  });
  it("every face looks the way its points say", () => {
    for (const kind of LOADS) { const { m, parts } = built[kind]; let wrong = 0, all = 0; for (let i = parts.near[0]; i < parts.near[1]; i += 3) { const [a, b, c] = [0, 1, 2].map((q) => m.index[i + q]), p = (k: number, q: number): number => m.at[k * 3 + q], n = (q: number): number => m.normal[a * 4 + q] + m.normal[b * 4 + q] + m.normal[c * 4 + q], u = [0, 1, 2].map((q) => p(b, q) - p(a, q)), v = [0, 1, 2].map((q) => p(c, q) - p(a, q)); if (m.on[a * 4 + 2] < WHOLE) continue; all++; if ((u[1] * v[2] - u[2] * v[1]) * n(0) + (u[2] * v[0] - u[0] * v[2]) * n(1) + (u[0] * v[1] - u[1] * v[0]) * n(2) < 0) wrong++; } expect(wrong / all, kind).toBeLessThan(0.02); }
  });
  it("the clapper has room in the bell", () => {
    const { m, parts } = built.bell; let far = 0, low = 0; for (let k = parts.moves; k < m.points; k++) { far = Math.max(far, Math.hypot(m.at[k * 3] - PIVOT[0], m.at[k * 3 + 2] - PIVOT[2])); low = Math.min(low, m.at[k * 3 + 1]); } expect(m.points - parts.moves).toBeGreaterThan(30); expect(far).toBeLessThan(0.2); expect(low).toBeGreaterThan(-1.45);
  });
});

/** Where the joints of a rope have been put, in the world. */
function joints(r: ReturnType<typeof createRopes>, n: number, o: { x: number; z: number }): number[][] { const m = r.mesh!.skeleton.boneMatrices as Float32Array, out: number[][] = []; for (let i = 0; i < 18; i++) { const a = (n * 24 + i) * 16; out.push([m[a] * i + m[a + 12] + o.x, m[a + 1] * i + m[a + 13], m[a + 2] * i + m[a + 14] + o.z]); } return out; }
describe("the ropes", () => {
  const dress = [{}, {}] as unknown as DataTexture[], open: Around = { ground: () => 0, wind: (_x, _y, _z, _t, o) => { o.x = o.y = o.z = 0; return o; }, table: null };
  function fly(seconds: number, holds: (t: number) => boolean, each: (t: number, p: number[][], hooks: Hook[], ring: { x: number; y: number; z: number }) => void): ReturnType<typeof createRopes> {
    const ropes = createRopes(), l = newLoad("bell", { x: 0, y: 64, z: 0, vx: 0, vz: -38 }, ["a", "b"]);
    for (let k = 1; k <= seconds * 60; k++) {
      const t = k / 60, z = -38 * t, list: Carrier[] = ["a", "b"].map((id, i) => ({ id, kind: "heron", x: i ? 17 : -17, y: 100, z, vx: 0, vy: 0, vz: -38, holds: i ? holds(t) : true })); for (let s = 0; s < 2; s++) loadStep(l, list, "a", open, t, 1 / 120);
      const hooks: Hook[] = list.map(({ id, x, y }) => ({ id, ax: x + 0.8, ay: y - 0.6, az: z, bx: x - 0.8, by: y - 0.6, bz: z })), ring = { x: l.x, y: l.y + FORMS.bell.ring, z: l.z }; ropes.show(l, hooks, ring, dress, { x: 0, y: 100, z: z + 30 }, { x: 0, z: 0 }, { x: 4, z: 0 }, () => 0, t, 1 / 60); each(t, joints(ropes, 1, { x: 0, z: 0 }), hooks, ring);
    }
    return ropes;
  }
  it("run from below the aircraft to the ring, straight when they are pulled, and never jump", () => {
    let last: number[][] = [], jolt = 0, bow = 0; const ropes = fly(6, () => true, (t, p, hooks, ring) => {
      expect(Math.hypot(p[17][0] - ring.x, p[17][1] - ring.y, p[17][2] - ring.z)).toBeLessThan(0.02); const h = hooks[1], top = Math.hypot(p[0][0] - 17, p[0][1] - h.ay, p[0][2] - h.az); expect(top).toBeGreaterThan(3); expect(top).toBeLessThan(5.2);
      for (const q of p) for (const v of q) expect(Number.isFinite(v)).toBe(true);
      if (last.length) for (let i = 0; i < 18; i++) jolt = Math.max(jolt, Math.hypot(p[i][0] - last[i][0], p[i][1] - last[i][1], p[i][2] - last[i][2] + 38 / 60)); last = p;
      if (t > 3) { const a = p[0], b = p[17], c = p[9], u = 9 / 17; bow = Math.max(bow, Math.hypot(c[0] - a[0] - (b[0] - a[0]) * u, c[1] - a[1] - (b[1] - a[1]) * u, c[2] - a[2] - (b[2] - a[2]) * u)); }
    }); expect(jolt).toBeLessThan(0.35); expect(bow).toBeLessThan(0.6); expect(ropes.triangles).toBeLessThan(2000); ropes.dispose();
  });
  it("one that has torn flies back at both ends, and is gone after a while", () => {
    let gap = 0, end = 1; const ropes = fly(14, (t) => t < 4, (t, p) => { if (t > 5 && t < 6.5) for (let i = 0; i < 17; i++) gap = Math.max(gap, Math.hypot(p[i][0] - p[i + 1][0], p[i][1] - p[i + 1][1], p[i][2] - p[i + 1][2])); if (t > 13.5) end = Math.max(...p.map((q) => Math.hypot(q[0], q[1], q[2]))); });
    expect(gap).toBeGreaterThan(4); expect(end).toBe(0); expect(LONG).toBe(38); ropes.dispose();
  });
});

describe("its shade", () => {
  it("lies where the light through it meets the ground, and only by day", () => {
    const { m, parts } = built.bell, s = createShade({}, new Vector3(), m.at, m.index, ...parts.plain), at = new Matrix4().elements, light = new Vector3(0.6, 0.6, 0.53).normalize(), ground = (x: number): number => 0.1 * x;
    s.show(at, 100, 60, 0, REACH.bell, light, { x: 0, z: 0 }, ground, [-1e4, 1], true); expect(s.mesh.visible).toBe(true);
    // In the middle of the sheet, which lies on the slope, the picture of it is darkest, and at its edge there is nothing.
    const p = s.mesh.geometry.getAttribute("aAt"), u = s.mesh.geometry.getAttribute("aOn"), data = s.mesh.material.uniforms.uShadeHere.value.image.data as Uint8Array, N = Math.sqrt(data.length); let near = 1e9, hit = -1;
    for (let k = 0; k < p.count; k++) { expect(p.getY(k)).toBeCloseTo(ground(p.getX(k)), 3); const d = Math.hypot(u.getX(k) - 0.5, u.getY(k) - 0.5); if (d < near) { near = d; hit = k; } }
    const t = (60 - p.getY(hit)) / light.y; expect(Math.hypot(100 - light.x * t - p.getX(hit), -light.z * t - p.getZ(hit))).toBeLessThan(1.2); expect(data[Math.floor(N / 2) * N + Math.floor(N / 2)]).toBeGreaterThan(150); for (let k = 0; k < N; k++) expect(data[k] + data[(N - 1) * N + k] + data[k * N] + data[k * N + N - 1]).toBeLessThan(12);
    s.show(at, 100, 60, 0, REACH.bell, new Vector3(0.9, 0.01, 0.4), { x: 0, z: 0 }, ground, [-1e4, 1], true); expect(s.mesh.visible).toBe(false); s.dispose();
  });
});
