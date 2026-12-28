// A page for looking at the people inside the havens: by themselves before a pale wall, or in the hall. From the address:
//   room=dunes        in the hall (else a floor and a wall)          id, mask, does   who it is and what they do
//   (nothing else)    one walks round them with the mouse held down; keys: 1 to 9, 0 and further letters for what they do, N the next person, M the next mask, W to walk
//   bench             draws nothing by itself: from outside `shot({ ... })` takes a picture, `film({ ... }, times)` several moments side by side, `sheet([...])` several pictures in one
import { BoxGeometry, BufferAttribute, BufferGeometry, GLSL3, SphereGeometry, Mesh, NoToneMapping, PerspectiveCamera, Scene, ShaderMaterial, Vector3, WebGLRenderer, Color } from "three";
import type { Does, Folk, Mask, Somebody } from "../src/inside/folk";
import { createFolk } from "../src/render/inside/folk";
import { dunesHouse } from "../src/inside/dunes/house";
import { raiseInside, type Inside } from "../src/render/inside";
import { PROBE_GLSL } from "../src/render/inside/probe.glsl";
import { DUNES } from "../src/render/inside/dunes.glsl";
import { createLighting } from "../src/render/light";
import { createPost } from "../src/render/post";
import { createSkins } from "../src/render/rocks/skins";
const DAY = 5.4, LAMPS = 4.6;

const q = new URLSearchParams(location.search), canvas = document.getElementById("c") as HTMLCanvasElement, renderer = new WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, preserveDrawingBuffer: true }); renderer.toneMapping = NoToneMapping; renderer.info.autoReset = false;
const lighting = createLighting(renderer, new Scene()), post = createPost(renderer), cam = new PerspectiveCamera(40, 1, 0.1, 400), DEG = Math.PI / 180, mood = { rush: 0, heat: 0, dust: 0, time: 0, cabin: 0, eyes: 1, near: 1 };
/** Without the hall: a disc of sun on the floor, for want of a dome. */
const DISC = "float sunlit(vec3 p) { if (uSunAt.y <= 0.0) return 0.0; vec3 q = p - uSunAt * p.y / uSunAt.y; float d = length((q.xz - vec2(DISCX, DISCZ)) * vec2(1.0, 0.8)); return smoothstep(0.62, 0.58, d); }";
const uniforms = { uSunAt: { value: new Vector3(0, -1, 0) }, uSunTint_: { value: new Color() }, uEyeAt: { value: new Vector3() } }, MOST = 12;
let folk: Folk<import("three").Group>, inside: Inside | null = null, scene = new Scene();

