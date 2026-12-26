// Darts in the air with their sparks and smoke, the raiders' lamps, and the soot of one that goes down. All of it
// is one kind of card, drawn at once over the finished picture (see over.ts): no target of its own, no texture.
import { AddEquation, BufferAttribute, CustomBlending, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial } from "three";
import type { Flight } from "../flight/flight";
import type { Raid, Raider } from "../run/raiders";
import { WIND, WIND_SPEED } from "../world/dunes";
import type { Light } from "./api";
import { BEFORE_GLSL, OVER_GLSL, overUniforms } from "./over";

/** Cards of smoke that are remembered, and how many cards there can be in one picture. */
const PUFFS = 260, CARDS = PUFFS + 90;
/** Metres a dart flies from one card of smoke to the next. */
const EVERY = 2.6;
/** Where the lamp hangs on a raider: metres before and below its shoulders. */
export const LAMP = { ahead: 3.4, below: 0.35 };

const SMOKE = 0, STREAK = 1, GLOW = 2;

interface Puff { x: number; y: number; z: number; vx: number; vy: number; vz: number; age: number; life: number; size: number; grow: number; dense: number; soot: number; seed: number }

export interface Darts {
  mesh: Mesh;
  /** `seen`: where a raider is in this picture. */
  update(raid: Raid | null, seen: (r: Raider) => Flight, origin: { x: number; z: number }, dim: { sun: number; sky: number }, t: number, dt: number): void;
  /** Where one has hit: fire, sparks and soot. */
  burst(x: number, y: number, z: number, hard: number): void;
  /** Nothing hangs in the air any more. */
  clear(): void;
  dispose(): void;
}

