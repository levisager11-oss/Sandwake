import { describe, expect, it, vi } from "vitest";
import { createFlight } from "../src/flight/flight";
import { CRAFTS, SPECS, type Craft } from "../src/flight/spec";
import { LOD, Mesh, PerspectiveCamera, ShaderMaterial, Vector3, Vector4 } from "three";
import { createBlockers } from "../src/render/blockers";
import { createBridges } from "../src/render/bridges";
import { beadsOf, BEADS } from "../src/render/bridges/beads";
import { build, FACES, FEW, ROOM } from "../src/render/bridges/model";
import { hung } from "../src/render/bridges/shade";
import { createEyes } from "../src/run/sight";
import { freeRun, runStep } from "../src/run/run";
import { bridgeIn, bridgesNear, nearBridge, ownOf, worldOf, type Bridge } from "../src/world/bridges";
import { NET, spotIn, type BridgeKind, type Spot } from "../src/world/bridge-spots";
import { wallNear } from "../src/world/canyon";
import { height } from "../src/world/dunes";
import { fallNear } from "../src/world/falls-site";
import { spanAt } from "../src/world/hanging";
import { VILLAGE, WAY } from "../src/world/hanging-spots";
import { hangingOf, havensNear } from "../src/world/havens";
import { cutAt, depthOf } from "../src/world/lands";
import { nearestStone } from "../src/world/places";

declare const process: { threadCpuUsage(): { user: number; system: number } };
const STEP = 1 / 120, KINDS: readonly BridgeKind[] = ["high", "low", "twin", "gate", "slant", "window", "pillar", "arch", "pier", "pair"];
const out = { d: 0, nx: 0, ny: 0, nz: 0, rock: null };
// All that stand in a strip of the canyon, some twenty kilometres long.
const strip: Bridge[] = [];
for (let j = -55; j < -43; j++) for (let i = -7; i < 7; i++) { const b = bridgeIn(i, j); if (b) strip.push(b); }
const one = (kind: BridgeKind, n = 0): Bridge => strip.filter((b) => b.kind === kind)[n];
const all = <T>(work: Generator<undefined, T>): T => { for (;;) { const r = work.next(); if (r.done) return r.value; } };

