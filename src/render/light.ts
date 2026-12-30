// The sun through the day, the two moons through the night, and what they do to the light
// everywhere: how bright and how warm it is down here, what the open sky adds, what comes back up
// from the sand, and how the camera is set for it. Also everything the aircraft needs to sit in the
// same light as the dunes.
//
// One lamp lights the scene: the sun, and after dusk the big moon. They change over while the sun
// is just below the horizon and the moon still too weak to matter, so nobody sees it happen.
import { Color, DirectionalLight, HalfFloatType, LinearMipmapLinearFilter, LinearSRGBColorSpace, Matrix3, Object3D, Sphere, Box3, Vector3, Vector4, WebGLCubeRenderTarget, WebGLRenderTarget, type IUniform, type RawShaderMaterial, type Scene, type Texture, type WebGLRenderer } from "three";
import type { Light } from "./api";
import type { Blockers } from "./blockers";
import { drawInto, fill } from "./passes";
import { createSky, HAZE_GLSL, type Sky } from "./sky";
import type { Quality } from "./stage";
import { height } from "../world/dunes";

const PI = Math.PI, DEG = PI / 180;
/** Where the sun goes down (angle in the ground's plane) and how far its path leans to one side.
 * It sets upwind: from noon on the steep sides of all dunes lie in shadow, longer by the hour. It
 * never climbs higher than 36 degrees, so there are shadows all day. */
const SET = 172 * DEG, LEAN = 54 * DEG;
const SAND = [0.57, 0.475, 0.36];

/** Direction to the sun at an hour of the day. It rises at 6 and sets at 18. */
export function sunAt(hour: number, out: Vector3): Vector3 {
  const a = (hour - 12) / 12 * PI, up = Math.cos(a), along = Math.sin(a);
  const x = along, z = up * Math.sin(LEAN);
  return out.set(x * Math.cos(SET) - z * Math.sin(SET), up * Math.cos(LEAN), x * Math.sin(SET) + z * Math.cos(SET)).normalize();
}

/** How wide the moons look: half their angle in the sky. */
export const PALE = 5.4 * DEG, RED = 1.25 * DEG;
const axis = (lean: number, turn: number, h: Vector3, up: number, along: number, off: number): Vector3 => {
  // A circle in the sky, `off` away from being a great one, leaning over to the side by `lean`.
  const y = Math.cos(off) * up * Math.cos(lean) + Math.sin(off) * Math.sin(lean);
  const x = Math.cos(off) * along, z = -Math.cos(off) * up * Math.sin(lean) + Math.sin(off) * Math.cos(lean);
  return h.set(x * Math.cos(turn) - z * Math.sin(turn), y, x * Math.sin(turn) + z * Math.cos(turn)).normalize();
};
/** The big pale moon: rises in the afternoon across from the sun, stays low and sets after dawn. */
export function paleAt(hour: number, out: Vector3): Vector3 {
  const a = (hour - 23.2) / 12 * PI;
  return axis(62 * DEG, 188 * DEG, out, Math.cos(a), Math.sin(a), 10 * DEG);
}
/** The small dark one: goes round twice a day and the other way, in the evening and before dawn. */
export function redAt(hour: number, out: Vector3): Vector3 {
  const a = -(hour - 17.4) / 6 * PI;
  return axis(48 * DEG, 146 * DEG, out, Math.cos(a), Math.sin(a), 0);
}
/** Moonlight compared to the sun's. Far more than in life, as eyes used to the dark would have it. */
const MOON = 1.9e-3, MOON_TINT = [0.66, 0.90, 1.26];

const SHADE = 128;
const BLUR = /* glsl */`
uniform vec2 uStep;
#ifdef FIRST
uniform highp sampler2DShadow uFrom;
float read(vec2 p) { return 1.0 - texture(uFrom, vec3(p, 0.9995)); }
#else
uniform sampler2D uFrom;
float read(vec2 p) { return texture(uFrom, p).r; }
#endif
out vec4 oOut;
void main() {
  vec2 p = gl_FragCoord.xy / ${SHADE}.0;
  float s = 0.0, w = 0.0;
  for (int i = -7; i <= 7; i++) {
    float x = float(i) / 7.0, k = 1.0 - x * x;
    s += read(p + uStep * x) * k * k; w += k * k;
  }
  oOut = vec4(s / w);
}
`;

