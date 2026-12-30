// The stage on which the flight takes place: the dune sea, its sky and its light, drawn as finely
// as the device can do smoothly.
import { clearAt, moveClouds } from "./clouds";
import { Matrix4, Euler, HalfFloatType, NoToneMapping, PCFShadowMap, PerspectiveCamera, Scene, Vector3, WebGLRenderer, WebGLRenderTarget, type Mesh, type Object3D, type Vector4 } from "three";
import type { Stage, Veil } from "./api";
import type { Mood } from "./lens";
import { createDetail } from "./detail";
import { createCalm } from "./calm";
import { createCarrier, deliver, type Piece } from "./pieces";
import { all, drawOnce, oneByOne, overAll, type Used } from "./early";
import { buildEach, kinds, type Built } from "./builder";
import { createGround } from "./ground";
import { createHeaven } from "./heaven";
import { createLighting, type Lighting } from "./light";
import { blamed, createPacer, leastOf, SCALES, stepFor, tooMuch } from "./pacer";
import { createLagoon } from "./lagoon";
import { createOver, overUniforms } from "./over";
import { createPost } from "./post";
import { createSand } from "./sand";
import { createScatter } from "./scatter";
import { slimUniforms } from "./slim";
import { tideUniforms } from "./strand.glsl";
import { roll, swellUniforms } from "./swell";
import { createSmoke } from "./smoke";
import { stormUniforms } from "./storm";
import { torchUniforms } from "./torch";
import { height } from "../world/dunes";
import { crustAt, depthOf, SALT } from "../world/lands";
import { levelAt, wetAt } from "../world/tide";
import { saltUniforms } from "./salt.glsl";
import { createStirs, type Stirs } from "./stirs";
import { createTwin, fineFor, mirrored, type Part } from "./twin";
import type { Rock } from "../world/rocks";

export type Quality = 0 | 1 | 2 | 3 | 4;
/** One value for each level of quality. */
export type PerLevel<T = number> = readonly [T, T, T, T, T];

/** What the levels of quality mean: cells of ground along a side, samples for smooth edges, real
 * pixels per CSS pixel and in all.
 * (The net of the ground is as coarse as it can be without showing at the skyline of a dune: with four samples to a
 * pixel nothing is as dear as triangles of a few pixels, and shape and shadow come from textures anyway. And more
 * than two and a half pixels to a CSS pixel nobody sees in a moving picture on a phone.)
 * The fifth is for large computers with a screen to match, as many pixels as 4K has: only whoever asks for it gets it, and never a phone. */
// (Not more than 120 cells: the sand is shaded with the data of the next finer ring, which reaches no farther.)
export const LEVELS: PerLevel<{ side: number; samples: number; ratio: number; pixels: number }> = [
  { side: 80, samples: 2, ratio: 1.5, pixels: 1.1e6 },
  { side: 88, samples: 4, ratio: 2, pixels: 2.1e6 }, // (a window as large as a common screen)
  { side: 104, samples: 4, ratio: 2.25, pixels: 2.9e6 },
  { side: 120, samples: 4, ratio: 2.6, pixels: 5e6 },
  { side: 120, samples: 4, ratio: 3, pixels: 8.3e6 },
];
/** The highest level draws at least so many pixels for every one along a side, if they are not too many in all. */
const FINER = 2;
/** How fine the mirror image of one's own aircraft may be on the water of the salt (pixels along a side). */
export const FINE: Record<"touch" | "desk", PerLevel> = { touch: [384, 384, 512, 768, 768], desk: [384, 512, 1024, 1536, 2048] };
/** So many pixels across has the mirror image of rocks and havens at most: it is as wide as the picture. A haven on thin posts falls apart into blocks if it has too few, or no smooth edges. */
export const WIDE: Record<"touch" | "desk", PerLevel> = { touch: [768, 768, 768, 1024, 1024], desk: [768, 1024, 1536, 1920, 2560] };
/** A picture may take this long on the graphics card (ms) for a level to be chosen, looking at the storm: nothing
 * else takes as long. Of the 16.7 that 60 a second allow this leaves a computer most of what it needs. */
const ROOM = 13;
/** Pixels of the first pictures on a computer, of which nobody knows yet how fast it is. */
const SMALL = 60000;
/** The same for a phone. It holds its full speed for some ten seconds only, then it would become too hot and goes at half
 * of it (measured on an iPhone 17). What it can keep up is what counts. */
const LASTING = 7;
/** For the sharper levels it needs more room still: once such a phone was warm it needed three times what it had at the start, and gave up all of the
 * sharpness and more, step by step, instead of keeping what it could have kept from the beginning (the same phone, on 1.1). */
const SHARP = 4.6;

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

/** Inside there is a glow round lamps, but no rays round the sun. */
const INDOORS = { glow: true, rays: false };

/** Parts of the work that can be left out, to find out what they cost. `pace`: resolution and level follow the device. */
export interface Probe { pace: boolean; scene: boolean; things: boolean; shadow: boolean; ground: boolean; after: boolean; glow: boolean; rays: boolean; /** Pictures from strip to strip of the clouds; 0: never. */ dome: number | undefined }

