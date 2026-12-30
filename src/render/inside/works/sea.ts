// What moves at the last sea: the water and all that shines in it, the lights of the ceiling, the boat with its two oars and its lamp, drops; and, for whoever lies still far out, something very large that goes by below. None of it does anything: there is
// nothing to do here. The shaft (part 0) is there when it begins; the cave comes while one is still on the stair, and only then the rest is made, a little with each picture.
import { BufferAttribute, BufferGeometry, Color, CustomBlending, GLSL3, InstancedBufferAttribute, InstancedBufferGeometry, Matrix4, Mesh, OneFactor, OneMinusSrcAlphaFactor, Points, RawShaderMaterial, Vector3, Vector4, type IUniform, type PerspectiveCamera } from "three";
import { boat, edgeOf, MINE, oar } from "../../../inside/sea/boats";
import { BERTH, BERTHS } from "../../../inside/sea/cave";
import { bladeAt, DRAUGHT, DRIVE, landing, moor, newFerry, oarAt, pushOff, reaches, row, type Ferry } from "../../../inside/sea/ferry";
import { clear, LAMP, sayBoat, type Fleet } from "../../../inside/sea/others";
import { depthAt, LAKE, LIGHT, rockAt, SHAFT, shoreAt } from "../../../inside/sea/plan";
import { finish, kit } from "../../../inside/iron/kit";
import { mix, smooth, type P3, type Surface } from "../../../inside/form";
import { noise, rand2 } from "../../../world/noise";
import type { Moving, Shown } from "../part";
import { FLAME_FRAGMENT, FLAME_VERTEX } from "../room.glsl";
import { COLUMN_FRAGMENT, COLUMN_VERTEX, DEEP_FRAGMENT, DEEP_VERTEX, FRIENDS, GLOW_FRAGMENT, GLOW_VERTEX, LAMPS, WATER_FRAGMENT, WATER_VERTEX, WORM_FRAGMENT, WORM_VERTEX } from "../sea/water.glsl";
import type { Hears, Raises, Rides, Works } from "../works";

/** So many places at once at which the water shines; how many lights the ceiling has. */
const SPOTS = 96, WORMS = 4200;
/** Where one's eyes are in the boat, in its own space. */
const EYES: P3 = [0, 1.20, 0.80];
const made = (f: (k: ReturnType<typeof kit>) => void): Surface[] => { const k = kit(); f(k); finish(k.surfaces); return k.surfaces; };

