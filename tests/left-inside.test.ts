import { describe, expect, it } from "vitest";
import { raise, type Built } from "../src/inside/form";
import { keepOut } from "../src/inside/keep";
import type { House } from "../src/inside/house";
import { HIDDEN_AT, leftHouse, printsIn, wayTo } from "../src/inside/left/house";
import { keeps, LASTS, much, newBell, newDraught, RUNS, stepBell, stepDraught, STROKES, wide } from "../src/inside/left/bell";
import { leftHall } from "../src/inside/left/hall";
import { EMPTY, inPassage, lastSteps, PASSAGE } from "../src/inside/left/hidden";
import { BELL, D, DOORS, DRIFT, drift, DRIFT_GLSL, GALLERY, HALL, HEAP, sand, SAND_GLSL, SHAFT, STAIR } from "../src/inside/left/shape";
import { newLife } from "../src/inside/life";
import { newWalker, walk, type Legs, type Walker } from "../src/walk/walker";

const none: Legs = { x: 0, y: 0, run: false, turn: 0, tilt: 0 }, all = (_k: number): boolean => true, polar = (a: number, r: number): [number, number] => [Math.sin(a * D) * r, Math.cos(a * D) * r];
const start = (h: House): Walker => { const { gate } = h.parts[0].room; return newWalker(gate.x, gate.z, gate.yaw, { ground: (x, z) => h.floor(x, z, 0) }); };
function step(h: House, w: Walker, legs: Partial<Legs>, open = all): void { walk(w, { ...none, ...legs }, { ground: (x, z) => { const f = h.floor(x, z, w.y); return f === -Infinity ? w.y : f; }, firm: () => 1 }, [(p, y) => h.solid(p, y, open)], 1 / 60); }
/** Goes there, straight, as one does with one's thumb; false: something was in the way. */
function go(h: House, w: Walker, k: number, x: number, z: number, near = 0.4, open = all): boolean { const to = { x: 0, z: 0 }; h.back(k, x, z, to); for (let i = 0; i < 60 * 16; i++) { const dx = to.x - w.x, dz = to.z - w.z; if (Math.hypot(dx, dz) < near) return true; w.yaw = Math.atan2(dx, -dz); step(h, w, { y: 1 }, open); } return false; }
const RING = [polar(2, 9), polar(40, 7), polar(80, 7), polar(119, 7.2), polar(155, 7), polar(192, 7), polar(228, 5.4), polar(268, 7), polar(300, 7.4), polar(335, 8)];
function round(h: House, w: Walker, x: number, z: number): boolean { const n = (px: number, pz: number): number => RING.reduce((b, p, i) => Math.hypot(p[0] - px, p[1] - pz) < Math.hypot(RING[b][0] - px, RING[b][1] - pz) ? i : b, 0), to = n(x, z), N = RING.length; let i = n(w.x, w.z); const way = (to - i + N) % N <= N / 2 ? 1 : N - 1; for (let k = 0; k < N; k++) { if (!go(h, w, 0, RING[i][0], RING[i][1], 0.6)) return false; if (i === to) break; i = (i + way) % N; } return true; }
const toDoor = (h: House, w: Walker, k: number): boolean => { const d = { x: 0, z: 0 }; h.back(k, 0, 7.2, d); return round(h, w, d.x, d.z) && go(h, w, k, 0, 10.6) && go(h, w, k, 0, 13.0); };
const inside = (a: number, r: number): [number, number] => { const [x, , z] = inPassage(a * D, r); return [x, z]; };

