// A page for looking at the whale: leaping, lying in the sun, swimming under the sand; from any side, at any hour and any moment. It draws nothing by itself: `shot({ ... })` from outside takes one picture after the other (see Shot).
// From the address: quality 0 to 4, x, z (where it is: free deep sand).
import type { Mesh, ShaderMaterial } from "three";
import { newPose, poseWings } from "../src/flight/wings";
import { createFlight } from "../src/flight/flight";
import { SPECS, type Craft as Kind } from "../src/flight/spec";
import { createCraft, type Craft } from "../src/render/craft";
import { tellSwell } from "../src/render/sand";
import { createStage, type Quality } from "../src/render/stage";
import { createWhaleModel } from "../src/render/whale";
import { createWhaleSound, type Deep, type WhaleCry } from "../src/audio/whale";
import { lay, lieDown, newMind, type Mind, type Scar } from "../src/run/whale";
import { height } from "../src/world/dunes";
import { newSwell, swellAt } from "../src/world/swell";
import { frameAt, newBody, newFrame } from "../src/world/whale-body";
import type { Burst } from "../src/world/whale-moves";

const q = new URLSearchParams(location.search), num = (name: string, other: number): number => q.has(name) ? Number(q.get(name)) : other, DEG = Math.PI / 180;
const canvas = document.getElementById("c") as HTMLCanvasElement, quality = num("quality", 2) as Quality, stage = createStage(canvas, { quality, pace: false, time: num("hour", 16) }), sand = ((stage.parts.sand as Mesh).material as ShaderMaterial).uniforms;
const at = { x: num("x", 900), z: num("z", -33000) }, model = createWhaleModel(stage, sand, quality), body = newBody(), swell = newSwell(); stage.scene.add(model.group); stage.over.add(model.over);
interface Shot {
  hour?: number; w?: number; h?: number; /** Its way (degrees), and how fast it goes; what it does, and for how long already (s): "leaps" counts from when it breaks out. */ way?: number; fast?: number; does?: "leaps" | "sleeps" | "wakes" | "roams"; t?: number; side?: number; shut?: number; deep?: number; high?: number;
  /** Seen from: metres ahead of it, to its right and up over the sand there; and looking at metres ahead, to its right, up. `on`: all that from a place on its body, metres from its nose. */ eye: [number, number, number]; look: [number, number, number]; on?: number; fov?: number; roll?: number;
  /** An aircraft: metres ahead, to the right, up, and its heading against the whale's (degrees). */ craft?: Kind; flies?: [number, number, number, number]; settle?: number; /** So much sand runs off it, and lies on it, whatever would be so. */ sheds?: number; rests?: number; /** How long all has moved before the picture (s). */ live?: number;
}
let clock = 100, kind: Kind | null = null, craft: Craft | null = null, hour = NaN, seen = "";
async function shot(s: Shot): Promise<string> {
  const W = s.w ?? 844, H = s.h ?? 390, cam = stage.camera, way = (s.way ?? 0) * DEG, sn = Math.sin(way), cs = Math.cos(way), land = height; if (s.hour !== undefined) stage.time = s.hour; const place = (a: number, b: number): { x: number; z: number } => ({ x: at.x + sn * a + cs * b, z: at.z - cs * a + sn * b });
  const m: Mind = newMind({ x: at.x, z: at.z, far: 3000, yard: 0, sun: false }, 7, at.x, at.z, way), leap: Burst = { x: at.x, z: at.z, way, fast: s.fast ?? 27, side: s.side ?? 1, swells: 1.6 }; let scar: Scar | null = null; const t = s.t ?? 0;
  const pose = (back: number): void => { const now = t - back; if (s.does === "sleeps" || s.does === "wakes") { if (m.mood !== "sleeps" && m.mood !== "wakes") lieDown(m, { x: at.x, z: at.z, way }); m.mood = s.does; m.been = now; m.t = now; } else if (s.does === "roams") { m.high = s.high ?? 12; m.deep = s.deep ?? 9.5; m.t = now; m.speed = 0; } else { m.mood = "bursts"; m.leap = leap; m.been = now + leap.swells; m.shut = s.shut ?? Infinity; m.high = 0; scar = { leap, t: now }; } lay(m, 0, body, swell, land, scar); if (s.sheds !== undefined) body.sheds = s.sheds; };
  pose(0); const f0 = newFrame(); if (s.on !== undefined) frameAt(body, s.on, f0);
  const put = (v: [number, number, number]): { x: number; y: number; z: number } => { if (s.on !== undefined) return { x: f0.x + f0.wx * v[0] + f0.ax * v[1] + f0.ux * v[2], y: f0.y + f0.wy * v[0] + f0.ay * v[1] + f0.uy * v[2], z: f0.z + f0.wz * v[0] + f0.az * v[1] + f0.uz * v[2] }; const p = place(v[0], v[1]); return { ...p, y: land(p.x, p.z) + swellAt(p.x, p.z, swell) + v[2] }; };
  const eye = put(s.eye), look = put(s.look); if (s.on === undefined) { const p = place(0, 0); look.y = land(p.x, p.z) + s.look[2]; } stage.begin(eye.x, eye.z);
  const view = (): void => { cam.fov = s.fov ?? 55; cam.near = 0.3; cam.updateProjectionMatrix(); cam.position.set(eye.x - stage.origin.x, eye.y, eye.z - stage.origin.z); cam.up.set(0, 1, 0); cam.lookAt(look.x - stage.origin.x, look.y, look.z - stage.origin.z); if (s.roll) cam.rotateZ(s.roll * DEG); cam.updateMatrixWorld(); };
  if (s.craft && s.craft !== kind) { if (craft) { stage.scene.remove(craft.group); craft.dispose(); } craft = createCraft(kind = s.craft, { level: quality }); stage.scene.add(craft.group); } if (craft) { craft.group.visible = !!s.flies; stage.caster = s.flies ? craft.group : null; }
  if (s.flies && craft && kind) { const p = place(s.flies[0], s.flies[1]), f = createFlight(SPECS[kind], { ...p, y: land(p.x, p.z) + s.flies[2], heading: way + s.flies[3] * DEG, speed: 38 }), w = newPose(); for (let i = 0; i < 60; i++) { f.t += 1 / 60; poseWings(f, { x: 0, y: 0, beat: 1, fold: 0 }, w, 1 / 60); craft.update(w, 38, i / 60, 1 / 60); } craft.group.position.set(f.x - stage.origin.x, f.y, f.z - stage.origin.z); craft.group.rotation.set(0.1, -f.heading, -(s.flies[3] ? 0.7 : 0), "YXZ"); craft.group.updateMatrixWorld(); }
  view(); const key = [Math.round(eye.x), Math.round(eye.z)].join(), jump = !(Math.abs(stage.time - hour) < 0.01) || key !== seen; hour = stage.time; seen = key; stage.resize(64, 36);
  for (let i = 0, calm = 0; calm < (s.settle ?? (jump ? 10 : 1)) && i < 300; i++) { stage.draw(20, 1 / 60); calm = stage.numbers.aiming || !stage.numbers.complete ? 0 : calm + 1; if (i % 10 === 0) await new Promise((r) => setTimeout(r, 0)); }
  const n = Math.round((s.live ?? Math.min(40, Math.max(1.5, t + 1.7))) * 30); for (let i = n; i >= 0; i--) { pose(i / 30); model.show(m, body, { t: clock + (n - i) / 30, dt: 1 / 30, rests: s.rests, ground: (x, z) => land(x, z) + swellAt(x, z, swell) }); }
  clock += n / 30 + 60;
  tellSwell(swell, stage.origin); stage.draw(20, 1 / 60); stage.resize(W, H); view(); stage.draw(20, 1 / 60); return canvas.toDataURL("image/jpeg", 0.92);
}
/** What a meeting sounds like, for nobody, as fast as it can be worked out: how loud every half second is (dB), its peak, and how much of it lies below 100 Hz, below 400 Hz and above 2 kHz (%). `cries`: what it does when; `bed`: what is heard all the time, by the second. */
async function hear(seconds: number, cries: readonly (readonly [number, WhaleCry, number])[], bed: (t: number) => Deep | null): Promise<string[]> {
  // (The same way out as in src/audio/index.ts: nothing below 42 Hz, pressed, and never louder than full.)
  const ctx = new OfflineAudioContext(2, seconds * 24000, 24000), low = ctx.createBiquadFilter(), press = ctx.createDynamicsCompressor(), brim = ctx.createDynamicsCompressor(), end = ctx.createGain(); low.type = "highpass"; low.frequency.value = 42; low.Q.value = 0.6; press.threshold.value = -16; press.ratio.value = 5; press.attack.value = 0.004; press.release.value = 0.22; brim.threshold.value = -7; brim.knee.value = 0; brim.ratio.value = 20; brim.attack.value = 0.001; brim.release.value = 0.09; end.gain.value = 0.72; low.connect(press).connect(brim).connect(end).connect(ctx.destination);
  const hiss = ctx.createBuffer(1, 24000 * 5, 24000), d = hiss.getChannelData(0), sound = createWhaleSound(), way = { ctx, out: low as AudioNode, hiss, hall: null } as unknown as Parameters<typeof sound.step>[0]; const left = [...cries]; { let a = 0, b = 0, c = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; a = 0.997 * a + 0.029 * w; b = 0.985 * b + 0.032 * w; c = 0.95 * c + 0.048 * w; d[i] = (a + b + c + w * 0.05) * 1.6; } }
  for (let t = 0; t < seconds; t += 0.1) void ctx.suspend(t).then(() => { sound.step(way, bed(t), 0.1); while (left.length && left[0][0] <= t) { const [, what, far] = left.shift()!; sound.cry(way, what, far, 0); } void ctx.resume(); });
  const b = await ctx.startRendering(), l = b.getChannelData(0), out: string[] = [], band = [100, 400, 2000].map((f) => 1 - Math.exp(-2 * Math.PI * f / 24000)), y = [0, 0, 0]; for (let k = 0; k < seconds * 2; k++) { let all = 0, peak = 0; const e = [0, 0, 0]; for (let i = k * 12000; i < (k + 1) * 12000; i++) { const v = l[i]; all += v * v; peak = Math.max(peak, Math.abs(v)); band.forEach((c, j) => { y[j] += (v - y[j]) * c; e[j] += j === 2 ? (v - y[j]) ** 2 : y[j] ** 2; }); } out.push(`${(k / 2).toFixed(1)} s: ${(10 * Math.log10(all / 12000 + 1e-12)).toFixed(0)} dB, peak ${peak.toFixed(2)}, ${e.map((v) => (100 * v / (all + 1e-12)).toFixed(0)).join(" / ")}`); } return out;
}
Object.assign(window, { hear });
void (async () => { stage.resize(64, 36); stage.begin(at.x, at.z); stage.camera.position.set(0, height(at.x, at.z) + 60, 0); await stage.paint(); while (!model.ready) { model.prepare(30); stage.draw(1, 1 / 60); await new Promise((r) => setTimeout(r, 0)); } Object.assign(window, { shot, stage, model, __ready: true }); })();