describe("where the bridges and pillars of the canyon stand", () => {
  it("only in the canyon, all kinds of them, and always the same", () => {
    expect(bridgesNear(0, 0, 30000)).toHaveLength(0);
    const seen = { d: 77, nx: 0, ny: 1, nz: 0, rock: null }; nearBridge(1000, 50, -2000, seen); expect(seen.d).toBe(77);
    expect(strip.length).toBeGreaterThan(60);
    for (const k of KINDS) expect(strip.filter((b) => b.kind === k).length, k).toBeGreaterThan(1);
    for (const b of strip) { expect(depthOf("canyon", b.x, b.z)).toBeGreaterThan(4000); expect(Math.hypot(b.x, b.z)).toBeGreaterThan(50000); expect(cutAt(b.x, b.z, b.k).off).toBeLessThan(6); }
    for (const b of strip.slice(0, 12)) expect(all(spotIn(b.i, b.j))).toMatchObject({ x: b.x, z: b.z, kind: b.kind });
  });
  it("half a kilometre clear of every haven, its long bridge and its way in, and of every waterfall", () => {
    let near = 0;
    for (const b of strip) {
      const corners = [b.form.u0, 0, b.form.u1].flatMap((u) => [b.form.v0, (b.form.v0 + b.form.v1) / 2, b.form.v1].map((v) => worldOf(b, u, v)));
      for (const h of havensNear(b.x, b.z, 2600)) {
        near++; const s = Math.sin(h.wall), c = Math.cos(h.wall), v = hangingOf(h);
        const places: [number, number][] = [[h.x, h.z]];
        // The way along the gorge on which one comes in, from both sides; the village; and the bridge of rope.
        for (let a = -WAY; a <= WAY; a += 47) places.push([h.x + c * a, h.z + s * a]);
        for (const e of [-VILLAGE.out, -120, VILLAGE.in]) places.push([h.x + s * e, h.z - c * e]);
        if (v) for (let t = 0; t <= 1; t += 0.1) { const p = spanAt(v.span, t); places.push([h.x + s * (v.far - p[2]) + c * p[0], h.z - c * (v.far - p[2]) + s * p[0]]); }
        for (const [x, z] of places) for (const [px, pz] of corners) expect(Math.hypot(x - px, z - pz), `${b.kind} ${b.x},${b.z} by ${h.name}`).toBeGreaterThan(500);
      }
      for (const [px, pz] of corners) expect(fallNear(px, pz, 500), `${b.kind} ${b.x},${b.z}`).toBeNull();
    }
    expect(near).toBeGreaterThan(6);
  });
  it("one every two to three kilometres of gorge, and never two of the same kind one after the other", () => {
    let km = 0, met = 0, twice = 0;
    for (const from of strip.filter((_, i) => i % 3 === 0)) for (const way of [1, -1]) {
      let { x, z } = from, tx = -from.az * way, tz = from.ax * way, last: Spot = from;
      for (let far = 0; far < 9000; far += 40) {
        x += tx * 40; z += tz * 40; const c = cutAt(x, z, from.k), m = Math.min(40, c.off * c.real) * 0.8; x -= c.ax * m; z -= c.az * m;
        const sign = -c.az * tx + c.ax * tz < 0 ? -1 : 1; tx = -c.az * sign; tz = c.ax * sign; if (depthOf("canyon", x, z) < 5000) break;
        km += 0.04;
        for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const o = bridgeIn(Math.floor(x / NET) + a, Math.floor(z / NET) + b); if (o && o.k === from.k && o !== last && Math.hypot(o.x - x, o.z - z) < 30) { met++; if (o.kind === last.kind) twice++; last = o; } }
      }
    }
    expect(met).toBeGreaterThan(60); expect(km / met).toBeGreaterThan(2); expect(km / met).toBeLessThan(3.4); expect(twice).toBe(0);
  }, 60000);
  it("each is seen from six hundred metres down the gorge, from both sides", () => {
    for (const b of strip) for (const way of [1, -1]) {
      let { x, z } = b, tx = -b.az * way, tz = b.ax * way, seen = 0;
      for (let far = 0; far < 1500; far += 30) {
        x += tx * 30; z += tz * 30; const c = cutAt(x, z, b.k), m = Math.min(30, c.off * c.real) * 0.7; x -= c.ax * m; z -= c.az * m; const sign = -c.az * tx + c.ax * tz < 0 ? -1 : 1; tx = -c.az * sign; tz = c.ax * sign;
        const d = Math.hypot(x - b.x, z - b.z); let free = true; for (let s = 60; s < d && free; s += 25) free = wallNear(b.x + (x - b.x) * s / d, 120, b.z + (z - b.z) * s / d, out) && out.d > 0; if (free) seen = Math.max(seen, d);
      }
      expect(seen, `${b.kind} ${b.x},${b.z}`).toBeGreaterThan(600);
    }
  });
});