/** The light for want of a grid: day from above, a lamp somewhere, both a little different from place to place. */
const probe = { day: [0.085, 0.078, 0.066], from: [0.18, 0.62, 0.22], lamp: [0.050, 0.028, 0.0115], at: [1.6, 2.4, -1.2] };
let dark = 0;
function light(x: number, y: number, z: number, out: Float32Array): void {
  const [lx, ly, lz] = [probe.at[0] - x, probe.at[1] - y, probe.at[2] - z], l = Math.hypot(lx, ly, lz) || 1, much = 2.2 / (1 + 0.45 * l * l), up = (0.85 + 0.15 * Math.min(1, y / 1.6)) * (1 - 0.9 * dark), burns = 1 + 0.7 * dark, all = 0.25 + 1.0 * dark; for (let i = 0; i < 3; i++) { out[i] = probe.day[i] * up; out[3 + i] = probe.from[i]; out[6 + i] = probe.lamp[i] * (all + much) * burns; out[9 + i] = [lx, ly, lz][i] / l * 0.62; }
}
/** A floor and a wall that are lit by the same numbers. */
function stage(): void {
  const g = new BufferGeometry(), R = 9, back = -2.6, n = 24, at: number[] = [], nor: number[] = [], lit: number[] = [], ways: number[] = [], lamp: number[] = [], lways: number[] = [], index: number[] = [], out = new Float32Array(12); let v = 0;
  const sheet = (f: (a: number, b: number) => [number, number, number], N: [number, number, number]): void => { for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const p = f(i / n, j / n); at.push(...p); nor.push(...N); light(p[0], p[1], p[2], out); lit.push(...out.slice(0, 3)); ways.push(...out.slice(3, 6)); lamp.push(...out.slice(6, 9)); lways.push(...out.slice(9, 12)); if (i < n && j < n) { const o = v + j * (n + 1) + i; index.push(o, o + 1, o + n + 1, o + 1, o + n + 2, o + n + 1); } } v += (n + 1) ** 2; };
  sheet((a, b) => [(a - 0.5) * 2 * R, 0, back + b * 2 * R], [0, 1, 0]); sheet((a, b) => [(a - 0.5) * 2 * R, b * 5, back], [0, 0, 1]);
  for (const [name, a] of [["position", at], ["aN", nor], ["aD", lit], ["aW", ways], ["aL", lamp], ["aV", lways]] as const) g.setAttribute(name, new BufferAttribute(new Float32Array(a), 3)); g.setIndex(index);
  scene = new Scene(); scene.background = new Color(0.02, 0.018, 0.015);
  const m = new Mesh(g, new ShaderMaterial({ glslVersion: GLSL3, side: 2, uniforms, vertexShader: "in vec3 aN, aD, aW, aL, aV; out vec3 vN, vD, vW, vL, vV, vP; void main() { vP = position; vN = aN; vD = aD; vW = aW; vL = aL; vV = aV; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: "precision highp float; uniform vec3 uSunAt, uSunTint_; in vec3 vN, vD, vW, vL, vV, vP; out vec4 o;" + PROBE_GLSL + DISC.replace("DISCX", "1.1").replace("DISCZ", "0.4") + "float h(vec2 p) { return fract(sin(dot(floor(p), vec2(12.9, 78.2))) * 43758.5); } float n(vec2 p) { vec2 f = fract(p); f *= f * (3.0 - 2.0 * f); return mix(mix(h(p), h(p + vec2(1, 0)), f.x), mix(h(p + vec2(0, 1)), h(p + 1.0), f.x), f.y); } void main() { vec2 q = vN.y > 0.5 ? vP.xz : vP.xy; float t = 0.5 * n(q * 3.0) + 0.3 * n(q * 11.0) + 0.2 * n(q * 47.0); vec2 s = abs(fract(q / vec2(1.3, 0.9)) - 0.5); float joint = vN.y > 0.5 ? smoothstep(0.493, 0.497, max(s.x, s.y)) : 0.0; vec3 c = vec3(0.60, 0.48, 0.34) * (0.72 + 0.5 * t) * (1.0 - 0.45 * joint); float lit = sunlit(vP + vN * 0.01); o = vec4(c * (shone(vN, vD, vW) + shone(vN, vL, vV) + uSunTint_ * lit * max(dot(vN, uSunAt), 0.0) * 0.42), 1.0); }" })); m.frustumCulled = false; scene.add(m);
}
async function begin(): Promise<void> {
  const sun = q.get("room") ? DUNES.sun : DISC.replace("DISCX", "1.1").replace("DISCZ", "0.4"); folk = createFolk({ sunlit: sun, uniforms, most: MOST }) as typeof folk;
  const late: string[] = []; let took = 0, worst = 0, steps = 0; for (;;) { const t = performance.now(), done = folk.step(2), ms = performance.now() - t; took += ms; worst = Math.max(worst, ms); if (ms > 2.8) late.push(steps + ":" + ms.toFixed(1)); steps++; if (done) break; if (steps % 20 === 0) await new Promise((r) => setTimeout(r, 0)); } built = { late, took: +took.toFixed(0), worst: +worst.toFixed(1), steps };
  if (q.get("room")) { const skins = createSkins(); while (!skins.paint(performance.now() + 40)) await new Promise((r) => setTimeout(r, 0)); const raising = raiseInside(dunesHouse(0), skins.texture); for (let i = 0; i < 4000 && !raising.inside && !raising.failed; i++) { raising.step(20); await new Promise((r) => setTimeout(r, 1)); } inside = raising.inside; scene = inside!.scene; } else stage();
  scene.add(folk.group);
}
let built: unknown = null;
/** What they sit on, and where their hands should be: a block, and a red dot. */
const props: Mesh[] = [], block = new BoxGeometry(1, 1, 1), dot = new SphereGeometry(0.016, 8, 6);
const plain = (c: string): ShaderMaterial => new ShaderMaterial({ glslVersion: GLSL3, vertexShader: "out vec3 vN; void main() { vN = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }", fragmentShader: `in vec3 vN; out vec4 o; void main() { o = vec4(vec3(${c}) * (0.6 + 0.6 * normalize(vN).y), 1.0); }` }), stone = plain("0.045, 0.036, 0.026"), red = plain("0.6, 0.02, 0.01");
let dots = true;
function place(list: (Somebody | null)[]): void {
  for (const m of props) scene.remove(m); props.length = 0; const add = (g: BufferGeometry, m: ShaderMaterial, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1, yaw = 0): void => { const b = new Mesh(g, m); b.position.set(x, y, z); b.scale.set(sx, sy, sz); b.rotation.y = -yaw; scene.add(b); props.push(b); };
  for (const s of list) { if (!s) continue; if (s.seat > 0 && !inside) add(block, stone, s.x, s.y - s.seat / 2, s.z, 0.62, s.seat, 0.44, s.yaw); if (s.at && dots) add(dot, red, s.at[0], s.at[1], s.at[2]);
    // (A table to knead on, a pot to stir in, a board to play on, a wall to study.)
    const f = Math.sin(s.yaw), g = -Math.cos(s.yaw); if (!s.at || !dots) continue; const [x, y, z] = s.at; if (s.does === "kneads") add(block, stone, x + f * 0.12, y - 0.06, z + g * 0.12, 1.1, 0.05, 0.6, s.yaw); if (s.does === "stirs") add(block, stone, x, y - 0.17, z, 0.34, 0.3, 0.34, s.yaw); if (s.does === "plays") add(block, stone, x, y - 0.05, z, 0.5, 0.05, 0.2, s.yaw); }
}

export interface Who extends Partial<Omit<Somebody, "yaw">> { /** Degrees. */ yaw?: number; /** What they did before, for so many seconds. */ before?: Partial<Somebody>; /** How long ago the change was (s). */ since?: number }
interface Shot { who: Who[]; /** Seen from `far` metres, from the side `az` (degrees; 0: from where they look), from `up` metres, at `look` metres over the floor. */ az?: number; far?: number; up?: number; look?: number; fov?: number; at?: [number, number, number]; to?: [number, number, number]; w?: number; h?: number; hour?: number; eyes?: number; /** So long before the picture they do it already (s). */ s?: number; sun?: boolean; fresh?: boolean; form?: number }
const full = (p: Who, n: number): Somebody => ({ id: n, mask: (["leather", "brass", "glass", "veil"] as Mask[])[n % 4], x: 0, y: 0, z: 0, does: "stands", pace: 0, looks: null, at: null, seat: 0, speaks: 0, nods: 0, ...(p as object), yaw: ((p.yaw ?? 180)) * DEG }) as Somebody;
let clock = 40;
/** Lets them live for so long. */
function live(list: (time: number) => (Somebody | null)[], from: number, to: number, eye: readonly [number, number, number]): void { const dt = 1 / 60; for (let t = from; t < to; t += dt) { clock += dt; folk.update(list(t), light, inside ? (x, z, y) => inside!.house.floor(x, z, y) : () => 0, eye, clock, dt); } }
function draw(v: Shot): string {
  const w = v.w ?? 480, h = v.h ?? 640, hour = v.hour ?? 13; renderer.setPixelRatio(1); renderer.setSize(w, h, false); post.resize(w, h, w, h, 4); for (let i = 0; i < (hour === last ? 1 : 20); i++) lighting.update(hour, true); last = hour;
  look(v); const { dir, sun, direct } = lighting.light; uniforms.uSunAt.value.set(dir.x, dir.y, dir.z); if (v.sun === false) uniforms.uSunAt.value.set(0, -1, 0); uniforms.uSunTint_.value.copy(sun).multiplyScalar(dir.y > 0 && v.sun !== false ? direct : 0); uniforms.uEyeAt.value.copy(cam.position);
  const night = Math.max(0, Math.min(1, hour < 12 ? (6.6 - hour) / 0.9 : (hour - 17.4) / 0.9)); inside?.update(uniforms.uSunAt.value, lighting.light, cam.position, clock, night); mood.eyes = v.eyes ?? DAY + (LAMPS - DAY) * night;
  renderer.info.reset(); renderer.setRenderTarget(post.target); renderer.render(scene, cam); post.show(1, cam, null, lighting.light, mood as never, { glow: true, rays: false }); return "";
}
let last = -1;
function look(v: Shot): void { const a = (v.az ?? 20) * DEG, far = v.far ?? 3.2, y = v.look ?? 0.92; cam.aspect = (v.w ?? 480) / (v.h ?? 640); cam.fov = v.fov ?? 38; cam.updateProjectionMatrix(); if (v.at) cam.position.set(...v.at); else cam.position.set(Math.sin(a) * far, v.up ?? 1.5, Math.cos(a) * far); cam.lookAt(new Vector3(...(v.to ?? [0, y, 0]))); cam.updateMatrixWorld(); }
const eyeOf = (v: Shot): [number, number, number] => { look(v); const hour = v.hour ?? 13; dark = Math.max(0, Math.min(1, hour < 12 ? (6.6 - hour) / 0.9 : (hour - 17.4) / 0.9)); return v.form === 1 ? [0, 0, 40] : v.form === 0 ? [0, 1, 2] : [cam.position.x, cam.position.y, cam.position.z]; };
function begins(v: Shot): (t: number) => (Somebody | null)[] { const now = v.who.map((p, n) => full(p, n)), was = v.who.map((p, n) => p.before ? { ...now[n], ...p.before } : null); if (v.fresh !== false) folk.update([], light, () => 0, [0, 0, 0], clock, 0); return (t) => now.map((s, n) => { const o = t < -(v.who[n].since ?? 0) && was[n] ? was[n]! : s; if (o.pace > 0.05 && v.who[n].x === undefined) return { ...o, x: Math.sin(o.yaw) * o.pace * t, z: -Math.cos(o.yaw) * o.pace * t }; return o; }); }
function shot(v: Shot): string { const list = begins(v); live(list, -(v.s ?? 2.5), 0, eyeOf(v)); place(list(0)); draw(v); return canvas.toDataURL("image/png"); }
/** Several pictures in one, `cols` in a row. */
function sheet(all: Shot[], cols = 4): string { return tile(all.map((v) => () => { const list = begins(v); live(list, -(v.s ?? 2.5), 0, eyeOf(v)); place(list(0)); draw(v); }), all[0], cols); }
/** Several moments of the same (s after the beginning), side by side. */
function film(v: Shot, times: number[], cols = 4): string { const list = begins(v); let t = -(v.s ?? 2.5); return tile(times.map((to) => () => { live(list, t, to, eyeOf(v)); t = to; place(list(to)); draw(v); }), v, cols); }
function tile(all: (() => void)[], v: Shot, cols: number): string { const w = v.w ?? 480, h = v.h ?? 640, c = document.createElement("canvas"); c.width = w * Math.min(cols, all.length); c.height = h * Math.ceil(all.length / cols); const g = c.getContext("2d")!; all.forEach((f, k) => { f(); g.drawImage(canvas, k % cols * w, Math.floor(k / cols) * h); }); return c.toDataURL("image/png"); }
/** Milliseconds for one picture with ten of them. */
function measure(n = 1500): unknown { const does: Does[] = ["stands", "sits", "squats", "sleeps", "stirs", "kneads", "sews", "carries", "studies", "plays"], list = does.map((d, k) => full({ id: k + 3, does: d, x: k - 5, seat: d === "sits" ? 0.45 : 0, pace: k === 7 ? 1 : 0, at: d === "stirs" || d === "kneads" || d === "studies" || d === "plays" ? [k - 5, 0.9, 0.5] : null }, k)); let ms = 0; for (let i = 0; i < n * 2; i++) { const t = performance.now(); folk.update(list, light, () => 0, [0, 1.6, 4], i / 60, 1 / 60); if (i >= n) ms += performance.now() - t; } const come: number[] = []; for (let i = 0; i < 6; i++) { folk.update([], light, () => 0, [0, 1.6, 4], 0, 0); const t = performance.now(); folk.update(list.map((p) => ({ ...p, id: p.id + i * 17 })), light, () => 0, [0, 1.6, 4], 0, 1 / 60); come.push(+(performance.now() - t).toFixed(1)); } return { ms: ms / n, come, ...folk.numbers, built }; }

await begin(); Object.assign(window, { shot, sheet, film, measure, probe, folk: () => folk, hall: () => inside, dots(on: boolean): void { dots = on; }, renderer, __ready: true, built: () => built });
if (!q.has("bench")) {
  const DOES: Does[] = ["stands", "sits", "squats", "sleeps", "stirs", "kneads", "sews", "tends", "carries", "studies", "beckons", "points", "plays", "turns"], MASKS: Mask[] = ["leather", "brass", "glass", "veil", "green"], KEYS = "1234567890qert"; let az = 0.4, up = 0.2, far = 3.2, does = (q.get("does") ?? "stands") as Does, id = Number(q.get("id") ?? 0), mask = (q.get("mask") ?? "veil") as Mask, walk = false, x = 0, z = 0, yaw = Math.PI, was = performance.now(), nod = 0;
  addEventListener("keydown", (e) => { const k = KEYS.indexOf(e.key); if (k >= 0) does = DOES[k]; else if (e.key === "n") id++; else if (e.key === "m") mask = MASKS[(MASKS.indexOf(mask) + 1) % 5]; else if (e.key === "w") walk = !walk; else if (e.key === " ") nod = 1; }); addEventListener("pointermove", (e) => { if (e.buttons) { az -= e.movementX * 0.006; up = Math.min(1.3, Math.max(-0.1, up + e.movementY * 0.004)); } }); addEventListener("wheel", (e) => { far = Math.min(30, Math.max(0.6, far * (1 + e.deltaY * 0.001))); });
  const loop = (now: number): void => {
    const dt = Math.min(0.05, (now - was) / 1000); was = now; clock += dt; nod = Math.max(0, nod - dt / 0.8); if (walk) { yaw += dt * 0.5; x += Math.sin(yaw) * dt; z -= Math.cos(yaw) * dt; } const seat = does === "sits" ? 0.45 : 0, f = (a: number, y: number): [number, number, number] => [x + Math.sin(yaw) * a, y, z - Math.cos(yaw) * a], at = { stirs: f(0.5, 0.75), kneads: f(0.5, 0.88), tends: f(1.1, 0.15), studies: f(0.55, 1.45), points: f(3, 1.2), plays: f(0.55, 0.12), turns: f(0.55, 1.05 + 0.2 * Math.sin(clock * 2)) }[does as string] ?? null;
    const c: [number, number, number] = [x + Math.sin(yaw + Math.PI + az) * -far * Math.cos(up), 0.9 + Math.sin(up) * far, z + Math.cos(yaw + Math.PI + az) * far * Math.cos(up)]; folk.update([{ id, mask, x, y: seat, z, yaw, does, pace: walk ? 1 : 0, looks: does === "stands" ? c : null, at, seat, speaks: 0, nods: nod }], light, () => 0, c, clock, dt); draw({ who: [], at: c, to: [x, 0.9, z], w: innerWidth, h: innerHeight }); requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
/** For whoever cuts the clothes: what is seen from its inner side is red, what has no light at all blue. */
Object.assign(window, { sides(on: boolean): void { const m = (folk.group.children.find((c) => ((c as Mesh).material as ShaderMaterial).name === "folk") as Mesh).material as ShaderMaterial, end = "if (!gl_FrontFacing) oColour.rgb = vec3(0.4, 0.0, 0.0);\n}\n"; m.fragmentShader = m.fragmentShader.replace(end, "}\n"); if (on) m.fragmentShader = m.fragmentShader.replace(/\}\s*$/, end); m.needsUpdate = true; } });
