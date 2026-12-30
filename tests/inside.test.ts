import { describe, expect, it } from "vitest";
import { duneHall, GALLERY, HALL, RILL, STAIR } from "../src/inside/dunes/hall";
import { layOut, normalOf, onMap, raise, sumOf, type Built } from "../src/inside/form";
import { between4, SUNS } from "../src/inside/light";
import { ROOMS } from "../src/inside/rooms";
import { gateOf, roomOf, tableSolid } from "../src/inside/table";
import { havensNear } from "../src/world/havens";
import { newWalker, walk, type Legs } from "../src/walk/walker";

const room = duneHall(), work = raise(room, 1024); let built: Built; for (;;) { const s = work.next(); if (s.done) { built = s.value; break; } }
const { position: P, index: I } = built;
/** Straight down from (x, y, z): the height of the first surface. */
function below(x: number, y: number, z: number): number {
  let best = -Infinity;
  for (let t = 0; t < I.length; t += 3) {
    const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3, x0 = P[a], z0 = P[a + 2], ux = P[b] - x0, uz = P[b + 2] - z0, vx = P[c] - x0, vz = P[c + 2] - z0, d = ux * vz - uz * vx; if (Math.abs(d) < 1e-9) continue;
    const px = x - x0, pz = z - z0, u = (px * vz - pz * vx) / d, v = (ux * pz - uz * px) / d; if (u < -1e-4 || v < -1e-4 || u + v > 1.0001) continue;
    const h = P[a + 1] + u * (P[b + 1] - P[a + 1]) + v * (P[c + 1] - P[a + 1]); if (h <= y && h > best) best = h;
  }
  return best;
}
const none: Legs = { x: 0, y: 0, run: false, turn: 0, tilt: 0 };

describe("the hall of the dunes", () => {
  it("is made of a sensible number of pieces, all on one map without touching", () => {
    const { charts, dense } = layOut(room.surfaces, 1024); expect(I.length / 3).toBeLessThan(50000); expect(dense).toBeGreaterThan(12);
    const used = new Int32Array(1024 * 1024).fill(-1); charts.forEach((c, k) => { for (let j = c.y - 1; j <= c.y + c.h; j++) for (let i = c.x - 1; i <= c.x + c.w; i++) { expect(used[j * 1024 + i]).toBe(-1); used[j * 1024 + i] = k; } });
    expect(onMap(charts[0], 0, 0, 1024)[0] * 1024).toBeCloseTo(charts[0].x + 0.5);
  });
  it("has a floor where one sees one", () => {
    let many = 0;
    for (let x = -12; x <= 12; x += 0.9) for (let z = -12; z <= 14.8; z += 0.9) for (const y of [0.2, HALL.floor + 0.2]) {
      const at = { x, z }; room.solid(at, y); const f = room.floor(at.x, at.z, y); if (f === -Infinity) continue; const seen = below(at.x, f + 0.35, at.z), a = Math.atan2(at.x, at.z);
      const stair = a > STAIR.from - 0.02 && a < STAIR.to + 0.02 && Math.hypot(at.x, at.z) > STAIR.inner - 0.2, /* (One steps over the gutter round the well.) */ over = f === 0 && Math.abs(Math.hypot(at.x, at.z) - RILL.r) < RILL.wide / 2; expect(Math.abs(seen - f), `${at.x.toFixed(2)} ${at.z.toFixed(2)} feet ${y}: floor ${f.toFixed(2)}, seen ${seen.toFixed(2)}`).toBeLessThan(stair ? 0.24 : over ? RILL.deep + 0.01 : 0.03); many++;
    }
    expect(many).toBeGreaterThan(700);
  });
  it("one walks in, up the stair, round the gallery and down again, and nowhere falls or stands in anything", () => {
    const feet = { ground: (x: number, z: number): number => room.floor(x, z, w.y), firm: () => 1 }, w = newWalker(room.gate.x, room.gate.z, room.gate.yaw, { ground: () => 0 }); let highest = 0, round = 0;
    const go = (tx: number, tz: number, seconds = 14): boolean => { for (let i = 0; i < seconds * 60; i++) { const d = Math.hypot(tx - w.x, tz - w.z); if (d < 0.5) return true; w.yaw = Math.atan2(tx - w.x, -(tz - w.z)); const y = w.y; walk(w, { ...none, y: 1, run: true }, feet, [(at, h) => room.solid(at, h)], 1 / 60); expect(Math.abs(w.y - y)).toBeLessThan(0.09); expect(w.y).toBeGreaterThan(-0.01); highest = Math.max(highest, w.y); } return false; };
    const at = (a: number, r: number): [number, number] => [Math.sin(a) * r, Math.cos(a) * r];
    expect(go(...at(0, 11))).toBe(true); expect(go(...at(STAIR.from - 0.12, 11.7))).toBe(true); for (let a = STAIR.from; a < STAIR.to + 0.1; a += 0.1) expect(go(...at(a, 11.75))).toBe(true); expect(w.y).toBeCloseTo(HALL.floor, 1);
    for (let a = STAIR.to + 0.2; a < GALLERY.to - 0.15; a += 0.2) { expect(go(...at(a, 11))).toBe(true); expect(w.y).toBeCloseTo(HALL.floor, 1); round = a; } expect(round).toBeGreaterThan(5);
    for (let a = round; a > STAIR.to; a -= 0.2) expect(go(...at(a, 11.7))).toBe(true); for (let a = STAIR.to; a > STAIR.from - 0.15; a -= 0.1) expect(go(...at(a, 11.75))).toBe(true); expect(w.y).toBeLessThan(0.1); expect(highest).toBeGreaterThan(5);
  });
  it("whoever runs about blindly stays inside, above the water and out of the pillars", () => {
    let s = 5; const rnd = (): number => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let n = 0; n < 24; n++) {
      const feet = { ground: (x: number, z: number): number => { const f = room.floor(x, z, w.y); return f === -Infinity ? 0 : f; }, firm: () => 1 }, w = newWalker(0, HALL.r - 1, 0, { ground: () => 0 });
      for (let i = 0; i < 60 * 40; i++) { if (i % 40 === 0) w.yaw += (rnd() - 0.5) * 3; const y = w.y; walk(w, { ...none, y: 1, run: rnd() < 0.9 }, feet, [(at, h) => room.solid(at, h)], 1 / 60); const r = Math.hypot(w.x, w.z); expect(r).toBeGreaterThan(HALL.rim); expect(r < HALL.r || Math.abs(w.x) < HALL.gate).toBe(true); expect(Math.abs(w.y - y), `at ${w.x.toFixed(2)} ${w.z.toFixed(2)} from ${y.toFixed(2)} to ${w.y.toFixed(2)}`).toBeLessThan(0.16); }
    }
  });
});