describe("the abandoned haven", () => {
  for (const kind of [0, 1, 2]) {
    it("leads from the gate into both rooms that are free, and back: arrangement " + kind, () => {
      const h = leftHouse(kind), w = start(h), here = (): string => h.parts[h.part(w.x, w.z)].name;
      expect(toDoor(h, w, 1)).toBe(true); for (const [x, z] of [[0.2, 14.8], [0.3, 16.4], [0.4, 18.0], [-1.2, 17.2], [-1.4, 16.2], [0, 15.4], [0, 14.4], [0, 11]] as const) expect(go(h, w, 1, x, z), `hearth ${x} ${z}, stands at ${w.x} ${w.z}`).toBe(true); expect(here()).toBe("left-hall");
      expect(toDoor(h, w, 2)).toBe(true); for (const [x, z] of [[0.2, 15.0], [0.75, 16.6], [1.0, 17.6], [0.0, 18.6], [-1.5, 17.9], [0.2, 18.4], [0.8, 17.2], [0.2, 15.0], [0, 14.4], [0, 11]] as const) expect(go(h, w, 2, x, z), `rest ${x} ${z}, stands at ${w.x} ${w.z}`).toBe(true); expect(here()).toBe("left-hall");
    });
    it("keeps the third door full of sand until the bell has sounded; then the picture can be seen from end to end: arrangement " + kind, () => {
      const h = leftHouse(kind), w = start(h), d = { x: 0, z: 0 }, H = HIDDEN_AT; h.back(H, 0, 7.2, d); expect(round(h, w, d.x, d.z)).toBe(true); go(h, w, H, 0, 13.5, 0.3); expect(h.part(w.x, w.z)).toBe(0); h.into(H, w.x, w.z, d); expect(d.z).toBeLessThan(11.4); expect(h.seen(H, w.x, w.z)).toBe(false); expect(w.y).toBeGreaterThan(0.5);
      h.opened = 1; for (const [x, z] of [[0, 11.4], [0, 13.2], [0.1, 14.8]] as const) expect(go(h, w, H, x, z), `way in ${x} ${z}`).toBe(true); expect(h.part(w.x, w.z)).toBe(H); for (const a of [-44, -34, -22, -10, 2, 14, 26, 36, 45, 50]) expect(go(h, w, H, ...inside(a, 8.7)), `passage ${a}, stands at ${w.x} ${w.z}`).toBe(true);
      h.into(H, w.x, w.z, d); expect(Math.hypot(h.tile.x - d.x, h.tile.z - d.z)).toBeLessThan(1.25); for (const a of [36, 20, 0, -20, -40]) expect(go(h, w, H, ...inside(a, 8.7)), `back ${a}`).toBe(true); for (const [x, z] of [[0, 14.8], [0, 13], [0, 10]] as const) expect(go(h, w, H, x, z), `out ${x} ${z}`).toBe(true); expect(h.part(w.x, w.z)).toBe(0); expect(round(h, w, 0, 10)).toBe(true); expect(go(h, w, 0, 0, HALL.r + 1.4)).toBe(true);
    });
    it("nobody who runs about blindly gets through a wall, or falls: arrangement " + kind, () => {
      const h = leftHouse(kind); let s = 11 + kind; const rnd = (): number => (s = (s * 16807) % 2147483647) / 2147483647, seen = new Set<string>();
      for (let n = 0; n < 30; n++) {
        h.opened = n % 2; const w = start(h), into = n % 5; if (into > 0 && into < 3 + (n % 2)) { const { x, z } = h.parts[into].room.gate, o = { x: 0, z: 0 }; h.back(into, x, z, o); w.x = o.x; w.z = o.z; w.y = h.floor(w.x, w.z, 0); } else if (into === 4) { const [x, z] = polar(150, 11); w.x = x; w.z = z; w.y = HALL.floor; }
        for (let i = 0; i < 60 * 30; i++) {
          if (i % 35 === 0) w.yaw += (rnd() - 0.5) * 3; const y = w.y; step(h, w, { y: 1, run: rnd() < 0.9 }, (k) => k !== HIDDEN_AT || h.opened === 1); const k = h.part(w.x, w.z), p = h.parts[k], o = { x: 0, z: 0 }; h.into(k, w.x, w.z, o); seen.add(p.name); expect(Math.abs(w.y - y), `at ${w.x.toFixed(2)} ${w.z.toFixed(2)} from ${y.toFixed(2)} to ${w.y.toFixed(2)}`).toBeLessThan(0.3); expect(h.floor(w.x, w.z, w.y)).toBeGreaterThan(-0.3);
          if (k > 0) { const { from, to } = p.room.probes; expect(o.x > from[0] - 0.8 && o.x < to[0] + 0.8 && o.z > from[2] - 0.5 && o.z < to[2] + 1.2, `${p.name} ${o.x} ${o.z}`).toBe(true); } else { expect(Math.hypot(w.x, w.z) < HALL.r + 1 || Math.abs(w.x) < HALL.gate).toBe(true); expect(Math.hypot(w.x, w.z)).toBeGreaterThan(HALL.rim); }
        }
      } expect([...seen].sort()).toEqual(["left-hall", "left-hearth", "left-hidden", "left-rest"]);
    });
    it("shows what one can see, and not more; and one can sit down wherever there is a seat: arrangement " + kind, () => {
      const h = leftHouse(kind), o = { x: 0, z: 0 }; for (const k of [1, 2, 3]) { h.opened = 1; h.back(k, 0, 10, o); expect(h.seen(k, o.x, o.z)).toBe(true); h.back(k, 0, 14.4, o); expect(h.seen(0, o.x, o.z)).toBe(true); /* (Of two doors side by side one never sees both.) */ for (const j of [1, 2, 3]) if (j !== k && Math.abs(h.parts[j].turn - h.parts[k].turn) < 1.5) { h.back(k, 0, 17, o); expect(h.seen(j, o.x, o.z), `${j} from ${k}`).toBe(false); } } h.back(3, ...inside(20, 8.7), o); expect(h.seen(0, o.x, o.z)).toBe(false); h.opened = 0; h.back(3, 0, 10, o); expect(h.seen(3, o.x, o.z)).toBe(false);
      h.opened = 1; for (const s of h.spots.seats) { const p = { x: s.x, z: s.z }; h.solid(p, s.y, all); expect(Math.hypot(p.x - s.x, p.z - s.z), JSON.stringify(s)).toBeLessThan(0.3); expect(h.spots.seat(p.x, s.y, p.z, Math.atan2(s.eye[0] - p.x, -(s.eye[2] - p.z)))).not.toBeNull(); } expect(h.spots.seats.some((s) => s.plays)).toBe(false);
    });
    it("footprints lead in, and none lead out: to the drift, and behind it to the wall before the empty place: arrangement " + kind, () => {
      const h = leftHouse(kind), P = printsIn(h), hall = P.filter((p) => h.part(p.x, p.z) === 0), o = { x: 0, z: 0 }; expect(hall.length).toBeGreaterThan(18); expect(P.length).toBeLessThan(90); expect(Math.hypot(hall[0].x, hall[0].z)).toBeGreaterThan(12); const last = hall[hall.length - 1]; h.into(HIDDEN_AT, last.x, last.z, o); expect(Math.abs(o.x)).toBeLessThan(0.4); expect(o.z).toBeGreaterThan(9.4); expect(drift(o.x, o.z, 0)).toBeGreaterThan(0.6);
      for (const [i, p] of P.entries()) { const q = { x: p.x, z: p.z }; h.opened = 1; h.solid(q, h.floor(p.x, p.z, 0), all); expect(Math.hypot(q.x - p.x, q.z - p.z), `foot ${i} ${p.x} ${p.z}`).toBeLessThan(0.32); }
      const end = lastSteps().at(-1)!, a = Math.atan2(end.z - PASSAGE.z, end.x - PASSAGE.x); expect(Math.abs(a - EMPTY)).toBeLessThan(0.02); expect(PASSAGE.out - Math.hypot(end.x - PASSAGE.x, end.z - PASSAGE.z)).toBeLessThan(0.5);
    });
    it("the draught goes to the door behind the drift, from wherever one is: arrangement " + kind, () => {
      const h = leftHouse(kind), out = { x: 0, z: 0 }, o = { x: 0, z: 0 }; wayTo(h, 0, 9, out); h.back(HIDDEN_AT, 0, 13.2, o); { const l = Math.hypot(o.x, o.z - 9); expect(out.x).toBeCloseTo(o.x / l, 3); expect(out.z).toBeCloseTo((o.z - 9) / l, 3); } for (const k of [1, 2]) { h.back(k, 1.2, 17, o); const x = o.x, z = o.z; wayTo(h, x, z, out); h.back(k, 0, 13.2, o); expect((o.x - x) * out.x + (o.z - z) * out.z).toBeGreaterThan(3.8); } { h.back(3, ...inside(-20, 8.7), o); wayTo(h, o.x, o.z, out); const q = { x: 0, z: 0 }; h.into(3, o.x + out.x, o.z + out.z, q); expect(Math.atan2(q.z - PASSAGE.z, q.x - PASSAGE.x) / D).toBeGreaterThan(-16); }
    });
    it("nobody lives there; in one haven of three the one with the green mask stands up on the gallery, far from the way: arrangement " + kind, () => { let n = 0; for (let k = 0; k < 120; k++) { const h = leftHouse(kind), l = newLife(h, 1000 + k * 37, 12), p = l.people.filter(Boolean); for (let i = 0; i < 30; i++) l.step(1 / 30, { x: 0, y: 0, z: 11, yaw: 0, pace: 0 }); if (!p.length) continue; n++; expect(p.length).toBe(1); expect(p[0]!.mask).toBe("green"); expect(p[0]!.y).toBeCloseTo(HALL.floor, 1); const q = { x: p[0]!.x, z: p[0]!.z }; h.solid(q, HALL.floor, all); expect(Math.hypot(q.x - p[0]!.x, q.z - p[0]!.z)).toBeLessThan(0.1); } expect(n).toBeGreaterThan(22); expect(n).toBeLessThan(58); });
  }
  it("never throws one to the side: at no corner, door, heap or stair", () => {
    const DT = 1 / 60, FAST = 2.4, rooms = new Set<number>(); for (const kind of [0, 1, 2]) for (let seed = 1; seed <= 18; seed++) {
      const h = leftHouse(kind); h.opened = 1; const w = { x: 0, z: 10, y: 0 }, q = { x: 0, z: 0 }; if (seed % 3 === 1) { [w.x, w.z] = polar(150, 11); w.y = HALL.floor; } else if (seed % 3 === 2) { h.back(3, ...inside(0, 8.7), q); w.x = q.x; w.z = q.z; } let s = seed * 7919 + 13; const dice = (): number => (s = (s * 16807) % 2147483647) / 2147483647; let yaw = 0, left = 0;
      for (let t = 0; t < 90; t += DT) {
        if ((left -= DT) < 0) { left = 0.6 + 2.2 * dice(); yaw = dice() * 6.283; if (dice() < 0.6) { const j = 1 + Math.floor(dice() * 3), k = h.part(w.x, w.z); h.back(k === 0 ? j : k, (dice() - 0.5) * 2, k === 0 ? 14.8 : 11, q); yaw = Math.atan2(q.x - w.x, -(q.z - w.z)); left = 3.5; } }
        const px = w.x, pz = w.z; w.x += Math.sin(yaw) * FAST * DT; w.z -= Math.cos(yaw) * FAST * DT; keepOut(h, null, w, { x: px, z: pz }, w.y, () => true); const f = h.floor(w.x, w.z, w.y); if (f > -Infinity) w.y = f; rooms.add(h.part(w.x, w.z)); h.into(h.part(w.x, w.z), w.x, w.z, q); expect(Math.hypot(w.x - px, w.z - pz), `house ${kind}, walker ${seed}: from ${px.toFixed(2)} ${pz.toFixed(2)} to ${w.x.toFixed(2)} ${w.z.toFixed(2)}, ${h.parts[h.part(w.x, w.z)].name} ${q.x.toFixed(2)} ${q.z.toFixed(2)}, y ${w.y.toFixed(2)}`).toBeLessThan(0.11);
      }
    } expect(rooms.size).toBe(4);
  });
});

