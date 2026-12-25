// Four ropes and four pegs with which an aircraft is tied down in the sand. A coil lies ready at each place until it is driven in;
// a fast rope is taut and hums in the gusts, a torn one is whipped about. Wherever one is still to be made fast stands a rod with a red
// pennant: a coil on the sand is easily overlooked, above all behind the aircraft. Two draws, with the shader and the paint of the aircraft.
import { Box3, Group, SkinnedMesh, type MeshStandardMaterial, Sphere, Vector3, type DataTexture } from "three";
import { CELLS, type Cells } from "./craft/cells";
import { aim, frame, type Frame } from "./craft/frame";
import { metalMaterial } from "./craft/metal";
import { Joints } from "./craft/model";
import { within } from "./craft/shadow";
import { FULL, Solid } from "./craft/solid";
import type { Rope } from "../run/moor";
import { noise } from "../world/noise";

/** Joints along a rope, and how thick it is (m). */
const LINKS = 16, THICK = 0.021;
const ROPES = 4, EACH = LINKS + 2, PEG = LINKS, COIL = LINKS + 1;
/** Of each pennant: the joint of its rod, and those of its cloth, so far apart (m). Its red. */
const FLAGS = ROPES * EACH, FOLDS = 4, FLAG = 1 + FOLDS, FOLD = 0.13, RED = 0xd23a1e;
/** Seen from an arm's length, as in a cabin. */
const NEAR_CELLS = Object.fromEntries(Object.entries(CELLS).map(([k, c]) => [k, { ...c, metres: 0.9 }])) as Cells;

export interface Berth {
  /** Where the rope is made fast on the aircraft, and where its peg stands, in the world. */
  ax: number; ay: number; az: number; x: number; y: number; z: number;
}
export interface Moorings {
  group: Group;
  /** `dress`: paint of the aircraft it belongs to. `ropes`: null hides everything. `wind`: at the ground (m/s). `ground`: height of the sand. */
  update(dress: readonly DataTexture[], ropes: readonly Rope[] | null, since: readonly number[], pull: readonly number[], berths: readonly Berth[], wind: { x: number; z: number }, ground: (x: number, z: number) => number, origin: { x: number; z: number }, t: number): void;
  dispose(): void;
}