const MIRROR = HAZE_GLSL + /* glsl */`
uniform vec3 uSky0, uSkyX, uSkyY, uSkyZ, uSunLight, uLamp;
uniform int uFace; uniform float uSize, uRough;
out vec4 oOut;
vec3 around(vec3 n) { return max(uSky0 + n.x * uSkyX + n.y * uSkyY + n.z * uSkyZ, 0.0); }
vec3 world(vec3 d) {
  // Below the horizon lies sunlit sand, fading into the haze towards the far.
  vec3 sand = vec3(${SAND.join(", ")}) * (uSunLight * max(uLamp.y, 0.0) * 1.05 + around(vec3(0, 1, 0)));
  float soft = 0.02 + uRough * 0.5;
  float land = smoothstep(soft, -soft, d.y);
  vec3 air = airLight(normalize(vec3(d.x, max(d.y, 0.0), d.z)));
  return mix(air, mix(air, sand, smoothstep(0.0, 0.22, -d.y)), land);
}
void main() {
  vec2 c = gl_FragCoord.xy / uSize * 2.0 - 1.0;
  vec3 d = uFace == 0 ? vec3(1, -c.y, -c.x) : uFace == 1 ? vec3(-1, -c.y, c.x) : uFace == 2 ? vec3(c.x, 1, c.y)
    : uFace == 3 ? vec3(c.x, -1, -c.y) : uFace == 4 ? vec3(c.x, -c.y, 1) : vec3(-c.x, -c.y, -1);
  d = normalize(d);
  if (uRough > 0.99) {
    // The last copy is what a matt surface sees.
    vec3 sand = vec3(${SAND.join(", ")}) * (uSunLight * max(uLamp.y, 0.0) * 1.05 + around(vec3(0, 1, 0)));
    oOut = vec4(around(d) + sand * (0.5 - 0.5 * d.y), 1.0);
    return;
  }
  vec3 x = normalize(cross(abs(d.y) < 0.9 ? vec3(0, 1, 0) : vec3(1, 0, 0), d)), y = cross(d, x), sum = vec3(0.0);
  float wide = uRough * uRough * 1.1;
  for (int i = 0; i < 14; i++) {
    float r = sqrt((float(i) + 0.5) / 14.0) * wide, a = float(i) * 2.399963;
    sum += world(normalize(d + (x * cos(a) + y * sin(a)) * r));
  }
  oOut = vec4(sum / 14.0, 1.0);
}
`;
const MIRROR_SIZE = 64;
export const MIRROR_STEPS = 6;

// Three.js builds the shaders of an aircraft for so many lamps of one kind, for one kind of shadow, for a mirror ball of one size. Whoever lights it somewhere else than in the desert (render/inside/guests.ts) takes the same ones from here: then the shaders are the same too, and none has to be built a second time.
/** A lamp far away that throws a sharp shadow. */
export function farLamp(): DirectionalLight {
  const lamp = new DirectionalLight(0xffffff, PI);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(1024, 1024);
  lamp.shadow.bias = -0.0006;
  lamp.shadow.normalBias = 0.03;
  return lamp;
}
/** The surroundings as a mirror ball sees them, once sharp and then ever more blurred. */
export function mirrorBall(): WebGLCubeRenderTarget {
  const mirror = new WebGLCubeRenderTarget(MIRROR_SIZE, { type: HalfFloatType, minFilter: LinearMipmapLinearFilter, colorSpace: LinearSRGBColorSpace, depthBuffer: false, generateMipmaps: false });
  for (let i = 0; i < MIRROR_STEPS; i++) mirror.texture.mipmaps.push({ width: MIRROR_SIZE >> i, height: MIRROR_SIZE >> i } as never);
  mirror.texture.isPMREMTexture = true;
  return mirror;
}
/** Draws one of its copies with a shader that knows `uFace`, `uSize` and `uRough` (0 sharp, 1 matt). */
export function drawBall(renderer: WebGLRenderer, mirror: WebGLCubeRenderTarget, pass: RawShaderMaterial, m: number): void {
  const n = MIRROR_SIZE >> m, { uFace, uSize, uRough } = pass.uniforms;
  uSize.value = n;
  uRough.value = 1 - Math.sqrt(1 - m / (MIRROR_STEPS - 1));
  mirror.viewport.set(0, 0, n, n); mirror.scissor.set(0, 0, n, n);
  for (let f = 0; f < 6; f++) { uFace.value = f; drawInto(renderer, mirror, pass, f, m); }
  renderer.setRenderTarget(null);
}
/** The shadow of something, made soft for whoever draws the ground below it: 1 where nothing of the lamp's light comes through. */
export interface Soft { readonly texture: Texture; /** `map`: what the lamp has seen; `wide`: how soft, as a share of the picture. */ draw(map: { readonly depthTexture: Texture | null }, wide: number): void; dispose(): void }
export function softShadow(renderer: WebGLRenderer): Soft {
  const blurs = [0, 1].map(() => new WebGLRenderTarget(SHADE, SHADE, { depthBuffer: false }));
  const step = { value: [0, 0] };
  const first = fill(BLUR, { uFrom: { value: null }, uStep: step }, { FIRST: 1 }), second = fill(BLUR, { uFrom: { value: blurs[0].texture }, uStep: step });
  return {
    texture: blurs[1].texture,
    draw(map, wide) {
      first.uniforms.uFrom.value = map.depthTexture;
      const w = Math.max(1.2 / SHADE, wide);
      step.value = [w, 0]; drawInto(renderer, blurs[0], first);
      step.value = [0, w]; drawInto(renderer, blurs[1], second);
      renderer.setRenderTarget(null);
    },
    dispose() { blurs.forEach((b) => b.dispose()); first.dispose(); second.dispose(); },
  };
}

