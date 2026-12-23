// The rock islands, wrecks and landing tables: what is shown, how finely, and what is built next.
//
// Rocks are a handful of painted forms, turned and stretched. So a new island needs no new mesh:
// only the sand round its rocks has to be measured. All such work waits in a line and is done for
// at most two milliseconds a picture, the nearest first.
import { LOD, Matrix4, Vector3, type IUniform, type PerspectiveCamera } from "three";
import type { RocksModel } from "../api";
import type { LandscapeStage } from "../stage";
import { height } from "../../world/dunes";
import { CELL, FORMS, formOf, islandIn, type Island, type Rock } from "../../world/rocks";
import { BLOCKS, createBlocks, EACH, strew } from "./blocks";
import { createContact } from "./contact";
import { createSheet, KINDS } from "./forms";
import { createGrain } from "./grain";
import { FAR } from "./lit.glsl";
import { createPatches } from "./patches";
import { createStands, type Stand } from "./stands";
import { createMarks } from "./marks";
import { createStone } from "./stone";
import { createHulks, hulk, WRECKS, type Hulk } from "./wreck";

/** How far each kind is seen (m), and over what way it rises out of the sand there. */
const SEEN = { cliff: FAR, needle: 8200, table: 12000 } as const, WRECK = 5200, RISE = { cliff: 0.14, needle: 0.12, table: 0.1 } as const;
/** Time for building in one picture (ms). */
const BUDGET = 2;
/** What the levels of quality mean: quads are at least this far away, in their own widths, and patches in all. */
const FINE = [52, 66, 84, 100] as const, MOST = [240, 330, 430, 520] as const;

interface Site { island: Island; key: string; stands: Stand[]; hulk: Hulk | null }

export interface Rocks extends RocksModel {
  /** Numbers for looking inside. Read only. */
  readonly numbers: { triangles: number; calls: number; waiting: number; build: number; worst: number; choose: number; bytes: number };
  setLevel(level: 0 | 1 | 2 | 3): void;
  /** Builds everything in sight behind the loading screen, in pieces of about 12 ms. */
  warm(x: number, z: number, tables: readonly Rock[]): Promise<void>;
}

/** Looks at the camera just before the picture is drawn: Three.js asks every LOD object to do so. */
class Watcher extends LOD {
  constructor(private readonly look: (camera: PerspectiveCamera) => void) { super(); this.autoUpdate = true; this.matrixAutoUpdate = false; }
  override update(camera: never): void { this.look(camera as PerspectiveCamera); }
}