describe("the rock of a bridge or a pillar", () => {
  it("has grown out of the wall, and leaves its ways free", () => {
    for (const b of strip) {
      for (const w of b.form.ways) { const d = b.form.rock(w.u, w.y, w.v), [x, z] = worldOf(b, w.u, w.v); expect(d, `${b.kind} ${b.x},${b.z}`).toBeGreaterThan(SPECS.lammer.span / 2 + 6); nearestStone(x, w.y, z, out); expect(out.d, `${b.kind} ${b.x},${b.z}`).toBeGreaterThan(SPECS.lammer.span / 2 + 5); expect(height(x, z)).toBeLessThan(w.y - 10); }
      if (b.kind === "pillar" || b.kind === "pair") continue;
      // Somewhere its rock goes on into that of the wall.
      let joined = false; for (let y = b.form.y0; y < b.form.y1 && !joined; y += 4) for (let v = b.form.v0; v < b.form.v1; v += 3) if (b.form.core(b.form.ways[0].u, y, v) < -2 && b.lie.wall(b.form.ways[0].u, y, v) < -6) { joined = true; break; }
      expect(joined, b.kind).toBe(true);
    }
  });
  it("stops what flies into it: what one is told is how far it is, and which way is out", () => {
    for (const k of KINDS) {
      const b = one(k), { form: f } = b; let hits = 0, bad = 0;
      for (let n = 0; n < 12000 && hits < 200; n++) {
        const u = f.u0 + (f.u1 - f.u0) * (n * 0.618 % 1), y = f.y0 + 14 + (f.y1 - f.y0 - 14) * (n * 0.7549 % 1), v = f.v0 + (f.v1 - f.v0) * (n * 0.5698 % 1), d = f.rock(u, y, v); if (d > -0.5 || d < -4 || b.lie.wall(u, y, v) < 4 || y < b.lie.ground(u, v) + 4) continue;
        const [x, z] = worldOf(b, u, v); out.d = 120; nearBridge(x, y, z, out); hits++; expect(out.d).toBeCloseTo(d, 5); expect(Math.hypot(out.nx, out.ny, out.nz)).toBeCloseTo(1, 5);
        // (An aircraft is pushed out in every step, not once.)
        let px = x, py = y, pz = z, n2 = 0; for (; n2 < 4; n2++) { out.d = 120; nearBridge(px, py, pz, out); if (out.d > 0) break; const go = -out.d * 1.2 + 1; px += out.nx * go; py += out.ny * go; pz += out.nz * go; }
        if (n2 === 4) bad++;
      }
      expect(hits, k).toBeGreaterThan(20); expect(bad / hits, k).toBeLessThan(0.06);
    }
  });
  it("is drawn where it is, with few triangles near by and a tenth of them from afar", () => {
    for (const k of KINDS) for (const b of [one(k), one(k, 1)]) {
      const m = all(build(b)), { fine, few } = m, { form: f, lie } = b;
      expect(fine.corners / 3).toBeLessThanOrEqual(FACES); expect(FACES).toBeLessThanOrEqual(6000); expect(few.corners / 3).toBeLessThanOrEqual(FEW); expect(FEW).toBeLessThanOrEqual(600);
      expect(fine.points, k).toBeLessThanOrEqual(ROOM.points); expect(fine.corners).toBeLessThanOrEqual(ROOM.corners); expect(few.points, k).toBeLessThanOrEqual(ROOM.few); expect(few.corners).toBeLessThanOrEqual(ROOM.less);
      let far = 0, n = 0, rough = 0;
      for (let i = 0; i < fine.points; i++) { const [u, y, v] = fine.at.subarray(i * 3, i * 3 + 3); if (lie.wall(u, y, v) < 1 || y < lie.ground(u, v)) continue; const d = Math.abs(f.rock(u, y, v)); n++; far += d; if (d > 2.2) rough++; }
      expect(n, k).toBeGreaterThan(700); expect(far / n, k).toBeLessThan(0.6); expect(rough / n, k).toBeLessThan(0.05);
      for (let i = 0, m2 = 0, sum = 0; i < few.points; i++) { const [u, y, v] = few.at.subarray(i * 3, i * 3 + 3); if (lie.wall(u, y, v) > 1 && y > lie.ground(u, v)) { m2++; sum += Math.abs(f.rock(u, y, v)); } if (i === few.points - 1) expect(sum / m2, k).toBeLessThan(2); }
      // And every point of the full skin glides to one of the coarse one that is not far from it.
      let long = 0; for (let i = 0; i < fine.points; i++) { const j = m.became[i] * 3; expect(m.became[i]).toBeLessThan(few.points); long += Math.hypot(fine.at[i * 3] - few.at[j], fine.at[i * 3 + 1] - few.at[j + 1], fine.at[i * 3 + 2] - few.at[j + 2]); } expect(long / fine.points, k).toBeLessThan(14);
      // When all have arrived, its faces are those of the coarse one and no others: nobody sees the one take the place of the other.
      const face = (a: number, b: number, c: number): string => a < b && a < c ? `${a},${b},${c}` : b < c ? `${b},${c},${a}` : `${c},${a},${b}`, coarse = new Set<string>(), arrived = new Set<string>();
      for (let c = 0; c < few.corners; c += 3) coarse.add(face(few.faces[c], few.faces[c + 1], few.faces[c + 2]));
      for (let c = 0; c < fine.corners; c += 3) { const [p, q, r] = [0, 1, 2].map((e) => m.became[fine.faces[c + e]]); if (p !== q && q !== r && r !== p) arrived.add(face(p, q, r)); }
      expect(arrived.size, k).toBe(coarse.size); for (const f of arrived) expect(coarse.has(f), k).toBe(true);
      // Nobody can see into it: where it is open it lies in the rock of the wall.
      const edges = new Map<string, number>(); for (let c = 0; c < fine.corners; c += 3) for (let e = 0; e < 3; e++) { const p = fine.faces[c + e], q = fine.faces[c + (e + 1) % 3], key = Math.min(p, q) + "," + Math.max(p, q); edges.set(key, (edges.get(key) ?? 0) + 1); }
      let open = 0; for (const [key, times] of edges) if (times === 1) { const [p, q] = key.split(",").map(Number), u = (fine.at[p * 3] + fine.at[q * 3]) / 2, y = (fine.at[p * 3 + 1] + fine.at[q * 3 + 1]) / 2, v = (fine.at[p * 3 + 2] + fine.at[q * 3 + 2]) / 2; if (lie.wall(u, y, v) > 0.5 && y > lie.ground(u, v) + 0.5) { open++; expect(lie.wall(u, y, v), k).toBeLessThan(4); } }
      expect(open, k).toBeLessThan(10);
    }
  }, 60000);
  it("is worked out in small steps", () => {
    // (Its own processor time, not that of the clock: others work on the same machine. That is only told in steps of some milliseconds, so it says little of a single step, but the mean is sure.)
    const own = (): number => { const { user, system } = process.threadCpuUsage(); return (user + system) / 1000; };
    for (const b of [one("window"), one("pier"), one("high")]) {
      let steps = 0, long = 0; const work = build(b), from = own(); for (;;) { const t = own(), r = work.next(); steps++; long = Math.max(long, own() - t); if (r.done) break; }
      const sum = own() - from; expect(steps, b.kind).toBeGreaterThan(80); expect(sum / steps, b.kind).toBeLessThan(1.6); expect(long, b.kind).toBeLessThan(13); expect(sum, b.kind).toBeLessThan(1500);
    }
  }, 60000);
});