export interface Lighting {
  light: Light;
  sky: Sky;
  /** Shared by the sand, the sky and the haze on other things. */
  uniforms: Record<string, IUniform>;
  /** The sun for things with ordinary Three.js materials. */
  lamp: DirectionalLight;
  /** Angle of the sun in the ground's plane, and the slope at which one looks up to it. */
  angle: number;
  rise: number;
  /** How the slope changes with the angle. */
  climb: number;
  /** How much ash hangs in the air, 0 to 1: it takes the sun's light away, and the colour of the sky. */
  soot: number;
  /** `hurried`: the picture is covered for a moment and another hour is wanted, soon. */
  update(hour: number, hurried?: boolean): void;
  /** Turns the lamp and its shadow to the caster. `origin` belongs to the scene. */
  follow(caster: Object3D | null, origin: { x: number; z: number }, blockers: Blockers, dt: number, dim?: number): void;
  /** Share of the lamp's light (0 to 1) that reaches a place in the world past dunes and rocks. */
  reaches(x: number, y: number, z: number, blockers: Blockers): number;
  /** After a picture: prepares the caster's shadow for the next one. */
  after(): void;
  /** How far the caster reaches from its middle (m). */
  readonly reach: number;
  /** How fine the caster's shadow on itself is. */
  setLevel(level: Quality): void;
  lost(): void;
  dispose(): void;
}

