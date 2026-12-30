// A page for looking at the rooms inside havens, by themselves: nothing of the desert is there but the light of the day. From the address: room (one of them alone, its door at +z), or kind (dunes, salt and so on) and house (0 to 2: all of them, in one of three orders); craft: with that aircraft in it, if the house has a place for one (the belly of the whale).
// From outside through `window.inside`: shot({ at: [x, y, z], look: [x, y, z], fov, hour, eyes, wall }) draws one picture and resolves.
import { PCFShadowMap, PerspectiveCamera, Scene, Vector3, WebGLRenderer, NoToneMapping, type Color } from "three";
import type { House } from "../src/inside/house";
import { HOUSES } from "../src/inside/kinds";
import type { Kind } from "../src/inside/trail";
import { ROOMS, type RoomName } from "../src/inside/rooms";
import { raiseInside } from "../src/render/inside";
import { WORKS } from "../src/render/inside/kinds";
import type { Works } from "../src/render/inside/works";
import { createGuests, type Guests } from "../src/render/inside/guests";
import { createHangar } from "../src/craft";
import { createFlight } from "../src/flight/flight";
import { SPECS, type Craft } from "../src/flight/spec";
import { footprint } from "../src/render/craft";
import type { LandscapeStage } from "../src/render/stage";
import { createLighting } from "../src/render/light";
import { createPost } from "../src/render/post";
import { createSkins } from "../src/render/rocks/skins";

