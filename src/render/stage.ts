// The stage on which the flight takes place: the dune sea, its sky and its light, drawn as finely
// as the device can do smoothly.
import { NoToneMapping, PCFShadowMap, PerspectiveCamera, Scene, WebGLRenderer, type Object3D } from "three";
import type { Stage, Veil } from "./api";
import type { Mood } from "./lens";
import { createDetail } from "./detail";
import { createGround } from "./ground";
import { createHeaven } from "./heaven";
import { createLighting, type Lighting } from "./light";
import { createPacer, SCALES } from "./pacer";
import { createOver } from "./over";
import { createPost } from "./post";
import { createSand } from "./sand";
import { createScatter } from "./scatter";
import { createSmoke } from "./smoke";
import { stormUniforms } from "./storm";
import { height } from "../world/dunes";
import type { Rock } from "../world/rocks";

export type Quality = 0 | 1 | 2 | 3;

/** What the levels of quality mean: cells of ground along a side, samples for smooth edges, real
 * pixels per CSS pixel and in all. */
const LEVELS = [
  { side: 128, samples: 2, ratio: 1.5, pixels: 1.1e6 },
  { side: 176, samples: 4, ratio: 2, pixels: 1.9e6 },
  { side: 240, samples: 4, ratio: 2.5, pixels: 3.8e6 },
  { side: 240, samples: 4, ratio: 3, pixels: 6e6 },
] as const;
/** A picture may take this long on the graphics card (ms) for a level to be chosen: two thirds of
 * what 60 a second allow, because a phone gets slower when it gets warm. */
const ROOM = 10.5;
/** The picture never gets coarser than this (real pixels per CSS pixel). */
const LEAST = 0.8;

export interface StageOptions {
  /** Start with this level and keep to it. Without it the stage chooses, and steps down if it must. */
  quality?: Quality;
  /** Lets the resolution follow the device (on by default). */
  pace?: boolean;
  /** Hour of the day, 0 to 24. */
  time?: number;
  /** The graphics card took everything away (true), or it is back and drawing goes on (false). */
  onLost?(lost: boolean): void;
}

/** Numbers for looking inside. Read only. */
export interface StageNumbers {
  quality: Quality;
  /** Share of the full resolution now in use. */
  scale: number;
  width: number; height: number;
  triangles: number;
  /** Strips of ground worked out for the last picture. */
  strips: number;
  /** All rings of ground are ready. */
  complete: boolean;
  /** Processor time of the last `draw` (ms), and what a picture took on the graphics card at the start. */
  work: number;
  took: number;
}

export type LandscapeStage = Stage & {
  readonly numbers: StageNumbers;
  /** Sun, moon, sky and haze as shaders read them, for others that stand in the same light. */
  readonly uniforms: Lighting["uniforms"];
  /** Share of the sun's and of the sky's light that the storm leaves for the aircraft. The ground knows by itself. */
  readonly dim: { sun: number; sky: number };
  /** What floats thinly in the air, drawn over the finished picture (see over.ts). */
  readonly over: Scene;
  /** What hangs before the scene and is drawn after it (the storm). */
  veil: Veil | null;
  /** What the moment feels like, for the last touches on the picture. */
  readonly mood: Mood;
  /** Rocks of the moment (the landing tables of a flight). Set it whenever they change; the islands
   * of the world the stage finds by itself. */
  tables: readonly Rock[];
  /** Share of the sun's or the moon's light (0 to 1) that reaches a place in the world. */
  lit(x: number, y: number, z: number): number;
  setQuality(level: Quality): void;
  /** Gets everything ready behind the loading screen: shaders, ground, and the level this device
   * can keep up. Place the camera first. Resolves when the next picture will be a smooth one. */
  warm(report?: (share: number) => void): Promise<void>;
  /** Largest difference between the drawn ground of a ring and `height` (m). Slow, for checking. */
  check(ring: number): { worst: number; mean: number };
};

