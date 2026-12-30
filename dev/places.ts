// A page for looking at what lies in the desert, in the real landscape. From the address: quality (0 to 4), hour.
// From outside through `window.places`:
//   of(layout, n)       places of one arrangement, the nearest first
//   down(craft, layout, name, n, fell)   somebody who came down today, put where there is room (layout 0 slid, 1 rolled); a friend, if it is told when that was (on the clock of `t`)
//   stair(open)         the stair beside Varrak, shut or open
//   shot(view)          places the camera round a place, draws until everything is there, then resolves. view: place (from `of`),
//                       side, back (m from its middle, in its own space) or sun, far (degrees away from the sun, m), up (over the sand),
//                       look: [side, up, back], fov, hour, t; plate: from `far` m before the first or second plate with a name; gap, from: the storm so many metres off, so many degrees to the right of where one looks
import "@fontsource/federo/latin-400.css";
import { Vector3, type Mesh } from "three";
import { createPlaces } from "../src/render/places";
import { NAMED } from "../src/render/places/mould";
import { sunAt } from "../src/render/light";
import { createRocks } from "../src/render/rocks";
import { createStage, type Quality } from "../src/render/stage";
import { createStorm } from "../src/render/storm";
import { height } from "../src/world/dunes";
import { LAYOUTS } from "../src/world/couriers";
import { fallenHere, placesNear, stairOpens, type Place } from "../src/world/places";
import { isStair, SPOT } from "../src/world/stair";
import type { Craft } from "../src/flight/spec";
import { drifted } from "../src/world/rocks";
import { before, depth, type Storm } from "../src/world/storm";

const q = new URLSearchParams(location.search), num = (name: string, other: number): number => q.has(name) ? Number(q.get(name)) : other;
const canvas = document.getElementById("c") as HTMLCanvasElement, quality = num("quality", 2) as Quality;
const stage = createStage(canvas, { quality, pace: false, time: num("hour", 16) });
const rocks = createRocks(stage.uniforms, { level: quality }), places = createPlaces(stage.uniforms, { level: quality, skins: rocks.skins }), storm = createStorm(stage.uniforms, { level: quality });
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

/** The middle of the n-th plate with a name that is there now (1, 2), in the world, and which way it looks. */
function plateOf(p: Place, n: number): { x: number; y: number; z: number; nx: number; nz: number } | null {
  let found = null;
  places.group.traverse((o) => {
    const m = o as Mesh, g = m.geometry, how = g?.getAttribute("aHow"), at = g?.getAttribute("aAt"), way = g?.getAttribute("aNormal");
    if (!how || g.drawRange.count === Infinity || Math.hypot(m.position.x + stage.origin.x - p.x, m.position.z + stage.origin.z - p.z) > 1) return;
    const all: number[] = []; for (let k = 0; k < how.count; k++) if ((Math.round(how.getX(k) * 255) & 15) === NAMED) all.push(k);
    // (Half of them belong to the form for afar; each plate has 25 points, the thirteenth lies in its middle.)
    const own = all.slice(all.length / 2)[(n - 1) * 25 + 12];
    if (own !== undefined) found = { x: p.x + at.getX(own), y: m.position.y + at.getY(own), z: p.z + at.getZ(own), nx: way.getX(own), nz: way.getZ(own) };
  });
  return found;
}

