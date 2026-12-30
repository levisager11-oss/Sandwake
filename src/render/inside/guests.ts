// One's own aircraft in a room. It is the very one that flies: it is taken out of the desert, stands in the house where that says so (`House.berth`), folded, its seat empty, and goes back when one leaves.
// Rooms hold no lamps, for their light has been worked out beforehand; but an aircraft is of stuff that only knows lamps and a mirror ball. So the room gets one of each, of the same make as those in the desert (light.ts): then Three.js finds the same shaders fit, and nothing has to be built or finished by the graphics card for it. What
// the lamp and the ball tell comes from the light that is known for every place in the room (probe.glsl.ts), as for the people who live there. The lamp stands where most of it comes from, and makes the shadows; the ball has all the rest.
import { BufferAttribute, BufferGeometry, Mesh, PerspectiveCamera, Vector3, type Material } from "three";
import type { Controls } from "../../core/types";
import type { Berth } from "../../inside/house";
import type { Craft as Model } from "../craft";
import type { Flight } from "../../flight/flight";
import { newPose, poseWings } from "../../flight/wings";
import { put } from "../../formation";
import { sizeOf } from "../../flight/spec";
import { drawBall, farLamp, MIRROR_STEPS, mirrorBall, softShadow } from "../light";
import { fill } from "../passes";
import type { LandscapeStage } from "../stage";
import { BALL, byHand, handUniforms, underUniforms } from "./guests.glsl";
import type { Inside } from "./index";
import { lanternUniforms } from "./lantern.glsl";
import { PROBE } from "./probe.glsl";

/** What one brings along: the aircraft, how it flew, and how much room it takes on the ground (`footprint`). */
export interface Own { body: Model; f: Flight; prints: { long: number; wide: number; back: number } }
/** How it lies there just now. `held`: how fast something still holds it (0 to 1: then it lies aslant); `beat`: how hard its wings beat; `rises`: how high the wind has lifted it (m); `sits`: somebody is in its seat. */
export interface Lies { held: number; beat: number; rises: number; sits: boolean }
/** That of a friend, in a place of its own. */
export interface Theirs extends Own, Lies { seat: number; berth: Berth }
export interface Guests {
  /** It stands in the room from now on. */
  take(own: Own): void;
  /** Once a picture, before that is drawn. */
  frame(t: number, dt: number, how?: Lies): void;
  /** Those of friends who are there as well, before `frame`. */
  among(all: readonly Theirs[]): void;
  /** Where the end of an aircraft, one of its feet and its shoulder are, for whatever is tied to them; `seat`: whose (see `Theirs`), null: one's own. False: it is not there. */
  ends(seat: number | null, what: "tail" | "foot" | "shoulder", out: { x: number; y: number; z: number }, /** -1: on its left. */ hand?: number): boolean;
  /** Its wings have come to rest and the light is right: it may be seen. */
  readonly settled: boolean;
  /** Out again, into the desert. */
  back(): void; dispose(): void;
}
/** Which share of the light that comes from one side the lamp gives. (Not all of it: a glowing wall is no sun, and its shadows are never black.) */
const SHARE = 0.8;
/** How strongly a surface feels where light comes from (PROBE_GLSL). */
const LEANS = 1.7;
/** So much of what comes from below is left under it, for there its own shadow lies; so much its shadows take from the light of the room, and from the lamp in one's hand. */
const BELOW = 0.45, UNDER = 0.82, BESIDE = 0.92;
/** So far off its own lamp stands for light that comes from everywhere; and no nearer than this for the one in one's hand, or it would not see all of the aircraft (m). */
const FAR = 30, NEAR = 5;
/** At so many places along its hull the light is asked for (m ahead of its middle), so high over the floor (m). */
const ALONG = [3.2, 1.1, -1.1, -3.2] as const, UP = 1.7;
/** Its shadow has no edge: so soft it is (m). */
const SOFT = 0.75;
/** So many pictures it gets, unseen, to fold its wings. */
const FOLDS = 14;
/** So far aslant it lies while all that can hold it does (radians); there is no room in there for wings that are wider than this (m). */
const ASLANT = { roll: 0.085, pitch: -0.045 } as const, ROOM = 9;
interface One { own: Own; berth: Berth; rest: Flight; pose: ReturnType<typeof newPose>; hands: Controls; fresh: boolean; /** The materials it wears in here, and those it came with. */ wears: Map<Mesh, { own: Material; near: Material }>; /** All of them have been built. */ built: boolean }
const HERE = { x: 0, z: 0 }, ABOVE = new Vector3(0.02, 1, 0.01).normalize(), STILL: Controls = { x: 0, y: 0, beat: 0, fold: 0 };