export function createLighting(renderer: WebGLRenderer, scene: Scene): Lighting {
  const sky = createSky();
  const light: Light = { dir: new Vector3(0, 1, 0), sun: new Color(), sky: new Color(), bounce: new Color(), direct: 1 };
  const v = (): Vector3 => new Vector3();
  const sunDir = new Vector3(0, 1, 0), pale = v(), red = v(), ahead = v(), byMoon = [0, 0, 0];
  const uniforms: Record<string, IUniform> = {
    uAir: { value: sky.table }, uSun: { value: sunDir }, uLamp: { value: light.dir }, uMoon: { value: pale }, uRed: { value: red }, uMoonAir: { value: v() }, uNight: { value: 0 }, uDirect: { value: 1 }, uDrift: { value: 0 }, uTurn: { value: new Matrix3() }, uSunLight: { value: light.sun }, uBounce: { value: light.bounce },
    uSky0: { value: v() }, uSkyX: { value: v() }, uSkyY: { value: v() }, uSkyZ: { value: v() },
    uSunSlope: { value: 0 }, uSunSoft: { value: 0.005 }, uExposure: { value: 1 }, uSoot: { value: new Vector4() }, uBalance: { value: new Vector3(1, 1, 1) },
    uShade: { value: null }, uShadeX: { value: [0, 0, 0, 0] }, uShadeY: { value: [0, 0, 0, 0] }, uShadeOn: { value: 0 },
  };

  const lamp = farLamp();
  scene.add(lamp, lamp.target);

  const mirror = mirrorBall(), mirrorPass = fill(MIRROR, { ...uniforms, uFace: { value: 0 }, uSize: { value: 1 }, uRough: { value: 0 } });
  const seen = new Vector3(0, -1, 0);
  let seenExposure = 0, stale = true, mirrorStep = MIRROR_STEPS;
  /** Renews one of the copies; the rest follow, one a frame. */
  function reflect(m: number): void {
    drawBall(renderer, mirror, mirrorPass, m);
    if (m === 0) { seen.copy(light.dir); seenExposure = uniforms.uExposure.value; }
    mirrorStep = m + 1;
    if (mirrorStep === MIRROR_STEPS) { scene.environment = mirror.texture; stale = false; }
  }

  const soft = softShadow(renderer);
  let shape = false;

  const box = new Box3(), ball = new Sphere(), mid = v(), axisX = v(), axisY = v(), axisZ = v();
  const turnX = v(), turnY = v(), turnZ = v(), tinted = v();
  let known: Object3D | null = null, radius = 8, drop = 0, frames = 0, wide = 0.0047, shown = 12, asked = 12, free = 1, lastX = Infinity, lastZ = 0;

  const sooted = new Color();
  const lighting: Lighting = {
    light, sky, uniforms, lamp, angle: 0, rise: 0, climb: 0, soot: 0,
    update(hour, hurried = false) {
      const waited = sky.waiting;
      sky.update(sunAt(hour, sunDir), stale, hurried);
      // After a jump all light waits for the new sky, and then changes in one go. The sky is that of
      // the hour first asked for, even if the hour has moved on since.
      if (sky.waiting) { if (!waited) asked = hour; hour = shown; } else { if (waited) hour = asked; shown = hour; }
      sunAt(hour, sunDir); paleAt(hour, pale); redAt(hour, red);
      // Which of the two lights the scene, and how much of its light there is.
      const night = sunDir.y < -0.014, ease = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
      light.dir.copy(night ? pale : sunDir);
      sky.through(pale.y, byMoon);
      const dark = ease(-0.02, -0.19, sunDir.y), strong = MOON * dark * ease(0.0, 0.07, pale.y);
      const direct = [0, 1, 2].map((c) => night ? strong * MOON_TINT[c] * Math.pow(byMoon[c], 0.4) : sky.sun[c]);
      const flat = Math.hypot(light.dir.x, light.dir.z);
      lighting.angle = Math.atan2(light.dir.z, light.dir.x);
      uniforms.uSunSlope.value = lighting.rise = light.dir.y / Math.max(1e-3, flat);
      const soon = (night ? paleAt : sunAt)(hour + 0.02, ahead), on = Math.atan2(soon.z, soon.x) - lighting.angle, by = Math.abs(on) > Math.PI ? on - Math.sign(on) * 2 * Math.PI : on;
      lighting.climb = Math.abs(by) > 1e-5 ? (soon.y / Math.max(1e-3, Math.hypot(soon.x, soon.z)) - lighting.rise) / by : 0;
      // The moon is a wide lamp: its shadows are softer.
      wide = night ? 0.024 : 0.0047;
      uniforms.uSunSoft.value = 1.32 * wide / Math.max(0.05, flat * flat);

      // The camera's setting: sunlit sand comes out at about the same brightness at any hour, dusk
      // is dimmer, and the night stays dark. Part of the light's colour is taken out, as eyes and
      // cameras do.
      const sum = sky.round, up = [0, 1, 2].map((c) => sum[c] / 4 + sum[6 + c] / 2 + strong * 0.045 * MOON_TINT[c]);
      const here = [0, 1, 2].map((c) => direct[c] * Math.max(0.24, light.dir.y) * (light.dir.y > -0.02 ? 1 : 0) + up[c]);
      const bright = here[0] * 0.3 + here[1] * 0.59 + here[2] * 0.11;
      const day = ease(-0.05, 0.08, sunDir.y);
      const exposure = (0.62 - 0.04 * dark + 0.80 * day + 0.28 * Math.max(0, sunDir.y)) / (bright * 0.42 / PI + 0.00012);
      uniforms.uExposure.value = exposure; uniforms.uNight.value = dark; uniforms.uDrift.value = hour * 0.22;
      const balance = uniforms.uBalance.value as Vector3;
      const pull = day > 0 ? 0.72 - 0.54 * day : 0.72 - 0.66 * ease(-0.05, -0.2, sunDir.y);
      const tint = here.map((e) => Math.pow(Math.max(1e-6, bright) / Math.max(1e-6, e), pull));
      balance.set(tint[0], tint[1], tint[2]);
      const k = (c: number): number => exposure * balance.getComponent(c) / PI;

      // Under a high sun the light is a little warmer than it would be, as the sky above is a deeper blue.
      // What the open sky gives in the shade is more than in life, by day to keep the shadows open, and
      // by night because eyes that have grown used to the dark make out what lies in it.
      const noon = ease(0.12, 0.5, sunDir.y), open = 1 + 0.40 * noon + 0.50 * dark, cold = 0.08 * dark;
      light.sun.setRGB(direct[0] * k(0) * (1 + 0.035 * noon), direct[1] * k(1), direct[2] * k(2) * (1 - 0.06 * noon));
      // Blue moonlight that has come through a lot of air would turn green. The low moon is pale instead.
      if (night) light.sun.g = Math.min(light.sun.g, Math.sqrt(light.sun.r * light.sun.b));
      light.sky.setRGB(up[0] * k(0) * open * (1 - cold), up[1] * k(1) * open, up[2] * k(2) * open * (1 + cold));
      // Ash before the sun: it burns dull and red, and the sky is one grey lid that glows a little.
      const soot = lighting.soot, w0 = uniforms.uSoot.value as Vector4;
      if (soot > 0) {
        const l = 0.42 * light.sky.g + 0.085 * light.sun.g;
        w0.set(l * 1.10, l * 0.97, l * 0.86, soot);
        light.sun.multiply(sooted.setRGB(1 - 0.58 * soot, 1 - 0.68 * soot, 1 - 0.76 * soot)); light.sky.multiplyScalar(1 - 0.25 * soot);
      } else w0.w = 0;
      // Between day and night the light leaps from the sun to the moon. Neither shines then, but shade, haze
      // and cloud also ask where it stands: that must have ebbed away before, or they would leap with it.
      light.direct = uniforms.uDirect.value = ease(0, 0.12, (light.sun.r + light.sun.g + light.sun.b) / Math.max(1e-6, light.sky.r + light.sky.g + light.sky.b));
      const lit = (c: number): number => SAND[c] * (direct[c] * Math.max(0, light.dir.y) + up[c]) * k(c);
      light.bounce.setRGB(lit(0), lit(1), lit(2));
      const glow = strong * 0.045;
      (uniforms.uMoonAir.value as Vector3).set(MOON_TINT[0] * k(0), MOON_TINT[1] * k(1), MOON_TINT[2] * k(2)).multiplyScalar(glow * 1.5);
      ([["uSky0", 0, 0.25], ["uSkyX", 3, 0.5], ["uSkyY", 6, 0.5], ["uSkyZ", 9, 0.5]] as const).forEach(([name, at, share]) => {
        const more = at === 0 ? glow : 0;
        (uniforms[name].value as Vector3).set((sum[at] * share + more * MOON_TINT[0]) * k(0), (sum[at + 1] * share + more * MOON_TINT[1]) * k(1), (sum[at + 2] * share + more * MOON_TINT[2]) * k(2)).multiplyScalar(open).multiply(tinted.set(1 - cold, 1, 1 + cold));
      });
      // The stars turn about the axis of the sun's path.
      const w = hour / 12 * PI, X = turnX.set(Math.cos(SET), 0, Math.sin(SET)), Y = turnY.set(-Math.sin(LEAN) * Math.sin(SET), Math.cos(LEAN), Math.sin(LEAN) * Math.cos(SET)), Z = turnZ.crossVectors(X, Y);
      const c = Math.cos(w), s = Math.sin(w);
      (uniforms.uTurn.value as Matrix3).set(X.x * c + Y.x * s, X.y * c + Y.y * s, X.z * c + Y.z * s, Y.x * c - X.x * s, Y.y * c - X.y * s, Y.z * c - X.z * s, Z.x, Z.y, Z.z);

      if (stale) for (let m = 0; m < MIRROR_STEPS; m++) reflect(m);
      else if (mirrorStep < MIRROR_STEPS) reflect(mirrorStep);
      else if (seen.angleTo(light.dir) > 0.02 || Math.abs(seenExposure / exposure - 1) > 0.03) reflect(0);
    },
    reaches(x, y, z, blockers) {
      let free = 1;
      for (let t = 4; t < 4000; t *= 1.4) {
        const up = y + light.dir.y * t;
        if (up > 480) break;
        free = Math.min(free, 0.5 + (up - height(x + light.dir.x * t, z + light.dir.z * t)) / (t * 0.02 + 2));
        if (free <= 0) return 0;
      }
      return free * blockers.light(x, y, z, lighting.angle, lighting.rise, wide);
    },
    follow(caster, origin, blockers, dt, dim = 1) {
      if (caster !== known) {
        known = caster; radius = 6; frames = 0; shape = false;
      }
      if (caster && frames++ % 90 === 0) {
        // Its size, looked at again now and then because wings open and fold.
        caster.updateWorldMatrix(true, true);
        box.setFromObject(caster).getBoundingSphere(ball);
        caster.getWorldPosition(mid);
        if (ball.radius > 0 && ball.radius < 60) radius = Math.max(radius, ball.radius + ball.center.distanceTo(mid) * 0.5 + 0.5);
        caster.traverse((o) => { if ((o as unknown as { isMesh?: boolean }).isMesh && o.userData.shadow !== false) o.castShadow = o.receiveShadow = true; });
      }
      if (caster) caster.getWorldPosition(mid); else mid.set(0, 0, 0);
      const cam = lamp.shadow.camera;
      if (cam.right !== radius) {
        cam.left = cam.bottom = -radius; cam.right = cam.top = radius; cam.near = 0.5; cam.far = radius * 4;
        cam.updateProjectionMatrix();
      }
      lamp.target.position.copy(mid);
      lamp.position.copy(mid).addScaledVector(light.dir, radius * 2);
      lamp.target.updateMatrixWorld(); lamp.updateMatrixWorld();

      // How much of the light reaches the caster itself. It changes softly: wings have a width.
      const x = mid.x + origin.x, z = mid.z + origin.z, now = caster ? Math.min(1, lighting.reaches(x, mid.y, z, blockers)) : 1;
      free = Math.hypot(x - lastX, z - lastZ) > 60 ? now : free + (now - free) * (1 - Math.exp(-dt / 0.12));
      lastX = x; lastZ = z;
      const top = Math.max(light.sun.r, light.sun.g, light.sun.b, 1e-6);
      lamp.color.setRGB(light.sun.r / top, light.sun.g / top, light.sun.b / top);
      lamp.intensity = PI * top * free * dim;

      // The shadow on the sand, seen along the sun's rays.
      drop = 0;
      if (caster && light.dir.y > 0.02) for (let t = 2; t < 2500; t = t * 1.18 + 1) {
        drop = t;
        if (mid.y - light.dir.y * t < height(x - light.dir.x * t, z - light.dir.z * t)) break;
      }
      const blur = drop * wide * 1.5;
      uniforms.uShadeOn.value = shape && drop > 0 ? 0.96 * Math.max(0, 1 - blur / radius) : 0;
      axisZ.copy(light.dir);
      axisX.crossVectors(cam.up, axisZ).normalize(); axisY.crossVectors(axisZ, axisX);
      uniforms.uShadeX.value = [axisX.x / radius, axisX.y / radius, axisX.z / radius, -axisX.dot(mid) / radius];
      uniforms.uShadeY.value = [axisY.x / radius, axisY.y / radius, axisY.z / radius, -axisY.dot(mid) / radius];
    },
    get reach() { return radius; },
    after() {
      const map = lamp.shadow.map;
      shape = known !== null && map !== null;
      if (!shape || !map) return;
      soft.draw(map, drop * wide * 1.5 / (2 * radius) * 1.6);
      uniforms.uShade.value = soft.texture;
    },
    setLevel(level) {
      const size = level > 3 ? 2048 : 1024, { shadow } = lamp;
      if (shadow.mapSize.x === size) return;
      // (Three.js makes the new one with the next picture.)
      shadow.mapSize.set(size, size); shadow.map?.depthTexture?.dispose(); shadow.map?.dispose(); shadow.map = null; shape = false; uniforms.uShadeOn.value = 0;
    },
    lost() { stale = true; shape = false; uniforms.uShadeOn.value = 0; },
    dispose() {
      scene.remove(lamp, lamp.target);
      if (scene.environment === mirror.texture) scene.environment = null;
      lamp.dispose(); sky.dispose(); mirror.dispose(); soft.dispose(); mirrorPass.dispose();
    },
  };
  return lighting;
}