const q = new URLSearchParams(location.search), canvas = document.getElementById("c") as HTMLCanvasElement, renderer = new WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false }); renderer.toneMapping = NoToneMapping; renderer.info.autoReset = false; renderer.shadowMap.enabled = true; renderer.shadowMap.type = PCFShadowMap; renderer.shadowMap.autoUpdate = false;
const lighting = createLighting(renderer, new Scene()), post = createPost(renderer), skins = createSkins(), cam = new PerspectiveCamera(70, 1, +(q.get("near") ?? 0.06), 400), only = q.get("room") as RoomName | null;
const alone = (name: RoomName): House => { const room = ROOMS[name](), same = (_: number, x: number, z: number, out: { x: number; z: number }): void => { out.x = x; out.z = z; }; return { doors: [], way: () => {}, kind: (Object.keys(WORKS) as Kind[]).find((k) => name === "dunes" ? k === "dunes" : name === k + "-hall") ?? ("none" as Kind), tile: { part: 0, x: 0, y: 0, z: 0 }, board: { part: 0, x: 0, y: 0, z: 0 }, opened: 1, cloths: [], sounds: [], stands: [], stroll: () => ({ x: 0, z: 0, yaw: 0 }), echo: () => 1, spots: null!, cast: null!, parts: [{ name, room, turn: 0 }], part: () => 0, into: same, back: same, floor: (x, z, y) => room.floor(x, z, y), solid: (at, y) => room.solid(at, y), seen: () => true }; };
const house = only ? alone(only) : HOUSES[(q.get("kind") ?? "dunes") as Kind | "sea"]!(Number(q.get("house") ?? 0)), raising = raiseInside(q.get("cold") ? Object.assign(house, { cold: true }) : house, skins.texture), mood = { rush: 0, heat: 0, dust: 0, time: 0, cabin: 0, eyes: 1, near: 1 }, sun = new Vector3();
interface View { at: [number, number, number]; look: [number, number, number]; fov?: number; hour?: number; eyes?: number; wall?: number; t?: number; /** Places are given in the space of this part. */ part?: number; /** Seconds that what works there has been worked; and that one has only stood there before. */ turned?: number; waits?: number; /** How much of a storm passes over the roof (0 to 1). */ over?: number; /** At the last sea: how one has rowed (x, y, seconds, one after the other); then one looks from the boat, and `look` is counted from there. */ rows?: [number, number, number][] }
let works: Works | null = null, guests: Guests | null = null; const craft = q.get("craft") as Craft | null, desert = new Scene();
async function shot(v: View): Promise<unknown> {
  while (!skins.paint(performance.now() + 40)) await new Promise((r) => setTimeout(r, 0));
  for (let i = 0; i < 9000 && !raising.failed && !raising.done; i++) { raising.step(20); await new Promise((r) => setTimeout(r, 1)); } if (raising.failed) return "failed";
  const inside = raising.inside!, w = innerWidth, h = innerHeight, hour = v.hour ?? 13, wall = v.wall ?? 0, o = { x: 0, z: 0 }, put = (p: [number, number, number]): [number, number, number] => { house.back(v.part ?? 0, p[0], p[2], o); return [o.x, p[1], o.z]; };
  renderer.setPixelRatio(1); renderer.setSize(w, h, false); post.resize(w, h, w, h, 4); cam.aspect = w / h; cam.fov = v.fov ?? 66; cam.updateProjectionMatrix(); cam.position.set(...put(v.at)); cam.lookAt(new Vector3(...put(v.look))); cam.updateMatrixWorld();
  for (let i = 0; i < 20; i++) lighting.update(hour, true);
  const { dir } = lighting.light, c = Math.cos(wall), n = Math.sin(wall); sun.set(c * dir.x + n * dir.z, dir.y, -(n * dir.x - c * dir.z)); cam.updateMatrixWorld(); const way = cam.getWorldDirection(new Vector3()); const night = Math.max(0, Math.min(1, hour < 12 ? (6.6 - hour) / 0.9 : (hour - 17.4) / 0.9)); /* (Time enough for the curtains; `shut`: before they are drawn aside.) */ if (!(v as { shut?: boolean }).shut) for (let i = 0; i < 30; i++) inside.update(sun, lighting.light, cam.position, i * 0.1, night, way); mood.eyes = v.eyes ?? inside.update(sun, lighting.light, cam.position, v.t ?? 3, night, way); if (v.eyes) inside.update(sun, lighting.light, cam.position, v.t ?? 3, night, way);
  if (WORKS[house.kind]) { const g = works ? null : WORKS[house.kind]!(inside, house); while (g) { const s = g.next(); if (s.done) { works = s.value; break; } } works!.show(v.t ?? 3, v.over ?? 0, cam); for (let i = 0; i < (v.waits ?? 0) * 60; i++) works!.step(false, 1 / 60, () => {}); for (let i = 0; i < (v.turned ?? 0) * 60; i++) works!.step(true, 1 / 60, () => {}); works!.show(v.t ?? 3, v.over ?? 0, cam); if (v.rows && works?.rides) { const boat = works.rides, U = inside.part(0)!.uniforms; for (let i = 0; i < 400; i++) works.show(1, 0, cam); boat.board(); let t = 10; for (const [x, y, s] of v.rows) for (let i = 0; i < s * 60; i++) { t += 1 / 60; U.uSeconds.value = t; works.step(false, 1 / 60, () => {}); boat.row({ x, y }, 1 / 60, () => {}); works.show(t, 0, cam); } boat.eyes(cam.position); const [lx, ly, lz] = v.look, c = Math.cos(boat.yaw), n = Math.sin(boat.yaw); cam.lookAt(cam.position.x + lx * c - lz * n, cam.position.y + ly, cam.position.z + lx * n + lz * c); cam.updateMatrixWorld(); inside.update(sun, lighting.light, cam.position, t, night, cam.getWorldDirection(new Vector3())); } }
  if (craft && house.berth) {
    // (It gets a second to fold its wings, and as long as the hand lamp takes to swing round.)
    if (!guests) { guests = createGuests({ renderer, scene: desert, numbers: { lost: 0 } } as unknown as LandscapeStage, inside); guests.take({ body: createHangar(desert, renderer, 3, () => null).build(craft), f: createFlight(SPECS[craft], { x: 0, y: 0, z: 0, heading: 0, speed: 0 }), prints: footprint(craft) }); }
    for (let i = 0; i < 24; i++) { guests.frame((v.t ?? 3) + i / 60, 1 / 60); renderer.setRenderTarget(post.target); renderer.render(inside.scene, cam); }
  }
  renderer.info.reset(); renderer.setRenderTarget(post.target); renderer.render(inside.scene, cam); post.show(1, cam, null, lighting.light, mood as never, { glow: true, rays: false }); const l = lighting.light, C = (x: Color): string => [x.r, x.g, x.b].map((k) => k.toFixed(2)).join(" ");
  return { sun: sun.toArray().map((k) => +k.toFixed(2)), sunlight: C(l.sun), sky: C(l.sky), direct: l.direct, triangles: renderer.info.render.triangles, calls: renderer.info.render.calls };
}
(window as unknown as { inside: unknown }).inside = { shot, house, raising, renderer };
