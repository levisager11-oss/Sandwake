// A page for looking at the kid that is brought home: alone, in its basket, on its way out of it, across somebody's shoulders; on real sand in the real light. Draws nothing by itself: `shoot([{ ... }, ...], columns,
// width, height)` from outside takes one picture after the other into one sheet (see Shot) and gives it back.
import type { Mesh, ShaderMaterial } from "three";
import { createCalf, POSES, type Calf, type Mood, type Place } from "../src/render/calf";
import { carry, newCarried } from "../src/render/calf/carry";
import { sewCalf } from "../src/render/calf/body";
import { back, frame, place, walk, type Frame } from "../src/render/craft/frame";
import { createPilots, type PilotPose } from "../src/render/pilot";
import { createStage } from "../src/render/stage";
import { newWalker, walk as go } from "../src/walk/walker";
import { height } from "../src/world/dunes";

interface Shot {
  /** Standing by itself, as it was sewn; lying in its basket on the sand; `u`: on its way out of it onto somebody's shoulders (0 to 1). */
  what: "stands" | "basket" | "carry" | "sheet"; u?: number; side?: 1 | -1; strokes?: number; on?: number; waves?: number; sleeps?: number; rough?: number; walks?: number;
  mood?: number; warns?: boolean; kicks?: number; wind?: number; sees?: [number, number, number]; pose?: keyof typeof POSES;
  hour?: number; t?: number; /** From so far, that way round it (degrees; 0: from before it), so high over what one looks at, and how high that is. */ far?: number; az?: number; up?: number; look?: number; ahead?: number; fov?: number; plain?: boolean;
}
const q = new URLSearchParams(location.search), num = (name: string, other: number): number => q.has(name) ? Number(q.get(name)) : other, DEG = Math.PI / 180, X = num("x", 304), Z = num("z", 188);
const canvas = document.getElementById("c") as HTMLCanvasElement, stage = createStage(canvas, { quality: num("quality", 1) as 1, pace: false, time: 16.2 }), sand = ((stage.parts.sand as Mesh).material as ShaderMaterial).uniforms, world = { ground: height };
const pilots = createPilots(sand, true); let kid: Calf, hour = NaN;
const ready = (async () => { kid = await createCalf(); await pilots.ready; stage.scene.add(kid.mesh, pilots.group); return [sewCalf(true).index!.count / 3, sewCalf(false).index!.count / 3]; })();
function draw(s: Shot, W: number, H: number): void {
  stage.time = s.hour ?? 16.2; stage.begin(X, Z); const { origin } = stage, cam = stage.camera, ground = height(X, Z), root: Frame = place(frame(), X - origin.x, ground, Z - origin.z), f = frame(), breast = frame(), c = newCarried(), h = s.side ?? -1, calm: Mood = { mood: s.mood ?? 0, warns: !!s.warns, kicks: 0, side: 1 }, w = newWalker(X, Z, 0, world), basket = frame();
  const look = (): void => { const a = (s.az ?? 0) * DEG, far = s.far ?? 2.2, high = ground + (s.look ?? 0.35); cam.fov = s.fov ?? 32; cam.near = 0.1; const z = Z - (s.ahead ?? 0); cam.position.set(X + Math.sin(a) * far - origin.x, high + (s.up ?? 0.5), z - Math.cos(a) * far - origin.z); cam.up.set(0, 1, 0); cam.lookAt(X - origin.x, high, z - origin.z); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); };
  look(); stage.resize(64, 36); const other = !(Math.abs(stage.time - hour) < 0.01); hour = stage.time; for (let i = 0, still = 0; still < (other ? 40 : 1) && i < 300; i++) { stage.draw(s.t ?? 20, 1 / 60); still = stage.numbers.aiming || !stage.numbers.complete ? 0 : still + 1; }
  // (Somebody with yaw 0 looks away along -z; and the picture is taken from there.)
  kid.hide(); pilots.show([], origin, stage.light, cam, height, 0, 0.01); const n = 150, t0 = (s.t ?? 20) - n / 60; walk(place(basket, X - origin.x, ground, Z - origin.z), 0, 0, 0); back(basket, 0); if (s.what === "basket") back(basket, Math.PI);
  for (let i = 0; i <= n; i++) {
    const t = t0 + i / 60, place0: Place = { basket, size: 1, hangs: null, sees: s.sees ? [root[9] + s.sees[0], root[10] + s.sees[1], root[11] + s.sees[2]] : null, held: null, wind: s.wind ?? 0, gone: false };
    if (s.what === "stands") { place(f, X - origin.x, ground + 0.5, Z - origin.z - 0.045); back(f, Math.PI); place0.basket = null; place0.held = { middle: f, size: 1, hangs: 0, across: 0, by: { feet: [[0, 0, 0], [0, 0, 0]], knees: [0, 0, 1], tight: 0, neck: frame(), head: frame(), much: 0 }, struggles: 0 }; }
    if (s.what === "carry") {
      if (s.walks) { go(w, { x: 0, y: s.walks, run: false, turn: 0, tilt: 0 }, world, [], 1 / 60); w.steps.length = 0; } const u = s.u ?? 1; place(root, w.x - origin.x, w.y, w.z - origin.z); place(basket, w.x - origin.x, w.y + 0.66, w.z - origin.z - 0.72); back(basket, -h * Math.PI / 2); basket[9] -= 0; pilots.breastOf(0, breast); breast[9] -= origin.x; breast[11] -= origin.z; if (!i) breast.set(root);
      place(f, basket[9], basket[10] + 0.205, basket[11]); back(f, -h * Math.PI / 2); carry(c, { u, side: h, from: f, size: 1.3, sleeps: s.sleeps ?? 0, looks: [0, 0], strokes: s.strokes ?? 0, on: s.on ?? 0.5, waves: s.waves ?? 0, neck: kid.neck, t }, root, breast);
      const [a, b] = c.hands, pose: PilotPose = { x: w.x, y: w.y, z: w.z, yaw: w.yaw, pitch: 0, pace: w.pace, gait: w.gait, slide: 0, breath: w.breath, wind: { x: 2, z: 1 }, deed: "bears", done: 1, at: { x: a[0] + origin.x, y: a[1], z: a[2] + origin.z }, also: { x: b[0] + origin.x, y: b[1], z: b[2] + origin.z } };
      pilots.show([{ colour: 0x9a5a3c, bare: true, pose }], origin, stage.light, cam, height, t, 1 / 60); place0.basket = u < 1 ? basket : null; place0.size = 1.3; place0.held = { ...c, struggles: s.rough ?? 0 };
    }
    kid.show({ ...calm, kicks: s.kicks && i > n - 8 ? s.kicks : 0 }, place0, s.plain ? { x: 1e3, y: 0, z: 0 } : { x: cam.position.x, y: cam.position.y, z: cam.position.z }, t, 1 / 60);
  }
  if (s.what === "stands" && !s.pose) { const m = kid.mesh.skeleton.boneMatrices as Float32Array; for (let j = 1; j < 20; j++) { m.fill(0, j * 16, j * 16 + 16); m[j * 16] = m[j * 16 + 10] = -1; m[j * 16 + 5] = m[j * 16 + 15] = 1; m[j * 16 + 12] = X - origin.x; m[j * 16 + 13] = ground; m[j * 16 + 14] = Z - origin.z; } }
  stage.draw(s.t ?? 20, 1 / 60); stage.resize(W, H); look(); stage.draw(s.t ?? 20, 1 / 60); stage.draw(s.t ?? 20, 1 / 60);
}
function shoot(all: Shot[], cols = 3, W = 420, H = 320): string {
  const sheet = document.createElement("canvas"), g = sheet.getContext("2d")!; sheet.width = cols * W; sheet.height = Math.ceil(all.length / cols) * H;
  all.forEach((s, i) => {
    const x = (i % cols) * W, y = Math.floor(i / cols) * H;
    if (s.what === "sheet") { const { image } = (kid.mesh.material as unknown as { map: { image: { data: Uint8Array; width: number } } }).map, c = document.createElement("canvas"); c.width = c.height = image.width; const d = Uint8ClampedArray.from(image.data); for (let k = 3; k < d.length; k += 4) d[k] = 255; c.getContext("2d")!.putImageData(new ImageData(d, image.width), 0, 0); g.drawImage(c, x, y, Math.min(W, H), Math.min(W, H)); return; }
    draw(s, W, H); g.drawImage(canvas, x, y, W, H);
  });
  return sheet.toDataURL("image/jpeg", 0.9);
}
Object.assign(window, { shoot, ready, stage, pilots, get kid() { return kid; } });
