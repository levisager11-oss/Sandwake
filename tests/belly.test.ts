// The belly of the whale: that one can walk about in it beside any aircraft, in any of its four places, reaches everything that holds it and never gets stuck or into a wall though the walls move; how the three minutes go; that one takes along one thing and no more; how it ends; that the light of the aircraft is the light of the room, that being swallowed and thrown out leaves everything as it was, five times in a row, and that one flies on from there.
import { Color, Group, PerspectiveCamera, Scene, Texture, Vector3, type IUniform, type Mesh, type WebGLRenderer } from "three";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CraftModel } from "../src/craft";
import { createFlight, step, type Flight } from "../src/flight/flight";
import { CRAFTS, SPECS, type Craft } from "../src/flight/spec";
import type { House } from "../src/inside/house";
import { keepOut } from "../src/inside/keep";
import type { Swallowed } from "../src/inside/kinds";
import { ajar, beatAt, BEAT_GLSL, BEATS, BREATH, dayAt, deepAt, GIVES, lampAt, LASTS, opens, push } from "../src/inside/whale/clock";
import { THINGS } from "../src/inside/whale/finds";
import { FORMS } from "../src/inside/whale/holds";
import { whaleHall } from "../src/inside/whale/hall";
import { whaleHouse } from "../src/inside/whale/house";
import { FOLDS, mouthAt } from "../src/inside/whale/mouths";
import { BELLY, BERTHS, floorAt, skinAt, WAKES } from "../src/inside/whale/shape";
import { behindIt, breathing, FIRST, free, FREES, gripFrom, holdAt, LIFTS, LOAD, lonely, mayBoard, newVisit, nextBreath, PART, RISES, stepVisit, type Doing, type Grip, type Mate, type News, type Visit } from "../src/inside/whale/visit";
import { takeWithin, sayWithin } from "../src/net/within";
import { footprint } from "../src/render/craft";
import { lampOf, type Own } from "../src/render/inside/guests";
import { createBelly, type Fellow } from "../src/belly";
import { advance, fresh, meet, setOff, type Facts, type Shared } from "../src/run/together";
import type { StrongId } from "../src/run/journey";
import type { Stay } from "../src/stay";
import { BALL, underUniforms } from "../src/render/inside/guests.glsl";
import { FAST, HIGH, spout, SPOUTS, throwOut } from "../src/run/thrown";
import { EYES, newWalker, walk, type Legs, type Walker } from "../src/walk/walker";

const none: Legs = { x: 0, y: 0, run: false, turn: 0, tilt: 0 };
const with_ = (h: House, c: Craft): House => { Object.assign(h.berth!, footprint(c)); return h; };
const dice = (seed: number) => { let s = seed; return (): number => (s = (s * 16807) % 2147483647) / 2147483647; };
/** One walks as in the game: legs, floor, walls, and room for one's eyes. */
function stride(h: House, w: Walker, run = false, dt = 1 / 30): void { const was = { x: w.x, z: w.z }; walk(w, { ...none, y: 1, run }, { ground: (x, z) => h.floor(x, z, w.y), firm: () => 1 }, [(at, y) => keepOut(h, null, at, was, y, () => true)], dt); }
/** The wall at the height of one's eyes, pushed in as far as it ever is: how far off it is (m). */
const offWall = (w: { x: number; y: number; z: number }): number => { const a = Math.atan2(1, (w.y + EYES - BELLY.middle) / BELLY.wide); return skinAt(a, w.z)[0] - 0.55 - GIVES.breath - 1.6 * GIVES.beat - Math.abs(w.x); };
/** The way from one place to another on foot, over a net of places one can stand on: one walks along it. How long that took (s), or -1: there is no way. */
function goes(h: House, w: Walker, there: (p: { x: number; y: number; z: number; yaw: number }) => boolean): number { let all = 0; for (let n = 0; n < 5; n++) { const t = leads(h, w, there); if (t >= 0) return all + t; if (t === -9) return -1; all -= t; } return -1; }
/** The same once: how long it took; less than nothing: one has caught on something on the way, and has to look for it again from there; -9: there is no way. */
function leads(h: House, w: Walker, there: (p: { x: number; y: number; z: number; yaw: number }) => boolean): number {
  const S = 0.2, name = (x: number, z: number): string => Math.round(x / S) + "," + Math.round(z / S), from = new Map<string, string | null>(), at = new Map<string, { x: number; z: number }>(), first = name(w.x, w.z), todo = [first]; from.set(first, null); at.set(first, { x: w.x, z: w.z }); let end = "", looks = 0;
  while (todo.length && !end) { const k = todo.shift()!, a = at.get(k)!; for (let i = 0; i < 8; i++) { const p = { x: a.x + Math.cos(i * Math.PI / 4) * S, z: a.z + Math.sin(i * Math.PI / 4) * S }, q = { ...p }; keepOut(h, null, q, a, 0, () => true); if (Math.hypot(q.x - p.x, q.z - p.z) > 0.03) continue; const n = name(p.x, p.z); if (from.has(n)) continue; from.set(n, k); at.set(n, p); todo.push(n); for (let y = 0; y < 8 && !end; y++) if (there({ ...q, y: 0, yaw: y * Math.PI / 4 })) { end = n; looks = y * Math.PI / 4; } if (end) break; } }
  if (!end) return -9; const way: { x: number; z: number }[] = []; for (let k: string | null = end; k; k = from.get(k)!) way.unshift(at.get(k)!); let t = 0; for (const p of way) for (let i = 0; i < 90 && Math.hypot(p.x - w.x, p.z - w.z) > 0.16; i++, t += 1 / 30) { w.yaw = Math.atan2(p.x - w.x, -(p.z - w.z)); stride(h, w); } for (let i = 0; i < 24; i++) { for (let y = 0; y < 16; y++) if (there({ x: w.x, y: w.y, z: w.z, yaw: y * Math.PI / 8 })) { w.yaw = y * Math.PI / 8; return t; } w.yaw = looks; stride(h, w); } return -0.01 - t;
}

describe("where it ends", () => {
  it("the skin draws together in folds: it begins where the last bay ends, closes far back, and no two folds are alike", () => {
    const at = (e: 1 | -1, f: number, v: number): readonly number[] => mouthAt(e, f, v, () => 0.3), off = (a: readonly number[], b: readonly number[]): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    for (const e of [1, -1] as const) {
      const wide: number[] = []; for (let f = -FOLDS / 2; f < FOLDS / 2; f++) {
        // (Where it begins it lies behind the edge of the wall, so that nothing gapes.)
        const rim = at(e, f, 0); expect(Math.abs(rim[2])).toBeLessThan(BELLY.half); wide.push(off(rim, at(e, f + 1, 0))); expect(off(at(e, f, 1), at(e, 0, 1))).toBeLessThan(0.1); expect(Math.abs(at(e, f, 1)[2])).toBeGreaterThan(BELLY.half + 3);
        // What bulges stands out into the hall, the crease beside it lies back.
        const back = Math.min(...[0.3, 0.5, 0.7].map((t) => Math.abs(at(e, f + t, 0.45)[2]))); expect(Math.abs(at(e, f, 0.45)[2]) - back).toBeGreaterThan(0.2);
        for (const v of [0, 0.3, 0.6, 0.9]) expect(off(at(e, f, v), at(e, f + 1e-6, v))).toBeLessThan(0.01);
      }
      expect(Math.max(...wide) / Math.min(...wide)).toBeGreaterThan(1.8); for (const v of [0, 0.3, 0.6, 0.9]) expect(off(at(e, -FOLDS / 2, v), at(e, FOLDS / 2, v))).toBeLessThan(0.02);
    }
  });
});

