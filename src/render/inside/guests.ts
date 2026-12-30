// One's own aircraft in a room. It is the very one that flies: it is taken out of the desert, stands in the house where that says so (`House.berth`), folded, its seat empty, and goes back when one leaves.
// Rooms hold no lamps, for their light has been worked out beforehand; but an aircraft is of stuff that only knows lamps and a mirror ball. So the room gets one of each, of the same make as those in the desert (light.ts): then Three.js finds the same shaders fit, and nothing has to be built or finished by the graphics card for it. What
// the lamp and the ball tell comes from the light that is known for every place in the room (probe.glsl.ts), as for the people who live there. The lamp stands where most of it comes from, and makes the shadows; the ball has all the rest.
import { BufferAttribute, BufferGeometry, Mesh, PerspectiveCamera, Vector3 } from "three";
import type { Controls } from "../../core/types";
import type { CraftModel } from "../../craft";
import type { Flight } from "../../flight/flight";
import { newPose, poseWings } from "../../flight/wings";
import { put } from "../../formation";
import { drawBall, farLamp, MIRROR_STEPS, mirrorBall, softShadow } from "../light";
import { fill } from "../passes";
import type { LandscapeStage } from "../stage";
import { BALL, underUniforms } from "./guests.glsl";
import type { Inside } from "./index";
import { lanternUniforms } from "./lantern.glsl";
import { PROBE } from "./probe.glsl";

/** What one brings along: the aircraft, how it flew, and how much room it takes on the ground (`footprint`). */
export interface Own { body: CraftModel; f: Flight; prints: { long: number; wide: number; back: number } }
export interface Guests {
  /** It stands in the room from now on. */
  take(own: Own): void;
  /** Once a picture, before that is drawn. */
  frame(t: number, dt: number): void;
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
  let own: Own | null = null, rest: Flight | null = null, pose = newPose(), young = 0, next = 0, drawn = false, lost = -1, seen = 0, radius = 6, far = FAR, looks: "" | "above" | "lamp" = "", laid = false;

  /** The light where it stands: the mean of what comes to a few places along its hull. */
  function ask(): number {
    all.fill(0); const s = Math.sin(berth.yaw), c = Math.cos(berth.yaw), n = ALONG.length;
    for (const a of ALONG) { const x = berth.x + s * a, z = berth.z - c * a; inside.probe(x, house.floor(x, z, 0) + UP, z, one); for (const o of [0, 6]) { const l = one[o] + one[o + 1] + one[o + 2]; for (let q = 0; q < 3; q++) { all[o + q] += one[o + q] / n; all[o + 3 + q] += one[o + 3 + q] * l; } } }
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
    // (How much of what comes from one side is the light of lamps: only from that the second shadow is taken.)
    const day = all[0] * Math.hypot(all[3], all[4], all[5]), hand = all[6] * Math.hypot(all[9], all[10], all[11]), k = L.w > 0 ? hand / (day + hand || 1) : 0, held = k * k * (3 - 2 * k); of.y = laid && looks === "lamp" ? BESIDE * held : 0;
    looks = laid ? "lamp" : young >= FOLDS ? "above" : ""; last.copy(laid ? from : ABOVE); far = laid ? 1 / (1 / FAR + (1 / Math.min(FAR, Math.max(NEAR, Math.hypot(L.x - mid.x, L.y - mid.y, L.z - mid.z))) - 1 / FAR) * held) : FAR;
    eye.fov = Math.atan(radius / far) * 360 / Math.PI; eye.near = Math.max(0.6, far - radius * 1.3); eye.far = far + radius * 1.5; eye.updateProjectionMatrix(); lamp.target.position.copy(mid); lamp.position.copy(mid).addScaledVector(last, far); renderer.shadowMap.needsUpdate = true;
  }
  const guests: Guests = {
    get settled() { return !!own && laid && young >= FOLDS + 5; },
    take(o) {
      guests.back(); own = o; const { body, f, prints } = o, { spec } = f; Object.assign(berth, prints); young = 0; pose = newPose(); drawn = laid = false; looks = ""; lost = stage.numbers.lost;
      const x = berth.x + Math.sin(berth.yaw) * prints.back, z = berth.z - Math.cos(berth.yaw) * prints.back; rest = { ...f, x, y: house.floor(x, z, 0) + spec.stand, z, vx: 0, vy: 0, vz: 0, speed: 0, heading: berth.yaw, pitch: 0, roll: 0, headingRate: 0, pitchRate: 0, rollRate: 0, power: 0, fold: 0, phase: 0, settle: 0, load: 1, stalled: 0, strain: 0, seized: false, above: 0, onSand: true, rest: 9, events: [] };
      radius = prints.long + 2.4;
      mid.set(berth.x, rest.y - spec.stand + 1.5, berth.z);
      scene.add(body.group); scene.environment = ball.texture; body.vacant(true); body.gale(0); body.underfoot((x, z) => house.floor(x, z, 0)); body.group.visible = true;
    },
    frame(t, dt) {
      if (!own || !rest) return; if (lost !== stage.numbers.lost) { /* (The graphics card has forgotten everything.) */ lost = stage.numbers.lost; drawn = laid = false; looks = ""; young = Math.min(young, FOLDS - 1); }
      const folds = young < FOLDS, step = folds ? 0.1 : dt; rest.t = t; poseWings(rest, STILL, pose, young ? step : 1); put(own.body, rest, pose, HERE, step);
      shine(); /* (It hardly moves: every third picture is enough for its shadow, as long as the lamp stands still.) */ if (!laid || looks !== "lamp" || seen++ % 3 === 0 || last.angleTo(from) > 0.004) shade(); young++;
    },
    back() { if (!own) return; own.body.vacant(false); own.body.underfoot(null); stage.scene.add(own.body.group); own = rest = null; berth.long = 0; lamp.intensity = 0; U.uUnderOf.value.set(0, 0, 0, 0); U.uUnder.value = U.uBeside.value = null; scene.environment = null; },
    dispose() { guests.back(); scene.remove(lamp, lamp.target, unseen); lamp.dispose(); ball.dispose(); under.dispose(); beside.dispose(); pass.dispose(); sheet.dispose(); },
  };
  return guests;
}
