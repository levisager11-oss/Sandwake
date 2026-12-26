// The walker's eyes: up and down with every step, a little to the side, slower when out of breath, thrown about by the storm.
import { Euler, Quaternion, Vector3 } from "three";
import { noise } from "../world/noise";
import { EYES, type Walker } from "./walker";

const clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v;
/** Up and down (degrees): as much as in flight held sideways, more when a phone is held upright, or one would look through a slot. */
export const sightFor = (aspect: number): number => clamp(2 * Math.atan(0.47 / aspect) * 180 / Math.PI, 60, 88);

const lean = new Euler(0, 0, 0, "YXZ");
/** Writes where the eyes are (in the world) and how the head is turned. `storm`: how deep one stands in it, 0 to 1. */
export function look(w: Walker, storm: number, calm: boolean, eye: Vector3, turn: Quaternion): void {
  // (Lowest when a foot comes down, and round there: with a kink in it every step was a jolt. And no higher when running: four times a second that shakes.)
  const much = (calm ? 0.35 : 1) * clamp(w.pace / 2.1, 0, 1.5), s = Math.sin(w.gait * Math.PI), dip = -0.016 * Math.min(much, calm ? 0.35 : 1) * Math.cos(2 * w.gait * Math.PI), aside = 0.02 * much * Math.cos(w.gait * Math.PI);
  const air = 0.008 * (0.4 + w.breath) * Math.sin(w.t * (1.5 + 2.2 * w.breath)), gust = calm ? 0.3 * storm : storm;
  eye.set(w.x + Math.cos(w.yaw) * aside, w.y + EYES + dip + air - 0.05 * w.slide, w.z + Math.sin(w.yaw) * aside);
  lean.set(w.pitch + 0.004 * much * s + gust * 0.03 * noise(w.t * 3.1, 4, 61), -w.yaw + gust * 0.03 * noise(w.t * 2.7, 9, 62), 0.006 * much * Math.cos(w.gait * Math.PI) + gust * 0.05 * noise(w.t * 1.9, 2, 63));
  turn.setFromEuler(lean);
}