describe("the room", () => {
  for (const [seat, berth0] of BERTHS.entries()) it("place " + seat + ": one walks round every aircraft in it, and is never in its hull nor near its walls, and nowhere stuck", () => {
    for (const c of CRAFTS) {
      const h = with_(whaleHouse(lonely({ seat })), c), { berth } = h, p = footprint(c), s = Math.sin(berth!.yaw), k = Math.cos(berth!.yaw), rnd = dice(7 + seat), sides = new Set<string>(); expect(berth!.z).toBe(berth0.z);
      const w = newWalker(WAKES[seat].x, WAKES[seat].z, WAKES[seat].yaw, { ground: h.floor.bind(h) as never }); w.y = h.floor(w.x, w.z, 0); { const q = { x: w.x, z: w.z }; h.solid(q, 0, () => true); expect(Math.hypot(q.x - w.x, q.z - w.z), c + ": one stands in something").toBeLessThan(0.02); }
      let still = 0; for (let i = 0; i < 30 * 150; i++) {
        // (Blindly on; whoever comes no farther for two seconds turns another way, and has to get away from there.)
        if (i % 25 === 0) w.yaw += (rnd() - 0.5) * 2.4; if (w.pace < 0.15) { if (++still % 15 === 0) w.yaw += 1.1 + rnd(); } else still = 0; expect(still, `${c}: stuck at ${w.x.toFixed(2)} ${w.z.toFixed(2)}`).toBeLessThan(150);
        const y = w.y; stride(h, w, rnd() < 0.5); expect(Math.abs(w.y - y), `${c} at ${w.x.toFixed(2)} ${w.z.toFixed(2)}`).toBeLessThan(0.17); expect(offWall(w), `${c} at ${w.x.toFixed(2)} ${w.z.toFixed(2)}`).toBeGreaterThan(0.30); expect(Math.abs(w.z)).toBeLessThan(BELLY.half - 1.9);
        const dx = w.x - berth!.x, dz = w.z - berth!.z, a = dx * s - dz * k, b = dx * k + dz * s; expect((a / p.long) ** 2 + (b / p.wide) ** 2, c + ": in its hull").toBeGreaterThan(1); if (Math.abs(a) < p.long + 2.5) sides.add((a > 0 ? "nose" : "tail") + (b > 0 ? " right" : " left"));
      }
      // Once round it, on purpose.
      for (const [na, nb] of [[1, 1], [-1, 1], [-1, -1], [1, -1], [1, 1]]) expect(goes(h, w, (q) => { const dx = q.x - berth!.x, dz = q.z - berth!.z, a = dx * s - dz * k, b = dx * k + dz * s; return Math.sign(a) === na && Math.sign(b) === nb && Math.abs(a) < p.long + 1.5; }), `${c}: there is no way round it (${na} ${nb})`).toBeGreaterThanOrEqual(0);
    }
  });
  it("its floor is where one sees one, and does not move; its walls do, a few centimetres, and slowly", () => {
    const room = whaleHall(); for (const s of room.surfaces) if (/^floor/.test(s.name)) { expect(s.hangs).toBe(undefined); for (const [u, v] of [[0.2, 0.3], [0.7, 0.9]]) { const [x, y, z] = s.at(u, v); expect(y).toBeCloseTo(floorAt(x, z), 6); } } else if (/^(skin|rib|spine|throat|rose)/.test(s.name)) expect(s.hangs, s.name).toBe(5);
    let most = 0, quick = 0, was = 0; for (let t = 0; t < LASTS; t += 1 / 60) { const { breath, since } = beatAt(t), off = GIVES.breath * breath - GIVES.beat * push(since); most = Math.max(most, Math.abs(off)); if (t) quick = Math.max(quick, Math.abs(off - was) * 60); was = off; } expect(most).toBeGreaterThan(0.03); expect(most).toBeLessThan(0.09); expect(quick).toBeLessThan(0.5);
  });
  it("whoever draws it lets it beat as told here", () => {
    const body = /float push\(float s\) \{(.*?)\}\n/s.exec(BEAT_GLSL)![1].replace("float a", "let a").replaceAll("exp(", "Math.exp("), drawn = new Function("s", body) as (s: number) => number; for (let s = -0.6; s < 2.6; s += 0.01) expect(drawn(s)).toBeCloseTo(push(s), 6);
  });
  it("what holds an aircraft and what one can take are small things", () => { let n = 0; for (const f of Object.values(FORMS)) for (const s of f()) n += s.nu * s.nv * 2; expect(n).toBeLessThan(6500); });
});

const idle: Doing = { grip: null, seat: 0, helped: [0, 0, 0], beat: 0, loud: 0, theirs: null, may: () => true };
/** On for so many seconds, doing the same all the time. */
function goOn(v: Visit, seconds: number, d: Partial<Doing> = {}): News[] { const news: News[] = [], dt = 1 / 30; for (let i = 0; i < Math.round(seconds / dt) && !v.over; i++) news.push(...stepVisit(v, v.t + dt, dt, { ...idle, ...d })); return news; }