describe("the sand", () => {
  const room = leftHall(), work = raise(room, room.side); let built: Built; for (;;) { const s = work.next(); if (s.done) { built = s.value; break; } } const { position: P, index: I } = built, skip = new Set<number>(); { let to = 0, k = 0; for (const s of room.surfaces) { to += (s.nu + 1) * (s.nv + 1); const no = s.hangs || /old lamp|fallen|broken|small/.test(s.name); for (; k < I.length && I[k] < to; k += 3) if (no) skip.add(k); } }
  function below(x: number, y: number, z: number): number { let best = -Infinity; for (let t = 0; t < I.length; t += 3) { if (skip.has(t)) continue; const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3, x0 = P[a], z0 = P[a + 2], ux = P[b] - x0, uz = P[b + 2] - z0, vx = P[c] - x0, vz = P[c + 2] - z0, d = ux * vz - uz * vx; if (Math.abs(d) < 1e-9) continue; const px = x - x0, pz = z - z0, u = (px * vz - pz * vx) / d, v = (ux * pz - uz * px) / d; if (u < -1e-4 || v < -1e-4 || u + v > 1.0001) continue; const h = P[a + 1] + u * (P[b + 1] - P[a + 1]) + v * (P[c + 1] - P[a + 1]); if (h <= y && h > best) best = h; } return best; }
  it("lies where one walks on it: on the floor, on the stair, up on the gallery", () => {
    let many = 0; for (let x = -12; x <= 12; x += 1.1) for (let z = -12; z <= 14.6; z += 1.1) for (const y of [0.2, HALL.floor + 0.2]) {
      const at = { x, z }; room.solid(at, y); let f = room.floor(at.x, at.z, y); if (f === -Infinity) continue; f = room.floor(at.x, at.z, f); const seen = below(at.x, f + 0.45, at.z), a = (Math.atan2(at.x, at.z) + 2 * Math.PI) % (2 * Math.PI), stair = a > STAIR.from - 0.02 && a < STAIR.to + 0.04 && Math.hypot(at.x, at.z) > STAIR.inner - 0.25; expect(Math.abs(seen - f), `${at.x.toFixed(2)} ${at.z.toFixed(2)} feet ${y}: floor ${f.toFixed(2)}, seen ${seen.toFixed(2)}`).toBeLessThan(stair ? 0.26 : 0.09); many++;
    } expect(many).toBeGreaterThan(500);
  });
  it("is as steep as sand can be and no steeper, and leaves the free doors free", () => {
    for (let x = -12; x <= 12; x += 0.5) for (let z = -12; z <= 12; z += 0.5) { const r = Math.hypot(x, z); if (r > 12.4 || r < 3.6) continue; const e = 0.05, g = Math.hypot(sand(x + e, z) - sand(x - e, z), sand(x, z + e) - sand(x, z - e)) / (2 * e); expect(g, `${x} ${z}`).toBeLessThan(1.15); } for (const a of DOORS) for (const r of [10.5, 11.5, 12.4]) for (const s of [-0.4, 0, 0.4]) expect(sand(Math.sin(a) * r + Math.cos(a) * s, Math.cos(a) * r - Math.sin(a) * s)).toBeLessThan(0.12);
    for (const s of [-0.8, 0, 0.8]) { expect(drift(s, 12.7, 0)).toBeGreaterThan(2.0); expect(drift(s, 12.7, 1)).toBeLessThan(0.35); } expect(drift(0, DRIFT.z0, 0)).toBeLessThan(0.02); expect(drift(DRIFT.x, 12, 0)).toBeLessThan(0.2);
  });
  it("is the same for whoever walks on it and for the graphics card", () => {
    // (The few words of its language that are used there are those of this one.)
    const js = (glsl: string): string => glsl.replace(/\/\*[\s\S]*?\*\//g, "").replace(/float (\w+)\(([^)]*)\) \{/g, (_, n, p) => `function ${n}(${(p as string).replace(/float /g, "")}) {`).replace(/float /g, "let "), M = "const {sin,cos,exp,log,sqrt,abs,min,max}=Math,clamp=(v,a,b)=>min(max(v,a),b),mix=(a,b,t)=>a+(b-a)*t,smoothstep=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);};", a = new Function(M + js(SAND_GLSL) + "return sand;")() as typeof sand, b = new Function(M + js(DRIFT_GLSL) + "return drift;")() as typeof drift;
    for (let x = -12; x <= 12; x += 1.7) for (let z = -12; z <= 15; z += 1.3) expect(a(x, z), `${x} ${z}`).toBeCloseTo(sand(x, z), 3); for (let x = -4; x <= 4; x += 0.7) for (let z = 7.5; z < 13.4; z += 0.7) for (const g of [0, 0.4, 1]) expect(b(x, z, g)).toBeCloseTo(drift(x, z, g), 3);
  });
  it("lets one climb up into the light, and not under the arch with one's head", () => { const h = leftHouse(0), w = start(h); expect(round(h, w, ...polar(230, 5.4))).toBe(true); expect(go(h, w, 0, SHAFT.spot[0], SHAFT.spot[2], 0.5)).toBe(true); expect(w.y).toBeGreaterThan(2.1); go(h, w, 0, HEAP.x, HEAP.z, 0.1); expect(w.y).toBeGreaterThan(2.6); expect(w.y).toBeLessThan(3.4); expect(Math.hypot(w.x, w.z)).toBeLessThan(HALL.front - 0.3); });
  it("one gets up the stair and round the gallery, over the sand, and down again", () => {
    const h = leftHouse(0), w = start(h); expect(go(h, w, 0, ...polar(8, 11.4))).toBe(true); for (let a = 14; a <= 64; a += 6) expect(go(h, w, 0, ...polar(a, 11.7), 0.5), "stair " + a).toBe(true); expect(w.y).toBeGreaterThan(HALL.floor - 0.1); for (let a = 72; a < GALLERY.to / D - 6; a += 10) expect(go(h, w, 0, ...polar(a, 11.2), 0.6), "gallery " + a).toBe(true); expect(w.y).toBeCloseTo(HALL.floor, 1); for (let a = 318; a > 60; a -= 10) expect(go(h, w, 0, ...polar(a, 11.2), 0.6), "back " + a).toBe(true); for (let a = 58; a >= 10; a -= 6) expect(go(h, w, 0, ...polar(a, 11.7), 0.5), "down " + a).toBe(true); expect(w.y).toBeLessThan(0.8);
  });
});

describe("the bell", () => {
  it("swings further and further until it sounds, once for every swing; with the third stroke the sand runs", () => {
    const b = newBell(); let t = 0, first = 0, third = 0, runs = 0, creaks = 0; const said: string[] = []; for (; t < 40 && b.gone < 1; t += 1 / 60) { const w = stepBell(b, true, 1 / 60); if (w) said.push(w); if (w === "rings" && !first) first = t; if (w === "rings" && b.strokes === STROKES) third = t; if (w === "runs") runs = t; if (w === "creaks") creaks++; expect(Math.abs(b.a)).toBeLessThan(1.15); expect(Math.abs(b.c - b.a)).toBeLessThan(0.41); if (!third) { expect(b.gone).toBe(0); expect(much(b)).toBeLessThan(1); } }
    expect(first).toBeGreaterThan(3); expect(first).toBeLessThan(9); expect(third - first).toBeGreaterThan(1.8); expect(third - first).toBeLessThan(4); expect(creaks).toBeGreaterThan(1); expect(runs - third).toBeCloseTo(0.7, 1); expect(t - third).toBeCloseTo(RUNS, 0); expect(much(b)).toBe(1); expect(said.indexOf("runs")).toBeGreaterThan(said.indexOf("rings"));
  });
  it("comes to rest when nobody pulls, and sounds no more", () => { const b = newBell(); for (let i = 0; i < 60 * 4; i++) stepBell(b, true, 1 / 60); const far = wide(b); expect(far).toBeGreaterThan(0.3); let rings = 0; for (let i = 0; i < 60 * 150; i++) if (stepBell(b, false, 1 / 60) === "rings") rings++; expect(rings).toBeLessThan(3); expect(b.a).toBe(0); expect(wide(b)).toBeLessThan(0.02); });
  it("can be pulled from where its rope hangs, and swings clear of its frame", () => { const h = leftHouse(0), w = start(h); expect(go(h, w, 0, ...polar(40, 7))).toBe(true); expect(go(h, w, 0, BELL.rope + 0.75, BELL.wheel + 0.1, 0.3)).toBe(true); w.yaw = -Math.PI / 2; expect(h.spots.works(w.x, w.y, w.z, w.yaw)).toBe(true); expect(h.spots.works(w.x, w.y, w.z, w.yaw + Math.PI)).toBe(false); expect(BELL.r).toBeLessThan(BELL.posts - 0.3); expect(BELL.y - BELL.mouth).toBeGreaterThan(1.95); });
});

describe("the draught", () => {
  it("comes every now and then, the oftener the longer one looks, and seldom once one has found it; the flame ducks and comes back", () => {
    const run = (found: boolean, seconds: number): number[] => { const d = newDraught(), at: number[] = []; for (let t = 0; t < seconds; t += 1 / 60) { if (stepDraught(d, found, 1 / 60, () => 0.5)) at.push(t); expect(d.blows).toBeGreaterThanOrEqual(0); expect(d.blows).toBeLessThanOrEqual(1); expect(keeps(d)).toBeGreaterThan(0.19); expect(keeps(d)).toBeLessThan(1.13); } return at; }, a = run(false, 500), gaps = a.slice(1).map((t, i) => t - a[i]); expect(a[0]).toBeLessThan(12); expect(Math.max(...gaps)).toBeLessThan(42); expect(gaps[0]).toBeGreaterThan(gaps[gaps.length - 1] + 10); expect(gaps[gaps.length - 1]).toBeGreaterThan(18); expect(run(true, 500).length).toBeLessThan(a.length * 0.55);
    const d = newDraught(); let least = 2; for (let t = 0; t < 9 + LASTS + 2; t += 1 / 60) { stepDraught(d, false, 1 / 60, () => 0.5); least = Math.min(least, keeps(d)); } expect(least).toBeLessThan(0.32); expect(keeps(d)).toBeCloseTo(1, 1);
  });
});
