// The rock islands, wrecks and landing tables: what is shown, how finely, and what is built next.
//
// Rocks are a handful of painted forms, turned and stretched. So a new island needs no new mesh:
// only the sand round its rocks has to be measured. All such work waits in a line and is done for
// at most two milliseconds a picture, the nearest first.
import { LOD, Matrix4, Vector3, type IUniform, type PerspectiveCamera, type Texture, type WebGLRenderer } from "three";
import type { RocksModel } from "../api";
import type { LandscapeStage } from "../stage";
import { height } from "../../world/dunes";
import { CELL, FORMS, formOf, islandIn, type Island, type Rock } from "../../world/rocks";
import { temperOf } from "../../world/havens";
import { BLOCKS, createBlocks, EACH, strew } from "./blocks";
import { CASTS, createCasts } from "./casts";
import { createSheet, KINDS } from "./forms";
import { FAR } from "./lit.glsl";
import { createPatches } from "./patches";
import { createSkins, LAYERS, SKIN } from "./skins";
import { createStands, type Stand } from "./stands";
import { createMarks } from "./marks";
import { createStone } from "./stone";
import { createHulks, hulk, WRECKS, type Hulk } from "./wreck";

/** How far each kind is seen (m), and over what way it rises out of the sand there. */
const SEEN = { cliff: FAR, needle: 8200, table: 12000 } as const, WRECK = 5200, RISE = { cliff: 0.14, needle: 0.12, table: 0.1 } as const;
/** Time for building in one picture (ms). */
const BUDGET = 2;
/** What the levels of quality mean: quads are at least this far away, in their own widths; triangles in
 * all; and how far off the small parts of a wreck are drawn (m). */
const FINE = [46, 56, 66, 84] as const, MOST = [48e3, 64e3, 80e3, 110e3] as const, WHOLE = [650, 1000, 1500, 1900] as const;

interface Site { island: Island; key: string; stands: Stand[]; hulk: Hulk | null }

export interface Rocks extends RocksModel {
  /** The stone's close-up skins, for others who build with the same stone. */
  readonly skins: Texture;
  /** Numbers for looking inside. Read only. */
  readonly numbers: { triangles: number; calls: number; waiting: number; build: number; worst: number; choose: number; bytes: number; sent: number };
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
  const broad = createSheet(512, all("cliff")), slim = createSheet(256, [...all("needle"), ...all("table")]);
  const skins = createSkins(), stands = createStands();
  const own: Record<string, IUniform> = { uNear: { value: 90 }, uLevel: { value: level }, uEye: { value: new Vector3() } }, eye = own.uEye.value as Vector3;
  const shared = { ...uniforms, ...own };
  const chosenBroad = createPatches(1100), chosenSlim = createPatches(1100);
  const cliffs = createStone(broad, stands, chosenBroad, skins.texture, shared, own), needles = createStone(slim, stands, chosenSlim, skins.texture, shared, own);
  const blocks = createBlocks(broad, stands, skins.texture, shared);
  const hulks = createHulks(skins.texture, shared), marks = createMarks(skins.texture, shared), afloat = Array.from({ length: WRECKS }, () => ({ hulk: null as Hulk | null, sunk: 0, whole: false }));
  const casts = createCasts(shared);
  const group = new Watcher(look);
  group.add(...cliffs.meshes, ...needles.meshes, blocks.mesh, hulks.mesh, marks.solid, casts.mesh, marks.air);

  // Whoever draws is known from the first picture on; until then the tables go over as a whole.
  let renderer: WebGLRenderer | null = null;
  for (const o of [...cliffs.meshes, ...needles.meshes]) o.onBeforeRender = (r) => { renderer = r; };