function build(): Solid {
  const s = new Solid(FULL), c = NEAR_CELLS;
  for (let r = 0; r < ROPES; r++) {
    const base = r * EACH;
    // The rope: a round cord of three strands, laid out along x, one metre from joint to joint.
    s.cell = c.canvas; s.home();
    s.bend = (x) => { const j = Math.min(LINKS - 2, Math.max(0, Math.floor(x + 1e-6))); return { bone: base + j, next: Math.min(1, Math.max(0, x - j)) }; };
    const rings = (LINKS - 1) * 3, sides = 9, uv = s.spread(sides, rings, 0.9, 0.12);
    s.sheet(sides, rings, (i, k, out) => {
      const x = k / rings * (LINKS - 1), a = i / sides * Math.PI * 2, q = THICK * (1 + 0.16 * Math.cos(3 * (a + x * 5.2)));
      out[0] = x; out[1] = Math.cos(a) * q; out[2] = Math.sin(a) * q;
    }, uv, false, (i, k) => 0.62 + 0.38 * Math.max(0, Math.cos(3 * (i / sides * Math.PI * 2 + k / rings * (LINKS - 1) * 5.2))));
    s.bend = null;
    // The peg: a stake of horn with an iron head and an eye for the rope. Its joint stands where it meets the sand.
    s.bone = base + PEG;
    const up = (y: number): Frame => { const f = frame(); aim(f, 0, y, 0, 0, y + 1, 0, 0, 0, 1); return f; };
    s.cell = c.horn; s.place(up(0)).turned([{ x: -0.42, r: 0.004 }, { x: -0.2, r: 0.026 }, { x: 0.2, r: 0.031 }, { x: 0.23, r: 0.031 }], 10);
    s.cell = c.steel; s.place(up(0)).turned([{ x: 0.19, r: 0.036 }, { x: 0.2, r: 0.041 }, { x: 0.26, r: 0.043 }, { x: 0.28, r: 0.034 }], 12);
    s.home(); s.cell = c.canvas;
    const turns = 3, n = 48;
    for (const [low, wide] of [[0.05, 0.052], [0.095, 0.046]] as const) ring(s, turns, n, (t) => [Math.cos(t) * wide, low + 0.012 * Math.sin(t * 0.5), Math.sin(t) * wide], 0.013);
    // The coil that lies there before.
    s.bone = base + COIL; s.cell = c.canvas; s.shade = 0.9;
    ring(s, 5, 120, (t) => { const k = t / (10 * Math.PI), q = 0.17 + 0.05 * Math.sin(t * 1.618) + 0.02 * k; return [Math.cos(t) * q, 0.022 + 0.05 * k + 0.012 * Math.sin(t * 2.3), Math.sin(t) * q]; }, THICK * 0.9);
    s.shade = 1; s.cell = c.horn;
    const lying = frame(); aim(lying, 0.1, 0.05, 0.27, 0.55, 0.065, 0.16, 0, 1, 0); s.place(lying).turned([{ x: 0, r: 0.004 }, { x: 0.22, r: 0.026 }, { x: 0.6, r: 0.031 }], 10);
    s.cell = c.steel; s.place(lying).turned([{ x: 0.58, r: 0.041 }, { x: 0.66, r: 0.043 }, { x: 0.68, r: 0.034 }], 12);
    s.bone = FLAGS + r * FLAG; s.cell = c.horn; s.place(up(0)).turned([{ x: -0.3, r: 0.004 }, { x: -0.05, r: 0.012 }, { x: 1.1, r: 0.009 }, { x: 1.13, r: 0.003 }], 7);
  }
  return s;
}
/** The four pennants: long triangles of cloth, laid out along x. */
function pennants(): Solid {
  const s = new Solid(FULL);
  for (let r = 0; r < ROPES; r++) {
    const base = FLAGS + r * FLAG + 1, long = FOLD * FOLDS, n = 20;
    s.cell = NEAR_CELLS.canvas; s.home();
    s.bend = (x) => { const j = Math.min(FOLDS - 2, Math.max(0, Math.floor(x / FOLD))); return { bone: base + j, next: Math.min(1, Math.max(0, x / FOLD - j)) }; };
    for (const side of [1, -1]) s.sheet(5, n, (i, k, out) => { const u = k / n; out[0] = 0.008 + u * long; out[1] = 0.95 + (i / 5 - 0.5) * 0.24 * (1 - 0.93 * u); out[2] = 0.002 * side; }, s.spread(5, n, long, 0.24), side < 0, (_i, k) => 0.82 + 0.18 * Math.abs(Math.cos(k * 0.9)));
    s.bend = null;
  }
  return s;
}
/** A cord wound `turns` times along `at`. */
function ring(s: Solid, turns: number, n: number, at: (t: number) => readonly [number, number, number], r: number): void {
  const g = frame(), sides = 6, all = turns * Math.PI * 2;
  s.home().sheet(sides, n, (i, k, out) => {
    const t = k / n * all, p = at(t), q = at(t + 0.03), a = i / sides * Math.PI * 2;
    aim(g, p[0], p[1], p[2], q[0], q[1], q[2], 0, 1, 0);
    for (let c = 0; c < 3; c++) out[c] = p[c] + (g[3 + c] * Math.cos(a) + g[6 + c] * Math.sin(a)) * r;
  }, s.spread(sides, n, 0.9, 0.1));
}

