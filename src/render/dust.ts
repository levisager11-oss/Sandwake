// Sand in the air: thrown up by the wings and by a landing, rushing past the camera, turning in
// the rising columns, with the birds that circle there and so show from far away where the air climbs.
import {
  AddEquation, BufferAttribute, BufferGeometry, CustomBlending, DoubleSide, DynamicDrawUsage, Group, InstancedBufferAttribute,
  InstancedBufferGeometry, LineSegments, Mesh, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, Vector2, Vector3,
} from "three";
import type { World } from "../core/types";
import type { Flight } from "../flight/flight";
import { columnsNear, type Column } from "../world/air";
import { draughtAt } from "../world/canyon";
import { height, WIND, WIND_SPEED } from "../world/dunes";
import { frontAt } from "../world/front";
import { floorAt, landAt, type Floor } from "../world/lands";
import type { Light, Stage } from "./api";
import { BEFORE_GLSL, OVER_GLSL, overUniforms } from "./over";

const PUFFS = 340, GRAINS = 900, PER_COLUMN = 54, COLUMNS = 3, BIRDS = 7;
/** So many times as many puffs and grains on the highest level; and each puff is thinner, or nobody would see the sand they are about to land on. */
const MORE = 2, THINNER = 0.7;
/** Side of the box of grains that travels with the camera (m). */
const BOX = 70;

const LIT = /* glsl */ `
uniform vec3 uSunDir, uSun, uSky, uBounce, uTint; uniform vec2 uDim; uniform float uDrops;
// Dust glows when the sun is behind it and stays the colour of the sand otherwise.
// sunny: how much of the direct light arrives where it hangs.
vec3 dustLight(vec3 toEye, float sunny) {
  float c = dot(-toEye, uSunDir);
  float ahead = 0.2 / pow(max(1.36 - 1.2 * c, 0.05), 1.5) + 0.62;
  // (Drops swallow nothing: what comes in goes out again, and most of it straight on. Before a low sun they shine, and against the sky they are never darker than it.)
  return uTint * (uSun * ahead * (0.32 + 0.20 * uDrops) * uDim.x * sunny + (uSky * (0.45 + 0.55 * uDrops) + uBounce * 0.45) * uDim.y);
}`;
const OUT = /* glsl */ `
#include <tonemapping_fragment>
#include <colorspace_fragment>`;

const premultiplied = { transparent: true, depthWrite: false, depthTest: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor } as const;

/** The colour of what flies up from each kind of ground. (On water it is spray: drops that fall back at once.) */
const TINTS = { sand: [0.9, 0.79, 0.66], salt: [0.97, 0.96, 0.94], water: [0.86, 0.90, 0.94], sea: [0.88, 0.93, 0.95], ash: [0.30, 0.285, 0.275], red: [0.86, 0.55, 0.38] } as const;
const FLAKE = new Vector3(0.66, 0.64, 0.62);
/** What lies on the dry ground of a land. */
const dustOf = (floor: Floor, x: number, z: number): keyof typeof TINTS => { if (floor !== "sand") return floor; const { land, share, depth } = landAt(x, z); if (land === "black") { const f = frontAt(x, z, depth); return f.far > 100 * f.sand ? "ash" : "sand"; } return share < 0.5 ? "sand" : land === "canyon" ? "red" : "sand"; };

interface Puff { x: number; y: number; z: number; vx: number; vy: number; vz: number; age: number; life: number; size: number; grow: number; dense: number; ground: number; seed: number; sunny: number; drops: boolean; falls?: boolean }