describe("every room", () => {
  for (const [name, make] of Object.entries(ROOMS)) it("shows its face, no piece is built inside out: " + name, () => {
    const room = make(), work = raise(room, room.side); let built: Built; for (;;) { const s = work.next(); if (s.done) { built = s.value; break; } } const { position: P, index: I } = built; /* (The cave is all there is to be seen from inside of it: no other room lies behind a door.) */ expect(I.length / 3).toBeLessThan(name === "sea-cave" ? 64000 : 50000);
    // From somewhere on each piece, straight away from it, the first thing one sees is the front of something, or the open sky. (Chains, lamps and cloths may well be seen from behind; and what lies under sand is not seen at all.)
    const thin = /^(lamp|chain|glass|banner|trough|sail|last sail|wing skin|way$|blossom|young|grown|crust|twig|sand )|cloth/, J: number[] = []; let from = 0, k = 0, most = 0; for (const s of room.surfaces) { from += (s.nu + 1) * (s.nv + 1); most += s.nu * s.nv * 6; for (; k < I.length && I[k] < from; k++) if (!thin.test(s.name)) J.push(I[k]); } expect(from).toBe(P.length / 3); expect(k).toBe(I.length); expect(I.length).toBeLessThanOrEqual(most);
    // (What has no width is left out, and nothing else.)
    let empty = 0; for (let t = 0; t < I.length; t += 3) for (const [a, b] of [[0, 1], [1, 2], [0, 2]]) { const p = I[t + a] * 3, q = I[t + b] * 3; if (Math.abs(P[p] - P[q]) + Math.abs(P[p + 1] - P[q + 1]) + Math.abs(P[p + 2] - P[q + 2]) < 1e-6) empty++; } expect(empty).toBe(0); expect(I.length).toBeGreaterThan(most * 0.55);
    const far = (x: number, y: number, z: number, d: readonly number[]): number => {
      let best = 1e9, front = 1;
      for (let t = 0; t < J.length; t += 3) {
        const a = J[t] * 3, b = J[t + 1] * 3, c = J[t + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], px = d[1] * vz - d[2] * vy, py = d[2] * vx - d[0] * vz, pz = d[0] * vy - d[1] * vx, det = ux * px + uy * py + uz * pz;
        if (Math.abs(det) < 1e-10) continue; const sx = x - P[a], sy = y - P[a + 1], sz = z - P[a + 2], u = (sx * px + sy * py + sz * pz) / det; if (u < 0 || u > 1) continue; const qx = sy * uz - sz * uy, qy = sz * ux - sx * uz, qz = sx * uy - sy * ux, v = (d[0] * qx + d[1] * qy + d[2] * qz) / det; if (v < 0 || u + v > 1) continue;
        const h = (vx * qx + vy * qy + vz * qz) / det; if (h > 1e-3 && h < best) { best = h; front = det > 0 ? 1 : -1; }
      }
      return front;
    };
    const wrong: string[] = []; for (const s of room.surfaces) { if (thin.test(s.name)) continue; let seen = false; for (const [u, v] of [[0.5, 0.5], [0.12, 0.5], [0.88, 0.5], [0.5, 0.1], [0.5, 0.92], [0.03, 0.08], [0.97, 0.93], [0.3, 0.7]]) { const p = s.at(u, v), n = normalOf(s, u, v); if (far(p[0] + n[0] * 0.004, p[1] + n[1] * 0.004, p[2] + n[2] * 0.004, n) > 0) { seen = true; break; } } if (!seen) wrong.push(s.name); }
    expect(wrong).toEqual([]);
  });
});