describe("three minutes", () => {
  it("near the sun at first, then dark, once more half light, and then for good; its heart beats slower the deeper it is", () => {
    expect(dayAt(5)).toBeGreaterThan(0.95); expect(dayAt(45)).toBeLessThan(0.12); expect(dayAt(78)).toBeGreaterThan(0.45); expect(dayAt(150)).toBeLessThan(0.06); expect(dayAt(LASTS)).toBeLessThan(0.001); let was = 1; for (let t = 0; t <= LASTS; t += 0.05) { const d = dayAt(t); expect(Math.abs(d - was)).toBeLessThan(0.02); was = d; expect(deepAt(t)).toBeLessThanOrEqual(1); }
    const every = (t: number): number => { const n = beatAt(t).n; return BEATS[n + 1] - BEATS[n]; }; expect(every(10)).toBeLessThan(2.4); expect(every(170)).toBeGreaterThan(4.6); expect(every(170)).toBeGreaterThan(every(80) + 1.5); for (let k = 1; k < BEATS.length; k++) expect(BEATS[k]).toBeGreaterThan(BEATS[k - 1] + 2);
    expect(lampAt(100)).toBe(1); expect(lampAt(LASTS)).toBeLessThan(0.1); expect(ajar(3)).toBeGreaterThan(0.1); expect(ajar(40)).toBe(0); expect(opens(BREATH / 2)).toBe(1); expect(opens(BREATH + 0.1)).toBe(0); expect(dayAt(110, 1)).toBeGreaterThan(dayAt(110) + 0.1);
  });
  it("it breathes every half minute, sooner if somebody is loud, and never twice in a hurry", () => {
    const at = (d: Partial<Doing>): number[] => { const v = newVisit(), all: number[] = []; for (let i = 0; i < LASTS * 30; i++) for (const n of stepVisit(v, v.t + 1 / 30, 1 / 30, { ...idle, ...d })) if (n.what === "breathes") all.push(v.t); return all; };
    const quiet = at({}), loud = at({ loud: 1 }); expect(quiet).toHaveLength(5); expect(quiet[0]).toBeCloseTo(FIRST, 1); expect(quiet[1] - quiet[0]).toBeCloseTo(30, 1); expect(loud.length).toBeGreaterThan(quiet.length); expect(loud[0]).toBeLessThan(FIRST - 15); for (let k = 1; k < loud.length; k++) expect(loud[k] - loud[k - 1]).toBeGreaterThan(BREATH + 4); expect(quiet[4]).toBeLessThan(LASTS - BREATH);
  });
  it("a friend whose whale has breathed is right: it is the same one", () => { const v = newVisit(); goOn(v, 20); const news = goOn(v, 0.1, { theirs: 19.5 }); expect(news).toContainEqual({ what: "breathes" }); expect(v.breathed).toBe(19.5); expect(breathing(v)).toBeGreaterThan(0.5); expect(goOn(v, 1, { theirs: 19.5 })).toEqual([]); expect(nextBreath(v)).toBeCloseTo(49.5, 3); });
});

describe("what one does in there", () => {
  const grip = (hold: number, seat = 0): Grip => ({ seat, hold });
  it("frees it from three things, one by one, by holding on; whoever lets go loses a little; two are twice as fast", () => {
    const v = newVisit(); expect(goOn(v, FREES * 0.6, { grip: grip(1) })).toEqual([]); const had = v.much[1]; expect(had).toBeCloseTo(0.6, 1); goOn(v, 0.5); expect(v.much[1]).toBeLessThan(had); expect(v.much[1]).toBeGreaterThan(had - 0.2); expect(goOn(v, FREES, { grip: grip(1) })).toEqual([{ what: "freed", hold: 1 }]);
    goOn(v, 3); expect(v.much).toEqual([0, 1, 0]); expect(goOn(v, FREES * 0.52, { grip: grip(0), helped: [1, 0, 0] })).toEqual([{ what: "freed", hold: 0 }]); expect(free(v)).toBe(false); expect(goOn(v, FREES + 0.1, { helped: [0, 0, 1] })).toEqual([{ what: "freed", hold: 2 }, { what: "free" }]); expect(free(v)).toBe(true); const w = newVisit(); goOn(w, FREES * 2, { grip: grip(1, 2) }); /* (That was a friend's.) */ expect(w.much).toEqual([0, 0, 0]);
  });
  it("takes along one thing and no more, and only what there is", () => {
    const v = newVisit(); expect(goOn(v, LIFTS + 0.2, { grip: { thing: PART }, may: () => false })).toEqual([]); expect(goOn(v, LIFTS + 0.2, { grip: { thing: LOAD } })).toEqual([{ what: "took", thing: LOAD }]); expect(goOn(v, LIFTS * 3, { grip: { thing: PART } })).toEqual([]); expect(v.has).toBe(LOAD); const h = with_(whaleHouse(), "heron"), [x, , z] = THINGS.part.at, by = { x: x - 0.8, y: 0, z, yaw: Math.PI / 2 }; expect(gripFrom(by, newVisit(), 0, h.berth!, [], () => true)).toEqual({ thing: PART }); expect(gripFrom(by, v, 0, h.berth!, [], () => true)).toBe(null);
  });
  it("is thrown out when it breathes, if it is free, one sits in it and beats; and never otherwise", () => {
    const ready = (): Visit => { const v = newVisit(); v.much = [1, 1, 1]; v.seated = true; v.in = 1; v.t = FIRST - 0.1; return v; }; expect(goOn(ready(), 3, { beat: 1 }).at(-1)).toEqual({ what: "over", how: "thrown" }); { const v = ready(); goOn(v, 40, { beat: 0 }); expect(v.over).toBe(null); } { const v = ready(); v.much = [1, 1, 0.9]; goOn(v, 5, { beat: 1 }); expect(v.over).toBe(null); } { const v = ready(); v.seated = false; goOn(v, 5, { beat: 1 }); expect(v.over).toBe(null); }
    // Whoever beats before it breathes wakes it up: nobody sits there for long.
    const v = ready(); v.t = FIRST + 7; v.breathed = FIRST; const t = v.t; goOn(v, 60, { beat: 1 }); expect(v.over).toBe("thrown"); expect(v.t - t).toBeLessThan(13); expect(RISES).toBeLessThan(BREATH / 3);
  });
  it("has three minutes, and then it is over", () => { const v = newVisit(); goOn(v, LASTS + 5); expect(v.over).toBe("late"); expect(v.t).toBeCloseTo(LASTS, 1); });
  for (const [seat] of BERTHS.entries()) it("place " + seat + ": with every aircraft one reaches all that holds it, both things, and climbs in, in good time, from where one wakes up", () => {
    for (const c of CRAFTS) {
      const whale = lonely({ seat }), { visit } = whale, h = with_(whaleHouse(whale), c), w = newWalker(WAKES[seat].x, WAKES[seat].z, WAKES[seat].yaw, { ground: h.floor.bind(h) as never }); let t = 0;
      for (const k of [0, 1, 2]) { const s = goes(h, w, (q) => { const g = gripFrom(q, visit, seat, h.berth!, [], () => false); return !!g && "hold" in g && g.hold === k; }); expect(s, `${c}: nobody gets to ${k}`).toBeGreaterThanOrEqual(0); t += s + FREES; visit.much[k] = 1; expect(h.spots.works(w.x, w.y, w.z, w.yaw)).toBe(gripFrom(w, visit, seat, h.berth!, [], () => true) !== null); }
      // (Whoever sits in it reaches nothing any more: no word flashes up as they climb in.)
      { const v = visit.much; visit.much = [0, 0, 0]; goes(h, w, (q) => gripFrom(q, visit, seat, h.berth!, [], () => false) !== null); expect(h.spots.works(w.x, w.y, w.z, w.yaw)).toBe(true); visit.seated = true; expect(h.spots.works(w.x, w.y, w.z, w.yaw)).toBe(false); visit.seated = false; visit.much = v; }
      const s = goes(h, w, (q) => mayBoard(q, visit, h.berth!)); expect(s, c).toBeGreaterThanOrEqual(0); t += s; expect(t, c + ": it takes too long").toBeLessThan(50); expect(mayBoard({ ...w, yaw: 0 }, newVisit(), h.berth!)).toBe(false);
      for (const thing of [PART, LOAD]) expect(goes(h, w, (q) => { const g = gripFrom(q, visit, seat, h.berth!, [], (x) => x === thing); return !!g; }), `${c}: nobody gets to the ${thing}`).toBeGreaterThanOrEqual(0);
      // What holds it lies outside of its hull, on the floor and off the walls; and so are the eyes that look at it from behind.
      for (const k of [0, 1, 2]) { const [x, y, z] = holdAt(h.berth!, k); expect(offWall({ x, y: 0, z }), c + " " + k).toBeGreaterThan(0.2); expect(y).toBeGreaterThan(floorAt(x, z)); } const { eye } = behindIt(h.berth!), k = Math.atan2(eye[0], eye[1] - BELLY.middle), [wx, wy] = skinAt(k, eye[2]); expect(Math.hypot(eye[0], eye[1] - BELLY.middle)).toBeLessThan(Math.hypot(wx, wy - BELLY.middle) - 1.1); expect(eye[1]).toBeGreaterThan(floorAt(eye[0], eye[2]) + 1.5); expect(Math.abs(eye[2])).toBeLessThan(BELLY.half - 2);
    }
  });
  it("four at once have room beside each other", () => {
    for (const a of BERTHS) for (const b of BERTHS) if (a !== b) expect(Math.abs(a.z - b.z)).toBeGreaterThan(2 * footprint("lammer").long); const whale = lonely({ mates: [1, 2, 3].map((seat) => ({ seat, prints: footprint("lammer"), much: [0, 0, 0], grip: null, breathed: null, seated: false })) }), h = with_(whaleHouse(whale), "lammer"), w = newWalker(WAKES[0].x, WAKES[0].z, WAKES[0].yaw, { ground: h.floor.bind(h) as never });
    const others = whale.mates.map((m) => ({ seat: m.seat, berth: { ...BERTHS[m.seat], ...m.prints }, much: m.much })); for (const m of others) for (const k of [0, 1, 2]) expect(goes(h, w, (q) => { const g = gripFrom(q, whale.visit, 0, h.berth!, others, () => false); return !!g && "hold" in g && g.seat === m.seat && g.hold === k; }), `nobody gets to ${k} of the friend at ${m.seat}`).toBeGreaterThanOrEqual(0);
  }, 60000);
});

