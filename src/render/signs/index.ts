// Signs from the air for what lies hidden, in every kind of flight and without a mark on the screen: birds that circle over a cave, a pale smoke over the carrier wreck, the glint of a
// crashed courier when the sun stands right. And the smoke and the fire of whoever waits to be fetched.
import type { IUniform, Vector3 } from "three";
import type { CavePlace } from "../../world/caves";
import type { Colony, Perch } from "../../world/colonies";
import { LINE } from "../../world/colonies";
import { out } from "../../world/couriers";
import { height } from "../../world/dunes";
import { rand2 } from "../../world/noise";
import { moundAt, placesNear, type Place } from "../../world/places";
import type { LandscapeStage } from "../stage";
import { createBirds, type Birds } from "../colony";
import { COLUMNS, createSmokes, GLINTS, type Column, type Glint, type Smokes } from "./smoke";

export type { Column } from "./smoke";
/** From how far one sees the smoke over the carrier wreck, a glint, and from where on neither is seen any more because one stands before the thing itself (m). */
const SMOKE = 5200, GLINT = 3400;
/** So many of the columns belong to places; the others to whoever waits (see src/stranger.ts). */
const PLACES = 2;
/** Birds over a cave; how much paler than black they are. */
const FLOCK = 17, DARK = 0.20;

const smooth = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** The birds of a cave live like those of a stack in the sea: round it in a ring, and by night they sit on its top. */
const flocks = new WeakMap<Place, Colony>();
export function flockOf(p: CavePlace): Colony {
  let c = flocks.get(p); if (c) return c;
  const { form, base } = p.cave, r = 26, top = (x: number, z: number): number => { let y = 22; while (y > 0 && form.rock(x, y, z) > 0) y -= 0.4; return y; }, high = base(0, 0) + Math.max(8, top(0, 0)) + 26;
  const line = Array.from({ length: LINE }, (_, k): Perch => { const a = k / (LINE - 1) * 2 * Math.PI, nx = Math.cos(a), nz = Math.sin(a), sx = nx * 3.5, sz = nz * 3.5, s = out(p, sx, sz); return { x: p.x + nx * r, z: p.z + nz * r, nx, nz, top: high, sits: { x: s.x, y: base(sx, sz) + top(sx, sz), z: s.z } }; });
  c = { x: p.x, z: p.z, seed: p.seed, round: true, line }; flocks.set(p, c); return c;
}

/** Pieces of glass and bright metal on a wreck, each looking its own way; and how wide the light is that one of them throws back (cosine). */
const PANES = 9, WIDE = Math.cos(8.5 * Math.PI / 180), FULL = Math.cos(3 * Math.PI / 180);
/** How much of the sun a wreck throws into an eye, 0 to 1. `sun`: towards it; `ex, ey, ez`: from the wreck to the eye (units). */
export function glintOf(p: { i: number; j: number }, sun: { x: number; y: number; z: number }, ex: number, ey: number, ez: number): number {
  if (sun.y < 0.03) return 0; let most = 0;
  for (let k = 0; k < PANES; k++) {
    // (Most of them look up and aside, as the panes of a canopy do.)
    const a = 2 * Math.PI * rand2(p.i * 31 + k, p.j, 681), up = 0.25 + 0.75 * rand2(p.i, p.j * 31 + k, 682), f = Math.sqrt(1 - up * up), nx = Math.cos(a) * f, nz = Math.sin(a) * f, d = 2 * (nx * sun.x + up * sun.y + nz * sun.z); if (d <= 0) continue;
    const on = (d * nx - sun.x) * ex + (d * up - sun.y) * ey + (d * nz - sun.z) * ez; if (on > WIDE) most = Math.max(most, smooth(WIDE, FULL, on) * (0.6 + 0.4 * rand2(k, p.i + p.j * 7, 683)));
  }
  return most;
}