export const seaWorks: Raises = function* (inside, house) {
  const shaft = inside.part(0)!, corners = new BufferAttribute(new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), 2), glows = { transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneFactor } as const;
  const quad = (): BufferGeometry => { const g = new BufferGeometry(); g.setAttribute("aCorner", corners); g.setIndex([0, 1, 2, 0, 2, 3]); return g; }, column = (at: Shown, x: number, y: number, z: number, r: number, to: number, much: number): void => { const m = new Mesh(quad(), new RawShaderMaterial({ name: "column", glslVersion: GLSL3, uniforms: { ...at.uniforms, uFrom: { value: new Vector4(x, y, z, r) }, uTo: { value: to }, uMuch: { value: much } }, vertexShader: COLUMN_VERTEX, fragmentShader: COLUMN_FRAGMENT, side: 2, ...glows })); at.hang(m, 3); };
  column(shaft, 0, SHAFT.top + SHAFT.vault + 3.2, 0, SHAFT.eye, 0.02, 0.035); yield false;
  const f = newFerry(BERTH.x, BERTH.z, BERTH.turn), m = new Matrix4(), n = new Matrix4(), q = new Matrix4(), v = new Vector3(), eye = new Vector3(0, 1.6, 0);
  const boatAt: IUniform<Vector4> = { value: new Vector4(f.x, f.z, 0, 0) }, hull: IUniform<Vector4> = { value: new Vector4(f.x, f.z, f.yaw, 1) }, worms: IUniform<number> = { value: 1 }, giant: IUniform<Vector4> = { value: new Vector4(0, 0, 0, 0) }, flames = Array.from({ length: LAMPS }, () => new Vector4(0, -50, 0, 0)), hulls = Array.from({ length: FRIENDS }, () => new Vector4());
  let cave: Shown | null = null, making: Generator<undefined, void> | null = null, done = false, now = 0, lamp = 1, seen = -1, deepSince = -1, deepWait = 0, last = { x: f.x, z: f.z }, blades = 0, drops = 2, waded = { x: 0, z: 0 }, turns = 0, spot = 0, hears: Hears | null = null, stirred = 0;
  const spots = new Float32Array(SPOTS * 4), how = new Float32Array(SPOTS * 4); let aSpot: InstancedBufferAttribute | null = null, aHow: InstancedBufferAttribute | null = null;
  /** The water shines at a place: how large, how much; drawn out by `long` along `turn` (0: a drop, that makes rings). */
  const shines = (x: number, z: number, r: number, much: number, long = 0, turn = 0): void => { if (!aSpot || !aHow || depthAt(x, z) < 0.02) return; spots.set([x, z, r, now], spot * 4); how.set([much, long, turn, 0], spot * 4); spot = (spot + 1) % SPOTS; aSpot.needsUpdate = aHow.needsUpdate = true; };
  type Parts = { hull: Moving; oars: Moving[] }; let parts: Parts | null = null, seat = 0, fleet: Fleet | null = null; const theirs: (Parts & { lamp: IUniform<Vector4> })[] = [];

  function* make(at: Shown): Generator<undefined, void> {
    const own = { ...at.uniforms, uBoat: boatAt, uHull: hull, uWorms: worms, uGiant: giant, uLamps: { value: flames }, uHulls: { value: hulls } };
    at.room.lamps.slice(0, LAMPS - 1 - FRIENDS).forEach((l, i) => flames[i + 1].set(l.at[0], l.at[1], l.at[2], l.light[0] * 0.5)); column(at, LIGHT.x, at.room.openings[0].kind === "hole" ? at.room.openings[0].at[1] + 0.4 : LAKE.high, LIGHT.z, LIGHT.r, LAKE.water, 0.042); yield;
    // The water: a net near the shore, where it is told how deep it is, and one large piece for all the rest.
    { const P: number[] = [], I: number[] = [], NX = 60, x0 = -62, x1 = 62, Z = [...Array.from({ length: 27 }, (_, i) => mix(-37, -64, i / 26)), -262]; for (const [j, z] of Z.entries()) { for (let i = 0; i <= NX; i++) { const x = mix(x0, x1, i / NX) * (z < -100 ? 1.7 : 1); P.push(x, z < -63.5 ? 20 : depthAt(x, z), z); if (i < NX && j < Z.length - 1) { const o = j * (NX + 1) + i; I.push(o, o + 1, o + NX + 2, o, o + NX + 2, o + NX + 1); } } if (j % 4 === 3) yield; }
      const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array(P), 3)); g.setIndex(I); at.hang(new Mesh(g, new RawShaderMaterial({ name: "last sea", glslVersion: GLSL3, uniforms: own, vertexShader: WATER_VERTEX, fragmentShader: WATER_FRAGMENT, side: 2, transparent: true, depthWrite: true, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor })), 1); } yield;
    // The lights of the ceiling: in clouds and lines, as they sit where it is damp; few of them where the lamps are.
    { const P: number[] = [], D: number[] = []; let k = 0; for (let i = 0; P.length < WORMS * 3 && i < WORMS * 9; i++) { const a = rand2(i, 1, 931) * Math.PI * 2, d = Math.sqrt(rand2(i, 2, 931)) * 0.985, up = Math.acos(d ** (1 / 0.62)) * 2 / Math.PI, p = rockAt(a, up); if (++k % 60 === 0) yield; if (p[1] < 5.5) continue; const x = p[0], z = p[2], wet = smooth(-0.10, 0.75, noise(x * 0.055, z * 0.055, 932)) * 0.75 + smooth(0.45, 0.85, 1 - Math.abs(noise(x * 0.09 + 7, z * 0.09, 933)) * 2.2) * 0.45, lit = smooth(shoreAt(x) + 8, shoreAt(x) - 26, z) * (1 - 0.9 * smooth(9, 3.5, Math.hypot(x - LIGHT.x, z - LIGHT.z))); if (rand2(i, 3, 931) > (0.07 + wet) * (0.06 + 0.94 * lit)) continue; const s = Math.hypot(x - LAKE.x, z - LAKE.z) || 1; P.push(x - (x - LAKE.x) / s * 0.3, p[1] - 0.30, z - (z - LAKE.z) / s * 0.3); const r = rand2(i, 4, 931); D.push(0.22 + 0.55 * r * r + (r > 0.965 ? 0.9 : 0), rand2(i, 5, 931)); }
      const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array(P), 3)); g.setAttribute("aDice", new BufferAttribute(new Float32Array(D), 2)); const size = new Vector4(), high: IUniform<number> = { value: 800 };
      for (const mirror of [0, 1]) { const w = new Points(g, new RawShaderMaterial({ name: "worms", glslVersion: GLSL3, uniforms: { ...own, uMirror: { value: mirror }, uHigh: high }, vertexShader: WORM_VERTEX, fragmentShader: WORM_FRAGMENT, ...glows })); w.onBeforeRender = (r, _s, c) => { r.getCurrentViewport(size); high.value = size.w * (c as PerspectiveCamera).projectionMatrix.elements[5] * 0.5; }; at.hang(w as unknown as Mesh, 1.2 + 0.1 * mirror); } } yield;
    { const g = new InstancedBufferGeometry(); g.setAttribute("aCorner", corners); g.setIndex([0, 1, 2, 0, 2, 3]); aSpot = new InstancedBufferAttribute(spots, 4); aHow = new InstancedBufferAttribute(how, 4); aSpot.usage = aHow.usage = 35048; g.setAttribute("aSpot", aSpot); g.setAttribute("aHow", aHow); g.instanceCount = SPOTS; at.hang(new Mesh(g, new RawShaderMaterial({ name: "glow", glslVersion: GLSL3, uniforms: own, vertexShader: GLOW_VERTEX, fragmentShader: GLOW_FRAGMENT, side: 2, ...glows })), 1.5); }
    { const w = new Mesh(quad(), new RawShaderMaterial({ name: "deep one", glslVersion: GLSL3, uniforms: own, vertexShader: DEEP_VERTEX, fragmentShader: DEEP_FRAGMENT, side: 2, ...glows })); at.hang(w, 1.4); } yield;
    const id = (p: P3): P3 => p, body = at.moving(made((k) => { boat(k, "mine", MINE, id); k.bars("lamp arm", { skin: 3, size: 0.6, tint: [0.12, 0.10, 0.09], shine: 0.3, rough: 0.6 }, [{ at: [[0, LAMP[1] - 0.14, -MINE.long / 2 - 0.02], [0, LAMP[1] + 0.13, -MINE.long / 2 + 0.05], [0, LAMP[1] + 0.20, LAMP[2] - 0.03], [0, LAMP[1] + 0.17, LAMP[2]]], r: 0.011 }], 6); k.turned("lamp pot", { skin: 1, size: 0.4, tint: [0.14, 0.09, 0.05], shine: 0.7, rough: 0.25 }, 0, LAMP[1] - 0.17, LAMP[2], [[0.012, 0], [0.055, 0.030], [0.104, 0.085], [0.098, 0.122], [0.074, 0.146], [0.086, 0.157]], { round: 16, fine: 1 }); })); yield;
    const blade = [0, 1].map((side) => at.moving(made((k) => oar(k, "oar " + side, id)))); yield;
    { const g = new InstancedBufferGeometry(); g.setAttribute("aCorner", corners); g.setIndex([0, 1, 2, 0, 2, 3]); const a = new InstancedBufferAttribute(new Float32Array([0, -50, 0, 0.37, 0, -50, 0, 0.61, 0, -50, 0, 0.13, 0, -50, 0, 0.83]), 4); a.usage = 35048; g.setAttribute("aAt", a); g.instanceCount = 1; const flame = new Mesh(g, new RawShaderMaterial({ name: "flames", glslVersion: GLSL3, uniforms: at.uniforms, vertexShader: "precision highp float; uniform mat4 viewMatrix, projectionMatrix, uRoom;\n" + FLAME_VERTEX, fragmentShader: FLAME_FRAGMENT, ...glows })); at.hang(flame, 2); glowing = a; glowingOn = g; }
    parts = { hull: body, oars: blade };
  }
  let glowing: InstancedBufferAttribute | null = null, glowingOn: InstancedBufferGeometry | null = null; const light = new Color(1, 1, 1); void light;

  let trail = 0; const strikes = (b: Ferry, what: "in" | "out", side: 0 | 1, hard: number, tell: Hears): void => { const [x, z] = bladeAt(b, side); if (what === "in") { shines(x, z, 0.70, 0.70 * hard, 0.5, b.yaw); tell("oar", x, LAKE.water, z, hard); } else shines(x, z, 0.8, 0.45 * hard); };
  const rides: Rides = {
    get on() { return f.on; }, get in() { return f.aboard; }, get yaw() { return f.yaw; }, get speed() { return f.speed; }, get been() { return f.been; }, get x() { return f.x; }, get z() { return f.z; },
    reaches: (x, y, z) => done && y < 2 && reaches(f, x, z), board() { pushOff(f); hears?.("shove", f.x, LAKE.water, f.z, 1); },
    lands: () => f.on && f.aboard > 0.9 && Math.abs(f.speed) < 0.9 ? landing(f) : null, leave() { f.on = false; }, home() { moor(f, seat); last = { x: f.x, z: f.z }; deepSince = -1; deepWait = 0; lamp = 1; },
    get told() { return sayBoat(f); },
    among(mine, all, here, dt, tell) {
      // (As long as nobody has touched it, it lies where one's own seat says.)
      if (mine !== seat) { const was = BERTHS[seat] ?? BERTHS[0]; seat = mine; if (!f.on && Math.hypot(f.x - was.x, f.z - was.z) < 0.6) rides.home(); } fleet = all; all.step(here, dt, (b, what, side, hard) => strikes(b, what, side, hard, tell));
      trail -= dt; const now_ = trail < 0; if (now_) trail = 0.16; for (const b of all.boats) if (b?.on && now_) for (const side of [0, 1] as const) { const hard = Math.abs(b.oars[side]); if (hard < 0.15) continue; const [x, z] = bladeAt(b, side); if (b.stroke < DRIVE) shines(x, z, 0.55, 0.60 * hard, 0.4, b.yaw); } clear(f, all.boats, dt);
    },
    row(push, dt, tell) {
      hears = tell; row(f, push, dt, (what, side, hard) => strikes(f, what, side, hard, tell));
      // While a blade is in the water it leaves a trail; out of it, it drips.
      if ((blades -= dt) < 0) { blades = f.stroke < DRIVE ? 0.10 : 0.21; for (const side of [0, 1] as const) { const hard = Math.abs(f.oars[side]); if (hard < 0.15) continue; const [x, z] = bladeAt(f, side); if (f.stroke < DRIVE) shines(x, z, 0.55, 0.60 * hard, 0.4, f.yaw); else if (f.stroke < 0.80) shines(x + 0.2 * Math.sin(now * 31), z + 0.2 * Math.cos(now * 37), 0.34, 0.45 * hard); } }
      const gone = Math.hypot(f.x - last.x, f.z - last.z); if (gone > 0.62) { last = { x: f.x, z: f.z }; const s = Math.sin(f.yaw), c = Math.cos(f.yaw), much = Math.min(1, Math.abs(f.speed) / 1.7); turns++; shines(f.x - s * 2.5, f.z + c * 2.5, 0.85, 0.42 * much, 0.9, f.yaw); const e = turns % 2 ? 1 : -1; shines(f.x + s * 1.7 + c * e * 0.75, f.z - c * 1.7 + s * e * 0.75, 0.5, 0.34 * much, 1.4, f.yaw + e * 0.25); }
    },
    wades(x, z) { const d = depthAt(x, z); if (d < 0.015 || Math.hypot(x - waded.x, z - waded.z) < 0.55) return; waded = { x, z }; shines(x, z, 0.75, 0.6); shines(x, z, 0.45, 0.6, 0.2, now); hears?.("step", x, LAKE.water, z, Math.min(1, d * 4)); },
    eyes(out) { m.makeRotationY(-f.yaw).setPosition(f.x, LAKE.water - DRAUGHT + f.lift, f.z); n.makeRotationX(f.pitch * 0.5); out.set(...EYES).applyMatrix4(n).applyMatrix4(m); return -f.roll * 0.45; },
  };
  const works: Works = {
    says: "turnIt", much: 0, get runs() { return Math.min(1, Math.abs(f.speed) / 1.6); }, rides,
    step(_held, dt, tell) {
      hears = tell; if (!f.on) row(f, { x: 0, y: 0 }, dt, () => {});
      // Drops from the ceiling, here and there, wherever one is.
      if (done && (drops -= dt) < 0) { drops = 0.7 + 2.1 * Math.random(); const a = Math.random() * 6.28, r = 3 + 22 * Math.random(), x = eye.x + Math.sin(a) * r, z = eye.z + Math.cos(a) * r; if (depthAt(x, z) > 0.25 && z > -250) { shines(x, z, 1.25, 0.62); tell("drop", x, LAKE.water, z, 0.35 + 0.65 * Math.random()); } }
      // Whoever has been lying still for a while far out: the lamp burns low, the lights over them grow brighter; and then it comes.
      const rests = f.on && f.still > 5 ? smooth(5, 11, f.still) : 0; lamp += ((1 - 0.90 * rests) - lamp) * (1 - Math.exp(-1.2 * dt)); worms.value = 1 + 1.1 * (1 - lamp); deepWait -= dt;
      if (deepSince < 0 && f.been && f.on && f.still > 12 && deepWait < 0 && LAKE.water - 0 > -9) { deepSince = 0; giant.value.z = f.yaw + 0.55 * (Math.random() < 0.5 ? 1 : -1); tell("deep", f.x, -8, f.z, 1); } if (deepSince >= 0) { deepSince += dt; if (deepSince > 34) { deepSince = -1; deepWait = 110; } }
    },
    show(t, _over, at) {
      /* (The same clock the cave is drawn with, see `update` in part.ts. That of the shaft stands still as soon as nobody sees it.) */ now = t % 3600; if (at) eye.copy(at.position); const part = inside.part(1); if (part && !done) { cave = part; making ??= make(part); const until = performance.now() + 2.5; do { if (making.next().done) { done = true; break; } } while (performance.now() < until); } if (!parts || !cave) return;
      lay(f, parts); // (`m` is where one's own boat is, from here on.)
      v.set(...LAMP).applyMatrix4(m); glowing!.setXYZW(0, v.x, v.y + 0.02, v.z, 0.37); glowing!.needsUpdate = true; const flicker = 1 + 0.07 * Math.sin(now * 9.1) * Math.sin(now * 5.3), burns = (0.10 + 0.90 * lamp) * flicker; (cave.uniforms.uLantern.value as Vector4).set(v.x, v.y, v.z, 0.85 * burns); flames[0].set(v.x, v.y, v.z, 0.9 * burns); if (fleet) showTheirs(parts);
      stirred += (Math.min(1, Math.abs(f.speed) * 0.7 + Math.max(...f.oars.map(Math.abs)) * 0.5) - stirred) * 0.04; boatAt.value.set(f.x, f.z, f.speed, stirred); hull.value.set(f.x, f.z, f.yaw, 1);
      if (deepSince >= 0) { const g = giant.value, k = deepSince / 34, s = Math.sin(g.z), c = Math.cos(g.z), way = mix(-46, 46, k), aside = 2.4; if (seen < 0) { seen = 1; anchor.set(f.x, f.z, 0); } g.x = anchor.x + s * way + c * aside; g.y = anchor.y - c * way + s * aside; g.w = 1.0 * smooth(0, 0.16, k) * smooth(1, 0.84, k); } else { giant.value.w = 0; seen = -1; }
    },
  };
  function lay(b: Ferry, p: Parts): void {
    m.makeRotationY(-b.yaw).setPosition(b.x, LAKE.water - DRAUGHT + b.lift, b.z); n.makeRotationX(b.pitch).multiply(q.makeRotationZ(b.roll)); m.multiply(n); p.hull.put(m, [b.x, 0.7, b.z]); const w = MINE.wide / 2, e = edgeOf(MINE, 0.52) + 0.03;
    for (const side of [0, 1] as const) { const { swing, blade, turned } = oarAt(b, side), tilt = Math.asin(Math.max(-0.9, Math.min(0.9, (blade - (e - DRAUGHT)) / 1.75))); n.makeRotationY(side ? swing : Math.PI - swing).multiply(q.makeRotationZ(tilt)).multiply(q.makeRotationX(turned)); n.setPosition(side ? w : -w, e, -0.10); p.oars[side]?.put(o.multiplyMatrices(m, n), [b.x, 0.8, b.z]); }
  }
  /** The boats of friends: the same as one's own, each with its lamp. The first time somebody comes one more is hung up, a part with each picture; what it is made of is there already. */
  function showTheirs(own: Parts): void {
    let k = 0; for (const b of fleet?.boats ?? []) { if (!b || k >= FRIENDS) continue; if (!theirs[k]) { const lamp: IUniform<Vector4> = { value: new Vector4(0, -50, 0, 0) }; theirs.push({ hull: own.hull.twin({ uLantern: lamp }), oars: [], lamp }); } else if (theirs[k].oars.length < 2) theirs[k].oars.push(own.oars[theirs[k].oars.length].twin({ uLantern: theirs[k].lamp }));
      const p = theirs[k]; lay(b, p); v.set(...LAMP).applyMatrix4(m); const burns = 1 + 0.07 * Math.sin(now * 8.3 + k * 2) * Math.sin(now * 4.9 + k); glowing!.setXYZ(k + 1, v.x, v.y + 0.02, v.z); p.lamp.value.set(v.x, v.y, v.z, 0.85 * burns); flames[LAMPS - FRIENDS + k].set(v.x, v.y, v.z, 0.9 * burns); hulls[k].set(b.x, b.z, b.yaw, 1); k++; }
    (glowingOn!).instanceCount = 1 + k; for (let i = 0; i < FRIENDS; i++) { const there = i < k, p = theirs[i]; if (!there) { hulls[i].w = 0; flames[LAMPS - FRIENDS + i].set(0, -50, 0, 0); } if (p) for (const x of [p.hull, ...p.oars]) x.mesh.visible = there; }
  }
  const anchor = new Vector3(), o = new Matrix4(); void house; return works;
};