describe("what the others hear of it", () => {
  it("is short, whole, and looked at before it is believed", () => {
    const said = sayWithin({ at: "whale", whale: [1234.5678, 1250.04, 0.333333, 1, 0, 4, 0] }); expect(said).toEqual({ at: "whale", whale: [1234.6, 1250, 0.33, 1, 0, 4, 0] }); expect(takeWithin(JSON.parse(JSON.stringify(said)))).toEqual(said);
    for (const bad of [[1, 2, 0.5, 0, 0, 12, 0], [1, 2, 1.5, 0, 0, 0, 0], [1, 2, 0, 0, 0, 0, 2], [-1, 0, 0, 0, 0, -1, 0], [1, 2, 0, 0, 0, 0.5, 0], [1, 2, 0, 0, 0, 0], "x"]) expect(takeWithin({ at: "whale", whale: bad })).toEqual({ at: "whale" }); expect(takeWithin({ at: "sea", whale: said.whale })).toEqual({ at: "sea" }); expect(takeWithin({ at: "whales" })).toBe(null);
  });
});

describe("the light on the aircraft", () => {
  const shone = (n: Vector3, p: readonly number[], o: number, q: number): number => p[o + q] * Math.max(0.12, 1 + 1.7 * (n.x * p[o + 3] + n.y * p[o + 4] + n.z * p[o + 5]));
  it("is that of the room: what its lamp gives and what the ball has are together what anybody else gets there", () => {
    const rnd = dice(3), from = new Vector3(), light = new Vector3(), n = new Vector3(), way = (): number[] => { n.set(rnd() - 0.5, rnd() - 0.2, rnd() - 0.5).normalize().multiplyScalar(0.55 * rnd()); return n.toArray(); }; let given = 0;
    for (let i = 0; i < 400; i++) {
      const p = [rnd(), rnd() * 0.4, rnd() * 0.3, ...way(), rnd() * 0.5, rnd() * 0.4, rnd() * 0.2, ...way()]; lampOf(p, from, light); expect(from.length()).toBeCloseTo(1, 6);
      for (let j = 0; j < 12; j++) { n.set(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize(); for (let q = 0; q < 3; q++) { const all = shone(n, p, 0, q) + shone(n, p, 6, q), lamp = light.getComponent(q) * Math.max(0, n.dot(from)); /* (`matt` in BALL.) */ const ball = Math.max(all - lamp, 0.12 * (p[q] + p[6 + q])); given = Math.max(given, lamp / all); expect(lamp).toBeGreaterThanOrEqual(0); /* (Nowhere brighter than the room but where next to nothing comes from.) */ expect(ball + lamp).toBeLessThan(all + 0.12 * (p[q] + p[6 + q]) + 1e-6); expect(ball + lamp).toBeGreaterThan(all - 1e-6); } }
    } expect(given).toBeGreaterThan(0.2); expect(BALL).toContain("max(mix(sharp, matt, uRough) - uTaken * max(dot(d, uFrom), 0.0), least)");
  });
  it("comes from above where nobody knows from where", () => { const from = new Vector3(), light = new Vector3(); lampOf([1, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0], from, light); expect(from.toArray()).toEqual([0, 1, 0]); expect(light.toArray()).toEqual([0, 0, 0]); });
});

describe("thrown out", () => {
  const world = { ground: () => 12, wind: (_x: number, _y: number, _z: number, _t: number, o: { x: number; y: number; z: number }) => { o.x = 3; o.y = 0; o.z = 0; return o; } };
  for (const c of CRAFTS) it(c + ": high up and on the way up, and one flies on, hands off or not", () => {
    for (const beat of [0, 1]) {
      const f = createFlight(SPECS[c], { x: 40, y: 12 + SPECS[c].stand, z: 9, heading: 1.1, speed: 20 }); Object.assign(f, { onSand: true, rest: 3, strain: 0.9, seized: true, t: 77 }); throwOut(f, 12); expect(f.above).toBe(HIGH); expect(f.y - f.spec.stand - 12).toBeCloseTo(HIGH, 6); expect(Math.hypot(f.vx, f.vy, f.vz)).toBeCloseTo(FAST, 6); expect(f.vy).toBeGreaterThan(15); expect([f.x, f.z, f.heading, f.t, f.onSand, f.seized]).toEqual([40, 9, 1.1, 77, false, false]);
      let low = 1e9; for (let i = 0; i < 120 * 12; i++) { step(f, { x: 0, y: 0, beat, fold: 0 }, world, 1 / 120); low = Math.min(low, f.above); } expect(f.crashed).toBe(false); expect(low, "beat " + beat).toBeGreaterThan(beat ? 100 : 25);
    }
  });
});

it("one comes out in a fountain of sand that stands there at once, as high as one is; some comes along with one, and after a moment no more", () => { const all: number[][] = [], rnd = dice(5), f = { x: 10, y: 3 + HIGH, z: 20, vx: 22, vy: 15, vz: 0 }; let since = 0, first = 0; for (let i = 0; i < 120; i++) { const n = all.length; since = spout((...p) => { all.push(p); }, 10, 3, 20, f, since, 1 / 30, rnd); f.x += f.vx / 30; f.y += f.vy / 30; if (!i) first = all.length; else if (i > SPOUTS * 30 + 1) expect(all.length).toBe(n); } expect(first).toBeGreaterThan(120); expect(all.length).toBeGreaterThan(first + 60); expect(all.length).toBeLessThan(300); for (const [x, y, z] of all) { expect(Math.abs(z - 20)).toBeLessThan(12.1); expect(x).toBeGreaterThan(-3); expect(y).toBeGreaterThanOrEqual(3); } });

// --- Being swallowed, without a picture ------------------------------------------------------------------------------------------------------
const fake = vi.hoisted(() => ({ make: null as null | ((house: unknown) => unknown) }));
vi.mock("../src/render/inside", async (all) => ({ ...await all<object>(), raiseInside: (house: unknown) => fake.make!(house) }));

/** What the graphics card is asked for, without one: which scene has been drawn, and into what. */
function card() {
  const drawn: Scene[] = [], shadows = { enabled: true, autoUpdate: false, needsUpdate: false }; let target: unknown = null;
  const renderer = { autoClear: true, shadowMap: shadows, setRenderTarget(t: unknown) { target = t; }, getRenderTarget: () => target, render(s: Scene) { drawn.push(s); s.traverse((o) => { const l = o as unknown as { isDirectionalLight?: boolean; shadow: { map: unknown; updateMatrices(l: unknown): void } }; if (l.isDirectionalLight && shadows.needsUpdate) { l.shadow.map ??= { depthTexture: new Texture(), dispose() {} }; l.shadow.updateMatrices(l); } }); if (s.children.some((c) => (c as unknown as { isDirectionalLight?: boolean }).isDirectionalLight)) shadows.needsUpdate = false; } };
  return { renderer: renderer as unknown as WebGLRenderer, drawn };
}
/** Its one room, as part.ts raises it. */
function raised(house: House) {
  const own: Record<string, IUniform> = { uSunAt: { value: new Vector3() }, uSunTint_: { value: new Color() }, uSkyTint: { value: new Color(1, 1, 1) }, uLampTint: { value: new Color(0.3, 0.3, 0.3) }, uEyeAt: { value: new Vector3() }, uSeconds: { value: 0 }, uFlare: { value: 1 }, uRoom: { value: null } }, group = new Group(), fresh: Group[] = [], scene = new Scene(); scene.add(group);
  const part = { room: house.parts[0].room, group, fresh, uniforms: own, behind: new Color(), sunlit: "", hang(m: Mesh) { const h = new Group(); h.visible = false; h.add(m); group.add(h); fresh.push(h); }, moving() { const one = () => { const m = { mesh: new Group(), put() {}, each: null, twin: () => one() }; group.add(m.mesh); return m; }; return one(); }, probe(_x: number, _y: number, _z: number, out: Float32Array) { out.set([0.1, 0.03, 0.02, 0, 0.4, 0, 0.02, 0.02, 0.02, 0, 0.1, 0]); } };
  const inside = { house, scene, others: [new Vector3(), new Vector3()], drawn: [], over: 0, part: (k: number) => k ? null : part, ready: () => true, open: () => true, update: () => house.parts[0].room.eyes[0], probe: (x: number, y: number, z: number, out: Float32Array) => part.probe(x, y, z, out) };
  let given = false; return { get inside() { return given ? inside : null; }, done: true, failed: false, step() { if (given) return null; given = true; return part; }, shows() {}, cancel() { scene.clear(); } };
}

describe("being swallowed", () => {
  let clock = 0; beforeEach(() => { clock = 1000; vi.useFakeTimers(); vi.spyOn(performance, "now").mockImplementation(() => clock); fake.make = raised as never; }); afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });
  let WHALE: Swallowed; beforeEach(() => { WHALE = belly(); });
  /** Another belly for every visit; `beat`: one's wings. */ const hands = { beat: 0 }, belly = (): Swallowed => ({ whale: true, i: 0, j: 0, wall: 0.4, visit: lonely({ beat: () => hands.beat }) });
  async function game() {
    const { createStay } = await import("../src/stay"), { renderer, drawn } = card(), desert = new Scene(), body = { group: new Group(), vacant: vi.fn(), underfoot: vi.fn(), gale: vi.fn(), update: vi.fn(), hitch: (_k: number, o: { x: number; y: number; z: number }) => Object.assign(o, { x: 0.4, y: 1.4, z: -5 }), foot: (_k: number, o: { x: number; y: number; z: number }) => Object.assign(o, { x: 0.4, y: 0, z: -4 }) }, waits: (() => void)[] = [], asked: unknown[] = []; desert.add(body.group);
    const f: Flight = createFlight(SPECS.heron, { x: 500, y: 40, z: 700, heading: 0.4, speed: 30 }), numbers = { lost: 0 }, stage = { renderer, scene: desert, camera: new PerspectiveCamera(), light: { dir: new Vector3(0, 1, 0), sun: new Color(), sky: new Color(), bounce: new Color(), direct: 1 }, mood: { eyes: 1, near: 0, cabin: 0, rush: 0, heat: 0, dust: 0 }, room: null as Scene | null, numbers, early: (_o: unknown, _a: boolean, how: unknown) => { asked.push(how); return new Promise<void>((done) => waits.push(done)); }, hurry: vi.fn(() => { for (const w of waits.splice(0)) w(); }) };
    let covered = 0; const veils: number[] = [], theirs: Record<number, Own> = {}, wakes = vi.fn(), thrown = vi.fn(() => { expect(covered).toBe(1); throwOut(f, 3); }), nobody = { near() {}, begin() {}, show() {}, seat: () => null, taken: () => false, held: () => false, plays() {}, bears: () => null, apart() {}, mine: 0, fleet: [], here: [] };
    const input = { walk() {}, legs: { ...none }, holds: false }, stay = createStay({ stage, input, skins: () => new Texture(), calm: () => false, veil: (to: number) => { covered = to; veils.push(to); return Promise.resolve(); }, within() {}, gazes() {}, rests() {}, wall: () => null, ear: { says: () => 1, once() {} }, glass: null, knows: () => 9, learned() {}, has: () => false, keeps() {}, found() {}, beenOut() {}, friends: nobody, theirs: (seat: number) => theirs[seat] ?? null, wakes, own: () => ({ body: body as unknown as CraftModel, f, prints: footprint("heron") }), thrown } as unknown as Parameters<typeof createStay>[0]);
    /** One picture, as app.ts makes it. */
    const picture = async (wanted = true): Promise<void> => { clock += 16; stay.near(wanted || stay.on ? WHALE : null, 13); if (stay.on) stay.frame(1 / 60, 13); if (stage.room) renderer.render(stage.room, stage.camera); for (let k = 0; k < 6; k++) await Promise.resolve(); };
    return { stay, stage, input, desert, body, f, waits, asked, thrown, wakes, theirs, picture, drawn, veils, get covered() { return covered; } };
  }
  it("begins in the air and ends there, five times in a row, and everything is where it was", async () => {
    const g = await game(), { stay, stage, body, desert } = g;
    for (let n = 1; n <= 5; n++) {
      WHALE = belly(); await g.picture(false); expect(stay.open(WHALE)).toBe(false); let k = 0; for (; k < 400 && !stay.open(WHALE); k++) await g.picture(); expect(stay.open(WHALE), "it is never ready").toBe(true); expect(body.group.parent).toBe(desert);
      // Nothing that could hold up a picture was drawn in flight.
      expect(new Set(g.asked)).toEqual(new Set(["dark"])); expect(g.waits.length).toBeGreaterThan(0);
      stay.enter(WHALE); await g.picture(); expect(stay.on).toBe(true); expect(stay.dark).toBe(true); expect(stay.walker).toBe(null); expect(g.covered).toBe(1); expect(stage.room!.children).toHaveLength(0);
      for (let i = 0; i < 90; i++) await g.picture(); expect(stay.dark, "it must not open before all has been drawn once").toBe(true); for (const w of g.waits.splice(0)) w(); expect(stage.hurry).not.toHaveBeenCalled();
      for (let i = 0; i < 60 && stay.dark; i++) await g.picture(); expect(stay.dark).toBe(false); expect(g.covered).toBe(0); const { room } = stage, w = stay.walker!; expect(room!.children).toContain(body.group); expect(body.vacant).toHaveBeenLastCalledWith(true); expect(underUniforms.uUnderOf.value.x).toBeGreaterThan(0.5);
      // One stands beside it on the floor, and it stands there as well.
      expect(Math.hypot(w.x - WAKES[0].x, w.z - WAKES[0].z)).toBeLessThan(0.05); expect(body.group.position.y - SPECS.heron.stand).toBeCloseTo(floorAt(body.group.position.x, body.group.position.z), 0); expect(stay.offer).toBe(null); for (let i = 0; i < 40; i++) await g.picture(); expect(room!.environmentIntensity).toBeGreaterThan(0.05);
      stay.leave(); await g.picture(false); expect(g.thrown).toHaveBeenCalledTimes(n); expect(stay.on).toBe(false); expect(stage.room).toBe(null); expect(body.group.parent).toBe(desert); expect(body.vacant).toHaveBeenLastCalledWith(false); expect(underUniforms.uUnderOf.value.toArray()).toEqual([0, 0, 0, 0]); expect(g.f.above).toBe(HIGH); expect(g.covered).toBe(0); expect(stage.mood.eyes).toBe(1); await g.picture(false); expect(desert.children).toEqual([body.group]);
    }
  });
  it("after the graphics card has forgotten everything the aircraft gets its light and its shadow anew", async () => {
    const g = await game(), { stay } = g; for (let k = 0; k < 400 && !stay.open(WHALE); k++) await g.picture(); stay.enter(WHALE); for (let i = 0; i < 200 && (stay.dark || !stay.on); i++) { for (const w of g.waits.splice(0)) w(); await g.picture(); } expect(stay.walker).not.toBe(null);
    for (let i = 0; i < 30; i++) await g.picture(); const calls = async (): Promise<number> => { const n = g.drawn.length; await g.picture(); return g.drawn.length - n; }; let quiet = 0; for (let i = 0; i < 9; i++) quiet = Math.max(quiet, await calls()); g.stage.numbers.lost++; const after = await calls(); expect(after).toBeGreaterThan(quiet + 30); /* (Six copies of the ball, six sides each.) */ for (let i = 0; i < 8; i++) await g.picture(); expect(underUniforms.uUnderOf.value.x).toBeGreaterThan(0.5); expect(underUniforms.uUnder.value).not.toBe(null);
  });
  /** Into it, with open eyes. */
  const inside = async (g: Awaited<ReturnType<typeof game>>): Promise<void> => { const { stay } = g; for (let k = 0; k < 400 && !stay.open(WHALE); k++) await g.picture(); stay.enter(WHALE); for (let i = 0; i < 200 && (stay.dark || !stay.on); i++) { for (const w of g.waits.splice(0)) w(); await g.picture(); } };
  it("one does away with what holds it, climbs in, waits for its breath, beats and is thrown out", async () => {
    const g = await game(), { stay } = g; hands.beat = 0; await inside(g); const { visit } = WHALE.visit, { berth } = stay.house!, w = stay.walker!; expect(g.wakes).toHaveBeenCalledTimes(1); expect(stay.clasp).toBe(null);
    for (const k of [0, 1, 2]) {
      const [x, , z] = holdAt(berth!, k), out = Math.hypot(x - berth!.x, z - berth!.z); Object.assign(w, { x: x + (x - berth!.x) / out * 0.7, z: z + (z - berth!.z) / out * 0.7, vx: 0, vz: 0 }); w.yaw = Math.atan2(x - w.x, -(z - w.z)); await g.picture(); await g.picture(); expect(stay.clasp).toEqual({ says: ["pullIt", "digOut", "undoIt"][k], much: 0 }); expect(stay.offer).toBe(null); g.input.holds = true; for (let i = 0; i < 60 * (FREES * 0.6); i++) await g.picture(); expect(stay.clasp!.much).toBeGreaterThan(0.5); expect(stay.holds).toBe(true); for (let i = 0; i < 60 * (FREES * 0.5); i++) await g.picture(); g.input.holds = false; await g.picture(); expect(visit.much[k]).toBe(1);
    }
    expect(stay.offer!.says).toBe("climbIn"); stay.offer!.act(); for (let i = 0; i < 130; i++) await g.picture(); expect(visit.seated).toBe(true); expect(g.body.vacant).toHaveBeenLastCalledWith(false); expect(stay.clasp).toBe(null); expect(stay.offer!.says).toBe("climbOut"); const { x, z } = w; g.input.legs.y = 1; for (let i = 0; i < 20; i++) await g.picture(); g.input.legs.y = 0; expect([w.x, w.z]).toEqual([x, z]); { const { eye } = behindIt(berth!), c = g.stage.camera.position; expect(Math.hypot(c.x - eye[0], c.y - eye[1], c.z - eye[2])).toBeLessThan(0.1); }
    // (It would come up by itself in a while; whoever beats has it sooner.)
    hands.beat = 1; let n = 0; for (; n < 60 * 40 && !g.thrown.mock.calls.length; n++) await g.picture(); hands.beat = 0; expect(visit.over).toBe("thrown"); expect(n).toBeLessThan(60 * 38); expect(g.thrown).toHaveBeenCalledTimes(1); expect(g.body.group.parent).toBe(g.desert); expect(g.body.vacant).toHaveBeenLastCalledWith(false);
  });
  it("whoever stands before something they can take, their aircraft free beside them, takes it: the same key would let them climb in", async () => {
    const g = await game(), { stay } = g; await inside(g); const { visit } = WHALE.visit, { berth } = stay.house!, w = stay.walker!; visit.much = [1, 1, 1];
    // (Between the two, near enough to climb in.)
    let met = 0; for (const thing of [PART, LOAD]) for (let a = 0; a < 6.28; a += 0.2) for (const r of [0.9, 1.05, 1.15, 1.23]) {
      const [x, , z] = THINGS[thing].at; Object.assign(w, { x: x + Math.sin(a) * r, z: z - Math.cos(a) * r, yaw: a + Math.PI, vx: 0, vz: 0 }); if (!mayBoard(w, visit, berth!)) continue; await g.picture(); if (!stay.clasp || !mayBoard(w, visit, berth!)) continue;
      met++; expect(stay.offer).toBe(null); w.yaw = a; await g.picture(); if (!stay.clasp && mayBoard(w, visit, berth!)) expect(stay.offer!.says).toBe("climbIn");
    }
    expect(met).toBeGreaterThan(0);
  });
  it("whoever is still in there when all is dark goes no farther, and it stays dark until somebody else says so", async () => { const g = await game(), { stay } = g; await inside(g); WHALE.visit.visit.t = LASTS - 0.2; for (let i = 0; i < 40; i++) await g.picture(); expect(WHALE.visit.visit.over).toBe("late"); expect(g.thrown).toHaveBeenCalledTimes(1); expect(stay.on).toBe(false); expect(g.covered).toBe(1); expect(g.body.group.parent).toBe(g.desert); });
  it("whoever is swallowed before it was made ready waits in the dark, and if nothing of it ever comes they are let go", async () => {
    const g = await game(), { stay } = g; stay.enter(WHALE); await g.picture(); expect(stay.on).toBe(true); expect(stay.dark).toBe(true); expect(g.covered).toBe(1); for (let i = 0; i < 400 && stay.dark; i++) { for (const w of g.waits.splice(0)) w(); await g.picture(); } expect(stay.walker).not.toBe(null); stay.leave(); await g.picture(false); expect(g.thrown).toHaveBeenCalledTimes(1);
    fake.make = (() => ({ inside: null, done: false, failed: true, step: () => null, shows() {}, cancel() {} })) as never; WHALE = belly(); const h = await game(); h.stay.enter(WHALE); for (let i = 0; i < 1100 && !h.thrown.mock.calls.length; i++) await h.picture(); expect(h.thrown).toHaveBeenCalledTimes(1); expect(h.stay.on).toBe(false);
  });
  it("the aircraft of friends lie in there as well, each in its place, and are back in the desert when they or oneself have gone", async () => {
    const g = await game(), { stay } = g, other = { group: new Group(), vacant: vi.fn(), underfoot: vi.fn(), gale: vi.fn(), update: vi.fn(), hitch: vi.fn(), foot: vi.fn() }, mate: Mate = { seat: 1, prints: footprint("swift"), much: [0, 1, 0], grip: null, breathed: null, seated: false }, mates = WHALE.visit.mates as Mate[]; g.desert.add(other.group); g.theirs[1] = { body: other as unknown as CraftModel, f: createFlight(SPECS.swift, { x: 9, y: 50, z: 9, heading: 0, speed: 30 }), prints: mate.prints };
    await inside(g); mates.push(mate); for (let i = 0; i < 60; i++) await g.picture(); const { scene } = stay.inside!; expect(other.group.parent).toBe(scene); expect(Math.hypot(other.group.position.x - BERTHS[1].x, other.group.position.z - BERTHS[1].z)).toBeLessThan(1.5); expect(Math.abs(other.group.rotation.z)).toBeGreaterThan(0.03); expect(other.vacant).toHaveBeenLastCalledWith(true); const q = { x: BERTHS[1].x, z: BERTHS[1].z + 0.4 }; stay.house!.solid(q, 0, () => true); expect(Math.hypot(q.x - BERTHS[1].x, q.z - BERTHS[1].z)).toBeGreaterThan(1);
    mate.much = [1, 1, 1]; mate.seated = true; for (let i = 0; i < 200; i++) await g.picture(); expect(Math.abs(other.group.rotation.z)).toBeLessThan(0.005); expect(other.vacant).toHaveBeenLastCalledWith(false); mates.length = 0; await g.picture(); expect(other.group.parent).toBe(g.desert); expect(other.group.visible).toBe(false);
    mates.push(mate); await g.picture(); expect(other.group.parent).toBe(scene); stay.leave(); await g.picture(false); expect(other.group.parent).toBe(g.desert); expect(other.vacant).toHaveBeenLastCalledWith(false);
  });
  it("somebody has started something else in the middle of it: all of it is put away", async () => {
    const g = await game(), { stay } = g; for (let k = 0; k < 400 && !stay.open(WHALE); k++) await g.picture(); stay.enter(WHALE); for (let i = 0; i < 5; i++) await g.picture(); expect(stay.dark).toBe(true); stay.drop(); expect(stay.on).toBe(false); expect(stay.dark).toBe(false); expect(g.body.group.parent).toBe(g.desert); await g.picture(false); expect(stay.house).toBe(null); expect(g.thrown).not.toHaveBeenCalled();
  });
});

