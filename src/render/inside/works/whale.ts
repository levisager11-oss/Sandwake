// What works in the belly of the whale: its heart, its breath, the daylight that goes when it dives, the lamp in one's hand; what holds one's aircraft and those of friends, and how each of it gives way; and the two things one may take along. How a visit goes stands in inside/whale/visit.ts: here that is drawn and heard.
import { Matrix4, Quaternion, Vector3, type Material, type Mesh, type PerspectiveCamera } from "three";
import { clamp, mix, smooth, type P3 } from "../../../inside/form";
import { ajar, beatAt, dayAt, HEART, lampAt, opens, push } from "../../../inside/whale/clock";
import { THINGS } from "../../../inside/whale/finds";
import { anchorForm, chestForm, crustForm, partForm, RING, ropeForm, sparForm } from "../../../inside/whale/holds";
import { berthOf } from "../../../inside/whale/house";
import { BLOW_AT, floorAt, POOL, SHAFT } from "../../../inside/whale/shape";
import { besideIt, breathing, gripFrom, HOLDS, holdAt, LOAD, lonely, PART, roundOf, stepVisit, type Grip, type Thing } from "../../../inside/whale/visit";
import type { Berth } from "../../../inside/house";
import { createLantern } from "../lantern";
import { lanternUniforms } from "../lantern.glsl";
import type { Moving } from "../part";
import { showTrickles } from "../trickle";
import { createAir } from "../whale/air";
import { belly, bellyUniforms } from "../whale.glsl";
import type { Raises } from "../works";

/** What moves in there, and one's aircraft, are darker than any wall that glows: they get so much more of the light. */
const SEEN = 1.6;
/** How bright one sees in there when it has dived. */
const DARK = 5.8;
/** So long a spar falls, a crust crumbles and a rope drops (s). */
const FALLS = 0.75;
/** The word on the ring for each of the holds. */
const WORDS = { spar: "pullIt", salt: "digOut", rope: "undoIt" } as const;
/** One aircraft and what holds it: how far each of the holds has got, as it is seen, and since when it is gone (s). */
interface Wedged { spar: Moving; crust: Moving; anchor: Moving; rope: Moving; gone: [number, number, number]; shown: [number, number, number] }