describe("what is drawn of them", () => {
  it("is built while one comes nearer, a little in every picture, and never jumps", () => {
    const v = (x: number, y: number, z: number): Vector3 => new Vector3(x, y, z), shared = { uSun: { value: v(0.5, 0.5, -0.7).normalize() }, uMoon: { value: v(-0.6, 0.2, 0.7).normalize() }, uLamp: { value: v(0.5, 0.5, -0.7).normalize() } };
    const bridges = createBridges(shared), b = one("window"), mesh = bridges.group.children[0] as Mesh, material = mesh.material as ShaderMaterial, at = material.uniforms.uAt.value as Vector4[], camera = new PerspectiveCamera(64, 1.8, 0.4, 40000), look = bridges.group as LOD, origin = { x: 0, z: 0 };
    const [x0, z0] = worldOf(b, 4200, 60), [x1, z1] = worldOf(b, 40, -40); let last = new Map<number, number>(), jump = 0, most = 0, seen = 0, swaps = 0, slot = -1; const N = 4200;
    for (let i = 0; i < N; i++) {
      const t = i / N, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t; if (Math.abs(x - origin.x) > 1536 || Math.abs(z - origin.z) > 1536) { origin.x = Math.round(x / 1024) * 1024; origin.z = Math.round(z / 1024) * 1024; }
      bridges.update(x, z, origin, 1 / 60); camera.position.set(x - origin.x, 120, z - origin.z); camera.lookAt(b.x - origin.x, 110, b.z - origin.z); camera.updateMatrixWorld(); camera.updateProjectionMatrix(); look.update(camera);
      most = Math.max(most, bridges.numbers.triangles);
      // Which slot the bridge ahead has now, and how far it has glided: from one picture to the next that changes by hardly anything, also when it changes its slot.
      const n = at.findIndex((a, k) => a.w >= 0 && Math.hypot(a.x + origin.x - b.x, a.z + origin.z - b.z) < 0.5 && drawn(mesh, k)); if (n < 0) continue;
      const now = new Map([[0, at[n].w]]); if (last.size) { jump = Math.max(jump, Math.abs(last.get(0)! - at[n].w)); if (n !== slot) swaps++; } slot = n; last = now; seen++;
    }
    expect(seen).toBeGreaterThan(2000); expect(swaps).toBeGreaterThan(0); expect(jump).toBeLessThan(0.03); expect(last.get(0)).toBe(0); expect(slot).toBeLessThan(4);
    expect(most).toBeLessThan(FACES * 2 + 16 * FEW); expect(most).toBeGreaterThanOrEqual(FACES - 40);
    bridges.dispose();
  }, 120000);
  /** Whether what lies in a slot is drawn in this picture. */
  function drawn(mesh: Mesh, slot: number): boolean {
    const index = mesh.geometry.index!, { count } = mesh.geometry.drawRange, from = slot < 4 ? slot * ROOM.points : 4 * ROOM.points + (slot - 4) * ROOM.few, to = from + (slot < 4 ? ROOM.points : ROOM.few);
    for (let i = 0; i < count; i += 300) { const v = index.getX(i); if (v >= from && v < to) return true; }
    return false;
  }
});