describe("in the game", () => {
  interface World { free: boolean; may: boolean; group: { time: number; seat: number; fellows: Fellow[]; loud: number } | null; strong: StrongId | null }
  function table(more: Partial<World> = {}) {
    const w: World = { free: false, may: true, group: null, strong: "heart", ...more }, stay = { on: false, comes: false, holds: false, open: () => true, enter: vi.fn(() => { stay.on = true; }), leave: vi.fn() }, b = createBelly({ stay: () => stay as unknown as Stay, flight: () => createFlight(SPECS.heron, { x: 0, y: 50, z: 0, heading: 1, speed: 30 }), hour: () => 13, may: () => w.may, free: () => w.free, beat: () => 0, group: () => w.group, finds: () => ({ strong: w.strong, load: w.free ? 0 : 900, names: { part: "Second heart", load: "an old load" } }) });
    /** As the works would do it. */ const on = (seconds: number, d: Partial<Doing> = {}): void => { for (let i = 0; i < seconds * 30; i++) { const { visit } = b.wanted!; if (w.group) w.group.time += 1 / 30; b.frame(1 / 30); stepVisit(visit.visit, visit.time(1 / 30), 1 / 30, { ...idle, seat: visit.seat, may: visit.may, ...d }); } }; return { w, stay, b, on };
  }
  it("is made ready while the whale is near, and not for whoever may not be swallowed", () => {
    const { w, stay, b } = table(); expect(b.wanted).toBe(null); b.ready(true); const first = b.wanted; expect(first).not.toBe(null); b.frame(0.1); expect(b.wanted).toBe(first); b.ready(false); expect(b.wanted).toBe(null); w.may = false; expect(b.may).toBe(false); expect(b.swallow()).toBe(false); b.ready(true); expect(b.wanted).toBe(null); w.may = true; b.frame(0.1); expect(b.swallow()).toBe(true); expect(stay.enter).toHaveBeenCalledWith(b.wanted); expect(b.on).toBe(true); expect(b.swallow()).toBe(false); expect(b.told).toBe(undefined);
  });
  it("whoever goes back to the title out of there is not in there any more, and can be swallowed another time", () => {
    const { stay, b, on } = table(); b.swallow(); b.wakes(); on(2); const first = b.wanted; stay.on = false; b.frame(1 / 30); expect(b.on).toBe(false); expect(b.wanted).toBe(null); expect(b.told).toBe(undefined); expect(b.may).toBe(true); expect(b.swallow()).toBe(true); expect(b.wanted).not.toBe(first); expect(b.wanted!.visit.visit.t).toBe(0);
  });
  it("what lies in there is what this journey lacks, however long ago it was made ready", () => {
    const { w, b, on, stay } = table({ strong: null }); b.ready(true); const first = b.wanted; w.strong = "feet"; expect(b.swallow()).toBe(true); expect(b.wanted).toBe(first); expect(b.wanted!.visit.may(PART)).toBe(true); b.wakes(); on(LIFTS + 0.2, { grip: { thing: PART } }); expect(b.line?.says).toBe("whaleTook"); b.wanted!.visit.visit.over = "thrown"; b.out(); expect(b.wanted).not.toBe(null);
    // (Tried out by hand it is over with that one visit.)
    stay.on = false; b.ready(false); expect(b.wanted).toBe(null); b.call(); b.frame(1 / 30); expect(b.on).toBe(true); b.out(); expect(b.wanted).toBe(null);
  });
  it("tells in a few words what there is to do", () => {
    const { b, on } = table(); b.swallow(); expect(b.line).toBe(null); b.wakes(); expect(b.line?.says).toBe("whaleHeld3"); on(8); expect(b.line).toBe(null); const { visit } = b.wanted!.visit; visit.much[1] = 1; on(0.1); expect(b.line?.says).toBe("whaleHeld2"); visit.much[0] = 1; on(0.1); expect(b.line?.says).toBe("whaleHeld1"); on(LIFTS + 0.2, { grip: { thing: PART } }); expect(b.line).toEqual({ says: "whaleTook", what: "Second heart" }); visit.much[2] = 1; on(0.1); expect(b.line?.says).toBe("whaleFree"); visit.seated = true; on(10); expect(b.line?.says).toBe("whaleWaits"); visit.t = 43.9; on(1); expect(b.line?.says).toBe("whaleBeats"); on(3, { beat: 1 }); expect(b.out()).toEqual({ how: "thrown", has: PART }); expect(b.wanted).toBe(null); expect(b.on).toBe(false);
  });
  it("ends the journey of whoever stays too long; in free flight it spits one out; either way nothing comes along", () => {
    for (const free of [false, true]) { const { b, on } = table({ free }); b.swallow(); b.wakes(); expect(b.wanted!.visit.may(LOAD)).toBe(!free); on(LIFTS + 0.2, { grip: { thing: PART } }); expect(b.wanted!.visit.visit.has).toBe(PART); b.wanted!.visit.visit.t = LASTS - 1; on(1.5); expect(b.line?.says).toBe("whaleDeep"); expect(b.out()).toEqual({ how: free ? "spat" : "lost", has: null }); } const { b } = table({ strong: null }); b.swallow(); expect(b.wanted!.visit.may(PART)).toBe(false);
  });
  it("with friends: one belly and one clock; whoever is swallowed later begins it anew; each frees their own, or that of another", () => {
    const prints = footprint("swift"), g = { time: 500, seat: 2, fellows: [] as Fellow[], loud: 0 }, { b, on, w } = table({ group: g }); b.swallow(); b.wakes(); expect(b.wanted!.visit.seat).toBe(2); expect(b.told).toEqual([500, 0, 0, 0, 0, -1, 0]); on(20); const { visit } = b.wanted!.visit; expect(visit.t).toBeCloseTo(20, 1);
    g.fellows = [{ seat: 0, prints, told: [519, 0, 0.5, 0, 0, 7, 0] }]; on(0.1); expect(visit.t).toBeLessThan(1.5); expect(b.wanted!.visit.mates).toEqual([{ seat: 0, prints, much: [0.5, 0, 0], grip: { seat: 2, hold: 1 }, breathed: null, seated: false }]); on(10); g.fellows = [{ seat: 0, prints, told: [519, 526, 1, 1, 1, -1, 1] }]; on(0.1); expect(b.wanted!.visit.mates[0]).toMatchObject({ breathed: 7, seated: true }); g.fellows = []; on(0.1); expect(b.wanted!.visit.mates).toEqual([]); expect(visit.t).toBeGreaterThan(10); void w;
  });
  it("the storm goes at a quarter of its pace while it has somebody, and whoever stays in there is lost as every one is", () => {
    const facts = (more: Partial<Facts>): Facts => ({ ...fresh(), leg: 1, doing: "flies", ahead: 900, points: 400, ...more }), start = setOff(meet(5, 13), ["a", "b"], { x: 0, z: 0, heading: 0 }, [0, -9000], 0), go = (s: Shared, a: Facts, b: Facts, seconds: number): Shared => { for (let t = s.t, i = 0; i < seconds * 10; i++) s = advance(s, new Map([["a", a], ["b", b]]), t += 0.1, () => []); return s; };
    const plain = go(start, facts({}), facts({}), 60), slow = go(start, facts({ eaten: true }), facts({}), 60); expect(slow.pace).toBe(0.25); expect(slow.come / plain.come).toBeCloseTo(0.25, 1); const lost = go(slow, facts({ doing: "lost" }), facts({}), 1); expect(lost.lost).toEqual(["a"]); expect(lost.pace).toBe(1); const home = go(lost, facts({ doing: "lost" }), facts({ doing: "arrived" }), 1); expect(home.stage).toBe("haven"); expect(home.tally.a).toBe(Math.round(400 * 0.75)); expect(home.log.some((e) => e.what === "lost" && e.who === "a")).toBe(true);
  });
});