/** What the lamp gives of the light at a place (twelve numbers, probe.glsl.ts): `from`: where it stands, `light`: how much it gives, of each colour. The rest of the light is left to the ball: both together are what everybody else in the room gets there. */
export function lampOf(p: ArrayLike<number>, from: Vector3, light: Vector3): void {
  const strong = (o: number): number => 0.3 * p[o] + 0.59 * p[o + 1] + 0.11 * p[o + 2], day = strong(0), lamps = strong(6); from.set(p[3] * day + p[9] * lamps, p[4] * day + p[10] * lamps, p[5] * day + p[11] * lamps); if (from.lengthSq() < 1e-12) from.set(0, 1, 0); from.normalize();
  const a = Math.max(0, p[3] * from.x + p[4] * from.y + p[5] * from.z) * SHARE * LEANS, b = Math.max(0, p[9] * from.x + p[10] * from.y + p[11] * from.z) * SHARE * LEANS; light.set(p[0] * a + p[6] * b, p[1] * a + p[7] * b, p[2] * a + p[8] * b);
}

export function createGuests(stage: LandscapeStage, inside: Inside): Guests {
  const { renderer } = stage, { house, scene } = inside, berth = house.berth!, lamp = farLamp(), ball = mirrorBall(), under = softShadow(renderer), beside = softShadow(renderer), eye = new PerspectiveCamera(), U = underUniforms;
  const told = [0, 1, 2, 3].map(() => new Vector3()), taken = new Vector3(), from = new Vector3(0, 1, 0), pass = fill(BALL, { uProbe: { value: told }, uTaken: { value: taken }, uFrom: { value: from }, uBelow: { value: BELOW }, uFace: { value: 0 }, uSize: { value: 1 }, uRough: { value: 0 } });
  // (It looks at the aircraft from where it stands, be that near or far: with the lamp in one's hand its shadow grows towards the walls. The shaders do not mind.)
  (lamp.shadow as { camera: unknown }).camera = eye; lamp.intensity = 0; scene.add(lamp, lamp.target);
  // (Something that is drawn with that shader, so that it is made ready with all else in the room: nobody ever sees it.)
  const sheet = new BufferGeometry(); sheet.setAttribute("position", new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); const unseen = new Mesh(sheet, pass); unseen.visible = unseen.frustumCulled = false; scene.add(unseen);
  const all = new Float32Array(PROBE), one = new Float32Array(PROBE), was = new Float32Array(PROBE), mid = new Vector3(), light = new Vector3(), last = new Vector3(), stale: boolean[] = Array(MIRROR_STEPS).fill(true);
  let own: One | null = null, young = 0, next = 0, drawn = false, lost = -1, seen = 0, radius = 6, far = FAR, looks: "" | "above" | "lamp" = "", laid = false;

  /** Where that light is asked for: where one's own aircraft stands, or that of a friend, if one holds one's lamp up to it. There is only one lamp for all of them, and whoever helps wants to see what they do. */
  const about = { x: 0, z: 0, yaw: 0 };
  function goes(dt: number): void { const L = lanternUniforms.uLantern.value; let to: Berth = berth, near = Math.hypot(L.x - berth.x, L.z - berth.z); if (L.w > 0) for (const { berth: b } of others.values()) { const d = Math.hypot(L.x - b.x, L.z - b.z); if (d < near) { near = d; to = b; } } const k = 1 - Math.exp(-4 * dt); about.x += (to.x - about.x) * k; about.z += (to.z - about.z) * k; about.yaw = to.yaw; }
  /** The light there: the mean of what comes to a few places along the hull. */
  function ask(): number {
    all.fill(0); const s = Math.sin(about.yaw), c = Math.cos(about.yaw), n = ALONG.length;
    for (const a of ALONG) { const x = about.x + s * a, z = about.z - c * a; inside.probe(x, house.floor(x, z, 0) + UP, z, one); for (const o of [0, 6]) { const l = one[o] + one[o + 1] + one[o + 2]; for (let q = 0; q < 3; q++) { all[o + q] += one[o + q] / n; all[o + 3 + q] += one[o + 3 + q] * l; } } }
    // (Of the directions the brighter place counts for more.)
    for (const o of [0, 6]) { const l = n * (all[o] + all[o + 1] + all[o + 2]) || 1; for (let q = 0; q < 3; q++) all[o + 3 + q] /= l; }
    let top = 1e-5; for (const o of [0, 1, 2, 6, 7, 8]) top = Math.max(top, all[o]); return top;
  }
  function shine(): void {
    const top = ask(); lampOf(all, from, light);
    // The ball is drawn for a light as bright as 1, and only drawn anew when its colours or directions change: how bright it all is, is a number.
    scene.environmentIntensity = top; let other = 0; for (let k = 0; k < PROBE; k++) { const v = k % 6 < 3 ? all[k] / top : all[k]; other = Math.max(other, Math.abs(v - was[k])); one[k] = v; }
    if (other > 0.025 || !drawn) { drawn = true; was.set(one); for (let k = 0; k < 4; k++) told[k].set(was[k * 3], was[k * 3 + 1], was[k * 3 + 2]); taken.copy(light).divideScalar(top); (pass.uniforms.uFrom.value as Vector3).copy(from); stale.fill(true); }
    // (What is matt sees the last copy: that is always up to date. The sharper ones follow, one with each picture, in turn; all at once while nobody sees anything.)
    const paint = (m: number): void => { if (stale[m]) { stale[m] = false; drawBall(renderer, ball, pass, m); } }; paint(MIRROR_STEPS - 1); if (young < FOLDS) for (let m = 0; m < MIRROR_STEPS; m++) paint(m); else paint(next = (next + 1) % MIRROR_STEPS);
    const most = Math.max(light.x, light.y, light.z, 1e-6); lamp.color.setRGB(light.x / most, light.y / most, light.z / most); lamp.intensity = Math.PI * most;
  }
  /** What the lamp has seen with the last picture becomes a shadow in the room; then it looks at the aircraft from where it stands now. First of all once from straight above: that is the dark place under it, which stays. */
  function shade(): void {
    const { map, matrix } = lamp.shadow, L = lanternUniforms.uLantern.value, of = U.uUnderOf.value, wide = SOFT / (2 * radius); if (map && looks) {
      const above = looks === "above"; (above ? under : beside).draw(map, above ? wide : wide * 0.6); (above ? U.uUnderAt : U.uBesideAt).value.copy(matrix); if (above) { laid = true; of.x = UNDER; of.z = far; U.uUnder.value = under.texture; } else { of.w = far; U.uBeside.value = beside.texture; }
    }
    // (How much of what comes from one side is the light of lamps: only from that the second shadow is taken; and only that grows weaker with its distance.)
    const day = all[0] * Math.hypot(all[3], all[4], all[5]), hand = all[6] * Math.hypot(all[9], all[10], all[11]), k = L.w > 0 ? hand / (day + hand || 1) : 0, held = k * k * (3 - 2 * k); of.y = laid && looks === "lamp" ? BESIDE * held : 0; handUniforms.uHandAt.value.set(L.x, L.y, L.z, held); handUniforms.uHandFar.value = Math.max(1, (L.x - about.x) ** 2 + (L.y - mid.y) ** 2 + (L.z - about.z) ** 2);
    looks = laid ? "lamp" : young >= FOLDS ? "above" : ""; last.copy(laid ? from : ABOVE); far = laid ? 1 / (1 / FAR + (1 / Math.min(FAR, Math.max(NEAR, Math.hypot(L.x - mid.x, L.y - mid.y, L.z - mid.z))) - 1 / FAR) * held) : FAR;
    eye.fov = Math.atan(radius / far) * 360 / Math.PI; eye.near = Math.max(0.6, far - radius * 1.3); eye.far = far + radius * 1.5; eye.updateProjectionMatrix(); lamp.target.position.copy(mid); lamp.position.copy(mid).addScaledVector(last, far); renderer.shadowMap.needsUpdate = true;
  }
  const others = new Map<number, One>(), FREE: Lies = { held: 0, beat: 0, rises: 0, sits: false };
  /** It stands there from now on, its wings folded. */
  function settle(o: Own, at: Berth): One {
    Object.assign(at, o.prints); const { body, f, prints } = o, { spec } = f, x = at.x + Math.sin(at.yaw) * prints.back, z = at.z - Math.cos(at.yaw) * prints.back;
    const rest = { ...f, x, y: house.floor(x, z, 0) + spec.stand, z, vx: 0, vy: 0, vz: 0, speed: 0, heading: at.yaw, pitch: 0, roll: 0, headingRate: 0, pitchRate: 0, rollRate: 0, power: 0, fold: 0, phase: 0, settle: 0, load: 1, stalled: 0, strain: 0, seized: false, above: 0, hang: 0, onSand: true, rest: 9, events: [] };
    scene.add(body.group); body.vacant(true); body.gale(0); body.underfoot((x, z) => house.floor(x, z, 0)); body.group.visible = true; const one: One = { own: o, berth: at, rest, pose: newPose(), hands: { ...STILL }, fresh: true, wears: new Map(), built: true };
    // (Its lamp is a near one in here: for that two of its shaders are built once more. Nobody waits for that but whoever sees nothing yet.)
    const made = new Map<Material, Material>(); body.group.traverse((q) => { const m = q as Mesh; if (!m.isMesh || Array.isArray(m.material) || !(m.material as { isMeshStandardMaterial?: boolean }).isMeshStandardMaterial || m.material.transparent) return; const own = m.material; let near = made.get(own); if (!near) made.set(own, near = byHand(own)); one.wears.set(m, { own, near }); m.material = near; });
    if (made.size && renderer.compileAsync) { one.built = false; void renderer.compileAsync(body.group, eye, scene).catch(() => {}).then(() => { one.built = true; }); } return one;
  }
  function move({ own: { body, prints }, berth: b, rest, pose, hands }: One, how: Lies, t: number, dt: number, whole: boolean): void {
    const { spec } = rest, k = 1 - Math.exp(-2.4 * dt), size = Math.min(0.8, ROOM / spec.span); rest.t = t; rest.roll += (ASLANT.roll * how.held - rest.roll) * (whole ? 1 : k); rest.pitch += (ASLANT.pitch * how.held + 0.16 * Math.min(1, how.rises) - rest.pitch) * (whole ? 1 : k);
    // (Its wings open as far as there is room, and beat as fast as they do in the air.)
    hands.beat = how.beat; rest.power += (how.beat * size - rest.power) * (1 - Math.exp(-5 * dt)); if (rest.power > 0.02) rest.phase = (rest.phase + dt * (spec.rate + (spec.rateFull - spec.rate) * how.beat)) % 1; const x = b.x + Math.sin(b.yaw) * prints.back, z = b.z - Math.cos(b.yaw) * prints.back; rest.y = house.floor(x, z, 0) + spec.stand + how.rises - 0.10 * sizeOf(spec) * how.held; rest.onSand = how.rises < 0.25;
    body.vacant(!how.sits); poseWings(rest, hands, pose, whole ? 1 : dt); put(body as never, rest, pose, HERE, dt);
  }
  /** Out of the room and into the desert, as it was. */
  const home = ({ own: { body }, wears }: One): void => { for (const [m, { own: was, near }] of wears) { m.material = was; near.dispose(); } body.vacant(false); body.underfoot(null); stage.scene.add(body.group); };
  const guests: Guests = {
    get settled() { return !!own && own.built && laid && young >= FOLDS + 5; },
    take(o) {
      guests.back(); young = 0; drawn = laid = false; looks = ""; lost = stage.numbers.lost; own = settle(o, berth); scene.environment = ball.texture;
      radius = o.prints.long + 2.4; mid.set(berth.x, house.floor(berth.x, berth.z, 0) + 1.5, berth.z); Object.assign(about, { x: berth.x, z: berth.z, yaw: berth.yaw });
    },
    among(all) {
      for (const [seat, o] of others) if (!all.some((a) => a.seat === seat && a.body === o.own.body)) { others.delete(seat); home(o); o.own.body.group.visible = false; }
      for (const a of all) { let o = others.get(a.seat); if (!o) others.set(a.seat, o = settle(a, a.berth)); o.berth = a.berth; how.set(a.seat, a); }
    },
    ends(seat, what, out, hand = 1) {
      const o = seat === null ? own : others.get(seat); if (!o) return false; const { body } = o.own; if (what === "tail") body.hitch(1, out); else if (what === "foot") body.foot(hand > 0 ? 1 : 0, out); else body.hitch(hand > 0 ? 2 : 3, out); return true;
    },
    frame(t, dt, mine = FREE) {
      if (!own) return; if (lost !== stage.numbers.lost) { /* (The graphics card has forgotten everything.) */ lost = stage.numbers.lost; drawn = laid = false; looks = ""; young = Math.min(young, FOLDS - 1); }
      const folds = young < FOLDS, step = folds ? 0.1 : dt; move(own, mine, t, step, !young); for (const [seat, o] of others) { move(o, how.get(seat) ?? FREE, t, dt, o.fresh); o.fresh = false; }
      goes(step); shine(); /* (It hardly moves: every third picture is enough for its shadow, as long as the lamp stands still and its wings do not beat.) */ if (!laid || looks !== "lamp" || seen++ % 3 === 0 || own.rest.power > 0.03 || last.angleTo(from) > 0.004) shade(); young++;
    },
    back() { guests.among([]); if (!own) return; home(own); own = null; berth.long = 0; lamp.intensity = 0; U.uUnderOf.value.set(0, 0, 0, 0); U.uUnder.value = U.uBeside.value = null; scene.environment = null; },
    dispose() { guests.back(); scene.remove(lamp, lamp.target, unseen); lamp.dispose(); ball.dispose(); under.dispose(); beside.dispose(); pass.dispose(); sheet.dispose(); },
  };
  const how = new Map<number, Lies>();
  return guests;
}