export function createMoorings(): Moorings {
  const seen = within(); seen.close.value = 1;
  const group = new Group(), joints = new Joints(FLAGS + ROPES * FLAG), body = build().geometry(), cloth = pennants().geometry();
  let mesh: SkinnedMesh | null = null, flags: SkinnedMesh | null = null, worn: DataTexture | null = null;
  const f = frame(), path = Array.from({ length: LINKS }, () => new Vector3()), to = new Vector3();
  const put = (j: number, g: Frame | null): void => {
    const m = joints.boneMatrices as Float32Array, a = j * 16;
    if (!g) { m.fill(0, a, a + 15); m[a + 15] = 1; return; }
    for (let k = 0; k < 4; k++) { m[a + k * 4] = g[k * 3]; m[a + k * 4 + 1] = g[k * 3 + 1]; m[a + k * 4 + 2] = g[k * 3 + 2]; m[a + k * 4 + 3] = k === 3 ? 1 : 0; }
  };
  /** Lays the rope along `path`: each joint stands where its metre of the straight cord has to go. */
  function lay(base: number): void {
    for (let i = 0; i < LINKS; i++) {
      const p = path[i], q = path[Math.min(LINKS - 1, i + 1)], b = path[Math.max(0, i - 1)], end = i === LINKS - 1;
      const d = aim(f, p.x, p.y, p.z, end ? p.x + (p.x - b.x) : q.x, end ? p.y + (p.y - b.y) : q.y, end ? p.z + (p.z - b.z) : q.z, 0.01, 1, 0.02);
      for (let k = 0; k < 3; k++) { f[k] *= d; f[9 + k] -= f[k] * i; }
      put(base + i, f);
    }
  }
  /** A rod with its pennant at a place, or nothing there. It points where the wind goes, and hangs without any. */
  function flag(r: number, at: { x: number; y: number; z: number } | null, wx: number, wz: number, blow: number, t: number): void {
    const base = FLAGS + r * FLAG;
    if (!at) { for (let k = 0; k < FLAG; k++) put(base + k, null); return; }
    const strong = Math.min(1, blow / 9), lean = 0.05 + 0.22 * Math.min(1, blow / 30) + 0.02 * strong * Math.sin(t * 9 + r);
    // The rod leans with the wind; its top is where the cloth hangs.
    const l = Math.hypot(lean, 1), ux = wx * lean / l, uy = 1 / l, uz = wz * lean / l;
    aim(f, at.x, at.y, at.z, at.x + ux, at.y + uy, at.z + uz, 0.01, 0, 1);
    // (Its long axis is y in the shape: `aim` lays x along the way.)
    const g = [f[3], f[4], f[5], ux, uy, uz, f[6], f[7], f[8], at.x, at.y, at.z] as unknown as Frame; put(base, g);
    let px = at.x + ux * 0.95, py = at.y + uy * 0.95, pz = at.z + uz * 0.95;
    for (let k = 0; k < FOLDS; k++) {
      const wave = (0.25 + 0.75 * strong) * Math.sin(t * (4 + 9 * strong) - k * 1.5 + r * 2.1) * 0.42 * Math.min(1, 0.35 + k * 0.4), sink = -(1.25 - 1.2 * strong) * Math.min(1, 0.6 + 0.4 * k) + 0.12 * strong * Math.sin(t * 7.3 - k + r);
      let dx = wx * Math.cos(wave) - wz * Math.sin(wave), dy = sink, dz = wz * Math.cos(wave) + wx * Math.sin(wave); const d = Math.hypot(dx, dy, dz); dx /= d; dy /= d; dz /= d;
      // Across it lies as upright as it can.
      let hx = ux - dx * (ux * dx + uy * dy + uz * dz), hy = uy - dy * (ux * dx + uy * dy + uz * dz), hz = uz - dz * (ux * dx + uy * dy + uz * dz); const h = Math.hypot(hx, hy, hz) || 1; hx /= h; hy /= h; hz /= h;
      f[0] = dx; f[1] = dy; f[2] = dz; f[3] = hx; f[4] = hy; f[5] = hz; f[6] = dy * hz - dz * hy; f[7] = dz * hx - dx * hz; f[8] = dx * hy - dy * hx;
      const back = FOLD * k; f[9] = px - dx * back - hx * 0.95; f[10] = py - dy * back - hy * 0.95; f[11] = pz - dz * back - hz * 0.95; put(base + 1 + k, f);
      px += dx * FOLD; py += dy * FOLD; pz += dz * FOLD;
    }
  }
  return {
    group,
    update(dress, ropes, since, pull, berths, wind, ground, origin, t) {
      group.visible = ropes !== null;
      if (!ropes) return;
      if (!mesh || worn !== dress[0]) {
        const paint = { map: dress[0], form: dress[1] };
        if (mesh) { (mesh.material as { dispose(): void }).dispose(); mesh.material = metalMaterial(paint, seen); }
        else { mesh = new SkinnedMesh(body, metalMaterial(paint, seen)); mesh.bindMode = "detached"; mesh.skeleton = joints; mesh.boundingBox = new Box3(new Vector3(-1, -1, -1), new Vector3(1, 1, 1)); mesh.boundingSphere = new Sphere(new Vector3(), 2); mesh.frustumCulled = false; mesh.receiveShadow = true; group.add(mesh); }
        if (flags) { (flags.material as { dispose(): void }).dispose(); flags.material = metalMaterial(paint, seen); }
        else { flags = new SkinnedMesh(cloth, metalMaterial(paint, seen)); flags.bindMode = "detached"; flags.skeleton = joints; flags.boundingBox = new Box3(new Vector3(-1, -1, -1), new Vector3(1, 1, 1)); flags.boundingSphere = new Sphere(new Vector3(), 1); flags.frustumCulled = false; flags.castShadow = false; flags.receiveShadow = true; group.add(flags); }
        (flags.material as MeshStandardMaterial).color.setHex(RED).multiplyScalar(1.35);
        worn = dress[0];
      }
      const blow = Math.hypot(wind.x, wind.z), wx = blow > 0.1 ? wind.x / blow : 0, wz = blow > 0.1 ? wind.z / blow : 1;
      for (let r = 0; r < ROPES; r++) {
        const { ax, ay, az, x, y, z } = berths[r], base = r * EACH, state = ropes[r], lx = ax - origin.x, lz = az - origin.z, px = x - origin.x, pz = z - origin.z;
        // Peg and coil. A peg leans away from the pull, and trembles with it.
        const away = Math.atan2(x - ax, z - az), lean = 0.3 + 0.03 * pull[r] * Math.sin(t * 47 + r), sl = Math.sin(lean), cl = Math.cos(lean), sa = Math.sin(away), ca = Math.cos(away);
        flag(r, state === "fast" ? null : { x: px + sa * 0.34, y, z: pz + ca * 0.34 }, wx, wz, blow, t);
        f[0] = ca; f[1] = 0; f[2] = -sa; f[3] = sa * sl; f[4] = cl; f[5] = ca * sl; f[6] = sa * cl; f[7] = -sl; f[8] = ca * cl; f[9] = px; f[10] = y; f[11] = pz;
        if (state === "none") {
          put(base + PEG, null);
          f[3] = 0; f[4] = 1; f[5] = 0; f[6] = sa; f[7] = 0; f[8] = ca; put(base + COIL, f);
          for (let i = 0; i < LINKS; i++) put(base + i, null);
          continue;
        }
        put(base + PEG, f); put(base + COIL, null);
        const hx = px + sa * sl * 0.1, hy = y + 0.1, hz = pz + ca * sl * 0.1, far = Math.hypot(hx - lx, hy - ay, hz - lz);
        if (state === "fast") {
          // Drawn tight in the first second, then only a little slack that the gusts take out, and a hum.
          const slack = 0.34 * Math.exp(-since[r] * 2.2) + 0.035 * (1 - pull[r]), hum = 0.012 * pull[r] * Math.sin(t * 71 + r * 2);
          for (let i = 0; i < LINKS; i++) { const u = i / (LINKS - 1), sag = 4 * u * (1 - u); path[i].set(lx + (hx - lx) * u + ca * hum * sag, ay + (hy - ay) * u - slack * sag * far * 0.3, lz + (hz - lz) * u - sa * hum * sag); }
        } else {
          // Torn from its peg it streams out with the wind and cracks like a whip; without wind it hangs down and lies on the sand.
          const step = far * 1.04 / (LINKS - 1), strong = Math.min(1, blow / 14);
          path[0].set(lx, ay, lz);
          for (let i = 1; i < LINKS; i++) {
            const u = i / (LINKS - 1), lash = strong * u * 1.5, a = noise(t * 2.3 - u * 2.6, r * 5.1, 92), b = noise(t * 2.9 - u * 3.1, r * 5.1 + 40, 93);
            to.set(wx * strong * 1.1 - wz * a * lash + (1 - strong) * sa * 0.75, -1.15 + 1.05 * strong + b * lash * 1.1, wz * strong * 1.1 + wx * a * lash + (1 - strong) * ca * 0.75).normalize();
            const p = path[i].copy(path[i - 1]).addScaledVector(to, step), low = ground(p.x + origin.x, p.z + origin.z) + THICK;
            if (p.y < low) p.y = low;
          }
        }
        lay(base);
      }
      joints.boneTexture!.needsUpdate = true;
    },
    dispose() { body.dispose(); cloth.dispose(); if (flags) (flags.material as { dispose(): void }).dispose(); if (mesh) (mesh.material as { dispose(): void }).dispose(); joints.dispose(); },
  };
}