describe("flying by them", () => {
  /** The middle of the gorge from so far before to so far behind a bridge, every ten metres. */
  function middle(b: Bridge, far: number): [number, number][] {
    const line: [number, number][] = [[b.x, b.z]];
    for (const way of [1, -1]) {
      let { x, z } = b, tx = -b.az * way, tz = b.ax * way;
      for (let s = 10; s <= far; s += 10) { x += tx * 10; z += tz * 10; const c = cutAt(x, z, b.k), m = Math.min(10, c.off * c.real) * 0.6; x -= c.ax * m; z -= c.az * m; const sign = -c.az * tx + c.ax * tz < 0 ? -1 : 1; tx = tx * 0.7 - c.az * sign * 0.3; tz = tz * 0.7 + c.ax * sign * 0.3; const l = Math.hypot(tx, tz); tx /= l; tz /= l; if (way > 0) line.push([x, z]); else line.unshift([x, z]); }
    }
    return line;
  }
  /** A pilot who comes down the middle of the gorge, goes for one of its free ways, and then on. */
  function by(craft: Craft, b: Bridge, n: number, side: 1 | -1, early = 3): { crashed: boolean; hull: number; past: boolean; best: number; least: number; at: number } {
    const spec = SPECS[craft], w = b.form.ways[n], line = middle(b, 760); if (side < 0) line.reverse();
    // The line he follows: over some four hundred metres from the middle of the gorge into line with the way, straight through it, and back.
    const path = line.map(([x, z]) => { const [u, v] = ownOf(b, x, z), k = Math.min(1, Math.max(0, (Math.abs(u - w.u) - 40) / 480)), go = k * k * (3 - 2 * k), [px, pz] = worldOf(b, u, w.v + (v - w.v) * go); return { x: px, z: pz, y: w.y + 5 * go }; });
    const f = createFlight(spec, { x: path[6].x, z: path[6].z, y: path[6].y, heading: Math.atan2(path[9].x - path[6].x, -(path[9].z - path[6].z)), speed: 44 }), run = freeRun(f, false); let past = false, least = 99, i = 6;
    for (let t = 0; t < 40 * 120 && !f.crashed; t++) {
      while (i < path.length - 1 && Math.hypot(path[i + 1].x - f.x, path[i + 1].z - f.z) < Math.hypot(path[i].x - f.x, path[i].z - f.z)) i++;
      const u = ownOf(b, f.x, f.z)[0]; if (side * (u - w.u) > 130) { past = true; break; }
      const ahead = path[Math.min(path.length - 1, i + 3 + Math.round(early * 0.1 * Math.hypot(f.vx, f.vz)))], aim = Math.atan2(ahead.x - f.x, -(ahead.z - f.z)), way = Math.atan2(f.vx, -f.vz), off = Math.atan2(Math.sin(aim - way), Math.cos(aim - way));
      runStep(run, f, { x: Math.max(-1, Math.min(1, off * 4)), y: Math.max(-0.6, Math.min(0.6, (path[i].y - f.y) * 0.035 - f.vy * 0.055)), beat: f.y < path[i].y - 4 || f.speed < 36 ? 1 : 0, fold: 0 }, STEP);
      if (Math.abs(u - w.u) < 60) least = Math.min(least, run.rock);
    }
    return { crashed: f.crashed, hull: run.hull, past, best: run.score.best, least: Math.round(least), at: Math.round(side * (ownOf(b, f.x, f.z)[0] - w.u)) };
  }
  /** Whether somebody gets through unharmed: one who turns in early, or one who does so late. */
  const through = (craft: Craft, b: Bridge, n: number, side: 1 | -1): string => { let told = ""; for (const early of [3, 4, 2]) { const r = by(craft, b, n, side, early); if (!r.crashed && r.past && r.hull > 0.999) return ""; told ||= `${craft} ${b.kind} ${b.i},${b.j} way ${n} side ${side}: ${JSON.stringify(r)}`; } return told; };
  it("the widest aircraft gets through under, through and past every one of them, with the wind of the gorge", () => {
    const failed: string[] = [];
    for (const b of strip) b.form.ways.forEach((_, n) => { for (const side of [1, -1] as const) { const r = through("lammer", b, n, side); if (r) failed.push(r); } });
    expect(failed).toEqual([]);
  }, 180000);
  it("and so does every other one, and it counts as flying close to rock", () => {
    const failed: string[] = []; let best = 0, least = 99;
    for (const craft of CRAFTS) for (const k of KINDS) { const r = through(craft, one(k), 0, 1); if (r) failed.push(r); }
    for (const k of KINDS) { const r = by("heron", one(k), 0, 1); best = Math.max(best, r.best); least = Math.min(least, r.least); }
    expect(failed).toEqual([]); expect(best).toBeGreaterThan(1.2); expect(least).toBeLessThan(34);
  }, 120000);
  it("raiders see them as they see other rock", () => {
    const b = one("gate"), eyes = createEyes({ x: 0, z: 0, heading: 0 }), [x, z] = worldOf(b, 0, 0); let y = b.form.y1; while (b.form.rock(0, y, 0) > -4) y -= 2; eyes.follow(x, z);
    expect(eyes.nearest(x, y, z, out).d).toBeLessThan(0);
    const [ax, az] = worldOf(b, -160, 0), [bx, bz] = worldOf(b, 160, 0), way = b.form.ways[0].y;
    expect(eyes.free(ax, y, az, bx, y, bz)).toBe(false); expect(eyes.free(ax, way, az, bx, way, bz)).toBe(true);
    expect(eyes.under(x, b.form.y1 + 5, z)).toBeGreaterThan(y); expect(eyes.under(x, way, z)).toBe(-Infinity);
  });
});