export function createDarts(light: Light): Darts {
  const geo = new InstancedBufferGeometry();
  geo.setAttribute("position", new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  const make = (): InstancedBufferAttribute => new InstancedBufferAttribute(new Float32Array(CARDS * 4), 4).setUsage(DynamicDrawUsage);
  const place = make(), way = make(), look = make();
  geo.setAttribute("aPlace", place); geo.setAttribute("aWay", way); geo.setAttribute("aLook", look);
  geo.instanceCount = 0;
  const dimmed = { value: [1, 1] };
  const mat = new ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
    uniforms: { ...overUniforms, uSunDir: { value: light.dir }, uSun: { value: light.sun }, uSky: { value: light.sky }, uDim: dimmed },
    vertexShader: /* glsl */`
      attribute vec4 aPlace, aWay, aLook; // place and size; direction (as long as it is) and what it is; strength, seed, soot
      varying vec2 vAt; varying vec3 vLook; varying float vKind, vFar;
      ${BEFORE_GLSL}
      void main() {
        vec3 p = aPlace.xyz, eye = cameraPosition - p;
        float far = max(length(eye), 0.1), size = aPlace.w, least = far * 0.0011;
        vAt = position.xy; vLook = aLook.xyz; vKind = aWay.w;
        vec4 mv = viewMatrix * vec4(p, 1.0);
        if (aWay.w > 0.5 && aWay.w < 1.5) {
          // A streak lies along its way and shows its broad side. Never thinner than a pixel, or it would come and go.
          vec3 side = cross(eye, aWay.xyz); // (the other way round it would show its back, and nobody would see it)
          p += aWay.xyz * position.x * 0.5 + side / max(length(side), 1e-4) * position.y * max(size, least);
          vLook.x *= min(1.0, size / least);
          mv = viewMatrix * vec4(p, 1.0);
        } else {
          float a = aLook.y * 6.2831853, c = cos(a), s = sin(a);
          // (A lamp can be seen from kilometres away, though it is small.)
          mv.xy += mat2(c, s, -s, c) * position.xy * (aWay.w > 1.5 ? max(size, far * 0.0042) : size);
          if (aWay.w < 0.5) vLook.x *= smoothstep(1.5, 9.0, far);
        }
        vLook.x *= unveiled(aPlace.xyz); vFar = -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uSunDir, uSun, uSky; uniform vec2 uDim;
      varying vec2 vAt; varying vec3 vLook; varying float vKind, vFar;
      ${OVER_GLSL}
      float h(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1)) + vLook.y * 57.0) * 4371.5); }
      float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
      void main() {
        float r = length(vAt);
        if (vKind < 0.5) {
          float cloud = n(vAt * 2.3 + vLook.y * 9.0) * 0.6 + n(vAt * 5.1 - vLook.y * 5.0) * 0.4;
          float a = smoothstep(1.0, 0.15, r + (cloud - 0.5) * 0.9) * smoothstep(1.0, 0.7, r) * vLook.x * free(vFar, 1.6);
          if (a < 0.004) discard;
          vec3 body = mix(vec3(0.62, 0.55, 0.47), vec3(0.055, 0.045, 0.04), vLook.z);
          gl_FragColor = vec4(film(body * (uSun * 0.30 * uDim.x + uSky * 0.85 * uDim.y) * (0.65 + 0.7 * cloud)) * a, a);
        } else if (vKind < 1.5) {
          // Glowing where it is new and dull at the end, or the dark shaft of a dart.
          float a = (1.0 - vAt.y * vAt.y) * vLook.x * free(vFar, 0.4);
          vec3 hot = mix(vec3(0.75, 0.16, 0.03), vec3(1.0, 0.80, 0.42), 0.5 + 0.5 * vAt.x);
          float along = smoothstep(-1.0, 0.2, vAt.x);
          gl_FragColor = vLook.z > 0.5 ? vec4(vec3(0.07, 0.055, 0.045) * a, a) : vec4(hot * a * along, a * along * 0.35);
        } else {
          // A small white heart in a wide orange haze. It only adds light.
          float q = max(1.0 - r, 0.0), a = vLook.x * free(vFar, 1.2);
          gl_FragColor = vec4((vec3(1.0, 0.42, 0.10) * q * q * q * 0.85 + vec3(1.0, 0.86, 0.62) * smoothstep(0.24, 0.0, r)) * a, 0.0);
        }
      }`,
  });
  const mesh = new Mesh(geo, mat);
  mesh.frustumCulled = false; mesh.renderOrder = 9; mesh.visible = false;

  const puffs: Puff[] = [], spare: Puff[] = [], flown = new WeakMap<object, number>();
  let seed = 7, n = 0, sooted = 0, flash = 0;
  const fire = { x: 0, y: 0, z: 0, hard: 0 };
  const rnd = (): number => (seed = (seed * 48271) % 2147483647) / 2147483647;
  function puff(x: number, y: number, z: number, vx: number, vy: number, vz: number, size: number, grow: number, life: number, dense: number, soot: number): void {
    if (puffs.length >= PUFFS) spare.push(puffs.shift()!);
    const p = spare.pop() ?? {} as Puff;
    p.x = x; p.y = y; p.z = z; p.vx = vx; p.vy = vy; p.vz = vz; p.age = 0; p.life = life; p.size = size; p.grow = grow; p.dense = dense; p.soot = soot; p.seed = rnd();
    puffs.push(p);
  }
  const P = place.array as Float32Array, W = way.array as Float32Array, L = look.array as Float32Array;
  function card(kind: number, x: number, y: number, z: number, size: number, dx: number, dy: number, dz: number, strong: number, own: number, soot: number): void {
    if (n >= CARDS || strong < 0.004) return;
    const i = n++ * 4;
    P[i] = x; P[i + 1] = y; P[i + 2] = z; P[i + 3] = size;
    W[i] = dx; W[i + 1] = dy; W[i + 2] = dz; W[i + 3] = kind;
    L[i] = strong; L[i + 1] = own; L[i + 2] = soot; L[i + 3] = 0;
  }

  return {
    mesh,
    burst(x, y, z, hard) {
      Object.assign(fire, { x, y, z, hard }); flash = 1;
      for (let i = 0; i < 12; i++) puff(x + (rnd() - 0.5) * 2, y + (rnd() - 0.5) * 2, z + (rnd() - 0.5) * 2, (rnd() - 0.5) * 16, rnd() * 9, (rnd() - 0.5) * 16, 0.8 + rnd(), 3.2 + 3 * hard, 1.6 + rnd() * 1.6, 0.42, 0.55 + 0.4 * rnd());
    },
    clear() { spare.push(...puffs.splice(0)); flash = 0; },
    update(raid, seen, origin, dim, t, dt) {
      n = 0; dimmed.value[0] = dim.sun; dimmed.value[1] = dim.sky;
      // Smoke first: what glows lies over it.
      if (raid && dt > 0) {
        for (const d of raid.darts) {
          if (d.spent) continue;
          const v = Math.hypot(d.vx, d.vy, d.vz) || 1, step = EVERY / v;
          let owed = (flown.get(d) ?? 0) + dt;
          for (; owed > step; owed -= step) {
            const back = Math.min(owed, 0.1), side = 0.35;
            puff(d.x - d.vx * back + (rnd() - 0.5) * side, d.y - d.vy * back + (rnd() - 0.5) * side, d.z - d.vz * back + (rnd() - 0.5) * side, d.vx * 0.05 + rnd() - 0.5, d.vy * 0.05 + 0.5 + rnd() * 0.6, d.vz * 0.05 + rnd() - 0.5, 0.3, 1.0, 2.6 + rnd() * 0.9, 0.56, 0.38 + 0.25 * rnd());
          }
          flown.set(d, owed);
        }
        sooted += dt;
        if (sooted > 0.045) {
          sooted = 0;
          for (const r of raid.raiders) if (r.mood === "falls" && !r.done) { const f = seen(r); puff(f.x + (rnd() - 0.5) * 2, f.y + (rnd() - 0.5), f.z + (rnd() - 0.5) * 2, f.vx * 0.12, 1.5 + rnd() * 2, f.vz * 0.12, 1.1, 2.6, 2.8 + rnd() * 1.4, 0.5, 0.8 + 0.2 * rnd()); }
        }
      }
      let kept = 0;
      for (const p of puffs) {
        p.age += dt;
        if (p.age > p.life) { spare.push(p); continue; }
        // It is slowed by the air and carried off by the wind.
        const k = Math.exp(-2.2 * dt);
        p.vx = (p.vx - WIND.x * WIND_SPEED * 0.6) * k + WIND.x * WIND_SPEED * 0.6; p.vz = (p.vz - WIND.z * WIND_SPEED * 0.6) * k + WIND.z * WIND_SPEED * 0.6; p.vy = (p.vy - 0.6) * k + 0.6;
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        puffs[kept++] = p;
        const old = p.age / p.life;
        card(SMOKE, p.x - origin.x, p.y, p.z - origin.z, p.size + p.grow * Math.sqrt(p.age), 0, 0, 0, p.dense * Math.min(1, p.age * 14) * (1 - old) * (1 - old), p.seed + p.age * 0.03, p.soot);
      }
      puffs.length = kept;

      if (raid) for (const d of raid.darts) {
        if (d.spent) continue;
        const v = Math.hypot(d.vx, d.vy, d.vz) || 1, x = d.x - origin.x, z = d.z - origin.z, ux = d.vx / v, uy = d.vy / v, uz = d.vz / v;
        card(STREAK, x, d.y, z, 0.045, ux * 1.9, uy * 1.9, uz * 1.9, 0.95, 0, 1);
        // Sparks fall behind it, every picture others.
        for (let i = 0; i < 6; i++) {
          const back = 0.9 + rnd() * 3.4, long = 0.35 + rnd() * 0.9, off = 0.07 + 0.16 * back;
          card(STREAK, x - ux * back + (rnd() - 0.5) * off, d.y - uy * back + (rnd() - 0.65) * off, z - uz * back + (rnd() - 0.5) * off, 0.028, ux * long, uy * long + 0.08, uz * long, (1 - back / 4.6) * 0.95, 0, 0);
        }
        const flicker = 0.8 + 0.2 * Math.sin(t * 71 + d.age * 13) * Math.sin(t * 43);
        card(GLOW, x - ux * 0.95, d.y - uy * 0.95, z - uz * 0.95, 1.5, 0, 0, 0, 0.9 * flicker * Math.min(1, d.age * 12), 0, 0);
      }
      if (raid) for (const r of raid.raiders) {
        if (r.done || r.mood === "falls") continue;
        const f = seen(r), cp = Math.cos(f.pitch), x = f.x + Math.sin(f.heading) * cp * LAMP.ahead - origin.x, y = f.y + Math.sin(f.pitch) * LAMP.ahead - LAMP.below, z = f.z - Math.cos(f.heading) * cp * LAMP.ahead - origin.z;
        // A dull ember far off, breathing a little; before a shot it flares, and shivers as it does.
        const up = r.ready * r.ready, breath = 0.86 + 0.14 * Math.sin(t * 2.3), shiver = 1 - 0.22 * up * Math.abs(Math.sin(t * 57));
        card(GLOW, x, y, z, 1.1 + 5.2 * up, 0, 0, 0, (0.42 * breath + 0.9 * up) * shiver, 0, 0);
        if (up > 0.05) card(GLOW, x, y, z, 3 + 15 * up, 0, 0, 0, 0.28 * up * shiver, 0, 0);
      }
      if (flash > 0) {
        flash = Math.max(0, flash - dt * 4.5);
        card(GLOW, fire.x - origin.x, fire.y, fire.z - origin.z, (4 + 9 * fire.hard) * (1.25 - 0.5 * flash), 0, 0, 0, 1.3 * flash * flash, 0, 0);
      }

      geo.instanceCount = n; mesh.visible = n > 0;
      if (n) for (const a of [place, way, look]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true; }
    },
    dispose() { geo.dispose(); mat.dispose(); },
  };
}
