// A page for looking at the havens, in the real landscape. From the address:
//   quality   0 to 3        haven   which one ("1,0"), or a temper ("warm"): the nearest of that kind; "salt" or
//                                   "salt-left": the first one on stilts, or a plan of theirs ("rookery"); "coast", "gables-left";
//                                   "black", "black-cold", "crane", "bell-left"; "canyon", "palace-warm"
//   hour      0 to 24       view    "land" (as after a landing), "come" (on the approach), or metres away
//   side      degrees round the haven, and up: metres over the table
// Drag turns, the wheel goes nearer. From outside through `window.havens`:
//   list()                  all havens near the start, as plain numbers
//   shot(view)              places the camera, draws until everything is there, then resolves. view: haven, hour,
//                           and either see ("land" | "come"), or from and look: places in the haven's own space
//                           (right, up from the table's top, out of the wall), or far, side, up. wait: seconds since one has landed. real: it is as fine as it is from the eye, not as from the table.
//                           Or foot: from the eyes of somebody who walks up to its ladder: metres from its foot, degrees to the side, how high up they look (m over the foot);
//                           head: the same from the table, metres from its middle, degrees to the side, height of the eye
//                           gate: before the gate on the table: metres from its middle, degrees to the side, height of the eye and of what it looks at
import { Vector3 } from "three";
import { newPose, poseWings } from "../src/flight/wings";
import { createFlight } from "../src/flight/flight";
import { HERON } from "../src/flight/spec";
import { stoneUniforms } from "../src/render/cliff.glsl";
import { createHavens } from "../src/render/havens";
import { createHeron } from "../src/render/heron";
import { createRocks } from "../src/render/rocks";
import { createStage, type Quality } from "../src/render/stage";
import { hangingOf, havensNear, lighthouseOf, villageOf, worksOf, type Haven } from "../src/world/havens";
import { gateOf } from "../src/inside/table";
import { footing, ladderOf } from "../src/world/ladders";
import { drifted } from "../src/world/rocks";
import { height } from "../src/world/dunes";

const q = new URLSearchParams(location.search), num = (name: string, other: number): number => q.has(name) ? Number(q.get(name)) : other;
const canvas = document.getElementById("c") as HTMLCanvasElement, text = document.getElementById("numbers")!, quality = num("quality", 1) as Quality;
const stage = createStage(canvas, { quality, pace: false, time: num("hour", 16.5) });
const rocks = createRocks(stage.uniforms, { level: quality }), havens = createHavens(stage.uniforms, { level: quality, renderer: stage.renderer });
const heron = createHeron({ fine: false });
stage.scene.add(rocks.group, havens.group, heron.group); stoneUniforms.uSkins.value = rocks.skins; // (what cliffs are made of)
stage.caster = heron.group; heron.group.rotation.order = "YXZ";
const resize = (): void => stage.resize(innerWidth, innerHeight);
addEventListener("resize", resize); resize();

const all = [...havensNear(0, 0, 40000), ...havensNear(-76000, 0, 34000).filter((h) => h.land).sort((a, b) => b.x - a.x), ...havensNear(0, 70000, 45000).filter((h) => h.land === "coast"), ...havensNear(80000, 0, 38000).filter((h) => h.land === "black").sort((a, b) => a.x - b.x), ...havensNear(0, -76000, 34000).filter((h) => h.land === "canyon").sort((a, b) => b.z - a.z)], DEG = Math.PI / 180;
const planOf = (h: Haven): string | undefined => (villageOf(h) ?? lighthouseOf(h) ?? worksOf(h) ?? hangingOf(h))?.plan;
const find = (name: string): Haven => all.find((h) => `${h.i},${h.j}` === name) ?? all.find((h) => h.land && (name === h.land || name === `${h.land}-${h.temper}` || planOf(h) === name || `${planOf(h)}-${h.temper}` === name || `${planOf(h)}-${h.sea ? "sea" : "cliff"}` === name)) ?? all.find((h) => h.temper === name || h.name === name) ?? all[0];
interface View { haven?: string; hour?: number; see?: "land" | "come"; sway?: number; lift?: number; back?: number; from?: [number, number, number]; look?: [number, number, number]; far?: number; side?: number; up?: number; fov?: number; t?: number; n?: number; craft?: boolean; wait?: number; real?: boolean; foot?: [number, number, number]; head?: [number, number, number]; gate?: [number, number, number, number] }
let haven = find(q.get("haven") ?? "warm"), clock = 10;
const pose = newPose(), at = new Vector3();