interface View { place: Place; side: number; back: number; sun?: number; far?: number; up: number; look?: [number, number, number]; fov?: number; hour?: number; t?: number; n?: number; gap?: number; from?: number; plate?: number }
const sand = (p: Place, x: number, z: number): number => drifted(x, z, height(x, z)) + p.mound(x, z);
const at = (p: Place, side: number, back: number): [number, number] => { const c = Math.cos(p.turn), s = Math.sin(p.turn), a = p.mirror ? -side : side; return [p.x + c * a - s * back, p.z + s * a + c * back]; };
let warm: Place | null = null;
async function shot(v: View): Promise<unknown> {
  const { place: p } = v, way = sunAt(v.hour ?? stage.time, new Vector3()), a = Math.atan2(way.z, way.x) + (v.sun ?? 0) * Math.PI / 180, [x, z] = v.sun === undefined ? at(p, v.side, v.back) : [p.x + Math.cos(a) * v.far!, p.z + Math.sin(a) * v.far!], y = sand(p, x, z) + v.up, look = v.look ?? [0, 1.2, 0], [lx, lz] = at(p, look[0], look[2]), cam = stage.camera, jump = v.hour !== undefined && Math.abs(v.hour - stage.time) > 0.01;
  if (v.hour !== undefined) stage.time = v.hour;
  await document.fonts.load("100px Federo", "Aa");
  if (p !== warm) { await rocks.warm(p.x, p.z, []); await places.warm(p.x, p.z); }
  stage.begin(x, z);
  cam.fov = v.fov ?? 62; cam.updateProjectionMatrix();
  cam.position.set(x - stage.origin.x, y, z - stage.origin.z);
  cam.lookAt(new Vector3(lx - stage.origin.x, sand(p, lx, lz) + look[1], lz - stage.origin.z)); cam.updateMatrixWorld();
  const t = v.t ?? 20, draw = (k: number): void => { blow(v.gap, v.from ?? 180, x, y, z, Math.atan2(lx - x, -(lz - z)), t); rocks.update(x, z, stage.origin, [], t, 1 / 60); places.update(x, z, y, stage.origin, t, k); stage.draw(t, 1 / 60); };
  stage.resize(64, 36);
  for (let i = 0; i < 30 && v.plate; i++) places.update(x, z, y, stage.origin, t, 0.1);
  const plate = v.plate ? plateOf(p, v.plate) : null;
  if (v.plate && !plate) throw new Error("no plate " + v.plate);
  if (plate) {
    const l = Math.hypot(plate.nx, plate.nz), far = v.far ?? 3, ex = plate.x + plate.nx / l * far, ez = plate.z + plate.nz / l * far;
    cam.position.set(ex - stage.origin.x, sand(p, ex, ez) + 1.68, ez - stage.origin.z); cam.lookAt(new Vector3(plate.x - stage.origin.x, plate.y, plate.z - stage.origin.z)); cam.updateMatrixWorld();
  }
  for (let i = 0; i < (v.n ?? (jump ? 60 : p !== warm ? 26 : 6)); i++) draw(0.1);
  // (Its shadows are worked out on the processor, a little in every picture.)
  for (let i = 0; i < 160; i++) places.update(x, z, y, stage.origin, t, 0.1);
  draw(0.1);
  warm = p;
  resize(); draw(0);
  const gl = stage.renderer.getContext(), W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, all = new Uint8Array(W * H * 4);
  gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, all);
  let o = "";
  for (let i = 0; i < all.length; i += 8192) o += String.fromCharCode(...all.subarray(i, i + 8192));
  return { w: W, h: H, data: btoa(o), numbers: { ...places.numbers, plate: plate && +(plate.y - sand(p, plate.x, plate.z)).toFixed(2) } };
}
/** Tries places beside the couriers until one is there as it is wanted. */
function down(craft: Craft, layout: number, name: string, n = 0, fell?: number): Place | null {
  const all = placesNear(0, 0, 16000).filter((p) => p.kind === "courier");
  for (let k = n * 7; k < all.length; k++) {
    const x = all[k].x + 210, z = all[k].z + 60; fallenHere([{ x, z, turn: k * 1.7 % 6 - 3, craft, leg: 1, name, ...(fell === undefined ? {} : { fell }) }]);
    const p = placesNear(x, z, 40).find((o) => o.kind === "fallen");
    if (p?.layout === layout) return p;
  }
  return null;
}
const stair = (open: boolean, sand = 0): Place => { if (open) { places.opens(); if (sand) places.trickles(); } else stairOpens(false); return placesNear(SPOT.x, SPOT.z, 20).find(isStair)!; };
Object.assign(window, { places: { shot, down, stair, stage, model: places, layouts: LAYOUTS, of: (layout: number, n = 3) => placesNear(0, 0, 26000).filter((p) => p.layout === layout).slice(0, n) } });
