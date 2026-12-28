// What works in the white house: a wheel that opens all sluices. Drawn here: the wheel, the boards, the water in the pools with the house upside down in it, the falls from one pool into the next, and the hatch at the bottom of the basin.
import { BufferAttribute, BufferGeometry, ClampToEdgeWrapping, Color, CustomBlending, DataTexture, DataUtils, GLSL3, HalfFloatType, LinearFilter, Matrix4, Mesh, OneFactor, OneMinusSrcAlphaFactor, RawShaderMaterial, RGBAFormat, Vector4, type IUniform } from "three";
import { BASIN, POOL, POOLS, SALT, SLUICE, vaultAt } from "../../../inside/salt/hall";
import { board, hatch, newSluice, sluiceWheel, stepSluice, swung } from "../../../inside/salt/sluice";
import { FLOW_FRAGMENT, FLOW_VERTEX } from "../room.glsl";
import { LIGHTS, MIRROR_FRAGMENT, MIRROR_VERTEX, SHADES } from "../salt.glsl";
import type { Moving } from "../part";
import { showTrickles } from "../trickle";
import type { Raises } from "../works";

/** How fine the light on the walls is known to the water: along the house, and from one foot over the vault to the other. */
const LONG = 40, ROUND = 28;
/** Where the last pool runs out: two falls at the end of the basin, on either side of the hatch. */
const SPOUTS = { x: POOL - 0.10, y: -0.62, z: -14.35 } as const;
export const saltWorks: Raises = function* (inside, house) {
  const hall = inside.part(0)!, wheel = hall.moving(sluiceWheel()); yield false; const boards: Moving[] = []; for (let k = 0; k < 4; k++) { boards.push(hall.moving(board())); yield false; } const door = hall.moving(hatch()); yield false;
  const s = newSluice(), m = new Matrix4(), q = new Matrix4(), { room } = hall, uRuns = hall.uniforms.uRuns, uWater = hall.uniforms.uWater, probe = new Float32Array(12);
  // --- The light on the walls, for the water ---------------------------------------------------------------------------------------------
  const around = new Uint16Array(LONG * ROUND * 4).fill(DataUtils.toHalfFloat(1)), map = new DataTexture(around, LONG, ROUND, RGBAFormat, HalfFloatType); map.magFilter = map.minFilter = LinearFilter; map.wrapS = map.wrapT = ClampToEdgeWrapping; map.needsUpdate = true; let next = 0;
  const look = (n: number): void => { for (let i = 0; i < n; i++, next = (next + 1) % (LONG * ROUND)) { const x = next % LONG, y = Math.floor(next / LONG), a = (y + 0.5) / ROUND, b = Math.min(a, 1 - a), side = a < 0.5 ? -1 : 1, z = SALT.z0 + (x + 0.5) / LONG * (SALT.z1 - SALT.z0), t = (b - 0.30) / 0.20 * Math.PI / 2, px = b < 0.30 ? SALT.w - 0.45 : SALT.w * Math.cos(t) * 0.93, py = b < 0.30 ? Math.max(0.35, b / 0.30 * SALT.wall) : Math.min(vaultAt(px), SALT.wall + SALT.rise * Math.sin(t)) - 0.5; hall.probe(side * px, py, z, probe, true); for (let c = 0; c < 3; c++) around[next * 4 + c] = DataUtils.toHalfFloat(probe[c] + probe[6 + c]); } map.needsUpdate = true; };
  // --- Its surface --------------------------------------------------------------------------------------------------------------------------
  const at: number[] = [], which: number[] = [], index: number[] = []; [...POOLS, BASIN].forEach((p, k) => { const o = at.length / 3, nz = k < 4 ? 1 : 2; for (let j = 0; j <= nz; j++) for (const x of [-POOL - 0.02, POOL + 0.02]) { at.push(x, 0, p.z0 - 0.02 + (p.z1 - p.z0 + 0.04) * j / nz); which.push(k); } for (let j = 0; j < nz; j++) index.push(o + j * 2, o + j * 2 + 2, o + j * 2 + 1, o + j * 2 + 1, o + j * 2 + 2, o + j * 2 + 3); });
  const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array(at), 3)); g.setAttribute("aPool", new BufferAttribute(new Float32Array(which), 1)); g.setIndex(index);
  // (The nearest lamps are those on the curbs; of those on chains all are seen in it.)
  const lights = room.lamps.slice(0, LIGHTS).map((l) => new Vector4(l.at[0], l.at[1] + 0.02, l.at[2], 1)); while (lights.length < LIGHTS) lights.push(new Vector4()); const shades = Array.from({ length: SHADES }, () => new Vector4());
  const falls = [...POOLS.slice(1).map((p, k) => new Vector4(0, p.z1 - 0.34, 0.36, k + 1)), new Vector4(SPOUTS.x - 0.28, SPOUTS.z, 0.10, 4), new Vector4(-SPOUTS.x + 0.28, SPOUTS.z, 0.10, 4)], blend = { transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor } as const;
  const mirror = new Mesh(g, new RawShaderMaterial({ name: "mirror", glslVersion: GLSL3, uniforms: { ...hall.uniforms, uAround: { value: map }, uLights: { value: lights }, uShades: { value: shades }, uFalls: { value: falls } }, vertexShader: MIRROR_VERTEX, fragmentShader: MIRROR_FRAGMENT, side: 2, ...blend })); hall.hang(mirror, 1.4); yield false;
  // --- The falls: over a lip under each dam, and out of both walls of the basin --------------------------------------------------------------------
  const put: number[] = [], flow: number[] = [], tris: number[] = [], ribbon = (way: readonly (readonly [number, number, number])[], across: readonly [number, number], wide: number): void => { let long = 0; way.forEach((p, i) => { if (i) long += Math.hypot(p[0] - way[i - 1][0], p[1] - way[i - 1][1], p[2] - way[i - 1][2]); for (const e of [-1, -0.33, 0.33, 1]) { put.push(p[0] + across[0] * e * wide, p[1], p[2] + across[1] * e * wide); flow.push(long, e / 2 + 0.5); } if (i) { const o = put.length / 3 - 4; for (const k of [0, 1, 2]) tris.push(o + k, o + k + 1, o + k - 4, o + k + 1, o + k - 3, o + k - 4); } }); };
  const thrown = (y0: number, y1: number, n = 7): [number, number][] => Array.from({ length: n + 1 }, (_, i) => { const t = i / n * Math.sqrt((y0 - y1) / 4.9); return [0.62 * t, y0 - 4.9 * t * t]; });
  for (let k = 0; k < 3; k++) { const z = POOLS[k + 1].z1, y = POOLS[k].level - 0.075; ribbon([[0, y, z + 0.05], ...thrown(y, POOLS[k + 1].level - 0.08).map(([o, h]) => [0, h, z - 0.20 - o] as const)], [1, 0], 0.46); }
  for (const e of [-1, 1]) for (const back of [0, 1]) ribbon([[e * (POOL + 0.05), SPOUTS.y, SPOUTS.z], ...thrown(SPOUTS.y, BASIN.floor, 12).map(([o, h]) => [e * (SPOUTS.x - o * 0.8 - back * 0.03), h, SPOUTS.z] as const)], [0, 1], back ? 0.10 : 0.17);
  const fg = new BufferGeometry(); fg.setAttribute("position", new BufferAttribute(new Float32Array(put), 3)); fg.setAttribute("aFlow", new BufferAttribute(new Float32Array(flow), 2)); fg.setIndex(tris); const lit: IUniform = { value: new Color() };
  const water = new Mesh(fg, new RawShaderMaterial({ name: "falls", glslVersion: GLSL3, uniforms: { ...hall.uniforms, uLit: lit }, vertexShader: "precision highp float; uniform mat4 viewMatrix, projectionMatrix, uRoom; in vec3 position;\n" + FLOW_VERTEX, fragmentShader: FLOW_FRAGMENT, side: 2, ...blend })); hall.hang(water, 1.6); yield false;
  // (While a storm passes over the roof fine salt runs down through its holes, and through a joint or two.)
  const dust = showTrickles(hall, [...room.openings.flatMap((o) => o.kind === "hole" ? [o.at] : []), ...[[-3.1, 11.2], [3.4, -0.4], [-3.6, -8.8]].map(([x, z]) => [x, vaultAt(x), z] as const)], [0.86, 0.85, 0.82], [0, 3, 0]); yield false;
  while (next < LONG * ROUND - 60) { look(60); yield false; } look(LONG * ROUND - next); let hums = 0; house.opened = 0;
  return {
    says: "turnIt", get much() { return s.up; }, get runs() { return s.runs; },
    step(held, dt, hears) {
      const what = stepSluice(s, held, dt); if (what === "knocks") { for (let k = 0; k < 4; k++) hears("wood", 0, 0.9, POOLS[k].z0, 0.8); } else if (what === "opens") hears("wood", 0, BASIN.floor + 1, BASIN.z0, 1);
      if (s.speed > 0.2 && (hums -= dt * s.speed) < 0) { hums = 0.42; hears("wood", SLUICE.x, SLUICE.high, SLUICE.z, 0.35); } house.opened = s.hatch >= 1 ? 1 : Math.min(0.99, swung(s));
    },
    show(_, over) {
      dust.show(over); uRuns.value = s.runs; (uWater.value as Float32Array).set(s.levels); look(24);
      m.makeRotationX(-s.turn).setPosition(SLUICE.x + 0.24, SLUICE.high, SLUICE.z); wheel.put(m, [SLUICE.x + 0.7, 1.2, SLUICE.z]); boards.forEach((b, k) => { m.makeTranslation(0, POOLS[k].level - 0.42 + 0.40 * s.up, POOLS[k].z0 + 0.10); b.put(m, [0, 0.7, POOLS[k].z0 + 0.8]); });
      m.makeRotationY(-swung(s) * 1.75).premultiply(q.makeTranslation(-BASIN.hatch, BASIN.floor, BASIN.z0 - 0.10)); door.put(m, [0, BASIN.floor + 1.1, BASIN.z0 + 0.9]);
      water.visible = s.runs > 0.02; if (water.visible) { hall.probe(0, 0.8, -4, probe, true); (lit.value as Color).setRGB(probe[0] + probe[6], probe[1] + probe[7], probe[2] + probe[8]).multiplyScalar(2.9); }
      // (Whoever walks beside the water stands in it upside down: the guest does not see themselves.)
      for (let i = 0; i < SHADES; i++) { const o = i < 2 ? inside.others[i] : null; shades[i].set(o?.x ?? 0, o?.z ?? 0, o?.y ?? 0, o && o.y > -50 ? 1 : 0); }
    },
  };
};