function stand(h: Haven, face: number, back: number, high: number, show: boolean): void {
  const x = h.x - Math.sin(face) * back, z = h.z + Math.cos(face) * back, y = h.table.top + HERON.stand + high;
  const f = createFlight(HERON, { x, z, y, heading: face, speed: 0 });
  heron.group.visible = show;
  heron.group.position.set(x - stage.origin.x, y, z - stage.origin.z); heron.group.rotation.set(0, -face, 0);
  poseWings(f, { x: 0, y: 0, beat: 0, fold: high > 0 ? 0 : 1 }, pose, 0.5); pose.stand = high > 0 ? 0 : 1; pose.legs = high > 0 ? 0 : 1;
  heron.update(pose, 0, clock, 0); heron.group.updateMatrixWorld();
}
/** The eye and where it looks, in the world. */
function place(v: View): { eye: number[]; to: number[] } {
  const h = haven, face = havens.facing(h), s = Math.sin(face), c = Math.cos(face), top = h.table.top, d = v.back ?? 300, far = havens.across(h);
  /** From the haven's own space. */
  const put = (p: readonly number[]): number[] => { const x = h.x + s * far, z = h.z - c * far; return [x + c * p[0] - s * p[2], top + p[1], z + s * p[0] + c * p[2]]; };
  if (v.see === "land") {
    const look = face + (v.sway ?? 0.15), a = Math.sin(look), b = Math.cos(look);
    return { eye: [h.x - a * 19, top + HERON.stand + 5.2, h.z + b * 19], to: [h.x + b * 4.6, top + HERON.stand + (v.lift ?? 0), h.z + a * 4.6] };
  }
  if (v.see === "come") return { eye: [h.x - s * (d + 13), top + 4 + d * 0.12 + 6, h.z + c * (d + 13)], to: [h.x + s * 40, top + 3, h.z - c * 40] };
  const l = (v.foot || v.head) && ladderOf(h);
  if (v.head && l) { const [r, side, up] = v.head, a = l.way + side * DEG; return { eye: [h.x + Math.cos(a) * r, top + up, h.z + Math.sin(a) * r], to: [h.x + Math.cos(l.way) * 33, top + 0.4, h.z + Math.sin(l.way) * 33] }; }
  if (v.gate) { const [off, side, eye, up] = v.gate, g = gateOf(h), a = g.way + Math.PI + side * DEG; return { eye: [g.at.x + Math.cos(a) * off, top + eye, g.at.z + Math.sin(a) * off], to: [g.at.x, top + up, g.at.z] }; }
  if (v.foot && l) { const [off, side, up] = v.foot, a = l.way + side * DEG, x = l.x + Math.cos(a) * off, z = l.z + Math.sin(a) * off, near = Math.max(0, 1 - off / 6); return { eye: [x, footing(h, x, z) + 1.68, z], to: [l.x - Math.cos(l.way) * 0.6 * near, l.y + up, l.z - Math.sin(l.way) * 0.6 * near] }; }
  if (v.from) return { eye: put(v.from), to: put(v.look ?? [0, 4, 0]) };
  const a = (v.side ?? 0) * DEG, away = v.far ?? 300;
  return { eye: put([Math.sin(a) * away, v.up ?? 12, Math.cos(a) * away]), to: put(v.look ?? [0, 4, 0]) };
}
function draw(v: View, t: number): void {
  const { eye, to } = place(v), cam = stage.camera, h = haven;
  stage.begin(eye[0], eye[2]);
  const ground = v.foot || v.head || v.gate ? 0 : drifted(eye[0], eye[2], height(eye[0], eye[2])) + 1.6;
  cam.fov = v.fov ?? (v.see === "land" ? 50 : 62); cam.updateProjectionMatrix();
  cam.position.set(eye[0] - stage.origin.x, Math.max(eye[1], ground), eye[2] - stage.origin.z);
  cam.lookAt(at.set(to[0] - stage.origin.x, to[1], to[2] - stage.origin.z)); cam.updateMatrixWorld();
  const face = havens.facing(h), d = v.see === "come" ? v.back ?? 300 : 0;
  stand(h, face, d, d > 0 ? d * 0.12 + 6 : 0, v.see !== undefined && v.craft !== false);
  stage.tables = [h.table];
  rocks.update(eye[0], eye[2], stage.origin, stage.tables, t, 1 / 60);
  // (From far away it is drawn as it is from there.)
  if ((v.far ?? 0) > 1500 || v.real || v.foot || v.head || v.gate) havens.update(h, null, eye[0], eye[2], stage.origin, t, 1 / 20, eye[1]);
  else havens.update(h, null, h.x - Math.sin(face) * d, h.z + Math.cos(face) * d, stage.origin, t, 1 / 60, h.table.top + 2);
  stage.draw(t, 1 / 60);
}
async function shot(v: View): Promise<unknown> {
  const jump = v.hour !== undefined && Math.abs(v.hour - stage.time) > 0.01;
  if (v.haven) haven = find(v.haven);
  if (v.hour !== undefined) stage.time = v.hour;
  if (v.t !== undefined) clock = v.t;
  await havens.warm(haven, null, stage.origin);
  await rocks.warm(haven.x, haven.z, [haven.table]); await stage.near(haven.x, haven.z);
  stage.resize(64, 36);
  for (let i = 0; i < (v.n ?? (jump ? 90 : 14)); i++) draw(v, clock + i / 60);
  resize();
  // (Seconds that nobody has to see: whoever comes is noticed, and waved at.)
  for (let i = 0; i < (v.wait ?? 0) * 10; i++) havens.update(haven, null, haven.x, haven.z, stage.origin, clock + 0.5, 0.1, haven.table.top + 2);
  draw(v, clock + 0.5); draw(v, clock + 0.52);
  stage.renderer.getContext().finish();
  await new Promise((r) => requestAnimationFrame(() => r(0)));
  return { ...havens.numbers, face: havens.facing(haven) - haven.wall, all: rocks.numbers.triangles + stage.numbers.triangles };
}
Object.assign(window, { havens: {
  shot, stage, model: havens,
  list: () => all.map((h) => ({ key: `${h.i},${h.j}`, name: h.name, temper: h.temper, x: h.x, z: h.z, sea: h.sea, plan: planOf(h), ladder: ladderOf(h)?.kind })),
  /** The picture as it is now, read back before anything can clear it. */
  png: () => { stage.draw(clock + 0.52, 0); return canvas.toDataURL("image/jpeg", 0.93); },
} });