/** Numbers for looking inside. Read only. */
export interface StageNumbers {
  quality: Quality;
  /** Share of the full resolution now in use. */
  scale: number;
  /** The picture is less sharp than its level would have it, because this device cannot keep up. */
  softer: boolean;
  width: number; height: number;
  triangles: number;
  /** Strips of ground worked out for the last picture. */
  strips: number;
  /** All rings of ground are ready. */
  complete: boolean;
  /** Processor time of the last `draw` (ms), and what a picture took on the graphics card at the start. */
  work: number;
  took: number;
  /** What it took on each level that was tried then (0: not tried), looking at the storm. */
  tried: number[];
  /** Each shader and how long it took to build (only on computers), two small pictures (ms), and the graphics card's name. */
  built: Built[]; guess: number[]; card: string; /** How often the graphics card has forgotten everything, and what was being done each time. */ lost: number; fell: string[]; /** What is being done while it loads, and how long each shader took when it was first used (only on computers). */ phase: string; used: Used[];
  /** The scene's light is held in half the memory (see slim.ts). */
  slim: boolean;
  /** How much had to be given up because this device drew nothing: 0 nothing, 1 what saves memory, 2 smooth edges too. */
  plain: 0 | 1 | 2;
  /** Every change of level and resolution so far: when, to what, how long a picture took and how many came late. */
  story: string[];
  /** The first picture with each of the other lands' shaders, and how long it stood still. */
  firsts: string[];
  /** The shadows of the dunes are being worked out for the next place of the sun. */
  aiming: boolean;
  /** How far the shaders of the other lands are. */
  lands: Record<string, string>;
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
  /** Builds what the ground round a place needs, before one is taken there. */
  near(x: number, z: number): Promise<unknown>;
  /** Nobody would mind now if a picture took a second (`rest`), or if the processor were busy beside the pictures (`idle`): then the other lands are made ready (see covers.ts). */
  rest: boolean; idle: boolean;
  /** The water of the salt: what stirs it, and where its crust has broken. */
  readonly stirs: Stirs;
  /** Ash in the air, 0 to 1. */
  soot: number;
  /** What stands still and is seen in it as well. */
  still: readonly Object3D[];
  /** The player's own level: it stays, and only the resolution follows the device. Null: the stage chooses again. */
  hold(level: Quality | null): void;
  readonly probe: Probe;
  /** For measuring: another net of sand, other samples, another share of the resolution, until the next change of level. */
  force(side: number, samples: number, scale: number): void;
  /** The parts of the landscape by name, for measuring. */
  readonly parts: Record<string, Object3D>;
  /** Gets everything ready behind the loading screen: shaders, ground, and the level this device
   * can keep up. Place the camera first. Resolves when the next picture will be a smooth one. */
  /** For what only comes while the game runs: its shaders are built beside the pictures, and each is used once, one with each picture, in a single point. Then nothing stands still when
   * it is seen for the first time. `over`: it is drawn over the finished picture. (All of it has to be in its scene already, seen or not.) */
  early(things: Object3D, over?: boolean, /** Large shaders only while the picture stands still (calm.ts); "dark": never while it moves, however long that takes. */ calmly?: boolean | "dark"): Promise<void>;
  /** All of that at once: nobody sees anything just now. */
  hurry(): void;
  /** The room somebody is in, instead of the desert; null: outside. */
  room: Scene | null;
  /** Paints the small patterns, before anything is drawn with them: gently, a strip at a time (a phone has done it already). */
  paint(): Promise<void>;
  warm(report?: (share: number) => void): Promise<void>;
  /** Largest difference between the drawn ground of a ring and `height` (m). Slow, for checking. */
  check(ring: number): { worst: number; mean: number; x: number; z: number; drawn: number };
};