describe("the shadow of a bridge", () => {
  it("lies where rays through its rock say, and light comes in under it", () => {
    for (const k of ["low", "high", "window", "pillar"] as const) {
      const b = one(k), beads = all(beadsOf(b.form, b.lie)); expect(beads.length / 4).toBeLessThanOrEqual(BEADS); expect(beads.length / 4).toBeGreaterThan(12);
      hung.clear(); hung.add(b, beads); const blockers = createBlockers(); blockers.follow(b.x, b.z, [], true); const f = b.form, dir = (n: number): [number, number] => [n * 0.7, 0.3 + 0.2 * (n % 3)];
      let n = 0, dark = 0, wrong = 0;
      for (let i = 0; i < 1500; i++) {
        const u = f.u0 * 2.4 + (f.u1 - f.u0) * 2.4 * (i * 0.618 % 1), v = f.v0 + (f.v1 - f.v0) * (i * 0.7549 % 1), y = b.lie.ground(u, v) + 3 + 40 * (i * 0.33 % 1), [x, z] = worldOf(b, u, v), [angle, slope] = dir(i % 9); if (b.lie.wall(u, y, v) < 2 || f.bare(u, y, v) < 2) continue;
        let hit = false; for (let t = 2; t < 320 && !hit; t += 1.5) { const [p, q] = ownOf(b, x + Math.cos(angle) * t, z + Math.sin(angle) * t), h = y + slope * t; if (h > f.y1) break; hit = f.core(p, h, q) < 0 && b.lie.wall(p, h, q) > -2; }
        n++; if (hit) dark++; if (hit !== blockers.light(x, y, z, angle, slope, 0.0047) < 0.5) wrong++;
      }
      expect(dark / n, k).toBeGreaterThan(0.012); // (a thin one high up is not much)
      expect(dark / n, k).toBeLessThan(0.9); expect(wrong / n, k).toBeLessThan(0.09);
      blockers.dispose(); hung.clear();
    }
  }, 60000);
});