if (!q.has("still")) {
  const view: View = q.get("view") === "land" || q.get("view") === "come" ? { see: q.get("view") as "land" } : { far: num("view", 260), side: num("side", 0), up: num("up", 14) };
  let last = performance.now(), n = 0;
  canvas.addEventListener("pointermove", (e) => { if (e.buttons) { view.side = (view.side ?? 0) - e.movementX * 0.2; view.up = (view.up ?? 0) + e.movementY * 0.3; view.sway = (view.sway ?? 0.15) - e.movementX * 0.003; } });
  canvas.addEventListener("wheel", (e) => { view.far = Math.max(12, (view.far ?? 200) * (1 + e.deltaY * 0.001)); view.back = Math.max(20, (view.back ?? 300) * (1 + e.deltaY * 0.001)); });
  await havens.warm(haven, null, stage.origin); await rocks.warm(haven.x, haven.z, [haven.table]);
  const loop = (now: number): void => {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now; clock += dt;
    draw(view, clock);
    if (n++ % 15 === 0) text.textContent = `${haven.name} (${haven.temper}), ${stage.time.toFixed(1)} h\n${(1 / dt).toFixed(0)} fps  ${(havens.numbers.triangles / 1000).toFixed(1)}k triangles, ${havens.numbers.calls} calls`;
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
(window as unknown as { ready: boolean }).ready = true;