function cardOf(renderer: WebGLRenderer): string {
  const gl = renderer.getContext(), more = gl.getExtension("WEBGL_debug_renderer_info");
  return String(gl.getParameter(more ? more.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? "");
}
/** Whether the processor has to do the graphics card's work, by the name of what draws. */
export const noCard = (card: string): boolean => /swiftshader|llvmpipe|softpipe|basic render|software/i.test(card);

/** How many pixels a computer can draw in `most` ms, going by two small pictures; Infinity if it is enough for `all`. */
export function affordable(a: { n: number; ms: number }, b: { n: number; ms: number }, all: number, most: number, least: number): number {
  const each = b.n > a.n ? Math.max(0, (b.ms - a.ms) / (b.n - a.n)) : 0, always = b.ms - each * b.n;
  if (always + each * all <= most) return Infinity;
  return Math.min(all, Math.max(least, each > 0 ? (most - always) / each : least));
}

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
  // A computer may be anything from a large graphics card to none at all: there it begins with the least, very small.
  const careful = !touch && options.quality === undefined && options.pace !== false;
  // And whatever it is: while all is made ready the picture is small.
  const gently = !touch && options.pace !== false;
  let cap = gently ? SMALL : Infinity; // the most pixels there may be
  /** The highest level is not for phones, whatever anybody has written down. */
  const fair = (l: Quality): Quality => touch && l > 3 ? 3 : l;
  let level: Quality = fair(options.quality ?? (touch ? 1 : careful ? 0 : 2)), held = options.quality !== undefined;
  /** What the game itself has chosen last. (Never the highest: that is only for whoever asks for it.) */
  let best: Quality = level > 3 ? 3 : level;
  const setLevel = (): void => {
    sand.setSide(LEVELS[level].side);
    for (const part of [sand, smoke, scatter, heaven, lighting]) (part as { setLevel?(l: number): void }).setLevel?.(level);
  };
  const lighting = createLighting(renderer, scene);
  Object.assign(lighting.uniforms, stormUniforms, slimUniforms, torchUniforms); // before anything takes them over
  const ground = createGround(renderer);
  const detail = createDetail(renderer, Math.min(touch ? 4 : 8, renderer.capabilities.getMaxAnisotropy()), gently);
  swellUniforms.uChop.value = detail.chop;
  // (Built while the game runs, as if it were already part of the scene.)
  const late = (things: Object3D): Promise<unknown> => { const was = renderer.getRenderTarget(); renderer.setRenderTarget(post.target); const done = renderer.compileAsync(things, camera, sceneOf(things)); renderer.setRenderTarget(was); return done; };
  /** Where things hang: in a room's own scene, or in the desert. (A shader only fits the lights it was built with: one made ready under the sun would be built a second time indoors, just as somebody comes in.) */
  const sceneOf = (things: Object3D): Scene => { let top = things; while (top.parent) top = top.parent; return (top as Scene).isScene ? top as Scene : scene; };
  const heaven = createHeaven(renderer, lighting.uniforms, detail.veil), sand = createSand(ground, detail, lighting.uniforms, late, { ...heaven.sees, uLava: { value: detail.lava }, uRubble: { value: detail.rubble } });
  const lagoon = createLagoon(scene, sand.uniforms, late);
  const smoke = createSmoke(ground, detail, sand.uniforms), scatter = createScatter(sand.uniforms, renderer);
  const post = createPost(renderer), over = createOver();
  scene.add(sand.mesh, heaven.mesh, smoke.mesh, scatter.group);
  overUniforms.uTorn.value = detail.veil; overUniforms.uFar = sand.uniforms.uFar as { value: number };
  // Over the salt one's own aircraft is seen once more, upside down.
  const twin = createTwin(renderer, 384, 384, 5), part: Part = { x: 0, y: 0, w: 1, h: 1 }, ball = { x: 0, y: 0, z: 0, r: 0 };
  const fine = FINE[touch ? "touch" : "desk"], wide = WIDE[touch ? "touch" : "desk"]; let side = 384, across = 768;
  saltUniforms.uTwin.value = twin.texture; saltUniforms.uTwinAt.value = twin.at;
  const stirs = createStirs();
  let shown: Object3D | null = null, looked = 0;
  const calm = createTwin(renderer, 768, 320, 6), ahead = new Vector3();
  const moved = new Matrix4();
  /** Dust hangs this far before the line where the storm begins (m). */
  const DUSTY = 40;
  saltUniforms.uStill.value = calm.texture; saltUniforms.uStillAt.value = calm.at;
  /** Everything that stands still, as the water ahead shows it: only the part of the view below the horizon. */
  function mirrorStill(): void {
    saltUniforms.uStillOn.value = 0;
    const e = camera.position;
    if (!stage.still.length || e.y < SALT + 0.3 || depthOf("salt", e.x + origin.x, e.z + origin.z) < -2500) return;
    if (looked++ % 20 === 0) for (const o of stage.still) calm.show(o);
    camera.getWorldDirection(ahead);
    const p = camera.projectionMatrix.elements, up = camera.matrixWorld.elements, lean = Math.abs(up[1]) / Math.max(0.2, Math.abs(up[5])) * p[5] / p[0];
    const top = Math.min(1, -ahead.y / Math.max(0.05, Math.hypot(ahead.x, ahead.z)) * p[5] + lean + 0.02);
    if (top < -0.98) return;
    part.x = 0; part.w = 1; part.y = (top - 1) / 2; part.h = (top + 1) / 2;
    // (What the storm has swallowed stands in no water either.)
    const storm = lighting.uniforms.uStorm.value as Vector4, before = storm.w > 0 && (lighting.uniforms.uStormThin.value as number) > 0.5 ? storm.z - DUSTY : 1e6;
    if (before < 5) return;
    across = Math.max(768, fineFor(numbers.width, wide[level], across)); calm.fit(across, Math.round(across * 5 / 12), level < 2 ? 0 : 4);
    calm.draw(scene, camera, SALT, part, before < 9000 ? { x: storm.x, z: storm.y, before } : null);
    saltUniforms.uStillOn.value = 1;
  }
  /** Draws it where there is water to see it in. */
  function mirror(): boolean {
    const c = stage.caster, e = camera.position;
    saltUniforms.uTwinOn.value = 0;
    if (!c || c.position.y < SALT || e.y < SALT || depthOf("salt", c.position.x + origin.x, c.position.z + origin.z) < 0) return false;
    // Where the surface shows it: whether that is water, or near enough to some.
    const p = camera.projectionMatrix.elements, u = (e.y - SALT) / Math.max(1, e.y + c.position.y - 2 * SALT); saltUniforms.uLens.value = [p[0], p[5], 1 - u];
    const x = e.x + (c.position.x - e.x) * u + origin.x, z = e.z + (c.position.z - e.z) * u + origin.z, r = lighting.reach;
    if (![[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]].some(([a, b]) => { const k = crustAt(x + a, z + b); return k.water > 0 || k.thin > 0; })) return false;
    ball.x = c.position.x; ball.y = c.position.y; ball.z = c.position.z; ball.r = r;
    if (!mirrored(ball, camera, SALT, 0.008, part)) return false;
    if (shown !== c) { twin.show(c); shown = c; }
    /* (Standing on the water one looks at it from close by: there it is as large as the aircraft itself.) */ { side = fineFor(Math.max(part.w * numbers.width, part.h * numbers.height), fine[level], side); twin.fit(side, side, touch || level < 2 ? 0 : 4); }
    twin.draw(scene, camera, SALT, part);
    saltUniforms.uTwinOn.value = 1;
    return crustAt(x, z).water > 0.9;
  }
  const probe: Probe = { pace: true, scene: true, things: true, shadow: true, ground: true, after: true, glow: true, rays: true, dome: undefined };
  // Pages inside another page get only 30 pictures a second until somebody touches them, whatever they draw. So
  // nothing is judged before that.
  let touched = false;
  const wake = (): void => { if (touched) return; touched = true; pacer.restart(2, pacer.at); };
  for (const e of ["pointerdown", "keydown"]) addEventListener(e, wake, { once: true, capture: true });
  setLevel();

  const origin = { x: 0, z: 0 };
  let casting = false, shaded: Object3D | null = null;
  let cssW = 300, cssH = 150, lost = false, slept = false, frame = 0, before = 0, warming = false, lastX = Infinity, lastZ = 0, lastHour = NaN, hurry = 0;
  const numbers: StageNumbers = { quality: level, scale: 1, softer: false, width: 0, height: 0, triangles: 0, strips: 0, complete: false, work: 0, took: 0, tried: [0, 0, 0, 0], built: [], guess: [], lost: 0, fell: [], phase: "begins", used: [], card: cardOf(renderer), slim: slimUniforms.uStep.value.x > 0, plain: 0, firsts: [], story: [], lands: sand.covers.told, aiming: false };
  let first: { what: string; ms: number; left: number } | null = null;
  const told = (why: string): void => { numbers.story.push(Math.round(performance.now() / 1000) + "s L" + level + "×" + (pacer.scale).toFixed(2) + " " + why); if (numbers.story.length > 9) numbers.story.splice(1, 1); };
  const state = (): string => (pacer.avg * 1000).toFixed(1) + "ms " + Math.round(pacer.late * 100) + "%";
  let plain: 0 | 1 | 2 = 0;

  /** Real pixels per CSS pixel at the full resolution of the level, with so many in all at the most. */
  const ratio = (most = cap): number => {
    // (The highest one draws more than the screen can show, as far as its pixels go: four for each on an ordinary screen. Thin ropes, far posts and the grain of the sand are quiet and fine then, where one sample for each would flicker.)
    const l = LEVELS[level], own = typeof devicePixelRatio === "number" ? devicePixelRatio : 1, r = level > 3 && !touch ? Math.max(Math.min(own, l.ratio), FINER) : Math.min(own, l.ratio);
    return Math.min(r, Math.sqrt(Math.min(l.pixels, most) / Math.max(1, cssW * cssH)));
  };
  /** The picture never gets coarser than this. (Where no lower level can help any more sharpness is the last thing to give.) */
  const least = (): number => leastOf(ratio(), touch, held || level === 0);
  const pacer = createPacer(() => ratio() * pacer.scale > least(), (frame) => blamed(frame, numbers.took), touch);

  function fit(): void {
    const full = ratio(), now = Math.max(Math.min(full, least()), full * pacer.scale);
    // A computer's window gets every pixel it has, whatever the picture is drawn with: else the browser would stretch it, and
    // it does that worse than the last pass. (A weak one is spared that.)
    const own = touch || cap < Infinity ? full : Math.max(Math.min(full, devicePixelRatio || 1), Math.min(devicePixelRatio || 1, 2, Math.sqrt(4.2e6 / Math.max(1, cssW * cssH))));
    renderer.setPixelRatio(own);
    renderer.setSize(cssW, cssH, false);
    const w = Math.max(2, Math.round(cssW * now)), h = Math.max(2, Math.round(cssH * now));
    post.resize(w, h, canvas.width, canvas.height, plain > 1 ? 0 : LEVELS[level].samples);
    numbers.scale = now / full; numbers.softer = now < ratio(Infinity) * 0.99; numbers.width = w; numbers.height = h; numbers.quality = level;
  }

  /** The highest level asks for a lot of memory, and nobody can know beforehand whether a card has it. So whenever one of its large pictures has got another size, the card is asked whether that went well
   * (once, for asking waits for it, and with the picture after: they are only made when something is drawn into them). If it did not, or if it forgets everything, the game goes on with the level below,
   * as if that had been chosen. */
  let cramped = false, weighed = 0, due = false;
  const weight = (): number => numbers.width * numbers.height + across + side + (stage.veil?.active ? (stage.veil.texture.image as { width: number }).width : 0);
  const listen = (): void => { const gl = renderer.getContext(); for (let n = 0, e = gl.getError(); e && n < 9; n++, e = gl.getError()) if (e === gl.OUT_OF_MEMORY || e === gl.INVALID_FRAMEBUFFER_OPERATION) cramped = true; };
  /** (What went wrong before says nothing about the highest level.) */
  const forget = (): void => { listen(); cramped = due = false; weighed = 0; };
  const retreat = (why: string): void => { cramped = due = false; level = 3; setLevel(); pacer.restart(3); fit(); told(why); };

  /** What is to be used for the first time, one with each picture. */
  const soon: { mesh: Mesh; above: boolean; into: Scene; /** Since when it waits for a calm moment (ms); 0: it does not. */ since: number; done: () => void }[] = [], quiet = createCalm(), used = new WeakSet<object>();
  const large = (m: Mesh): boolean => ((m.material as { fragmentShader?: string }).fragmentShader?.length ?? 0) > 9000;
  /** With what a thing is drawn, as soon as that has been built. */
  const shaderOf = (m: Mesh): object | undefined => (renderer.properties.get(m.material as object) as { currentProgram?: object }).currentProgram;
  /** What of it is large goes to the graphics card before that, so much with each picture (pieces.ts). */
  const carry = createCarrier(renderer, camera), pieces: (Piece & { of: Object3D; into: Scene })[] = [];
  function useOne(dark = false): void {
    if (deliver(pieces, (p) => sceneOf(p.of) === p.into)) return;
    // (A house that has been let go of meanwhile is not taken up again.)
    for (let k = soon.length - 1; k >= 0; k--) if (!soon[k].above && sceneOf(soon[k].mesh) !== soon[k].into) soon.splice(k, 1)[0].done();
    const next = soon.findIndex((q) => { const with_ = shaderOf(q.mesh); return !q.since || dark || !!with_ && used.has(with_) || quiet.may(q.since, large(q.mesh) || q.since === Infinity); }); if (next < 0) return;
    const [one] = soon.splice(next, 1), { target } = post, began = performance.now();
    // (Onto the screen only together with a picture: alone, the browser would show nothing but this one point.)
    if (one.above) { renderer.setRenderTarget(null); renderer.setScissorTest(true); renderer.setScissor(0, 0, 1, 1); drawOnce(renderer, over.scene, camera, one.mesh); renderer.setScissorTest(false); }
    else { target.scissorTest = true; target.scissor.set(0, 0, 1, 1); renderer.setRenderTarget(target); drawOnce(renderer, one.into, camera, one.mesh); target.scissorTest = false; target.scissor.set(0, 0, target.width, target.height); renderer.setRenderTarget(null); }
    { const with_ = shaderOf(one.mesh); if (with_ && !used.has(with_)) { used.add(with_); if (one.since) { /* (Asking for a mistake waits until it is really done: else the card would only take note of it, and the next would come on top.) */ listen(); quiet.did(performance.now() - began, large(one.mesh)); } } }
    one.done();
  }
  let painted = !gently, loading = true; // the small patterns of the sand and all else; until everything is ready for the first time
  /** Who waits for the graphics card to be there again. */
  let waits: (() => void)[] = [];
  const onLost = (e: Event): void => {
    e.preventDefault(); lost = true; slept = document.hidden; numbers.lost++; numbers.fell.push(Math.round(performance.now() / 1000) + "s " + numbers.phase + " " + ((e as WebGLContextEvent).statusMessage || ""));
    if (!warming && !loading) options.onLost?.(true); // (else it is seen to there)
  };
  const onBack = (): void => {
    lost = false;
    if (level > 3 && !slept) retreat("lost"); // (a computer that has slept forgets everything, too; that says nothing about the level)
    ground.lost(); if (gently) painted = false; else detail.paint(); heaven.paint(); lighting.lost();
    const all = waits; waits = [];
    if (warming || loading) { for (const f of all) f(); return; }
    // (Everything has to be built anew. All at once would be too much for it once more.)
    warming = true;
    void rouse().catch(() => {}).then(() => { warming = false; numbers.phase = "flies"; pacer.restart(4); if (!lost) options.onLost?.(false); });
  };
  canvas.addEventListener("webglcontextlost", onLost);
  canvas.addEventListener("webglcontextrestored", onBack);

  const stage: LandscapeStage = {
    over: over.scene, probe, parts: { sand: sand.mesh, sky: heaven.mesh, smoke: smoke.mesh, stones: scatter.group },
    renderer, scene, camera, light: lighting.light, origin, numbers, uniforms: lighting.uniforms,
    time: options.time ?? 6.5,
    caster: null as Object3D | null, tables: [], dim: { sun: 1, sky: 1 }, veil: null as Veil | null, mood: { rush: 0, heat: 0, dust: 0, time: 0, cabin: 0, eyes: 1, near: 0 },
    lit: (x, y, z) => lighting.reaches(x, y, z, ground.blockers),
    begin(eyeX, eyeZ) {
      // In whole steps that fit every ring, and only now and then.
      if (Math.abs(eyeX - origin.x) > 1536 || Math.abs(eyeZ - origin.z) > 1536) {
        const x0 = origin.x, z0 = origin.z;
        origin.x = Math.round(eyeX / 1024) * 1024;
        origin.z = Math.round(eyeZ / 1024) * 1024;
        saltUniforms.uHungAt.value.multiply(moved.makeTranslation(origin.x - x0, 0, origin.z - z0));
      }
    },
    draw(t, dt) {
      if (lost) return;
      const began = performance.now(), real = (began - before) / 1000;
      before = began;
      if (due) { due = false; listen(); if (cramped && level > 3) retreat("no room"); } else if (level > 3 && weight() !== weighed) { weighed = weight(); due = true; }
      // How long the first picture with a new shader stood still. (It shows one, two or three pictures later.)
      if (first) { first.ms = Math.max(first.ms, real * 1000); if (--first.left < 0) { numbers.firsts.push(first.what + " " + first.ms.toFixed(0) + "ms"); first = null; } }
      if (options.pace !== false && probe.pace && touched && !warming && real < 0.5) {
        const how = state();
        if (pacer.tick(real)) { fit(); told(how); }
        // (A level the player has chosen stays, with all that it shows. Only its sharpness gives way, or it would stutter.)
        if (!held && level > 0 && tooMuch(pacer)) {
          const now = ratio() * pacer.scale;
          level = (level - 1) as Quality;
          setLevel();
          pacer.restart(3, stepFor(now, ratio()));
          fit(); told(how);
        }
      }
      renderer.info.reset(); quiet.step(camera.position, camera.quaternion);
      // Inside of a room nothing of the desert is worked out or drawn, but for the light of the day.
      if (stage.room) {
        camera.updateMatrixWorld(); lighting.update(stage.time, false); lastHour = stage.time;
        renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(post.target); renderer.render(stage.room, camera);
        post.show(frame++, camera, null, lighting.light, stage.mood, INDOORS); if ((soon.length || pieces.length) && !warming) useOne();
        numbers.work = performance.now() - began; return;
      }
      scene.updateMatrixWorld();
      camera.updateMatrixWorld();
      const p = camera.position, x = p.x + origin.x, z = p.z + origin.z;
      // After a crash the next flight begins at another hour, while the picture is covered: light and
      // shadows must have changed over before it can be seen again. (New light read with the shadows of the
      // old one shows saw teeth along the crests.)
      const jumped = Math.hypot(x - lastX, z - lastZ) > 1500, leap = Math.abs(stage.time - lastHour);
      if (Math.min(leap, 24 - leap) > 0.3) hurry = 16; else if (hurry > 0) hurry--;
      { const tide = tideUniforms.uTide.value as number[]; tide[0] = levelAt(stage.time); tide[1] = Math.max(-0.1, wetAt(stage.time)); } // (what lies low never quite dries)
      roll(t);
      lighting.soot = stage.soot;
      lighting.update(stage.time, hurry > 0);
      moveClouds(stage.time, origin);
      heaven.dome.update(renderer, p, origin, jumped || hurry === 7 || hurry === 1, probe.dome); // (by then the new light is there)
      lastX = x; lastZ = z; lastHour = stage.time;
      if (ground.blockers.follow(x, z, stage.tables, warming || jumped)) ground.renew();
      if (jumped) ground.restart();
      if (probe.ground) {
        const aiming = ground.aim(lighting.angle, lighting.rise, lighting.climb, hurry > 0);
        numbers.strips = ground.follow(x, z, aiming ? 2 : 3); numbers.aiming = aiming;
      }
      numbers.complete = ground.map.rings.every((r) => !r.empty);
      const flying = stage.caster?.position, clear = flying ? clearAt(flying.x + origin.x, flying.y, flying.z + origin.z, lighting.light.dir) : 1;
      lighting.follow(stage.caster, origin, ground.blockers, dt, stage.dim.sun * clear);
      scene.environmentIntensity = stage.dim.sky;
      if (stage.caster) sand.skim(stage.caster.position.x + origin.x, stage.caster.position.y, stage.caster.position.z + origin.z, origin, t);
      stirs.update(origin, dt);
      sand.covers.rest = stage.rest; sand.covers.idle = stage.idle;
      sand.update(ground, camera, origin, height(x, z), t, stage.mood.near);
      // (The water of the bays after the land it lies in, and never in the same picture as that.)
      { const { firsts, told } = sand.covers; lagoon.update(p, origin, firsts || first ? "busy" : told.coast !== "ready" ? "plain" : stage.rest ? "rest" : stage.idle ? "idle" : "plain"); const what = firsts || lagoon.firsts; if (what) first = { what, ms: 0, left: 4 }; }
      smoke.update(camera, origin, ground.finest <= 3);
      scatter.update(camera, origin, stage.tables, warming || jumped);
      const onWater = probe.scene && probe.things && mirror();
      if (probe.scene && probe.things) mirrorStill();
      if (onWater) lighting.uniforms.uShadeOn.value = 0; // (on a mirror nobody sees a shadow)
      renderer.shadowMap.autoUpdate = probe.shadow;
      if (probe.scene) {
        scene.visible = probe.things;
        renderer.setRenderTarget(post.target);
        renderer.render(scene, camera);
        scene.visible = true;
      }
      // The soft shadow on the sand is made for every second picture, and moves along with the aircraft in the one between: that
      // saves a phone that has slowed down two targets. (Not so the sharp one on the aircraft itself: there one sees it shimmer.)
      if (probe.shadow && !onWater && (warming || jumped || stage.caster !== shaded || (casting = !casting))) lighting.after();
      shaded = stage.caster;
      if (!probe.after) return;
      const hung = stage.veil;
      if (hung?.active) hung.render(renderer, { depth: post.target.depthTexture!, width: numbers.width, height: numbers.height }, camera, frame);
      // (The water of the salt shows it in the next picture.)
      saltUniforms.uHungOn.value = hung?.active ? 1 : 0;
      if (hung?.active) { saltUniforms.uHung.value = hung.texture; saltUniforms.uHungAt.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); }
      post.show(frame++, camera, hung, lighting.light, stage.mood, probe);
      over.draw(renderer, camera, post.target.texture, post.target.depthTexture!, hung?.active ? hung.texture : null);
      if (hung?.active) hung.after?.(renderer, camera);
      if ((soon.length || pieces.length) && !warming) useOne();
      numbers.triangles = sand.triangles; numbers.lands = sand.covers.told;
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
      if (next > 3) forget();
      level = fair(next);
      setLevel();
      pacer.restart(3);
      fit();
    },
    near: (x, z) => Promise.all([sand.covers.near(x, z), lagoon.near(x, z)]), rest: false, idle: false, stirs, soot: 0, still: [], room: null as Scene | null,
    force(side, samples, scale) {
      sand.setSide(side);
      post.resize(Math.round(cssW * ratio() * scale), Math.round(cssH * ratio() * scale), canvas.width, canvas.height, samples);
    },
    hold(own) {
      held = own !== null;
      stage.setQuality(own ?? best);
    },
    hurry() { for (let k = 0; k < 400 && (soon.length || pieces.length); k++) useOne(true); },
    async early(things, above = false, calmly: boolean | "dark" = false) {
      // (What is there now, and not what somebody hangs beside it while its shaders are being built: that would be drawn without having been brought in pieces.)
      const into = sceneOf(things), meshes = kinds(things);
      if (above) { const was = renderer.getRenderTarget(); renderer.setRenderTarget(null); const done = renderer.compileAsync(things, camera, over.scene); renderer.setRenderTarget(was); await done.catch(() => {}); }
      else {
        const all = carry(things).map((p) => ({ ...p, of: things, into })), there = all.length ? new Promise<void>((done) => { pieces.push(...all, { bytes: 0, go: () => { done(); return false; }, of: things, into }); }) : null;
        await late(things).catch(() => {}); await there;
      }
      await Promise.all(meshes.map((mesh) => new Promise<void>((done) => { soon.push({ mesh, above, into, since: calmly === "dark" ? Infinity : calmly ? performance.now() : 0, done }); })));
    },
    async paint() {
      for (let go = 0; !painted && go < 3; go++) {
        const before = numbers.lost; numbers.phase = "paints"; await settled();
        for (const _ of detail.strips(8)) { await settled(); if (lost) break; }
        await new Promise((r) => setTimeout(r, 30));
        if (!lost && numbers.lost === before) painted = true; else if (!(await home())) return;
      }
    },
    async warm(report = () => {}) {
      warming = true;
      try { await prepare(report); loading = false; } finally { warming = false; }
    },
    check(ring) {
      const held = ground.map.rings[ring], got = ground.heights(ring), c = 2 ** ring / 2, n = Math.sqrt(got.length);
      let worst = 0, sum = 0, count = 0, x = 0, z = 0, drawn = 0;
      for (let j = 0; j < n; j += 3) for (let i = 0; i < n; i += 3) {
        const wx = (held.x * 2 + (((i - held.x * 2) % n) + n) % n) * c, wz = (held.z * 2 + (((j - held.z * 2) % n) + n) % n) * c;
        const d = Math.abs(got[j * n + i] - height(wx, wz));
        if (d > worst) { worst = d; x = wx; z = wz; drawn = got[j * n + i]; }
        sum += d; count++;
      }
      return { worst, mean: sum / count, x, z, drawn };
    },
    dispose() {
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("webglcontextrestored", onBack);
      sand.dispose(); lagoon.dispose(); twin.dispose(); calm.dispose(); smoke.dispose(); scatter.dispose(); heaven.dispose(); ground.dispose(); detail.dispose(); lighting.dispose(); post.dispose();
      renderer.dispose();
    },
  };
  /** Builds all shaders that are not there yet: on a phone side by side, on a computer a few at a time. */
  let building: Promise<unknown> = Promise.resolve(), onBuilt = (_left: number): void => {};
  const buildAll = (): Promise<unknown> => building = building.then(async () => {
    // What shines mirrors the sky: without it those shaders would be built now, and once more with the first picture.
    lighting.update(stage.time);
    const into = (target: WebGLRenderTarget | null) => (): void => { renderer.setRenderTarget(target); };
    if (touch) {
      into(post.target)();
      const each: Promise<unknown>[] = [renderer.compileAsync(scene, camera), renderer.compileAsync(all(), camera)];
      into(null)();
      each.push(renderer.compileAsync(over.scene, camera));
      await Promise.all(each);
      return;
    }
    const atOnce = (navigator.hardwareConcurrency ?? 4) > 4 ? 2 : 1;
    for (const [things, target] of [[scene, post.target], [all(), post.target], [over.scene, null]] as const) await buildEach(renderer, camera, things, into(target), atOnce, numbers.built, (left) => onBuilt(left));
    into(null)();
  }).catch(() => { /* they are built with the first picture then */ });

  /** Whether the finished picture is one single colour, as it is when something in it does not work here. */
  function blank(): boolean {
    stage.draw(0, 0);
    const gl = renderer.getContext(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, p = new Uint8Array(4);
    renderer.setRenderTarget(null);
    let least = 255, most = 0;
    for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) {
      gl.readPixels(Math.floor((i + 0.5) / 6 * w), Math.floor((j + 0.5) / 6 * h), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, p);
      for (let c = 0; c < 3; c++) { least = Math.min(least, p[c]); most = Math.max(most, p[c]); }
    }
    return most - least < 5;
  }
  /** The graphics card has done all it was told to do (or has forgotten it). */
  async function settled(): Promise<void> {
    const gl = renderer.getContext() as WebGL2RenderingContext, sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush();
    if (sync) { for (const from = performance.now(); performance.now() - from < 20000 && !gl.isContextLost() && gl.getSyncParameter(sync, gl.SYNC_STATUS) !== gl.SIGNALED;) await new Promise((r) => setTimeout(r, 2)); gl.deleteSync(sync); }
    else await new Promise((r) => setTimeout(r, 20));
  }
  /** Builds all shaders and, on a computer, uses each of them once for itself (see oneByOne). */
  async function rouse(): Promise<void> {
    if (!painted) { await stage.paint(); heaven.paint(); lighting.lost(); }
    numbers.phase = "builds"; await buildAll();
    if (!gently) return;
    numbers.phase = "first use";
    const { target } = post, spare = new WebGLRenderTarget(4, 4, { type: HalfFloatType, depthBuffer: false }), gone = (): boolean => lost, was = target.scissorTest;
    try {
      target.scissorTest = true; target.scissor.set(0, 0, 1, 1);
      await oneByOne(renderer, scene, camera, () => renderer.setRenderTarget(target), settled, gone, numbers.used);
      target.scissorTest = was; target.scissor.set(0, 0, target.width, target.height);
      await oneByOne(renderer, all(), camera, () => renderer.setRenderTarget(spare), settled, gone, numbers.used);
      await oneByOne(renderer, over.scene, camera, () => { renderer.setRenderTarget(null); renderer.setScissorTest(true); renderer.setScissor(0, 0, 1, 1); }, settled, gone, numbers.used);
    } finally { target.scissorTest = was; target.scissor.set(0, 0, target.width, target.height); renderer.setScissorTest(false); renderer.setRenderTarget(null); spare.dispose(); }
  }
  /** Waits until the graphics card is there again, but not for ever. */
  const home = (): Promise<boolean> => new Promise((r) => { if (!lost) { r(true); return; } const late = setTimeout(() => r(false), 15000); waits.push(() => { clearTimeout(late); r(true); }); });
  async function prepare(report: (share: number) => void): Promise<void> {
    for (let go = 0; ; go++) {
      const before = numbers.lost;
      await makeReady(report, go > 0);
      await settled(); await new Promise((r) => setTimeout(r, 30)); // (it is told a moment later)
      if (!lost && numbers.lost === before) { numbers.phase = "flies"; return; }
      if (go > 1 || !(await home())) throw new Error("the graphics card forgets everything: " + numbers.fell.join(", "));
    }
  }
  /** `again`: it was all lost on the way, so that nothing is tried out any more. */
  async function makeReady(report: (share: number) => void, again: boolean): Promise<void> {
    // (Nobody knows how many are still to come: the line goes on a little with each.)
    let share = 0;
    onBuilt = () => report(share += (0.35 - share) * 0.05);
    await rouse();
    // (A phone finishes a shader only with the first picture that needs it, and holds that one up for a quarter of a second: so there all lands are built now.)
    await sand.covers.near(camera.position.x + origin.x, camera.position.z + origin.z, touch ? Infinity : undefined);
    await lagoon.near(camera.position.x + origin.x, camera.position.z + origin.z, touch ? Infinity : undefined);
    report(0.35);
    const breathe = (): Promise<void> => new Promise((r) => setTimeout(r, 0));
    numbers.phase = "first pictures";
    for (let i = 0; i < 24 && !(numbers.complete && numbers.strips === 0 && i > 1); i++) { stage.draw(0, 0); report(0.35 + 0.3 * Math.min(1, i / 6)); await (gently ? settled() : breathe()); }
    numbers.phase = "looks";
    // Nobody could try this on every phone. If there is no picture, it is drawn in a plainer way.
    while (plain < 2 && !lost && blank() && !renderer.getContext().isContextLost()) {
      numbers.plain = plain = (plain + 1) as 1 | 2;
      if (plain === 1) post.plain(); else fit();
      numbers.slim = false;
      await breathe();
    }
    // Now all that this moment does not show, into one point of the picture.
    const { target } = post;
    numbers.phase = "all at once";
    target.scissorTest = true; target.scissor.set(0, 0, 1, 1);
    renderer.setRenderTarget(target); drawOnce(renderer, scene, camera);
    target.scissorTest = false; target.scissor.set(0, 0, target.width, target.height);
    await breathe();
    renderer.setScissorTest(true); renderer.setScissor(0, 0, 1, 1); renderer.setRenderTarget(null);
    drawOnce(renderer, over.scene, camera); drawOnce(renderer, overAll(), camera);
    renderer.setScissorTest(false);
    post.early(camera);
    await breathe();
    numbers.phase = "full size";
    const full = async (): Promise<void> => { if (cap === Infinity || lost) return; cap = Infinity; fit(); stage.draw(0, 0); await settled(); };
    if (options.quality !== undefined || options.pace === false) return full();
    // (Whoever draws nothing takes no time at all: that would pass for the fastest of all computers.)
    if (lost) return;
    if (careful && again) { cap = SMALL * 8; fit(); best = level; pacer.restart(4); return; }
    numbers.phase = "tries";

    // How long does a picture really take? Always looked at with the storm filling much of it, or the level
    // would hang on which way a flight happens to begin.
    const storm = lighting.uniforms.uStorm.value as Vector4, ahead = camera.quaternion.clone();
    if (storm.w > 0) camera.quaternion.setFromEuler(new Euler(-0.06, Math.atan2(storm.x, storm.y) + 0.4, 0, "YXZ"));
    // (It went out of the picture in the views before, and only comes back when it is moved.)
    if (storm.w > 0 && stage.veil) stage.veil.active = true;
    // Reading one pixel back waits for the graphics card.
    const gl = renderer.getContext(), pixel = new Uint8Array(4);
    const wait = (): void => { renderer.setRenderTarget(null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel); };
    const measure = (): number => numbers.tried[level] = timed();
    const timed = (): number => {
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
    // (A graphics card that has rested runs slowly at first, to save power: it is woken up before anything is judged.)
    for (const from = performance.now(); performance.now() - from < 600;) { for (let i = 0; i < 3; i++) stage.draw(0, 0); wait(); await breathe(); }
    // A phone that was at rest shows too much time even so. A little too sharp to begin with is put right in
    // flight within seconds; too coarse is what one sees all the time. So it goes down late, and up only with room.
    const most = touch ? 22 : ROOM, room = touch ? LASTING : ROOM * 0.7;
    if (careful) {
      // Two small pictures tell what a large one would take, without ever drawing one that is too much: on a weak
      // computer a single one can hold up everything else for seconds.
      const area = cssW * cssH, count = (): number => canvas.width * canvas.height, a = timed(), n = count();
      cap = SMALL * 4; fit();
      const b = timed(), m = count();
      cap = Infinity;
      cap = lost ? SMALL : affordable({ n, ms: a }, { n: m, ms: b }, area * ratio() ** 2, most, area / 4);
      fit();
      if (lost) return;
      numbers.guess = [a, b].map((ms) => Math.round(ms * 10) / 10);
      await breathe();
    }
    const first = measure();
    report(0.8);
    // A sharper level only where the one before leaves clear room for it.
    let took = first;
    const next = (to: Quality): number => { stage.setQuality(to); return measure(); };
    if (first > most) while (took > most && level > 0) { took = next((level - 1) as Quality); await breathe(); }
    else while (level < 3 && took < room && cap === Infinity && !lost) {
      const up = (level + 1) as Quality, now = next(up);
      await breathe();
      if (now > (touch ? up > 1 ? SHARP : LASTING : ROOM)) { stage.setQuality((up - 1) as Quality); break; }
      took = now;
    }
    numbers.took = took;
    // Still too slow on the lowest level: begin with fewer pixels instead of finding out in flight.
    let step = 0;
    while (step < SCALES.length - 1 && took * SCALES[step] ** 2 > most && ratio() * SCALES[step] > least()) step++;
    best = level;
    pacer.restart(1.5, step);
    fit(); told("start");
    camera.quaternion.copy(ahead);
    stage.draw(0, 0); wait();
  }

  if (level > 3) forget();
  stage.resize(canvas.clientWidth || 300, canvas.clientHeight || 150);
  // As soon as everybody has put their things into the scene: it goes on while the processor paints the rocks.
  void Promise.resolve().then(buildAll);
  return stage;
}
