// What only whoever is near a wreck of today sees: the furrow it has scraped into the sand, and the smoke that creeps away over
// it. Two draws, both with the places' own shader laid over the picture.
import { BufferAttribute, BufferGeometry, Mesh, type IUniform, type ShaderMaterial, type Texture, type Vector3 } from "three";
import { out } from "../../world/couriers";
import { height } from "../../world/dunes";
import { bend, isFallen, wideAt, type FallenPlace } from "../../world/fallen";
import { rand2 } from "../../world/noise";
import { drifted } from "../../world/rocks";
import type { Inside } from "./index";
import { FURROW, SHAFT, SMOKE } from "./mould";

/** Puffs, and from so far one sees them (m); points of the furrow across and along it, and how many are laid in one picture. */
const PUFFS = 13, SEEN = 2400, ACROSS = 6, ALONG = 44, STEP = 32;
const smooth = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** A mesh of the places' own points, `n` of them. */
function sheet(n: number, light: ShaderMaterial, order: number): { mesh: Mesh; at: Float32Array; normal: Int8Array; on: Float32Array; how: Uint8Array; index: number[]; done(): void; changed(...names: string[]): void } {
  const at = new Float32Array(n * 3), normal = new Int8Array(n * 4), on = new Float32Array(n * 4), how = new Uint8Array(n * 4), index: number[] = [], geometry = new BufferGeometry(), mesh = new Mesh(geometry, light);
  geometry.setAttribute("aAt", new BufferAttribute(at, 3)); geometry.setAttribute("aNormal", new BufferAttribute(normal, 4, true)); geometry.setAttribute("aOn", new BufferAttribute(on, 4)); geometry.setAttribute("aHow", new BufferAttribute(how, 4, true));
  mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = order;
  return { mesh, at, normal, on, how, index, done: () => { geometry.setIndex(index); }, changed: (...names) => { for (const name of names) geometry.getAttribute(name).needsUpdate = true; } };
}

export function createScraped(_shared: Record<string, IUniform>, _past: Record<string, IUniform>, _eye: Vector3, _skins: Texture, light: ShaderMaterial): Inside {
  // (The furrow after the sand and before what stands on it, the smoke after all of that.)
  const sand = sheet((ACROSS + 1) * (ALONG + 1), light, 0.13), smoke = sheet(PUFFS * 4, light, 0.17), puff = (k: number, c: number): number => rand2(k, c, 581);
  for (let k = 0; k < PUFFS; k++) {
    const o = k * 4;
    for (let q = 0; q < 4; q++) {
      smoke.at.set([(puff(k, 2) - 0.5) * 1.3, 0.35, (puff(k, 3) - 0.5) * 1.6], (o + q) * 3); smoke.on.set([q & 1 ? 1 : -1, q & 2 ? 1 : -1, (k + 0.6 * puff(k, 4)) / PUFFS, 0.85 + 0.45 * puff(k, 5)], (o + q) * 4);
      smoke.how.set([SHAFT + 16 * SMOKE, 0, 255 * puff(k, 6), 255 * (0.10 + 0.32 * puff(k, 7))], (o + q) * 4);
    }
    smoke.index.push(o, o + 1, o + 2, o + 1, o + 3, o + 2);
  }
  for (let j = 0; j < ALONG; j++) for (let i = 0; i < ACROSS; i++) { const o = j * (ACROSS + 1) + i; sand.index.push(o, o + 1, o + ACROSS + 1, o + 1, o + ACROSS + 2, o + ACROSS + 1); }
  smoke.done(); sand.done(); sand.mesh.add(smoke.mesh);

  /** Lays the next points of the furrow on the sand there. */
  function lay(p: FallenPlace, zero: number, from: number, to: number): void {
    const { way, mirror } = p, [long] = way.furrow, c = Math.cos(p.turn), s = Math.sin(p.turn), side = mirror ? -1 : 1;
    for (let k = from; k < to; k++) {
      const i = k % (ACROSS + 1), t = Math.floor(k / (ACROSS + 1)) / ALONG, z = -0.6 + (long + 0.6) * t, u = (i / ACROSS * 2 - 1) * (wideAt(way, z) + 0.95), at = out(p, bend(way, z) + u, z);
      sand.at.set([at.x - p.x, drifted(at.x, at.z, height(at.x, at.z)) + p.mound(at.x, at.z) - zero, at.z - p.z], k * 3);
      sand.normal.set([127 * c * side, 0, 127 * s * side, 0], k * 4); sand.on.set([u, z + p.seed * 40, wideAt(way, z), 0], k * 4);
      // (It touched the sand lightly first, and leapt once more before it came down for good.)
      sand.how.set([SHAFT + 16 * FURROW, 255 * smooth(0, 0.05, t) * smooth(1, 0.80, t) * (1 - 0.9 * Math.exp(-(((t - 0.70) / 0.05) ** 2))), 0, 0], k * 4);
    }
  }
  let of: FallenPlace | null = null, is = 0, told = -1, laid = 0;
  const all = (ACROSS + 1) * (ALONG + 1);
  return {
    mesh: sand.mesh,
    show(place, far, zero, _caster, _again, _light, origin, _t, dt) {
      const p = place && isFallen(place) ? place : null;
      if (p !== of) { of = p; is = laid = 0; }
      sand.mesh.visible = smoke.mesh.visible = !!p && far < SEEN;
      if (!p || !sand.mesh.visible) return;
      if (laid < all) { lay(p, zero, laid, laid = Math.min(all, laid + STEP)); if (laid === all) sand.changed("aAt", "aNormal", "aOn", "aHow"); }
      (sand.mesh.geometry as BufferGeometry).setDrawRange(0, laid === all && far < SEEN / 2 ? Infinity : 0);
      is = Math.min(1, is + dt * 0.5);
      // (Smoke thins out towards the distance at which it is no longer drawn.)
      const now = Math.round(255 * is * Math.min(1, (SEEN - far) / 500));
      if (now !== told) { told = now; for (let k = 0; k < PUFFS * 4; k++) smoke.how[k * 4 + 1] = now * (0.60 + 0.30 * puff(k >> 2, 1)); smoke.changed("aHow"); }
      sand.mesh.position.set(p.x - origin.x, zero, p.z - origin.z);
    },
    dispose() { sand.mesh.geometry.dispose(); smoke.mesh.geometry.dispose(); },
  };
}