export function createStage(canvas: HTMLCanvasElement, options: StageOptions = {}): LandscapeStage {
  const renderer = new WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: "high-performance" });
  renderer.toneMapping = NoToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.info.autoReset = false;
  const scene = new Scene(), camera = new PerspectiveCamera(70, 1, 0.4, 40000);
  camera.position.set(0, 80, 0);
  scene.add(camera);

  const touch = typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;
  let level: Quality = options.quality ?? (touch ? 1 : 2);
  const setLevel = (): void => {
    sand.setSide(LEVELS[level].side);
    for (const part of [sand, smoke, scatter]) (part as { setLevel?(l: number): void }).setLevel?.(level);
  };
  const lighting = createLighting(renderer, scene);
  Object.assign(lighting.uniforms, stormUniforms); // before anything takes them over
  const ground = createGround(renderer);
  const detail = createDetail(renderer, Math.min(touch ? 4 : 8, renderer.capabilities.getMaxAnisotropy()));
  const sand = createSand(ground, detail, lighting.uniforms);
  const smoke = createSmoke(ground, detail, sand.uniforms), scatter = createScatter(sand.uniforms, renderer);
  const heaven = createHeaven(renderer, lighting.uniforms, detail.veil);
  const post = createPost(renderer), over = createOver();
  scene.add(sand.mesh, heaven.mesh, smoke.mesh, scatter.group);
  setLevel();

  const origin = { x: 0, z: 0 };
  let cssW = 300, cssH = 150, lost = false, frame = 0, before = 0, warming = false, lastX = Infinity, lastZ = 0;
  const numbers: StageNumbers = { quality: level, scale: 1, width: 0, height: 0, triangles: 0, strips: 0, complete: false, work: 0, took: 0 };

  /** Real pixels per CSS pixel at the full resolution of the level. */
  const ratio = (): number => {
    const l = LEVELS[level], r = Math.min(typeof devicePixelRatio === "number" ? devicePixelRatio : 1, l.ratio);
    return Math.min(r, Math.sqrt(l.pixels / Math.max(1, cssW * cssH)));
  };
  const pacer = createPacer(() => ratio() * pacer.scale > LEAST);

  function fit(): void {
    const full = ratio(), now = Math.max(Math.min(full, LEAST), full * pacer.scale);
    renderer.setPixelRatio(full);
    renderer.setSize(cssW, cssH, false);
    const w = Math.max(2, Math.round(cssW * now)), h = Math.max(2, Math.round(cssH * now));
    post.resize(w, h, canvas.width, canvas.height, LEVELS[level].samples);
    numbers.scale = now / full; numbers.width = w; numbers.height = h; numbers.quality = level;
  }

  const onLost = (e: Event): void => { e.preventDefault(); lost = true; options.onLost?.(true); };
  const onBack = (): void => {
    lost = false;
    ground.lost(); detail.paint(); heaven.paint(); lighting.lost();
    pacer.restart(4);
    options.onLost?.(false);
  };
  canvas.addEventListener("webglcontextlost", onLost);
  canvas.addEventListener("webglcontextrestored", onBack);

  const stage: LandscapeStage = {
    over: over.scene,
    renderer, scene, camera, light: lighting.light, origin, numbers, uniforms: lighting.uniforms,
    time: options.time ?? 6.5,
    caster: null as Object3D | null, tables: [], dim: { sun: 1, sky: 1 }, veil: null as Veil | null, mood: { rush: 0, heat: 0, dust: 0, time: 0 },
    lit: (x, y, z) => lighting.reaches(x, y, z, ground.blockers),
    begin(eyeX, eyeZ) {
      // In whole steps that fit every ring, and only now and then.
      if (Math.abs(eyeX - origin.x) > 1536 || Math.abs(eyeZ - origin.z) > 1536) {
        origin.x = Math.round(eyeX / 1024) * 1024;
        origin.z = Math.round(eyeZ / 1024) * 1024;
      }
    },
    draw(t, dt) {
      if (lost) return;
      const began = performance.now(), real = (began - before) / 1000;
      before = began;
      if (options.pace !== false && !warming && real < 0.5) {
        if (pacer.tick(real)) fit();
        if (options.quality === undefined && level > 0 && pacer.spent && !pacer.trying && pacer.slowFor > 5) stage.setQuality((level - 1) as Quality);
      }
      renderer.info.reset();
      scene.updateMatrixWorld();
      camera.updateMatrixWorld();
      const p = camera.position, x = p.x + origin.x, z = p.z + origin.z;
      lighting.update(stage.time);
      const jumped = Math.hypot(x - lastX, z - lastZ) > 1500;
      lastX = x; lastZ = z;
      if (ground.blockers.follow(x, z, stage.tables, warming || jumped)) ground.renew();
      if (jumped) ground.restart();
      const aiming = ground.aim(lighting.angle, lighting.rise, lighting.climb);
      numbers.strips = ground.follow(x, z, aiming ? 2 : 3);
      numbers.complete = ground.map.rings.every((r) => !r.empty);
      lighting.follow(stage.caster, origin, ground.blockers, dt, stage.dim.sun);
      scene.environmentIntensity = stage.dim.sky;
      if (stage.caster) sand.skim(stage.caster.position.x + origin.x, stage.caster.position.y, stage.caster.position.z + origin.z, origin, t);
      sand.update(ground, camera, origin, height(x, z), t);
      smoke.update(camera, origin, ground.finest <= 3);
      scatter.update(camera, origin, stage.tables, warming || jumped);
      renderer.setRenderTarget(post.target);
      renderer.render(scene, camera);
      lighting.after();
      const hung = stage.veil;
      if (hung?.active) hung.render(renderer, { depth: post.target.depthTexture!, width: numbers.width, height: numbers.height }, camera, frame);
      post.show(frame++, camera, hung, lighting.light, stage.mood);
      over.draw(renderer, camera, post.target.depthTexture!);
      if (hung?.active) hung.after?.(renderer, camera);
      numbers.triangles = sand.triangles;
      numbers.work = performance.now() - began;
    },
    resize(width, height) {
      cssW = Math.max(1, width); cssH = Math.max(1, height);
      camera.aspect = cssW / cssH;
      camera.updateProjectionMatrix();
      pacer.pause(1.5);
      fit();
    },
    setQuality(next) {
      level = next;
      setLevel();
      pacer.restart(3);
      fit();
    },
    async warm(report = () => {}) {
      warming = true;
      try { await prepare(report); } finally { warming = false; }
    },
    check(ring) {
      const held = ground.map.rings[ring], got = ground.heights(ring), c = 2 ** ring / 2, n = Math.sqrt(got.length);
      let worst = 0, sum = 0, count = 0;
      for (let j = 0; j < n; j += 3) for (let i = 0; i < n; i += 3) {
        const wx = (held.x * 2 + (((i - held.x * 2) % n) + n) % n) * c, wz = (held.z * 2 + (((j - held.z * 2) % n) + n) % n) * c;
        const d = Math.abs(got[j * n + i] - height(wx, wz));
        worst = Math.max(worst, d); sum += d; count++;
      }
      return { worst, mean: sum / count };
    },
    dispose() {
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("webglcontextrestored", onBack);
      sand.dispose(); smoke.dispose(); scatter.dispose(); heaven.dispose(); ground.dispose(); detail.dispose(); lighting.dispose(); post.dispose();
      renderer.dispose();
    },
  };
  async function prepare(report: (share: number) => void): Promise<void> {
    // The shaders first, side by side where the browser can, so that the loading screen keeps moving.
    renderer.setRenderTarget(post.target);
    try { await renderer.compileAsync(scene, camera); } catch { /* they are built with the first picture then */ }
    renderer.setRenderTarget(null);
    try { await renderer.compileAsync(over.scene, camera); } catch { /* the same */ }
    report(0.35);
    const breathe = (): Promise<void> => new Promise((r) => setTimeout(r, 0));
    for (let i = 0; i < 24 && !(numbers.complete && numbers.strips === 0 && i > 1); i++) { stage.draw(0, 0); report(0.35 + 0.3 * Math.min(1, i / 6)); await breathe(); }
    if (options.quality !== undefined || options.pace === false) return;

    // How long does a picture really take? Reading one pixel back waits for the graphics card.
    const gl = renderer.getContext(), pixel = new Uint8Array(4);
    const wait = (): void => { renderer.setRenderTarget(null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel); };
    const measure = (): number => {
      stage.draw(0, 0); wait();
      const start = performance.now();
      stage.draw(0, 0); wait();
      const one = performance.now() - start;
      if (one > 40) return one;
      const from = performance.now();
      for (let i = 0; i < 4; i++) stage.draw(0, 0);
      wait();
      return (performance.now() - from) / 4;
    };
    const first = measure();
    report(0.8);
    // A sharper level only where the one before leaves clear room for it.
    let took = first;
    const next = (to: Quality): number => { stage.setQuality(to); return measure(); };
    if (first > ROOM) while (took > ROOM && level > 0) { took = next((level - 1) as Quality); await breathe(); }
    else while (level < 3 && took < ROOM * 0.7) {
      const up = (level + 1) as Quality, now = next(up);
      await breathe();
      if (now > ROOM) { stage.setQuality((up - 1) as Quality); break; }
      took = now;
    }
    numbers.took = took;
    // Still too slow on the lowest level: begin with fewer pixels instead of finding out in flight.
    let step = 0;
    while (step < SCALES.length - 1 && took * SCALES[step] ** 2 > ROOM && ratio() * SCALES[step] > LEAST) step++;
    pacer.restart(1.5, step);
    fit();
    stage.draw(0, 0); wait();
  }

  stage.resize(canvas.clientWidth || 300, canvas.clientHeight || 150);
  return stage;
}