export interface Signs {
  /** Once a picture: the aircraft, the eye in the world, the hour. `waits`: the columns of whoever waits, two at most. */
  update(o: { x: number; y: number; z: number; speed: number; t: number; dt: number; hour: number; waits: readonly (Column | null)[] }): void;
  setLevel(level: number): void;
  readonly numbers: { columns: number; glints: number; birds: boolean };
}
export function createSigns(stage: LandscapeStage): Signs {
  const { light } = stage, smokes: Smokes = createSmokes(light, stage.uniforms.uSoot as IUniform), birds: Birds = createBirds(light, { near: (x, z, reach) => placesNear(x, z, reach, true).filter((p): p is CavePlace => p.kind === "cave").map(flockOf), many: FLOCK, pale: DARK });
  stage.over.add(smokes.mesh); stage.scene.add(birds.mesh);
  const columns: (Column | null)[] = Array(COLUMNS).fill(null), glints: (Glint | null)[] = Array(GLINTS).fill(null), shown = new Map<Place, number>(), numbers = { columns: 0, glints: 0, birds: false }; let looked = -Infinity, about: Place[] = [], lastX = 1e9, lastZ = 0;
  return {
    numbers,
    setLevel(level) { birds.amount = level < 1 ? 0.7 : 1; },
    update({ x, y, z, speed, t, dt, hour, waits }) {
      const { origin, dim } = stage, cam = stage.camera.position, leapt = Math.hypot(x - lastX, z - lastZ) > 400; lastX = x; lastZ = z;
      if (leapt || Math.abs(t - looked) > 0.6) { looked = t; about = placesNear(x, z, SMOKE, true).filter((p) => p.kind === "giant" || p.kind === "courier"); }
      // The smoke of the carrier wreck: it comes and goes with the distance, and each keeps its column while it is seen.
      const giants = about.filter((p) => p.kind === "giant").slice(0, PLACES);
      for (const p of [...shown.keys()]) if (!giants.includes(p)) shown.delete(p);
      for (let k = 0; k < PLACES; k++) if (columns[k] && !giants.some((p) => p.x === columns[k]!.x && p.z === columns[k]!.z)) columns[k] = null;
      for (const p of giants) {
        const far = Math.hypot(p.x - x, p.z - z), much = Math.min(shown.get(p) ?? 0, 1) + (leapt ? 1 : dt / 2), on = smooth(SMOKE, SMOKE - 1300, far); shown.set(p, Math.min(1, much)); let k = columns.findIndex((c, n) => n < PLACES && c?.x === p.x && c.z === p.z); if (k < 0) k = columns.findIndex((c, n) => n < PLACES && !c); if (k < 0) continue;
        const c = columns[k] ??= { x: p.x, z: p.z, y: height(p.x, p.z) + moundAt(p.x, p.z) + 1, much: 0, dark: 0.25, large: 2.6, fire: 0 }; c.much = Math.min(1, much) * on * 0.85;
      }
      columns[PLACES] = waits[0] ?? null; columns[PLACES + 1] = waits[1] ?? null;
      const sun: Vector3 = light.dir, day = hour > 6 && hour < 18; let n = 0; glints.fill(null);
      if (day) for (const p of about) {
        if (n >= GLINTS || p.kind !== "courier") continue; const far = Math.hypot(p.x - x, p.z - z); if (far > GLINT || far < 60) continue;
        const at = out(p, 0, -1.2), gy = height(at.x, at.z) + moundAt(at.x, at.z) + 1.25, ex = cam.x + origin.x - at.x, ey = cam.y - gy, ez = cam.z + origin.z - at.z, l = Math.hypot(ex, ey, ez), much = glintOf(p, sun, ex / l, ey / l, ez / l) * smooth(GLINT, GLINT - 900, far) * smooth(60, 160, far); if (much > 0.01) glints[n++] = { x: at.x, y: gy, z: at.z, much };
      }
      // How much a flame counts beside the light there is.
      const { sun: s, sky: q } = light, there = (0.3 * s.r + 0.59 * s.g + 0.11 * s.b) * Math.max(0.05, sun.y) * dim.sun + (0.3 * q.r + 0.59 * q.g + 0.11 * q.b) * dim.sky, night = Math.max(stage.uniforms.uNight.value as number, 1 - smooth(0.25, 1.7, there)); // (as for the flares)
      smokes.show(columns, glints, origin, t, dim, night); birds.update(x, y, z, speed, origin, t, hour, dim);
      numbers.columns = columns.filter((c) => c && c.much > 0.01).length; numbers.glints = n; numbers.birds = birds.mesh.visible;
    },
  };
}
