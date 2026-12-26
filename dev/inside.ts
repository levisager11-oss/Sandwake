// A page for looking at the rooms inside havens, by themselves: nothing of the desert is there but the light of the day. From the address: room, hour, nothing else.
// From outside through `window.inside`: shot({ at: [x, y, z], look: [x, y, z], fov, hour, eyes, wall }) draws one picture and resolves; walk(true) lets one go about with the arrow keys.
import { PerspectiveCamera, Scene, Vector3, WebGLRenderer, NoToneMapping, type Color } from "three";
import { raiseInside } from "../src/render/inside";
import { createLighting } from "../src/render/light";
import { createPost } from "../src/render/post";
import { createSkins } from "../src/render/rocks/skins";
import { DAY, LAMPS } from "../src/stay";
import type { RoomName } from "../src/inside/rooms";

const q = new URLSearchParams(location.search), canvas = document.getElementById("c") as HTMLCanvasElement, renderer = new WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false }); renderer.toneMapping = NoToneMapping; renderer.info.autoReset = false;
const lighting = createLighting(renderer, new Scene()), post = createPost(renderer), skins = createSkins(), cam = new PerspectiveCamera(70, 1, 0.1, 400), raising = raiseInside((q.get("room") ?? "dunes") as RoomName, skins.texture);
const mood = { rush: 0, heat: 0, dust: 0, time: 0, cabin: 0, eyes: 1, near: 1 }, sun = new Vector3();
interface View { at: [number, number, number]; look: [number, number, number]; fov?: number; hour?: number; eyes?: number; wall?: number; t?: number }
async function shot(v: View): Promise<unknown> {
  while (!skins.paint(performance.now() + 40)) await new Promise((r) => setTimeout(r, 0));
  for (let i = 0; i < 3000 && !raising.inside && !raising.failed; i++) { raising.step(20); await new Promise((r) => setTimeout(r, 1)); } if (raising.failed) return "failed";
  const inside = raising.inside!, w = innerWidth, h = innerHeight, hour = v.hour ?? 13, wall = v.wall ?? 0; renderer.setPixelRatio(1); renderer.setSize(w, h, false); post.resize(w, h, w, h, 4); cam.aspect = w / h; cam.fov = v.fov ?? 66; cam.updateProjectionMatrix(); cam.position.set(...v.at); cam.lookAt(new Vector3(...v.look)); cam.updateMatrixWorld();
  for (let i = 0; i < 20; i++) lighting.update(hour, true);
  const { dir } = lighting.light, c = Math.cos(wall), n = Math.sin(wall); sun.set(c * dir.x + n * dir.z, dir.y, -(n * dir.x - c * dir.z)); const night = Math.max(0, Math.min(1, hour < 12 ? (6.6 - hour) / 0.9 : (hour - 17.4) / 0.9)); inside.update(sun, lighting.light, cam.position, v.t ?? 3, night); mood.eyes = v.eyes ?? DAY + (LAMPS - DAY) * night;
  renderer.info.reset(); renderer.setRenderTarget(post.target); renderer.render(inside.scene, cam); post.show(1, cam, null, lighting.light, mood as never, { glow: true, rays: false }); const l = lighting.light, C = (x: Color): string => [x.r, x.g, x.b].map((k) => k.toFixed(2)).join(" ");
  return { sun: sun.toArray().map((k) => +k.toFixed(2)), sunlight: C(l.sun), sky: C(l.sky), direct: l.direct, triangles: renderer.info.render.triangles, calls: renderer.info.render.calls };
}
(window as unknown as { inside: unknown }).inside = { shot };