export const whaleWorks: Raises = function* (inside, house) {
  const whale = house.whale ?? lonely(), { visit } = whale, hall = inside.part(0)!, held: Mesh[] = [];
  // (The dust that belongs to that lamp knows of the shaft of daylight in the other place, and stays there.)
  const lantern = yield* createLantern(hall, house, (k) => inside.part(k), (m, order) => { if ((m.material as Material).name === "dust") return; held.push(m); hall.hang(m, order); });
  const air = createAir(hall); yield false; const runs = showTrickles(hall, [[BLOW_AT[0] - 0.05, BLOW_AT[1] - 0.1, BLOW_AT[2] - 0.5], [BLOW_AT[0] + 0.12, BLOW_AT[1] - 0.1, BLOW_AT[2] + 0.45]], [0.74, 0.58, 0.40], [1.6, 3, 0.2], true); yield false;
  const first: Wedged = { spar: hall.moving(sparForm()), crust: null!, anchor: null!, rope: null!, gone: [0, 0, 0], shown: [0, 0, 0] }; yield false; first.crust = hall.moving(crustForm()); yield false; first.anchor = hall.moving(anchorForm()); yield false; first.rope = hall.moving(ropeForm()); yield false; const things: Record<Thing, Moving> = { part: hall.moving(partForm()), load: null! }; yield false; things.load = hall.moving(chestForm()); yield false;
  const wedged = new Map<number, Wedged>([[whale.seat, first]]), M = new Matrix4(), Q = new Quaternion(), R = new Quaternion(), A = new Vector3(), B = new Vector3(), D = new Vector3(), Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1), ONE = new Vector3(1, 1, 1), S = new Vector3(), away = new Vector3(0, -40, 0), eye0 = new Vector3();
  const eyes = hall.room.eyes as [number, number], bright = eyes[0], still = { x: 0, z: -1 }; let blown = 0, last = 0, wind = 0, beats = -1, creaks = 3, sings = 14, shakes = 0, crumbs = 0, took = 0, seen: Thing | null = null; const own = hall.probe;
  hall.probe = (x, y, z, out, here) => {
    own(x, y, z, out, here); { const l = 0.46 * out[0] + 0.44 * out[1] + 0.10 * out[2]; out[0] += (1.24 * l - out[0]) * 0.42; out[1] += (0.92 * l - out[1]) * 0.42; out[2] += (0.70 * l - out[2]) * 0.42; for (const q of [0, 1, 2]) out[q] *= SEEN; }
    // The shaft of daylight: straight from the hole for whoever stands in it, and thrown back from the sand for all who are near.
    const { uBelly: { value: { z: open } }, uOut: { value: o } } = bellyUniforms; if (open > 0.004) {
      const dx = x - BLOW_AT[0], dy = y - BLOW_AT[1], dz = z - BLOW_AT[2], t = -(dx * SHAFT[0] + dy * SHAFT[1] + dz * SHAFT[2]), off = Math.hypot(dx + SHAFT[0] * t, dy + SHAFT[1] * t, dz + SHAFT[2] * t), straight = 0.9 * Math.sqrt(open) * smooth(2.4, 0.5, off / (0.4 + open)), bx = POOL[0] - x, by = POOL[1] + 0.55 - y, bz = POOL[2] - z, r = bx * bx + by * by + bz * bz, l = Math.sqrt(r) || 1e-3, back = 0.75 * open / (1.6 + 0.55 * r), top = 1.1 * open / (3 + dx * dx + dy * dy + dz * dz);
      const was = (out[0] + out[1] + out[2]) / 3, more = straight + back + top, k = more / (was + more + 1e-6); out[0] += o.x * (straight + top + back); out[1] += o.y * (straight + top + 0.80 * back); out[2] += o.z * (straight + top + 0.56 * back); const u = straight + top || 1e-6; for (const [q, a, b] of [[3, SHAFT[0], bx / l], [4, SHAFT[1], by / l], [5, SHAFT[2], bz / l]] as const) out[q] += (0.72 * (a * u + b * back) / more - out[q]) * k;
    }
    lantern.shine(x, y, z, out);
  };
  const others = (): { seat: number; berth: Berth; much: readonly number[] }[] => whale.mates.map((m) => ({ seat: m.seat, berth: berthOf(m), much: m.much }));
  /** How far somebody has got with something. */
  const muchOf = (g: Grip): number => "thing" in g ? visit.lifts : g.seat === whale.seat ? visit.much[g.hold] : whale.mates.find((m) => m.seat === g.seat)?.much[g.hold] ?? 0;
  const at3 = (v: Vector3): P3 => [v.x, v.y, v.z], hide = (m: Moving): void => { if (m.mesh.visible) m.mesh.visible = false; }, show = (m: Moving): void => { m.mesh.visible = true; };
  /** Everything that holds one aircraft, where it is now. `much`: how far each of it has been done away with; `pulled`: which of it somebody has in hand. */
  function wedge(w: Wedged, seat: number, b: Berth, much: readonly number[], pulled: number, t: number, dt: number): void {
    if (!b.long) { for (const m of [w.spar, w.crust, w.anchor, w.rope]) hide(m); return; }
    for (const k of [0, 1, 2]) { w.shown[k] += (much[k] - w.shown[k]) * (1 - Math.exp(-9 * dt)); w.gone[k] = much[k] >= 1 ? Math.min(FALLS + 1, w.gone[k] + dt) : 0; }
    const ends = whale.ends, jerk = (k: number): number => pulled === k ? Math.sin(t * 17) * 0.5 + Math.sin(t * 29 + 1) * 0.5 : 0;
    { // The spar: from the sand outside up against its shoulder. Free, it tips over to the side and comes to rest on the floor.
      const [x, , z] = holdAt(b, 0), f = besideIt(b, roundOf(b, 0), 0), foot = A.set(x, floorAt(x, z), z); if (!ends?.(seat, "shoulder", B, b.hand)) B.set(b.x, foot.y + 2.2, b.z); D.set(B.x + f.nx * 0.22 - foot.x, B.y + 0.10 - foot.y, B.z + f.nz * 0.22 - foot.z).normalize(); Q.setFromUnitVectors(Y, D);
      // (It falls along the aircraft, never onto it and never against a wall.)
      const fall = clamp(w.gone[0] / FALLS, 0, 1), down = fall * fall, bump = fall >= 1 ? 0.06 * Math.exp(-6 * (w.gone[0] - FALLS)) * Math.abs(Math.sin((w.gone[0] - FALLS) * 13)) : 0, side = Math.sign(-f.nz || 1); S.set(-f.nz * side, 0, f.nx * side); if (S.z * Math.sign(-b.z || 1) < 0) S.negate(); S.y = 0.035; S.normalize(); R.setFromUnitVectors(Y, S); Q.slerp(R, Math.max(0, down - bump)); D.set(0, 0, 1).applyQuaternion(Q); const lean = 0.05 * w.shown[0] + 0.012 * jerk(0); R.setFromAxisAngle(S.set(f.nz, 0, -f.nx), -lean * (1 - down)); Q.premultiply(R);
      w.spar.put(M.compose(foot, Q, ONE), [foot.x + f.nx * 0.3, foot.y + 1.0, foot.z + f.nz * 0.3]); show(w.spar); }
    { // The crust: it crumbles away under one's hands.
      const h = holdAt(b, 1); if (!ends?.(seat, "foot", B, b.hand)) B.set(h[0], 0, h[2]); const x = mix(B.x, h[0], 0.22), z = mix(B.z, h[2], 0.22), k = w.shown[1], low = mix(1, 0.10, k ** 1.4); w.crust.put(M.compose(A.set(x, floorAt(x, z) - 0.02 - 0.05 * k, z), Q.setFromAxisAngle(Y, b.yaw * 1.7 + 0.02 * jerk(1)), S.set(1 + 0.12 * k, low, 1 + 0.12 * k)), [x, 0.6, z]); show(w.crust); }
    { // The anchor, and from its ring the rope round the tail. Free, its far end falls down.
      const [x, y, z] = holdAt(b, 2), g = floorAt(x, z), out = besideIt(b, roundOf(b, 2), 0), yaw = Math.atan2(out.nx, out.nz); void y; w.anchor.put(M.compose(A.set(x, g, z), Q.setFromAxisAngle(Y, yaw), ONE), [x, g + 0.5, z]); show(w.anchor);
      if (!ends?.(seat, "tail", B)) B.set(b.x, 1.2, b.z); const drop = clamp(w.gone[2] / (FALLS * 0.7), 0, 1), low = drop * drop; A.y = g + RING - 0.05; D.copy(B).sub(A); const long = Math.hypot(D.x, D.z), ex = A.x + D.x / long * Math.min(long, 1.35), ez = A.z + D.z / long * Math.min(long, 1.35); B.set(mix(B.x, ex, low), mix(B.y, floorAt(ex, ez) + 0.02, low) + 0.010 * jerk(2), mix(B.z, ez, low)); D.copy(B).sub(A); const l = D.length(); Q.setFromUnitVectors(Z, D.divideScalar(l)); w.rope.put(M.compose(A, Q, S.set(1, 1, l)), [(A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2]); show(w.rope); }
  }
  /** What one can take: it lies there; once it is taken it comes up to one's eyes and is gone. (The part is still warm: it hums, and trembles a little.) */
  function lay(thing: Thing, t: number): void {
    const m = things[thing]; if (!whale.may(thing) || visit.has === thing && took > 0.55) { hide(m); return; }
    const [x, y, z] = THINGS[thing].at, k = visit.has === thing ? smooth(0, 0.55, took) : 0, up = whale.grip && "thing" in whale.grip && whale.grip.thing === thing ? visit.lifts : 0; A.set(x, y - (thing === LOAD ? 0.375 : 0), z); A.y += 0.05 * up; if (k > 0) A.lerp(B.copy(eye0).addScaledVector(Y, -0.45), k); Q.setFromAxisAngle(Y, thing === LOAD ? 1.32 : 0.55); R.setFromAxisAngle(Z, (thing === LOAD ? 0.13 : -0.34) + 0.03 * up * Math.sin(t * 13)); Q.multiply(R); m.put(M.compose(A, Q, S.setScalar((1 - 0.6 * k) * (1 + (thing === PART ? 0.004 * Math.sin(t * 31) : 0)))), [A.x, A.y + 0.2, A.z]); show(m);
  }
  for (const m of [things.part, things.load]) m.put(M.compose(away, Q.identity(), ONE), [0, 1, 0]);
  return {
    get says() { const g = whale.grip; return !g ? "pullIt" : "thing" in g ? "takeIt" : WORDS[HOLDS[g.hold]]; }, get much() { return whale.grip ? muchOf(whale.grip) : 0; }, get runs() { return wind; },
    step(on, dt, hears) {
      const me = whale.me; whale.grip = me && !visit.seated ? gripFrom(me, visit, whale.seat, house.berth!, others(), whale.may) : null; const grip = on ? whale.grip : null, helped: [number, number, number] = [0, 0, 0], ring = (k: number): P3 => holdAt(house.berth!, k); let theirs: number | null = null;
      for (const m of whale.mates) { if (m.grip && "hold" in m.grip && m.grip.seat === whale.seat) helped[m.grip.hold]++; if (m.breathed !== null) theirs = Math.max(theirs ?? 0, m.breathed); }
      const news = stepVisit(visit, whale.time(dt), dt, { grip, seat: whale.seat, helped, beat: visit.seated ? whale.beat() : 0, loud: whale.loud(), theirs, may: whale.may });
      for (const n of news) if (n.what === "freed") { const [x, y, z] = ring(n.hold); hears(n.hold === 0 ? "snap" : n.hold === 1 ? "crunch" : "creak", x, y, z, 1); if (n.hold === 0) shakes = FALLS; } else if (n.what === "took") hears(n.thing === PART ? "clank" : "wood", ...THINGS[n.thing].at, 0.6); else if (n.what === "breathes") hears("blow", ...BLOW_AT, 1);
      // What one hears of one's own hands.
      if (shakes > 0 && (shakes -= dt) <= 0) { const [x, y, z] = ring(0); hears("wood", x, y, z, 1); hears("dust", x, y, z, 0.5); } if (grip && (crumbs -= dt) <= 0) { const k = "hold" in grip ? grip.hold : -1, p: P3 = "hold" in grip ? holdAt(grip.seat === whale.seat ? house.berth! : others().find((o) => o.seat === grip.seat)?.berth ?? house.berth!, grip.hold) : THINGS[grip.thing].at; crumbs = 0.42 + 0.3 * Math.random(); hears(k === 1 ? "crunch" : k < 0 ? "dust" : "creak", ...p, k === 1 ? 0.4 : 0.35); }
      // Its heart, its ribs, and others of its kind, far off. (Of its own time, so that everybody hears them together.)
      const { n: which } = beatAt(visit.t); if (which !== beats) { if (beats >= 0 || which === 0) hears("heart", 0, 2.4, HEART, 1); beats = which; } if ((creaks -= dt) <= 0) { creaks = 4 + 8 * Math.random(); const z = (Math.random() - 0.5) * 30; hears("creak", Math.random() < 0.5 ? -6.5 : 6.5, 4, z, 0.5 + 0.4 * Math.random()); } if ((sings -= dt) <= 0) { sings = 24 + 18 * Math.random(); hears("song", (Math.random() - 0.5) * 30, 9, (Math.random() - 0.5) * 60, 1); }
      if (visit.has) took += dt;
    },
    show(t, _over, eye?: PerspectiveCamera) {
      const dt = clamp(t - last, 0, 0.1); last = t; const now = visit.t, { breath, since: s } = beatAt(now), { uBeat, uBelly, uOut } = bellyUniforms, b = breathing(visit), open = Math.max(ajar(now), opens(b)), thrown = clamp(visit.beats, 0, 1.3) / 1.3, day = dayAt(now, open); wind = b < 0 ? 0 : smooth(0.4, 2.0, b) * smooth(6.6, 5.2, b);
      uBeat.value.x = breath; uBeat.value.y = s; belly.day = day * (1 + 0.13 * push(s) + 0.05 * breath); /* (Eyes get used to the dark.) */ eyes[0] = mix(DARK, bright, Math.min(1, day * 1.6)); blown += wind * (1 + 2.2 * thrown) * dt; uBelly.value.set(belly.day, now * 0.42, Math.min(1, open), wind); uOut.value.set(mix(1.0, 0.10, belly.night), mix(0.92, 0.13, belly.night), mix(0.76, 0.19, belly.night)).multiplyScalar(1 + 1.6 * thrown * thrown);
      air.show(blown, eye?.fov ?? 70); runs.show(clamp(0.30 + 0.5 * wind + 0.2 * belly.day, 0, 1));
      const grips = (seat: number): number => { const g = whale.grip; if (g && "hold" in g && g.seat === seat && visit.much[g.hold] > 0 && muchOf(g) > 0 && muchOf(g) < 1) return g.hold; for (const m of whale.mates) if (m.grip && "hold" in m.grip && m.grip.seat === seat) return m.grip.hold; return -1; };
      wedge(first, whale.seat, house.berth!, visit.much, grips(whale.seat), t, dt);
      // (For friends the same pieces once more: made the first time one is there.)
      for (const m of whale.mates) { let w = wedged.get(m.seat); if (!w) wedged.set(m.seat, w = { spar: first.spar.twin(), crust: first.crust.twin(), anchor: first.anchor.twin(), rope: first.rope.twin(), gone: [0, 0, 0], shown: [...m.much] as [number, number, number] }); wedge(w, m.seat, berthOf(m), m.much, grips(m.seat), t, dt); } for (const [seat, w] of wedged) if (seat !== whale.seat && !whale.mates.some((m) => m.seat === seat)) for (const q of [w.spar, w.crust, w.anchor, w.rope]) hide(q);
      if (eye) eye0.setFromMatrixPosition(eye.matrixWorld); if (visit.has !== seen) { seen = visit.has; took = 0; } lay(PART, t); lay(LOAD, t);
      if (eye) {
        lantern.show(t, eye, lampAt(now), still, 0.35 * wind); // Whoever sits in it has hung the lamp on its bow.
        const k = smooth(0, 1, visit.in), L = lanternUniforms.uLantern.value, o = house.berth!; for (const m of held) m.visible = k < 0.04; if (k > 0 && o.long) { const p = besideIt(o, 0.5, 0.35); L.x = mix(L.x, p.x, k); L.y = mix(L.y, 1.9, k); L.z = mix(L.z, p.z, k); }
      }
    },
  };
};