  const sites = new Map<string, Site>(), goals: Stand[] = [], empty = new Set<string>();
  const origin = { x: 0, z: 0 }, wanted: { i: number; j: number; d: number }[] = [];
  let atI = NaN, atJ = NaN, px = 0, pz = 0, turn = 0, clock = 0, near = FINE[level] as number;
  const numbers = { triangles: 0, calls: 0, waiting: 0, build: 0, worst: 0, choose: 0, bytes: broad.bytes + slim.bytes + SKIN * SKIN * 4 * LAYERS * 4 / 3, sent: 0 };
  const layerOf = (k: Rock): number => k.kind === "table" ? FORMS.needle + formOf(k) : formOf(k);
  const sheetOf = (k: Rock) => k.kind === "cliff" ? broad : slim;
  const add = (k: Rock, others: readonly Rock[] = []): Stand | null => stands.add(k, layerOf(k), sheetOf(k).columns, others);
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
      for (let i = s.stands.length; i < rocks.length; i++) { const one = add(rocks[i], rocks); if (!one) break; s.stands.push(one); }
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
    for (const s of sites.values()) if (s.island.kind === "cliff" && far(s.island) < BLOCKS * 1.5 + s.island.size) for (const one of s.stands) if (one.rock.kind === "cliff" && one.ready && one.strewn < EACH) { strew(one, broad); return true; }
    for (const s of sites.values()) if (s.island.wreck && !s.hulk && far(s.island) < WRECK * 1.15) { s.hulk = hulk(s.island.wreck); return true; }
    return false;
  }

  /** Works on what is missing until a time (ms). True when there is nothing left to do. */
  function build(until: number): boolean {
    let stand = next();
    for (;;) {
      if (!skins.paint(until)) return false;
      if (stand) {
        const sheet = sheetOf(stand.rock);
        if (!sheet.paint(stand.layer, until)) return false;
        if (!stands.measure(stand, until)) return false;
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
  function shade(k: { x: number; z: number; r: number; long: number }): number {
    const L = uniforms.uLamp.value as Vector3, flat = Math.hypot(L.x, L.z), rise = L.y / Math.max(flat, 1e-3);
    if (rise > 0.75) return -1e4;
    let top = -1e4;
    const dx = L.x / flat, dz = L.z / flat;
    for (let d = k.r * k.long * 1.3 + 40, n = 0; n < 16; n++, d *= 1.27) top = Math.max(top, height(k.x + dx * d, k.z + dz * d) - d * Math.max(rise, 0));
    return top;
  }

  const drawn = (s: Stand, sheet: typeof broad, patches: typeof chosenBroad, seen = 1e9): void => {
    const k = s.rock, d = Math.hypot(k.x - origin.x - eye.x, k.z - origin.z - eye.z), reach = Math.min(seen, SEEN[k.kind]);
    if (!s.ready || d > reach) return;
    const risen = Math.min(1, (reach - d) / (reach * RISE[k.kind]));
    stands.tell(s, s.shade, risen * risen * (3 - 2 * risen));
    patches.add(s, sheet, k.x - origin.x, k.foot - (1 - risen) * s.tall, k.z - origin.z);
    if (s.blocks && d < BLOCKS + s.wide) blocks.add(s);
  };

  /** Tells a few rocks a picture how other rock stands before their light, the near ones more often. */
  let veiled = 0;
  function veilOne(s: Stand): void { const L = uniforms.uLamp.value as Vector3; stands.veil(s, Math.atan2(L.z, L.x), Math.max(0.01, L.y / Math.max(1e-3, Math.hypot(L.x, L.z)))); }
  function veil(most: number): void {
    const list = shownStands;
    for (let n = 0, tries = 0; n < most && tries < list.length; tries++) {
      const s = list[veiled = (veiled + 1) % list.length];
      if (!s.others.length || (far(s.rock) > 2600 && (veiled + clockTurn) % 5)) continue;
      veilOne(s); n++;
    }
    clockTurn++;
  }
  let clockTurn = 0, again = 0, beat = 0;
  const lamp = new Vector3();
  const shownStands: Stand[] = [];

  const m = new Matrix4();
  /** Chooses the patches for this picture. */
  function look(camera: PerspectiveCamera): void {
    const began = performance.now();
    m.copy(camera.matrixWorld); eye.setFromMatrixPosition(m);
    own.uNear.value = chosenBroad.near = chosenSlim.near = near;
    chosenBroad.begin(camera); chosenSlim.begin(camera); blocks.begin();
    for (const g of goals) drawn(g, slim, chosenSlim);
    for (const s of sites.values()) for (const one of s.stands) one.rock.kind === "cliff" ? drawn(one, broad, chosenBroad, reachOf(s.island)) : drawn(one, slim, chosenSlim, reachOf(s.island));
    cliffs.update(); needles.update(); blocks.end();
    numbers.sent = stands.send(renderer);
    let n = 0;
    for (const s of sites.values()) {
      if (!s.hulk || n === WRECKS) continue;
      const w = s.hulk.wreck, d = Math.hypot(w.x - origin.x - eye.x, w.z - origin.z - eye.z);
      if (d > WRECK || !chosenBroad.sees(w.x - origin.x, w.y + 25, w.z - origin.z, w.length * 0.75)) continue;
      const one = afloat[n++];
      one.hulk = s.hulk; one.sunk = Math.max(0, d - WRECK * 0.86) / (WRECK * 0.14) * 80; one.whole = d < WHOLE[level];
    }
    for (let i = n; i < WRECKS; i++) afloat[i].hulk = null;
    hulks.show(afloat, origin, clock);
    let shown = 0;
    for (const g of goals) {
      const k = g.rock, d = Math.hypot(k.x - origin.x - eye.x, k.z - origin.z - eye.z);
      if (!g.ready || d > SEEN.table || shown === 4 || !chosenBroad.sees(k.x - origin.x, k.top + 340, k.z - origin.z, 560)) continue;
      const temper = temperOf(k);
      marks.places.set([k.x - origin.x, k.top, k.z - origin.z, Math.min(1, (SEEN.table - d) / 900) + (temper === "cold" ? 10 : temper === "left" ? 20 : 0)], shown++ * 4);
    }
    marks.show(shown, clock);
    n = (chosenBroad.count + chosenSlim.count) * 128 + (chosenBroad.distant + chosenSlim.distant) * 32 + hulks.triangles + marks.triangles + blocks.triangles;
    // Too many triangles: a little coarser from the next picture on, and back again when there is room.
    if (n > MOST[level]) near = Math.max(30, near * 0.96); else if (n < MOST[level] * 0.85) near = Math.min(FINE[level], near * 1.01);
    numbers.triangles = n;
    numbers.calls = group.children.filter((c) => c.visible).length;
    numbers.choose = performance.now() - began;
  }

  const rocks: Rocks = {
    group, numbers, skins: skins.texture,
    update(x, z, at, tables, t, dt) {
      const began = performance.now();
      px = x; pz = z; clock = t; origin.x = at.x; origin.z = at.z;
      stands.shift(at);
      // (Whatever has come into sight can wait for a tenth of a second.)
      if (beat % 6 === 0 || waiting || wanted.length) { seek(); sort(); }
      seat(tables);
      build(began + BUDGET);
      // All that hangs on the light changes slowly: the sun needs a second for a third of a degree. So a few
      // rocks are looked at again now and then, and in most pictures none. (When the hour has jumped they
      // all want to know again, and soon.)
      const L = uniforms.uLamp.value as Vector3;
      if (L.dot(lamp) < 0.99) again = 24;
      lamp.copy(L);
      const all = again === 24;
      if (all || ++beat % 4 === 0) {
        const count = goals.length + sites.size;
        turn = (turn + 1) % Math.max(1, count);
        let n = 0;
        for (const g of goals) if (n++ === turn || all) g.shade = shade(g.rock);
        for (const s of sites.values()) if (n++ === turn || all) for (const one of s.stands) one.shade = shade(one.rock);
      }
      if (again > 0 || beat % 3 === 0) {
        shownStands.length = 0;
        for (const s of sites.values()) for (const one of s.stands) if (one.ready && far(one.rock) < 9000) shownStands.push(one);
        veil(again > 0 ? 12 : 1);
      }
      if (again > 0) again--;
      // The nearest wreck throws its shadow.
      let cast: Hulk | null = null, least = CASTS;
      for (const s of sites.values()) if (s.hulk && far(s.island) < least) { cast = s.hulk; least = far(s.island); }
      casts.update(cast?.wreck ?? null, least, origin, uniforms.uLamp.value as Vector3, () => shade({ x: cast!.wreck.x, z: cast!.wreck.z, r: 20, long: 1 }), dt);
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
      for (const s of sites.values()) for (const one of s.stands) one.shade = shade(one.rock);
      for (const g of goals) g.shade = shade(g.rock);
      shownStands.length = 0;
      for (const s of sites.values()) for (const one of s.stands) shownStands.push(one);
      clockTurn = 0; veiled = 0;
      for (const s of shownStands) veilOne(s);
    },
    dispose() {
      cliffs.dispose(); needles.dispose(); skins.dispose(); blocks.dispose(); hulks.dispose(); casts.dispose(); marks.dispose(); stands.dispose(); broad.dispose(); slim.dispose();
      group.removeFromParent();
    },
  };
  return rocks;
}