export interface Dust {
  /** What is solid (the birds), and what floats before everything (see over.ts). */
  group: Group; over: Group;
  /** How much of it: 1 on fast devices, less on slow ones. */
  amount: number;
  /** A cloud where something hit the sand; `hard` is the speed into it (m/s). */
  burst(x: number, y: number, z: number, hard: number): void;
  /** A breath of spray, `size` metres wide, from a foot that cuts through shallow water (see wading.ts): it falls back like the drops it is made of. */
  spray(x: number, y: number, z: number, vx: number, vy: number, vz: number, size: number): void;
  /** One cloud of a fountain of sand, `size` metres wide at first: it falls back, and is gone after `lasts` seconds. */
  gush(x: number, y: number, z: number, vx: number, vy: number, vz: number, size: number, lasts: number): void;
  update(f: Flight, tips: { left: Vector3; right: Vector3 }, world: World, stage: Stage & { dim: { sun: number; sky: number }; soot: number; numbers: { quality: number }; lit(x: number, y: number, z: number): number }, t: number, dt: number): void;
  dispose(): void;
}

export function createDust(light: Light): Dust {
  const group = new Group(), over = new Group();
  const lit = { ...overUniforms, uSunDir: { value: light.dir }, uSun: { value: light.sun }, uSky: { value: light.sky }, uBounce: { value: light.bounce }, uDim: { value: new Vector2(1, 1) }, uTint: { value: new Vector3(...TINTS.sand) }, uDrops: { value: 0 } };
  const throwaway: { dispose(): void }[] = [];
  const dice = (seed: number) => (): number => (seed = (seed * 48271) % 2147483647) / 2147483647, rnd = dice(1);
  /** 1, or as many times as that on the highest level. */
  let times = 1;

  // --- Puffs ---------------------------------------------------------------------------------
  const puffs: Puff[] = [];
  const puffGeo = new InstancedBufferGeometry();
  puffGeo.setAttribute("position", new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
  puffGeo.setIndex([0, 1, 2, 0, 2, 3]);
  const aPlace = new InstancedBufferAttribute(new Float32Array(PUFFS * MORE * 4), 4).setUsage(DynamicDrawUsage);
  const aLook = new InstancedBufferAttribute(new Float32Array(PUFFS * MORE * 4), 4).setUsage(DynamicDrawUsage);
  puffGeo.setAttribute("aPlace", aPlace); puffGeo.setAttribute("aLook", aLook);
  puffGeo.instanceCount = 0;
  const puffMat = new ShaderMaterial({
    ...premultiplied, uniforms: lit,
    vertexShader: /* glsl */ `
      attribute vec4 aPlace, aLook; // place and size; density, turn, height above the sand, seed (and in whole numbers, 0 to 15, how sunny)
      varying vec2 vAt, vRound; varying float vDense, vSeed, vUp, vFar, vSunny, vSoft; varying vec3 vEye, vSun;
      uniform vec3 uSunDir;
      ${BEFORE_GLSL}
      void main() {
        vec3 p = aPlace.xyz;
        vec4 mv = viewMatrix * vec4(p, 1.0);
        float c = cos(aLook.y), s = sin(aLook.y);
        mv.xy += mat2(c, s, -s, c) * position.xy * aPlace.w;
        vEye = normalize(cameraPosition - p);
        // Fade into the sand instead of being cut off by it.
        vUp = aLook.z + dot(vec3(viewMatrix[1][0], viewMatrix[1][1], viewMatrix[1][2]), vec3(mat2(c, s, -s, c) * position.xy * aPlace.w, 0.0));
        vRound = mat2(c, s, -s, c) * position.xy; vSun = (viewMatrix * vec4(uSunDir, 0.0)).xyz;
        vSoft = min(2.6, 2.4 * aPlace.w); // (what is small lies close to what is behind it, and would be gone)
        vAt = position.xy; vFar = -mv.z; vDense = aLook.x * smoothstep(2.0, 11.0, vFar) * unveiled(p); vSeed = fract(aLook.w); vSunny = floor(aLook.w) / 15.0;
        gl_Position = vDense < 0.004 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vAt, vRound; varying float vDense, vSeed, vUp, vFar, vSunny, vSoft; varying vec3 vEye, vSun;
      ${LIT} ${OVER_GLSL}
      float h(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1)) + vSeed * 57.0) * 4371.5); }
      float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
      void main() {
        float r = length(vAt);
        float cloud = n(vAt * 2.1 + vSeed * 9.0) * 0.62 + n(vAt * 4.7 - vSeed * 5.0) * 0.38;
        float a = smoothstep(1.0, 0.2, r + (cloud - 0.5) * 1.0) * smoothstep(1.0, 0.72, r) * vDense * smoothstep(-2.5, 1.5, vUp);
        a *= free(vFar, vSoft);
        if (a < 0.004) discard;
        // Shaded like a small cloud: bright towards the sun, darker away from it.
        vec3 n3 = vec3(vRound, sqrt(max(0.0, 1.0 - min(1.0, dot(vRound, vRound)))));
        float side = 0.72 + 0.42 * dot(normalize(n3 + 0.001), vSun) + 0.5 * (cloud - 0.5);
        gl_FragColor = vec4(film(dustLight(vEye, vSunny) * mix(max(0.35, side + 0.2), 1.0, 0.7 * uDrops)) * a, a);
      }`,
  });
  const puffMesh = new Mesh(puffGeo, puffMat);
  puffMesh.frustumCulled = false; puffMesh.renderOrder = 6;
  over.add(puffMesh); throwaway.push(puffGeo, puffMat);

  const add = (x: number, y: number, z: number, vx: number, vy: number, vz: number, size: number, grow: number, life: number, dense: number, ground: number): void => {
    if (puffs.length >= Math.round(PUFFS * times * dust.amount)) return;
    puffs.push({ x, y, z, vx, vy, vz, age: 0, life, size, grow, dense: times > 1 ? dense * THINNER : dense, ground, seed: rnd() * 0.999, sunny, drops: floor === "water" || floor === "sea" });
  };

  // --- Grains rushing past -------------------------------------------------------------------
  const grainGeo = new BufferGeometry();
  const base = new Float32Array(GRAINS * MORE * 2 * 3), end = new Float32Array(GRAINS * MORE * 2 * 2), extra = dice(77);
  for (let i = 0; i < GRAINS * MORE; i++) {
    // (Those of the highest level have dice of their own: all that is thrown after them falls as if they were not there.)
    const roll = i < GRAINS ? rnd : extra, x = roll() * BOX, y = roll() * BOX, z = roll() * BOX, b = roll();
    for (let k = 0; k < 2; k++) { base.set([x, y, z], (i * 2 + k) * 3); end.set([k, b], (i * 2 + k) * 2); }
  }
  grainGeo.setAttribute("position", new BufferAttribute(base, 3));
  grainGeo.setAttribute("aEnd", new BufferAttribute(end, 2));
  const grain = { ...lit, uTint: { value: new Vector3(...TINTS.sand) }, uDrops: { value: 0 }, uEye: { value: new Vector3() }, uWay: { value: new Vector3() }, uDense: { value: 0 }, uSunny: { value: 1 } };
  const grainMat = new ShaderMaterial({
    ...premultiplied, uniforms: grain,
    vertexShader: /* glsl */ `
      attribute vec2 aEnd; uniform vec3 uEye, uWay; varying float vA, vFar; varying vec3 vEye;
      void main() {
        vec3 d = mod(position - uEye, ${BOX.toFixed(1)}) - ${(BOX / 2).toFixed(1)};
        vec3 p = cameraPosition + d + uWay * aEnd.x;
        float far = length(d);
        vEye = normalize(-d);
        vA = smoothstep(${(BOX / 2).toFixed(1)}, 14.0, far) * smoothstep(1.0, 4.0, far) * (0.35 + 0.65 * aEnd.y) * (1.0 - aEnd.x);
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); vFar = gl_Position.w;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uDense, uSunny; varying float vA, vFar; varying vec3 vEye;
      ${LIT} ${OVER_GLSL}
      void main() { float a = vA * uDense * free(vFar, 0.4); gl_FragColor = vec4(film(dustLight(vEye, uSunny) * 1.25) * a, a); }`,
  });
  const grains = new LineSegments(grainGeo, grainMat);
  grains.frustumCulled = false; grains.renderOrder = 7;
  over.add(grains); throwaway.push(grainGeo, grainMat);

  // --- Columns of rising air -----------------------------------------------------------------
  const colGeo = new InstancedBufferGeometry();
  colGeo.setAttribute("position", puffGeo.getAttribute("position")); colGeo.setIndex([0, 1, 2, 0, 2, 3]);
  const aSeed = new Float32Array(PER_COLUMN * COLUMNS * 4), aFoot = new InstancedBufferAttribute(new Float32Array(PER_COLUMN * COLUMNS * 4), 4);
  for (let i = 0; i < PER_COLUMN * COLUMNS; i++) aSeed.set([rnd(), rnd(), rnd(), Math.floor(i / PER_COLUMN)], i * 4);
  colGeo.setAttribute("aSeed", new InstancedBufferAttribute(aSeed, 4)); colGeo.setAttribute("aFoot", aFoot);
  const col = { ...lit, uT: { value: 0 }, uThere: { value: new Float32Array(COLUMNS) }, uLean: { value: new Vector3(WIND.x * 0.16, 1, WIND.z * 0.16) } };
  const colMat = new ShaderMaterial({
    ...premultiplied, uniforms: col,
    vertexShader: /* glsl */ `
      attribute vec4 aSeed, aFoot; // foot of the column and its radius
      uniform float uT, uThere[${COLUMNS}]; uniform vec3 uLean; varying vec2 vAt; varying float vA, vFar; varying vec3 vEye;
      ${BEFORE_GLSL}
      void main() {
        float up = fract(aSeed.x + uT * (0.018 + 0.012 * aSeed.y));
        float y = up * up * 300.0 + 3.0;
        float r = aFoot.w * (0.26 + 0.34 * up) * (0.25 + 0.95 * aSeed.z);
        float a = aSeed.y * 6.283 + uT * (1.5 - 1.1 * up);
        vec3 p = aFoot.xyz + uLean * y + vec3(cos(a) * r, 0.0, sin(a) * r);
        vec4 mv = viewMatrix * vec4(p, 1.0);
        float size = 15.0 + 38.0 * up;
        mv.xy += position.xy * vec2(size * 0.8, size * 1.35);
        vAt = position.xy; vEye = normalize(cameraPosition - p);
        float far = length(mv.xyz);
        // Thick enough to see from far away, gone when you are inside it.
        vA = 0.075 * smoothstep(0.0, 0.12, up) * smoothstep(1.0, 0.35, up) * exp(-far / 2600.0) * smoothstep(30.0, 220.0, far) * uThere[int(aSeed.w + 0.5)] * unveiled(p); vFar = -mv.z;
        // (What would be thrown away in every pixel is not begun with.)
        gl_Position = vA < 0.003 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vAt; varying float vA, vFar; varying vec3 vEye;
      ${LIT} ${OVER_GLSL}
      void main() { float a = vA * pow(max(0.0, 1.0 - dot(vAt, vAt)), 1.6) * free(vFar, 26.0); if (a < 0.003) discard; gl_FragColor = vec4(film(dustLight(vEye, 1.0)) * a, a); }`,
  });
  const colMesh = new Mesh(colGeo, colMat);
  colMesh.frustumCulled = false; colMesh.renderOrder = 5;
  over.add(colMesh); throwaway.push(colGeo, colMat);

  // --- Birds in them -------------------------------------------------------------------------
  const birdGeo = new InstancedBufferGeometry();
  // Body and two wings of two pieces each, seen from below or above: wing number, along, across.
  birdGeo.setAttribute("position", new BufferAttribute(new Float32Array([
    0, 0, -0.55, 0.12, 0, 0.1, -0.12, 0, 0.1, 0.12, 0, 0.1, 0.2, 0, 0.62, -0.2, 0, 0.62, -0.12, 0, 0.1,
    0.05, 0, -0.2, 0.72, 0, -0.34, 0.1, 0, 0.22, 0.75, 0, 0.0, 1.5, 0, 0.12,
    -0.05, 0, -0.2, -0.72, 0, -0.34, -0.1, 0, 0.22, -0.75, 0, 0.0, -1.5, 0, 0.12,
  ]), 3));
  birdGeo.setIndex([0, 1, 2, 3, 4, 5, 3, 5, 6, 7, 8, 9, 8, 10, 9, 8, 11, 10, 12, 14, 13, 13, 14, 15, 13, 15, 16]);
  const bSeed = new Float32Array(BIRDS * COLUMNS * 4), bFoot = new InstancedBufferAttribute(new Float32Array(BIRDS * COLUMNS * 4), 4);
  for (let i = 0; i < BIRDS * COLUMNS; i++) bSeed.set([rnd(), rnd(), rnd(), Math.floor(i / BIRDS)], i * 4);
  birdGeo.setAttribute("aSeed", new InstancedBufferAttribute(bSeed, 4)); birdGeo.setAttribute("aFoot", bFoot);
  const birdMat = new ShaderMaterial({
    side: DoubleSide, uniforms: col,
    vertexShader: /* glsl */ `
      attribute vec4 aSeed, aFoot; uniform float uT, uThere[${COLUMNS}]; uniform vec3 uLean; varying float vFar, vShade;
      void main() {
        float y = 70.0 + 190.0 * aSeed.x + 12.0 * sin(uT * 0.11 + aSeed.y * 40.0);
        float r = aFoot.w * (0.3 + 0.4 * aSeed.z);
        float a = aSeed.y * 6.283 + uT * (11.0 / max(r, 1.0));
        // Mostly they sail; now and then a few beats.
        float beat = smoothstep(0.75, 0.95, sin(uT * 0.45 + aSeed.x * 50.0)) * sin(uT * 11.0 + aSeed.z * 9.0);
        vec3 p = position * 1.25;
        float w = abs(position.x);
        p.y += w * w * (0.13 + 0.42 * beat);
        float b = -0.42; // leaning into the circle
        p.xy = mat2(cos(b), sin(b), -sin(b), cos(b)) * p.xy;
        vec2 out2 = vec2(cos(a), sin(a)), fwd = vec2(-sin(a), cos(a));
        vec3 q = vec3(-out2.x * p.x - fwd.x * p.z, p.y, -out2.y * p.x - fwd.y * p.z);
        vec3 at = aFoot.xyz + uLean * y + vec3(out2.x * r, 0.0, out2.y * r) + q * uThere[int(aSeed.w + 0.5)];
        vec4 mv = viewMatrix * vec4(at, 1.0);
        vFar = length(mv.xyz); vShade = 0.6 + 0.4 * w;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      varying float vFar, vShade; ${LIT}
      void main() {
        vec3 c = vec3(0.06, 0.045, 0.035) * (uSky * 1.2 + uSun * 0.35 + uBounce) * vShade;
        gl_FragColor = vec4(mix(uSky * 0.5 + uSun * 0.08, c, exp(-vFar / 2600.0)), 1.0); ${OUT}
      }`,
  });
  const birds = new Mesh(birdGeo, birdMat);
  birds.frustumCulled = false;
  group.add(birds); throwaway.push(birdGeo, birdMat);
  // Each column keeps its place among the three while it is shown: one that is let go of thins out, and
  // only then the next one takes its place and thickens. Otherwise they would jump.
  let looked = -1, lastX = Infinity, lastZ = 0, wanted: Column[] = [];
  const shown: { of: Column | null; y: number; stays: boolean }[] = Array.from({ length: COLUMNS }, () => ({ of: null, y: 0, stays: false })), there = col.uThere.value;
  const has = (list: readonly Column[], c: Column): boolean => list.some((o) => o.x === c.x && o.z === c.z);

  let owed = 0;
  /** How far the wind has carried the grains, within their box. */
  const drifted = { x: 0, z: 0 };
  let fallen = 0;
  // How sunny it is where dust is thrown up: in the shade of a dune or a cliff a bright cloud would look like paint.
  let sunny = 1, turn = 0, floor: Floor = "sand";
  /** What the ground right below is made of. */
  const over0 = (x: number, z: number, ground: number): Floor => { floor = floorAt(x, z, ground); return floor; };
  const tip = new Vector3();

  const dust: Dust = {
    group, over, amount: 1,

    burst(x, y, z, hard) {
      const wet = over0(x, z, height(x, z)) !== "sand" && floor !== "salt", n = Math.round(Math.min(60, 8 + hard * 3.2) * (wet ? 0.7 : 1) * times * dust.amount);
      // High up on a wall of rock there is less of it, and it is darker than sand: or a white ball would hang there.
      const wall = y - height(x, z) > 6, was = sunny, thick = wall ? 0.6 : 1;
      if (wall) sunny *= 0.6;
      for (let i = 0; i < n; i++) {
        const a = rnd() * 6.283, v = (0.35 + rnd()) * Math.min(11, 2 + hard * 0.6);
        add(x + Math.cos(a) * 1.5, y - 2.4 + rnd(), z + Math.sin(a) * 1.5, Math.cos(a) * v, (0.4 + rnd()) * Math.min(8, 1 + hard * 0.4), Math.sin(a) * v, 1.1 + rnd() * 1.6, 2.6 + rnd() * 2.6, 1.1 + rnd() * 1.8, (0.3 + 0.25 * rnd()) * thick, y - 2.9);
      }
      sunny = was;
    },
    spray(x, y, z, vx, vy, vz, size) { add(x, y, z, vx, vy, vz, size * (0.7 + 0.6 * rnd()), size * 5, 0.4 + 0.4 * rnd(), 0.8 + 0.4 * rnd(), y); },
    gush(x, y, z, vx, vy, vz, size, lasts) { const n = puffs.length; add(x, y, z, vx, vy, vz, size, size * 0.9, lasts, 0.62, -1e9); if (puffs.length > n) puffs[n].falls = true; },

    update(f, tips, world, stage, t, dt) {
      const { origin, camera } = stage;
      times = stage.numbers.quality > 3 ? MORE : 1;
      lit.uDim.value.set(stage.dim.sun, stage.dim.sky);
      if (turn++ % 2 === 0) {
        // Low down it is the sand below that counts, higher up the aircraft itself.
        const now = stage.lit(f.x, f.above < 17 ? f.y - f.above + 1 : f.y, f.z);
        sunny = Math.hypot(f.x - lastX, f.z - lastZ) > 60 ? now : sunny + (now - sunny) * (1 - Math.exp(-dt / 0.06));
        grain.uSunny.value = sunny;
      }
      // The wings press the air down: close to the sand it comes up in clouds behind them.
      const under = over0(f.x, f.z, world.ground(f.x, f.z)), wades = f.onSand && under === "water", tint = TINTS[dustOf(under, f.x, f.z)], soot = stage.soot;
      lit.uDrops.value += ((floor === "water" || floor === "sea" ? 1 : 0) - lit.uDrops.value) * (1 - Math.exp(-6 * dt));
      (lit.uTint.value as Vector3).lerp(tip.set(tint[0], tint[1], tint[2]), 1 - Math.exp(-6 * dt));
      const nigh = Math.max(0, 1 - f.above / 17), close = nigh * nigh * (3 - 2 * nigh), speed = Math.hypot(f.vx, f.vy, f.vz);
      if (close > 0 && !f.crashed) {
        const beat = Math.max(f.power, 0.7 * f.settle) * (f.phase < 0.5 ? 1.6 : 0.3), skid = f.onSand && !wades ? Math.min(1, speed / 14) * 1.6 : 0;
        const fast = wades ? 0 : under === "water" ? Math.min(1, Math.max(0, speed - 12) / 38) : Math.min(1, speed / 50);
        // (Water only flies up where the wings all but touch it, and firm crust has little to give. What feet throw up that run through water comes from them: see `spray`.)
        const gives = wades ? 0.25 : under === "water" || under === "sea" ? Math.max(0, 1 - f.above / 5) * 0.9 : under === "salt" ? 0.35 : 1;
        // (Beating wings alone raise no clouds from water, only a thin mist.)
        const thin = under === "water" ? 0.45 + 0.55 * fast : 1;
        owed += dt * times * dust.amount * close * gives * (80 * beat + 300 * fast * (1 - 0.5 * f.fold) + 110 * skid);
        while (owed > 1) {
          owed--;
          const which = rnd(), back = rnd() * speed * dt;
          let x = f.x, z = f.z;
          if (which < 0.72 && !f.onSand) {
            tip.copy(rnd() < 0.5 ? tips.left : tips.right).multiplyScalar(0.35 + 0.6 * rnd());
            const s = Math.sin(f.heading), c = Math.cos(f.heading);
            x += c * tip.x - s * tip.z; z += s * tip.x + c * tip.z;
          }
          const gx = x - f.vx / Math.max(1, speed) * (back + 2), gz = z - f.vz / Math.max(1, speed) * (back + 2), g = world.ground(gx, gz);
          // On rock and on a stone table there is only what the wind has left there.
          if (g - height(gx, gz) > 3 && rnd() < 0.72) continue;
          const a = rnd() * 6.283, out = (1.2 + 3.5 * f.power) * rnd();
          // The wake drags it along for a moment, so that it curls up behind the wings and falls back.
          const drag = 0.62 + 0.3 * rnd();
          add(gx, g + 0.2 + rnd() * 0.6, gz, f.vx * drag + Math.cos(a) * out, 0.8 + rnd() * (2.6 + 2.2 * f.power), f.vz * drag + Math.sin(a) * out,
            (1.1 + rnd() * 1.5) * thin, (4.5 + rnd() * 7) * thin, (1.0 + rnd() * 1.7) * (1 - 0.3 * fast), (0.62 + 0.55 * rnd()) * (0.25 + close * 0.75) * (f.onSand ? 0.9 : 1), g);
        }
      } else owed = 0;

      // What hangs where the last flight ended does not belong to the next one.
      if (Math.hypot(f.x - lastX, f.z - lastZ) > 60) puffs.length = 0;
      let n = 0;
      for (let i = 0; i < puffs.length; i++) {
        const p = puffs[i];
        p.age += dt;
        if (p.age >= p.life) continue;
        const slow = Math.exp(-1.7 * dt), w = WIND_SPEED * 0.45 * (p.drops ? 0.3 : 1);
        if (p.falls) p.vy -= 14 * dt;
        if (p.drops) { p.vy -= 9 * dt; p.grow *= Math.exp(-3 * dt); if (p.y < p.ground - 0.2) continue; }
        p.vx = (p.vx - WIND.x * w) * slow + WIND.x * w; p.vz = (p.vz - WIND.z * w) * slow + WIND.z * w;
        p.vy = (p.vy + 0.35) * slow - 0.35;
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        p.size += p.grow * Math.exp(-1.1 * p.age) * dt;
        puffs[n++] = p;
      }
      puffs.length = n;
      for (let i = 0; i < n; i++) {
        const p = puffs[i], k = p.age / p.life;
        aPlace.setXYZW(i, p.x - origin.x, p.y, p.z - origin.z, p.size);
        aLook.setXYZW(i, p.dense * Math.min(1, k * 14) * (1 - k) * (1 - k * 0.4), (p.seed - 0.5) * (6 + k * 1.5), p.y - p.ground, p.seed + Math.round(p.sunny * 15));
      }
      puffGeo.instanceCount = n; puffMesh.visible = n > 0;
      aPlace.needsUpdate = aLook.needsUpdate = true;

      // Grains: their streaks are as long as the way travelled while a camera's shutter is open.
      const m = (v: number): number => ((v % BOX) + BOX) % BOX;
      // They go with the wind that blows here: down in a gorge they show which way it pulls.
      const pulls = draughtAt(f.x, f.y, f.z), wx = WIND.x * 5 + (pulls.x * 1.6 - WIND.x * 5) * pulls.much, wz = WIND.z * 5 + (pulls.z * 1.6 - WIND.z * 5) * pulls.much, much = pulls.much * Math.min(1, Math.hypot(pulls.x, pulls.z) / 9);
      drifted.x = m(drifted.x - wx * dt); drifted.z = m(drifted.z - wz * dt);
      // Where ash hangs in the air it comes down in flakes, slowly, and as pale as what has burnt out.
      fallen = m(fallen + 1.3 * soot * dt); grain.uTint.value.copy(lit.uTint.value as Vector3).lerp(FLAKE, soot);
      grain.uEye.value.set(m(camera.position.x + origin.x + drifted.x), m(camera.position.y + fallen), m(camera.position.z + origin.z + drifted.z));
      grain.uWay.value.set(f.vx - wx, f.vy + 1.3 * soot, f.vz - wz).multiplyScalar((1 + 0.9 * much) / 55);
      const low = Math.exp(-f.above / 28);
      grain.uDense.value = Math.min(0.75, 0.42 * much + 0.62 * soot + (0.1 + 0.5 * low) * Math.min(1, speed / 30) + 0.22 * Math.min(1, Math.max(0, speed - 55) / 50)) * (under === "sand" ? 1 : 0.35);
      grainGeo.setDrawRange(0, Math.round(GRAINS * times * dust.amount) * 2);

      // The nearest columns; looked up twice a second.
      col.uT.value = t % 3600;
      // (After a leap to another place there is nothing to thin out.)
      const leapt = Math.hypot(f.x - lastX, f.z - lastZ) > 300;
      lastX = f.x; lastZ = f.z;
      if (leapt) for (const o of shown) { o.of = null; o.stays = false; }
      if (leapt || t - looked > 0.5 || t < looked) {
        looked = t;
        wanted = columnsNear(f.x, f.z, 3200).sort((a, b) => Math.hypot(a.x - f.x, a.z - f.z) - Math.hypot(b.x - f.x, b.z - f.z)).slice(0, COLUMNS);
        for (const o of shown) o.stays = o.of !== null && has(wanted, o.of);
      }
      for (let k = 0; k < COLUMNS; k++) {
        const o = shown[k];
        there[k] = leapt ? 0 : Math.min(1, Math.max(0, there[k] + (o.stays ? dt : -dt) / 2.5));
        if (o.stays || there[k] > 0 || !o.of && !wanted.length) continue;
        o.of = null;
        const next = wanted.find((c) => !shown.some((q) => q.of && q.of.x === c.x && q.of.z === c.z)) ?? null;
        if (!next) { wanted = []; continue; } // (nothing more until the next look)
        o.of = next; o.y = world.ground(next.x, next.z); o.stays = true;
        if (leapt) there[k] = 1;
      }
      for (let k = 0; k < COLUMNS; k++) {
        const c = shown[k].of, y = shown[k].y;
        for (let i = 0; i < PER_COLUMN; i++) if (c) aFoot.setXYZW(k * PER_COLUMN + i, c.x - origin.x, y, c.z - origin.z, c.r); else aFoot.setXYZW(k * PER_COLUMN + i, 0, -9999, 0, 0);
        for (let i = 0; i < BIRDS; i++) if (c) bFoot.setXYZW(k * BIRDS + i, c.x - origin.x, y, c.z - origin.z, c.r); else bFoot.setXYZW(k * BIRDS + i, 0, -9999, 0, 0);
      }
      aFoot.needsUpdate = bFoot.needsUpdate = true;
    },

    dispose() { for (const d of throwaway) d.dispose(); },
  };
  return dust;
}
