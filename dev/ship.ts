// A page for looking at the ship in the salt, in the real landscape. From the address: quality (0 to 3), hour.
// From outside through `window.ship`:
//   shot(view)   places the eye, draws until everything is there, then resolves. view: n, which of the ships; or boat, which of the boats; on ("hold", "deck",
//                "poop"): at and look are x, height, s on the ship, the eye `at[1]` over that floor; without it x, over the salt, z in the
//                ship's own space; or sun, far, up: degrees away from the sun, metres. fov, hour, t; lamp and eyes, otherwise as they
//                would be there; gap: the storm so far behind (m), coming from `from` degrees
import { Vector3 } from "three";
import { sunAt } from "../src/render/light";
import { createPlaces } from "../src/render/places";
import { createRocks } from "../src/render/rocks";
import { createStage, type Quality } from "../src/render/stage";
import { createStorm } from "../src/render/storm";
import { createTorch } from "../src/render/torch";
import { newWalker } from "../src/walk/walker";
import { out } from "../src/world/couriers";
import { height } from "../src/world/dunes";
import { lies } from "../src/world/giant-ground";
import { placesNear, type Place } from "../src/world/places";
import { drifted } from "../src/world/rocks";
import { isBoat } from "../src/world/boat";
import { isShip, type ShipPlace } from "../src/world/ship";
import { deckAt, poopAt, SUNK } from "../src/world/ship-form";
import { before, depth, type Storm } from "../src/world/storm";

const q = new URLSearchParams(location.search), num = (name: string, other: number): number => q.has(name) ? Number(q.get(name)) : other;
const canvas = document.getElementById("c") as HTMLCanvasElement, quality = num("quality", 2) as Quality;
const stage = createStage(canvas, { quality, pace: false, time: num("hour", 11) });
const rocks = createRocks(stage.uniforms, { level: quality }), places = createPlaces(stage.uniforms, { level: quality, skins: rocks.skins }), torch = createTorch(), storm = createStorm(stage.uniforms, { level: quality });
stage.scene.add(rocks.group, places.group, storm.group); stage.veil = storm.veil;
const resize = (): void => stage.resize(innerWidth, innerHeight);
addEventListener("resize", resize); resize();

/** The storm `gap` metres off, coming from `from` degrees to the right of where one looks; or none. */
const state: Storm = { x: 0, z: 0, heading: 0 };
function blow(gap: number | undefined, from: number, x: number, y: number, z: number, looks: number, t: number): void {
  if (gap === undefined) { storm.update(null, 0, 0, x, y, z, stage.origin, t, 1 / 60); stage.dim.sun = stage.dim.sky = 1; return; }
  state.heading = looks + (from + 180) * Math.PI / 180; state.x = x; state.z = z;
  const off = before(state, x, y, z, t) - gap;
  state.x += Math.sin(state.heading) * off; state.z -= Math.cos(state.heading) * off;
  storm.update(state, gap, depth(gap), x, y, z, stage.origin, t, 1 / 60); stage.dim.sun = storm.sun; stage.dim.sky = 1 - storm.gloom;
}

type Three = [number, number, number];
interface View { n?: number; boat?: number; on?: "hold" | "deck" | "poop"; at?: Three; look: Three; sun?: number; far?: number; up?: number; fov?: number; hour?: number; t?: number; lamp?: number; eyes?: number; gap?: number; from?: number }
const ground = (p: Place, x: number, z: number, y?: number): number => Math.max(drifted(x, z, height(x, z)), p.floor?.(x, z, y) ?? -Infinity);
const found = placesNear(-60000, 2000, 9000), all = found.filter(isShip), boats = found.filter(isBoat);
let warm: Place | null = null;
async function shot(v: View): Promise<unknown> {
  const p = v.boat === undefined ? all[v.n ?? 0] : boats[v.boat], cam = stage.camera, jump = v.hour !== undefined && Math.abs(v.hour - stage.time) > 0.01, fresh = p !== warm;
  if (v.hour !== undefined) stage.time = v.hour;
  const base = v.on === "deck" ? deckAt : v.on === "poop" ? poopAt : (): number => -SUNK, place = (a: Three): Three => { const [x, y, z] = v.on ? lies((p as ShipPlace).ship.h, a[2], a[0], base(a[2], a[0]) + a[1]) : a, w = out(p, x, z); return [w.x, v.on ? y : ground(p, w.x, w.z) + y, w.z]; };
  let eye: Three;
  if (v.sun !== undefined) { const way = sunAt(stage.time, new Vector3()), a = Math.atan2(way.z, way.x) + v.sun * Math.PI / 180, x = p.x + Math.cos(a) * v.far!, z = p.z + Math.sin(a) * v.far!; eye = [x, ground(p, x, z) + v.up!, z]; } else { eye = place(v.at!); if (v.on) eye[1] = ground(p, eye[0], eye[2], eye[1] - v.at![1] + 0.3) + v.at![1]; }
  const look = place(v.look), [x, y, z] = eye;
  if (fresh) { await rocks.warm(p.x, p.z, []); await places.warm(p.x, p.z); }
  stage.begin(x, z);
  cam.near = 0.12; cam.fov = v.fov ?? 62; cam.updateProjectionMatrix();
  cam.position.set(x - stage.origin.x, y, z - stage.origin.z); cam.lookAt(new Vector3(look[0] - stage.origin.x, look[1], look[2] - stage.origin.z)); cam.updateMatrixWorld();
  // One's eyes and lamp as they are after a while there.
  const foot = v.on ? y - 1.68 : undefined, dark = p.dark?.(x, z, foot) ?? 0, w = newWalker(x, z, Math.atan2(look[0] - x, -(look[2] - z)), { ground: () => y - 1.68 }), lit = v.lamp ?? (dark > 0.5 ? 1 : 0);
  for (let i = 0; i < 80; i++) torch.update(w, lit ? 1 : 0, stage.origin, 0.1);
  stage.mood.eyes = v.eyes ?? 1 + 2.4 * dark;
  const t = v.t ?? 20, draw = (k: number): void => { blow(v.gap, v.from ?? 180, x, y, z, Math.atan2(look[0] - x, -(look[2] - z)), t); rocks.update(x, z, stage.origin, [], t, 1 / 60); places.update(x, z, y, stage.origin, t, k); stage.draw(t, 1 / 60); };
  stage.resize(64, 36);
  for (let i = 0; i < (fresh ? 30 : jump ? 60 : 6); i++) draw(0.1);
  // (The salt's own shaders are built in the background.)
  for (let i = 0; i < 400 && stage.numbers.lands.salt !== "ready"; i++) { await new Promise((r) => setTimeout(r, 30)); draw(0.1); }
  // (Its shadows are worked out on the processor, a little in every picture.)
  for (let i = 0; i < 700; i++) places.update(x, z, y, stage.origin, t, 0.1);
  draw(0.1);
  warm = p;
  resize(); draw(0);
  const gl = stage.renderer.getContext(), W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, px = new Uint8Array(W * H * 4);
  gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px);
  let o = "";
  for (let i = 0; i < px.length; i += 8192) o += String.fromCharCode(...px.subarray(i, i + 8192));
  return { w: W, h: H, data: btoa(o), numbers: { ...places.numbers, dark: +dark.toFixed(2), programs: stage.renderer.info.programs?.length } };
}
Object.assign(window, { ship: { shot, stage, model: places, all, boats } });
