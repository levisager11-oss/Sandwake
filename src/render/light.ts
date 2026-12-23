// The sun through the day, and what it does to the light everywhere: how bright and how warm it is
// down here, what the open sky adds, what comes back up from the sand, and how the camera is set
// for it. Also everything the aircraft needs to sit in the same light as the dunes.
import { Color, DirectionalLight, HalfFloatType, LinearMipmapLinearFilter, LinearSRGBColorSpace, Object3D, Sphere, Box3, Vector3, WebGLCubeRenderTarget, WebGLRenderTarget, type IUniform, type Scene, type WebGLRenderer } from "three";
import type { Light } from "./api";
import { drawInto, fill } from "./passes";
import { createSky, HAZE_GLSL, type Sky } from "./sky";
import { height } from "../world/dunes";

const PI = Math.PI, DEG = PI / 180;
/** Where the sun goes down (angle in the ground's plane) and how far its path leans to one side. */
const SET = -12 * DEG, LEAN = 34 * DEG;
const SAND = [0.56, 0.395, 0.25];

/** Direction to the sun at an hour of the day. It rises at 6 and sets at 18. */
export function sunAt(hour: number, out: Vector3): Vector3 {
  const a = (hour - 12) / 12 * PI, up = Math.cos(a), along = Math.sin(a);
  const x = along, z = up * Math.sin(LEAN);
  return out.set(x * Math.cos(SET) - z * Math.sin(SET), up * Math.cos(LEAN), x * Math.sin(SET) + z * Math.cos(SET)).normalize();
}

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
uniform vec3 uSky0, uSkyX, uSkyY, uSkyZ, uSunLight;
uniform int uFace; uniform float uSize, uRough;
out vec4 oOut;
vec3 around(vec3 n) { return max(uSky0 + n.x * uSkyX + n.y * uSkyY + n.z * uSkyZ, 0.0); }
vec3 world(vec3 d) {
  // Below the horizon lies sunlit sand, fading into the haze towards the far.
  vec3 sand = vec3(${SAND.join(", ")}) * (uSunLight * max(uSun.y, 0.0) * 1.05 + around(vec3(0, 1, 0)));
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
    vec3 sand = vec3(${SAND.join(", ")}) * (uSunLight * max(uSun.y, 0.0) * 1.05 + around(vec3(0, 1, 0)));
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
const MIRROR_SIZE = 64, MIRROR_STEPS = 6;

export interface Lighting {
  light: Light;
  sky: Sky;
  /** Shared by the sand, the sky and the haze on other things. */
  uniforms: Record<string, IUniform>;
  /** The sun for things with ordinary Three.js materials. */
  lamp: DirectionalLight;
  /** Angle of the sun in the ground's plane, and the slope at which one looks up to it. */
  angle: number;
  update(hour: number): void;
  /** Turns the lamp and its shadow to the caster. `origin` belongs to the scene. */
  follow(caster: Object3D | null, origin: { x: number; z: number }): void;
  /** After a picture: prepares the caster's shadow for the next one. */
  after(): void;
  lost(): void;
  dispose(): void;
}

export function createLighting(renderer: WebGLRenderer, scene: Scene): Lighting {
  const sky = createSky();
  const light: Light = { dir: new Vector3(0, 1, 0), sun: new Color(), sky: new Color(), bounce: new Color() };
  const v = (): Vector3 => new Vector3();
  const uniforms: Record<string, IUniform> = {
    uAir: { value: sky.table }, uSun: { value: light.dir }, uSunLight: { value: light.sun }, uBounce: { value: light.bounce },
    uSky0: { value: v() }, uSkyX: { value: v() }, uSkyY: { value: v() }, uSkyZ: { value: v() },
    uSunSlope: { value: 0 }, uSunSoft: { value: 0.005 }, uExposure: { value: 1 }, uBalance: { value: new Vector3(1, 1, 1) },
    uShade: { value: null }, uShadeX: { value: [0, 0, 0, 0] }, uShadeY: { value: [0, 0, 0, 0] }, uShadeOn: { value: 0 },
  };

  const lamp = new DirectionalLight(0xffffff, PI);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(1024, 1024);
  lamp.shadow.bias = -0.0006;
  lamp.shadow.normalBias = 0.03;
  scene.add(lamp, lamp.target);

  // The surroundings as a mirror ball sees them, once sharp and then ever more blurred.
  const mirror = new WebGLCubeRenderTarget(MIRROR_SIZE, { type: HalfFloatType, minFilter: LinearMipmapLinearFilter, colorSpace: LinearSRGBColorSpace, depthBuffer: false, generateMipmaps: false });
  for (let i = 0; i < MIRROR_STEPS; i++) mirror.texture.mipmaps.push({ width: MIRROR_SIZE >> i, height: MIRROR_SIZE >> i } as never);
  mirror.texture.isPMREMTexture = true;
  const face = { value: 0 }, size = { value: 1 }, rough = { value: 0 };
  const mirrorPass = fill(MIRROR, { ...uniforms, uFace: face, uSize: size, uRough: rough });
  const seen = new Vector3(0, -1, 0);
  let seenExposure = 0, stale = true;
  function reflect(): void {
    for (let m = 0; m < MIRROR_STEPS; m++) {
      const n = MIRROR_SIZE >> m;
      size.value = n;
      rough.value = 1 - Math.sqrt(1 - m / (MIRROR_STEPS - 1));
      mirror.viewport.set(0, 0, n, n); mirror.scissor.set(0, 0, n, n);
      for (let f = 0; f < 6; f++) { face.value = f; drawInto(renderer, mirror, mirrorPass, f, m); }
    }
    renderer.setRenderTarget(null);
    scene.environment = mirror.texture;
    seen.copy(light.dir); seenExposure = uniforms.uExposure.value; stale = false;
  }

  const blurs = [0, 1].map(() => new WebGLRenderTarget(SHADE, SHADE, { depthBuffer: false }));
  const step = { value: [0, 0] };
  const first = fill(BLUR, { uFrom: { value: null }, uStep: step }, { FIRST: 1 }), second = fill(BLUR, { uFrom: { value: blurs[0].texture }, uStep: step });
  let shape = false;

  const box = new Box3(), ball = new Sphere(), mid = v(), axisX = v(), axisY = v(), axisZ = v();
  let known: Object3D | null = null, radius = 8, drop = 0, frames = 0;

  const lighting: Lighting = {
    light, sky, uniforms, lamp, angle: 0,
    update(hour) {
      sunAt(hour, light.dir);
      const first = stale, changed = sky.update(light.dir, first);
      const flat = Math.hypot(light.dir.x, light.dir.z);
      lighting.angle = Math.atan2(light.dir.z, light.dir.x);
      uniforms.uSunSlope.value = light.dir.y / Math.max(1e-3, flat);
      uniforms.uSunSoft.value = 0.0062 / Math.max(0.05, flat * flat);

      // The camera's setting: sunlit sand comes out at about the same brightness at any hour, dusk
      // is dimmer, and the night stays dark. Part of the light's colour is taken out, as eyes and cameras do.
      const sum = sky.round, up = [0, 1, 2].map((c) => sum[c] / 4 + sum[6 + c] / 2);
      const here = [0, 1, 2].map((c) => sky.sun[c] * Math.max(0.24, light.dir.y) * (light.dir.y > -0.02 ? 1 : 0) + up[c]);
      const bright = here[0] * 0.3 + here[1] * 0.59 + here[2] * 0.11;
      const day = Math.min(1, Math.max(0, (light.dir.y + 0.05) / 0.13)), risen = day * day * (3 - 2 * day);
      const exposure = (0.38 + 0.22 * risen + 0.24 * Math.max(0, light.dir.y)) / (bright * 0.42 / PI + 0.00025);
      uniforms.uExposure.value = exposure;
      const balance = uniforms.uBalance.value as Vector3;
      const pull = light.dir.y < -0.05 ? Math.max(0.25, 0.72 + (light.dir.y + 0.05) * 3) : 0.72 - 0.42 * risen, tint = here.map((e) => Math.pow(Math.max(1e-6, bright) / Math.max(1e-6, e), pull));
      balance.set(tint[0], tint[1], tint[2]);
      const k = (c: number): number => exposure * balance.getComponent(c) / PI;

      light.sun.setRGB(sky.sun[0] * k(0), sky.sun[1] * k(1), sky.sun[2] * k(2));
      light.sky.setRGB(up[0] * k(0), up[1] * k(1), up[2] * k(2));
      const lit = (c: number): number => SAND[c] * (sky.sun[c] * Math.max(0, light.dir.y) + up[c]) * k(c);
      light.bounce.setRGB(lit(0), lit(1), lit(2));
      ([["uSky0", 0, 0.25], ["uSkyX", 3, 0.5], ["uSkyY", 6, 0.5], ["uSkyZ", 9, 0.5]] as const).forEach(([name, at, share]) => {
        (uniforms[name].value as Vector3).set(sum[at] * share * k(0), sum[at + 1] * share * k(1), sum[at + 2] * share * k(2));
      });
      if (stale || (!changed && (seen.angleTo(light.dir) > 0.02 || Math.abs(seenExposure / exposure - 1) > 0.03))) reflect();
    },
    follow(caster, origin) {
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

      // How much sun reaches the caster itself: look along the ray for a dune that stands in the way.
      let free = 1, x = mid.x + origin.x, z = mid.z + origin.z;
      if (caster) for (let t = 4; t < 1500; t *= 1.45) {
        const y = mid.y + light.dir.y * t;
        if (y > 170) break;
        free = Math.min(free, 0.5 + (y - height(x + light.dir.x * t, z + light.dir.z * t)) / (t * 0.02 + 2));
      }
      const top = Math.max(light.sun.r, light.sun.g, light.sun.b, 1e-6);
      lamp.color.setRGB(light.sun.r / top, light.sun.g / top, light.sun.b / top);
      lamp.intensity = PI * top * Math.max(0, Math.min(1, free));

      // The shadow on the sand, seen along the sun's rays.
      drop = 0;
      if (caster && light.dir.y > 0.02) for (let t = 2; t < 2500; t = t * 1.18 + 1) {
        drop = t;
        if (mid.y - light.dir.y * t < height(x - light.dir.x * t, z - light.dir.z * t)) break;
      }
      const soft = drop * 0.0047 * 1.5;
      uniforms.uShadeOn.value = shape && drop > 0 ? 0.96 * Math.max(0, 1 - soft / radius) : 0;
      axisZ.copy(light.dir);
      axisX.crossVectors(cam.up, axisZ).normalize(); axisY.crossVectors(axisZ, axisX);
      uniforms.uShadeX.value = [axisX.x / radius, axisX.y / radius, axisX.z / radius, -axisX.dot(mid) / radius];
      uniforms.uShadeY.value = [axisY.x / radius, axisY.y / radius, axisY.z / radius, -axisY.dot(mid) / radius];
    },
    after() {
      const map = lamp.shadow.map;
      shape = known !== null && map !== null;
      if (!shape || !map) return;
      first.uniforms.uFrom.value = map.depthTexture;
      const w = Math.max(1.2 / SHADE, drop * 0.0047 * 1.5 / (2 * radius) * 1.6);
      step.value = [w, 0]; drawInto(renderer, blurs[0], first);
      step.value = [0, w]; drawInto(renderer, blurs[1], second);
      renderer.setRenderTarget(null);
      uniforms.uShade.value = blurs[1].texture;
    },
    lost() { stale = true; shape = false; uniforms.uShadeOn.value = 0; },
    dispose() {
      scene.remove(lamp, lamp.target);
      if (scene.environment === mirror.texture) scene.environment = null;
      lamp.dispose(); sky.dispose(); mirror.dispose(); blurs.forEach((b) => b.dispose());
      mirrorPass.dispose(); first.dispose(); second.dispose();
    },
  };
  return lighting;
}