describe("the light of a room", () => {
  const files = import.meta.glob<string>("../public/inside/*.json", { query: "?raw", import: "default", eager: true });
  it("belongs to the form as it is now", () => { for (const [name, make] of Object.entries(ROOMS)) { const told = JSON.parse(files[`../public/inside/${name}.json`]) as { sum: number; points: number }; expect(told.sum, "work out its light again: tools/bake").toBe(sumOf(make().surfaces)); const r = make(); let n = 0; for (const q of r.surfaces) n += (q.nu + 1) * (q.nv + 1); expect(told.points).toBe(n); } });
  it("is mixed for a sun between those it was worked out for, and there is none at night", () => {
    const which = [0, 0, 0, 0], much = [0, 0, 0, 0]; between4(...SUNS[11], which, much); expect(much.reduce((a, b) => a + b)).toBeCloseTo(1, 5); expect(much[which.indexOf(11)]).toBeGreaterThan(0.99);
    between4(0.3, 0.45, 0.7, which, much); expect(much.reduce((a, b) => a + b)).toBeCloseTo(1, 5); between4(0.3, -0.2, 0.7, which, much); expect(much.reduce((a, b) => a + b)).toBeCloseTo(0, 5);
  });
});

describe("the table of a haven", () => {
  const list = [...havensNear(0, 0, 60000), ...havensNear(-24000, 24000, 40000)];
  it("has a gate that can be reached from everywhere on it, clear of masts and fire", () => {
    expect(list.length).toBeGreaterThan(20); let gates = 0;
    for (const h of list) {
      if (!roomOf(h)) continue; gates++; const g = gateOf(h), solid = tableSolid(h);
      for (let k = 0; k < 12; k++) {
        const w = newWalker(h.x + Math.cos(k * 0.52) * 26, h.z + Math.sin(k * 0.52) * 26, 0, { ground: () => h.table.top }); solid(w, w.y); let there = false;
        for (let i = 0; i < 60 * 40 && !there; i++) { const dx = g.x - w.x, dz = g.z - w.z, d = Math.hypot(dx, dz); there = d < 2.2; w.yaw = Math.atan2(dx, -dz) + (w.pace < 1 && i > 60 ? 1.1 : 0); walk(w, { ...none, y: 1, run: true }, { ground: () => h.table.top, firm: () => 1 }, [solid], 1 / 60); expect(Math.hypot(w.x - h.x, w.z - h.z)).toBeLessThan(h.table.r); }
        expect(there, h.name + " " + k).toBe(true);
      }
    }
    expect(gates).toBeGreaterThan(5);
  });
  it("nothing of a room lies outside of it", () => {
    // (Some have steps that lead down, or water under a hatch.)
    for (const [name, make] of Object.entries(ROOMS)) { if (name === "dunes" || name.endsWith("-hall") || name.startsWith("sea-")) continue; const room = make(), low = Math.min(0, room.floor(0, 19, 0)); for (const s of room.surfaces) if (!s.name.startsWith("glass") && !s.name.startsWith("hatch")) for (const u of [0, 0.3, 0.7, 1]) for (const v of [0, 0.5, 1]) { const [x, y, z] = s.at(u, v); expect(z, name + ": " + s.name).toBeGreaterThan(13.1); expect(z, name + ": " + s.name).toBeLessThan(31); expect(Math.abs(x), name + ": " + s.name).toBeLessThan(5.6); expect(y, name + ": " + s.name).toBeGreaterThan(low - 0.25); } }
  });
});