export function createRocks(uniforms: LandscapeStage["uniforms"], options: { level?: 0 | 1 | 2 | 3 } = {}): Rocks {
  let level = options.level ?? 2;
  const all = (kind: keyof typeof KINDS) => Array.from({ length: FORMS[kind] }, (_, form) => ({ kind: KINDS[kind], form }));
  const broad = createSheet(512, all("cliff")), slim = createSheet(128, [...all("needle"), ...all("table")]);
  const grain = createGrain(), stands = createStands();
  const own: Record<string, IUniform> = { uNear: { value: 90 }, uLevel: { value: level }, uEye: { value: new Vector3() } }, eye = own.uEye.value as Vector3;
  const shared = { ...uniforms, ...own };
  const chosenBroad = createPatches(900), chosenSlim = createPatches(900);
  const cliffs = createStone(broad, stands, chosenBroad, grain.texture, shared, own, [83, 9.7]), needles = createStone(slim, stands, chosenSlim, grain.texture, shared, own, [31, 5.3]);
  const contact = createContact(stands, shared), blocks = createBlocks(broad, stands, grain.texture, shared);
  const hulks = createHulks(grain.texture, shared), marks = createMarks(grain.texture, shared), afloat = Array.from({ length: WRECKS }, () => ({ hulk: null as Hulk | null, sunk: 0, whole: false }));
  const group = new Watcher(look);
  group.add(cliffs.mesh, needles.mesh, blocks.mesh, hulks.mesh, marks.solid, contact.mesh, marks.air);

  const sites = new Map<string, Site>(), goals: Stand[] = [], empty = new Set<string>();
  const origin = { x: 0, z: 0 }, wanted: { i: number; j: number; d: number }[] = [];
  let atI = NaN, atJ = NaN, px = 0, pz = 0, turn = 0, clock = 0, near = FINE[level] as number;
  const numbers = { triangles: 0, calls: 0, waiting: 0, build: 0, worst: 0, choose: 0, bytes: broad.bytes + slim.bytes + 512 * 512 * 4 * 4 / 3 };
  const layerOf = (k: Rock): number => k.kind === "table" ? FORMS.needle + formOf(k) : formOf(k);
  const sheetOf = (k: Rock) => k.kind === "cliff" ? broad : slim;
  const add = (k: Rock): Stand | null => stands.add(k, layerOf(k), sheetOf(k).columns);
  const far = (k: { x: number; z: number }): number => Math.hypot(k.x - px, k.z - pz);

  /** The squares in sight that have not been looked at yet, the nearest last. */
  function seek(): void {
    const i = Math.floor(px / CELL), j = Math.floor(pz / CELL);
    if (i === atI && j === atJ) return;
    atI = i; atJ = j;
    const n = Math.ceil(FAR / CELL) + 1;
    wanted.length = 0;
    for (let a = i - n; a <= i + n; a++) for (let b = j - n; b <= j + n; b++) {
      const key = a + "," + b, d = Math.hypot((a + 0.5) * CELL - px, (b + 0.5) * CELL - pz);
      if (d < FAR + CELL && !sites.has(key) && !empty.has(key)) wanted.push({ i: a, j: b, d });
    }
    wanted.sort((a, b) => b.d - a.d);
    if (empty.size > 2000) empty.clear();
  }

  /** Lets go of what is far behind and takes up what has come into sight. */
  function sort(): void {
    for (const s of sites.values()) {
      const d = far(s.island), out = reachOf(s.island) * 1.06 + s.island.size;
      if (d > out && s.stands.length) { for (const one of s.stands) stands.remove(one); s.stands.length = 0; }
      if (s.hulk && d > WRECK * 1.3) s.hulk = null;
      if (d > FAR * 1.4 + CELL) sites.delete(s.key);
    }
    for (const s of sites.values()) {
      const { rocks } = s.island;
      if (s.stands.length === rocks.length || far(s.island) > reachOf(s.island) + s.island.size) continue;
      for (let i = s.stands.length; i < rocks.length; i++) { const one = add(rocks[i]); if (!one) break; s.stands.push(one); }
    }
  }
  const reachOf = (i: Island): number => i.kind === "cliff" ? SEEN.cliff : i.kind === "needles" ? SEEN.needle : 0;

  function seat(tables: readonly Rock[]): void {
    for (let i = goals.length - 1; i >= 0; i--) if (!tables.includes(goals[i].rock)) { stands.remove(goals[i]); goals.splice(i, 1); }
    for (const k of tables) if (!goals.some((g) => g.rock === k)) { const one = add(k); if (one) goals.push(one); }
  }

  /** The nearest rock that is not ready yet. */
  let waiting = 0;
  function next(): Stand | null {
    let best: Stand | null = null, least = Infinity;
    waiting = 0;
    const look = (s: Stand): void => { if (s.ready) return; waiting++; const d = s.rock.kind === "table" ? 0 : far(s.rock); if (d < least) { least = d; best = s; } };
    goals.forEach(look);
    for (const s of sites.values()) s.stands.forEach(look);
    return best;
  }

  /** Builds one wreck that has come into sight, or strews some blocks round a cliff. */
  function stranded(): boolean {
    for (const s of sites.values()) if (s.island.kind === "cliff" && far(s.island) < BLOCKS * 1.5 + s.island.size) for (const one of s.stands) if (one.rock.kind === "cliff" && one.strewn < EACH) { strew(one); return true; }
    for (const s of sites.values()) if (s.island.wreck && !s.hulk && far(s.island) < WRECK * 1.15) { s.hulk = hulk(s.island.wreck); return true; }
    return false;
  }

  /** Works on what is missing until a time (ms). True when there is nothing left to do. */
  function build(until: number): boolean {
    let stand = next();
    for (;;) {
      if (!grain.paint(until)) return false;
      if (stand) {
        const sheet = sheetOf(stand.rock);
        if (!sheet.paint(stand.layer, until)) return false;
        stands.measure(stand, sheet.forms[stand.layer]!, sheet.columns);
        stand = next();
      } else if (stranded()) {
        // (A wreck takes one to two milliseconds, some blocks a third of one.)
      } else if (wanted.length) {
        const w = wanted.pop()!, key = w.i + "," + w.j, island = islandIn(w.i, w.j);
        if (island) { sites.set(key, { island, key, stands: [], hulk: null }); sort(); stand = next(); } else empty.add(key);
      } else return true;
      if (performance.now() >= until) return false;
    }
  }

  /** Up to which height the dunes towards the light shade a rock. */
  function shade(s: Stand): number {
    const L = uniforms.uLamp.value as Vector3, flat = Math.hypot(L.x, L.z), rise = L.y / Math.max(flat, 1e-3);
    if (rise > 0.75) return -1e4;
    let top = -1e4;
    const dx = L.x / flat, dz = L.z / flat, k = s.rock;
    for (let d = k.r * k.long * 1.3 + 40, n = 0; n < 16; n++, d *= 1.27) top = Math.max(top, height(k.x + dx * d, k.z + dz * d) - d * Math.max(rise, 0));
    return top;
  }

  const drawn = (s: Stand, sheet: typeof broad, patches: typeof chosenBroad): void => {
    const k = s.rock, d = Math.hypot(k.x - origin.x - eye.x, k.z - origin.z - eye.z), reach = SEEN[k.kind];
    if (!s.ready || d > reach) return;
    const risen = Math.min(1, (reach - d) / (reach * RISE[k.kind]));
    stands.tell(s, s.shade, risen * risen * (3 - 2 * risen));
    patches.add(s, sheet, k.x - origin.x, k.foot - (1 - risen) * s.tall, k.z - origin.z);
    const strong = 0.62 * (1 - Math.min(1, d / (k.kind === "cliff" ? 3000 : 1300)));
    if (s.blocks && d < BLOCKS + s.wide) blocks.add(s);
    if (strong > 0.02) contact.add(s.slot, k.kind === "cliff", strong);
  };

  const m = new Matrix4();
  /** Chooses the patches for this picture. */
  function look(camera: PerspectiveCamera): void {
    const began = performance.now();
    m.copy(camera.matrixWorld); eye.setFromMatrixPosition(m);
    own.uNear.value = chosenBroad.near = chosenSlim.near = near;
    chosenBroad.begin(camera); chosenSlim.begin(camera); contact.begin(); blocks.begin();
    for (const g of goals) drawn(g, slim, chosenSlim);
    for (const s of sites.values()) for (const one of s.stands) one.rock.kind === "cliff" ? drawn(one, broad, chosenBroad) : drawn(one, slim, chosenSlim);
    cliffs.update(); needles.update(); contact.end(); blocks.end();
    let n = 0;
    for (const s of sites.values()) {
      if (!s.hulk || n === WRECKS) continue;
      const w = s.hulk.wreck, d = Math.hypot(w.x - origin.x - eye.x, w.z - origin.z - eye.z);
      if (d > WRECK || !chosenBroad.sees(w.x - origin.x, w.y + 25, w.z - origin.z, w.length * 0.75)) continue;
      const one = afloat[n++];
      one.hulk = s.hulk; one.sunk = Math.max(0, d - WRECK * 0.86) / (WRECK * 0.14) * 80; one.whole = d < 1900;
    }
    for (let i = n; i < WRECKS; i++) afloat[i].hulk = null;
    hulks.show(afloat, origin);
    let shown = 0;
    for (const g of goals) {
      const k = g.rock, d = Math.hypot(k.x - origin.x - eye.x, k.z - origin.z - eye.z);
      if (!g.ready || d > SEEN.table || shown === 4 || !chosenBroad.sees(k.x - origin.x, k.top + 340, k.z - origin.z, 560)) continue;
      marks.places.set([k.x - origin.x, k.top, k.z - origin.z, Math.min(1, (SEEN.table - d) / 900)], shown++ * 4);
    }
    marks.show(shown, clock);
    n = chosenBroad.count + chosenSlim.count;
    // Too many patches: a little coarser from the next picture on, and back again when there is room.
    if (n > MOST[level]) near = Math.max(30, near * 0.96); else if (n < MOST[level] * 0.85) near = Math.min(FINE[level], near * 1.01);
    numbers.triangles = n * 128 + hulks.triangles + marks.triangles + blocks.triangles;
    numbers.calls = group.children.filter((c) => c.visible).length;
    numbers.choose = performance.now() - began;
  }

  const rocks: Rocks = {
    group, numbers,
    update(x, z, at, tables, t, _dt) {
      const began = performance.now();
      px = x; pz = z; clock = t; origin.x = at.x; origin.z = at.z;
      stands.shift(at);
      seek(); sort(); seat(tables);
      build(began + BUDGET);
      // The dunes' shadows move slowly: a few rocks a picture are enough.
      let n = 0;
      const count = goals.length + sites.size;
      turn = (turn + 1) % Math.max(1, count);
      for (const g of goals) if (n++ === turn) g.shade = shade(g);
      for (const s of sites.values()) if (n++ === turn) for (const one of s.stands) one.shade = shade(one);
      numbers.waiting = waiting + wanted.length;
      numbers.build = performance.now() - began;
      numbers.worst = Math.max(numbers.worst * 0.995, numbers.build);
    },
    setLevel(next) { level = next; own.uLevel.value = next; near = FINE[next]; },
    async warm(x, z, tables) {
      px = x; pz = z;
      for (;;) {
        seek(); sort(); seat(tables);
        if (build(performance.now() + 12)) break;
        await new Promise((r) => setTimeout(r, 0));
      }
      for (const s of sites.values()) for (const one of s.stands) one.shade = shade(one);
      for (const g of goals) g.shade = shade(g);
    },
    dispose() {
      cliffs.dispose(); needles.dispose(); contact.dispose(); blocks.dispose(); hulks.dispose(); marks.dispose(); stands.dispose(); broad.dispose(); slim.dispose(); grain.dispose();
      group.removeFromParent();
    },
  };
  return rocks;
}
