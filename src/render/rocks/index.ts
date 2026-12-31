// The rock islands, wrecks and landing tables: what is shown, how finely, and what is built next.
//
// Rocks are a handful of painted forms, turned and stretched. So a new island needs no new mesh:
// only the sand round its rocks has to be measured. All such work waits in a line and is done for
// at most two milliseconds a picture, the nearest first.
import { LOD, Matrix4, Vector3, type IUniform, type PerspectiveCamera, type Texture, type WebGLRenderer } from "three";
import type { RocksModel } from "../api";
import type { LandscapeStage, PerLevel, Quality } from "../stage";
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
/** What was not ready in time comes out of the sand over so many seconds. */
const LATE = 3;
/** Time for building in one picture (ms). */
const BUDGET = 2;
/** What the levels of quality mean: quads are at least this far away, in their own widths; triangles in
 * all; and how far off the small parts of a wreck are drawn (m). */
export const FINE: PerLevel = [46, 56, 66, 84, 112], MOST: PerLevel = [48e3, 64e3, 80e3, 110e3, 200e3], WHOLE: PerLevel = [650, 1000, 1500, 1900, 2800];
/** The most patches of one kind of rock there may be: all the triangles above in one kind, and a quarter more, for how fine they are follows slowly. (What finds no room is a hole in the rock.) */
const ROOM = Math.ceil(MOST[4] / 128 * 1.25);

interface Site { island: Island; key: string; stands: Stand[]; hulk: Hulk | null }

export interface Rocks extends RocksModel {
  /** The stone's close-up skins, for others who build with the same stone. */
  readonly skins: Texture;
  /** Numbers for looking inside. Read only. */
  readonly numbers: { triangles: number; calls: number; waiting: number; build: number; worst: number; choose: number; bytes: number; sent: number };
  setLevel(level: Quality): void;
  /** Builds everything in sight behind the loading screen, in pieces of about 12 ms. */
  warm(x: number, z: number, tables: readonly Rock[]): Promise<void>;
}

/** Looks at the camera just before the picture is drawn: Three.js asks every LOD object to do so. */
class Watcher extends LOD {
  constructor(private readonly look: (camera: PerspectiveCamera) => void) { super(); this.autoUpdate = true; this.matrixAutoUpdate = false; }
  override update(camera: never): void { this.look(camera as PerspectiveCamera); }
}

export function createRocks(uniforms: LandscapeStage["uniforms"], options: { level?: Quality } = {}): Rocks {
  let level = options.level ?? 2;
  const all = (kind: keyof typeof KINDS) => Array.from({ length: FORMS[kind] }, (_, form) => ({ kind: KINDS[kind], form }));
  const broad = createSheet(512, all("cliff")), slim = createSheet(256, [...all("needle"), ...all("table")]);
  const skins = createSkins(), stands = createStands();
  const own: Record<string, IUniform> = { uNear: { value: 90 }, uLevel: { value: level }, uEye: { value: new Vector3() }, uClock: { value: 0 } }, eye = own.uEye.value as Vector3;
  const shared = { ...uniforms, ...own };
  const chosenBroad = createPatches(ROOM), chosenSlim = createPatches(ROOM);
  const cliffs = createStone(broad, stands, chosenBroad, skins.texture, shared, own), needles = createStone(slim, stands, chosenSlim, skins.texture, shared, own);
  const blocks = createBlocks(broad, stands, skins.texture, shared);
  const hulks = createHulks(skins.texture, shared), marks = createMarks(skins.texture, shared), afloat = Array.from({ length: WRECKS }, () => ({ hulk: null as Hulk | null, sunk: 0, whole: false }));
  const casts = createCasts(shared);
  const group = new Watcher(look);
  group.add(...cliffs.meshes, ...needles.meshes, blocks.mesh, hulks.mesh, marks.solid, casts.mesh, marks.air);

  // Whoever draws is known from the first picture on; until then the tables go over as a whole.
  let renderer: WebGLRenderer | null = null;
  for (const o of [...cliffs.meshes, ...needles.meshes]) o.onBeforeRender = (r) => { renderer = r; };

  // (`decks`: tables of timber; their village builds them, but masts and fire are the same.)
  const sites = new Map<string, Site>(), goals: Stand[] = [], decks: { rock: Rock; since: number }[] = [], empty = new Set<string>();
  const origin = { x: 0, z: 0 }, wanted: { i: number; j: number; d: number }[] = [];
  let atI = NaN, atJ = NaN, px = 0, pz = 0, clock = 0, lived = 0, near = FINE[level], looked = 0;
  const numbers = { triangles: 0, calls: 0, waiting: 0, build: 0, worst: 0, choose: 0, bytes: broad.bytes + slim.bytes + SKIN * SKIN * 4 * LAYERS * 4 / 3, sent: 0 };
  const layerOf = (k: Rock): number => k.kind === "table" ? FORMS.needle + formOf(k) : formOf(k);
  const sheetOf = (k: Rock) => k.kind === "cliff" ? broad : slim;
  /** All rocks that are taken up, whatever they belong to. */
  const known: Stand[] = [];
  const add = (k: Rock, others: readonly Rock[] = []): Stand | null => { const s = stands.add(k, layerOf(k), sheetOf(k).columns, others); if (s) known.push(s); return s; };
  const drop = (s: Stand): void => { stands.remove(s); known.splice(known.indexOf(s), 1); };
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
      if (d > out && s.stands.length) { s.stands.forEach(drop); s.stands.length = 0; }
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
    for (let i = goals.length - 1; i >= 0; i--) if (!tables.includes(goals[i].rock)) { drop(goals[i]); goals.splice(i, 1); }
    for (let i = decks.length - 1; i >= 0; i--) if (!tables.includes(decks[i].rock)) decks.splice(i, 1);
    for (const k of tables) if (k.timber) { if (!decks.some((g) => g.rock === k)) decks.push({ rock: k, since: warming ? -1 : lived }); } else if (!goals.some((g) => g.rock === k)) { const one = add(k); if (one) goals.push(one); }
  }

  /** The nearest rock that is not ready yet. */
  let waiting = 0;
  function next(): Stand | null {
    let best: Stand | null = null, least = Infinity;
    waiting = 0;
    for (const s of known) { if (s.ready) continue; waiting++; const d = s.rock.kind === "table" ? 0 : far(s.rock); if (d < least) { least = d; best = s; } }
    return best;
  }

  /** Builds one wreck that has come into sight, or strews some blocks round a cliff. */
  function stranded(): boolean {
    for (const s of sites.values()) if (s.island.kind === "cliff" && far(s.island) < BLOCKS * 1.5 + s.island.size) for (const one of s.stands) if (one.rock.kind === "cliff" && one.ready && one.strewn < EACH) { strew(one, broad, warming ? -1e4 : lived); return true; }
    for (const s of sites.values()) if (s.island.wreck && !s.hulk && far(s.island) < WRECK * 1.15) { s.hulk = hulk(s.island.wreck); return true; }
    return false;
  }

  // Behind the loading screen; and whether a rock has just become ready.
  let warming = false, fresh = false;
  /** Works on what is missing until a time (ms). True when there is nothing left to do. */
  function build(until: number): boolean {
    let stand = next();
    for (;;) {
      if (!skins.paint(until)) return false;
      if (stand) {
        const sheet = sheetOf(stand.rock);
        if (!sheet.paint(stand.layer, until)) return false;
        if (!stands.measure(stand, until)) return false;
        light(stand); stand.shown = stand.shade; stand.since = warming ? -1 : lived;
        stand = next(); fresh = true;
        // (In flight one in a picture: the rows of two may lie far apart in the tables, and all between them is sent too.)
        if (!warming) return false;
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
    // It rises as one comes closer; and slowly, should it have been late.
    const risen = Math.min(1, (reach - d) / (reach * RISE[k.kind]), s.since < 0 ? 1 : (lived - s.since) / LATE), least = Math.max(0.05, (d - s.wide) * 0.0004);
    s.shown = Math.abs(s.shade - s.shown) > 400 ? s.shade : s.shown + (s.shade - s.shown) * Math.min(1, passed * 4);
    stands.tell(s, s.shown, risen * risen * (3 - 2 * risen), least);
    patches.add(s, sheet, k.x - origin.x, k.foot - (1 - risen) * s.tall, k.z - origin.z);
  };

  /** Looks at the light of a rock anew: how high the dunes shade it, and how other rock stands before it. */
  function light(s: Stand): void {
    const L = uniforms.uLamp.value as Vector3;
    s.shade = shade(s.rock); s.lit = lived;
    if (s.others.length) stands.veil(s, Math.atan2(L.z, L.x), Math.max(0.01, L.y / Math.max(1e-3, Math.hypot(L.x, L.z))));
  }
  /** Does so for those that have waited longest, a near one after a few pictures, one far away after some
   * seconds: every time its shadows move on by a small step, and nobody should see that. */
  function relight(most: number): void {
    for (let n = 0; n < most; n++) {
      let best: Stand | null = null, worst = 1;
      for (const s of known) { if (!s.ready) continue; const over = (lived - s.lit) / Math.min(5, Math.max(0.12, (far(s.rock) - s.wide) / 1300)); if (over > worst) { worst = over; best = s; } }
      if (!best) return;
      light(best);
    }
  }
  let again = 0, beat = 0, warmed = false, passed = 0;
  const lamp = new Vector3();

  const m = new Matrix4();
  /** Chooses the patches for this picture. */
  function look(camera: PerspectiveCamera): void {
    const began = performance.now();
    m.copy(camera.matrixWorld); eye.setFromMatrixPosition(m);
    own.uNear.value = chosenBroad.near = chosenSlim.near = near;
    chosenBroad.begin(camera); chosenSlim.begin(camera);
    for (const g of goals) drawn(g, slim, chosenSlim);
    for (const s of sites.values()) for (const one of s.stands) one.rock.kind === "cliff" ? drawn(one, broad, chosenBroad, reachOf(s.island)) : drawn(one, slim, chosenSlim, reachOf(s.island));
    cliffs.update(); needles.update();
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
    hulks.show(afloat, origin, clock, WHOLE[level]);
    let shown = 0;
    for (const g of [...goals.filter((s) => s.ready), ...decks]) {
      const k = g.rock, d = Math.hypot(k.x - origin.x - eye.x, k.z - origin.z - eye.z);
      if (d > SEEN.table || shown === 4 || !chosenBroad.sees(k.x - origin.x, k.top + 340, k.z - origin.z, 560)) continue;
      const temper = temperOf(k);
      marks.places.set([k.x - origin.x, k.top, k.z - origin.z, Math.min(0.999, (SEEN.table - d) / 900, g.since < 0 ? 1 : (lived - g.since) / LATE) + (temper === "cold" ? 10 : temper === "left" ? 20 : 0)], shown++ * 4);
    }
    marks.show(shown, clock);
    n = (chosenBroad.count + chosenSlim.count) * 128 + (chosenBroad.distant + chosenSlim.distant) * 32 + hulks.triangles + marks.triangles + blocks.triangles;
    // Too many triangles: slowly a little coarser, and back again when there is room. Slowly, because every
    // rock in sight changes its shape a little with it.
    const lost = Math.min(0.1, (began - looked) / 1000); looked = began;
    near = n > MOST[level] ? Math.max(30, near * (1 - 0.12 * lost)) : n < MOST[level] * 0.85 && near < FINE[level] ? Math.min(FINE[level], near * (1 + 0.05 * lost)) : near > FINE[level] ? Math.max(FINE[level], near * (1 - 0.12 * lost)) : near;
    numbers.triangles = n;
    numbers.calls = group.children.filter((c) => c.visible).length;
    numbers.choose = performance.now() - began;
  }

  const rocks: Rocks = {
    group, numbers, skins: skins.texture,
    update(x, z, at, tables, t, dt) {
      const began = performance.now();
      px = x; pz = z; clock = t; lived = own.uClock.value = lived + dt; origin.x = at.x; origin.z = at.z;
      stands.shift(at);
      // (Whatever has come into sight can wait for a tenth of a second.)
      if (beat % 6 === 0 || waiting || wanted.length) { seek(); sort(); }
      seat(tables);
      build(began + BUDGET);
      // (When the hour has jumped they all want to know again at once.)
      const L = uniforms.uLamp.value as Vector3;
      if (L.dot(lamp) < 0.99) { again = Math.ceil(known.length / 12); for (const s of known) s.lit = -1e9; }
      lamp.copy(L); passed = dt; beat++;
      if (again > 0) { again--; relight(12); } else if (beat % 2 === 0 && !fresh) relight(1);
      fresh = false;
      // The blocks round the cliffs near by: looked at every quarter of a second.
      if (beat % 12 === 0 || warmed) { blocks.choose(known, x, z); warmed = false; }
      // The nearest wreck throws its shadow.
      let cast: Hulk | null = null, least = CASTS;
      for (const s of sites.values()) if (s.hulk && far(s.island) < least) { cast = s.hulk; least = far(s.island); }
      casts.update(cast?.wreck ?? null, least, origin, uniforms.uLamp.value as Vector3, () => shade({ x: cast!.wreck.x, z: cast!.wreck.z, r: 20, long: 1 }), dt);
      numbers.waiting = waiting + wanted.length;
      numbers.build = performance.now() - began;
      numbers.worst = Math.max(numbers.worst * 0.995, numbers.build);
    },
    // (How fine the net is follows slowly, see `look`.)
    setLevel(next) { level = next; own.uLevel.value = next; },
    async warm(x, z, tables) {
      px = x; pz = z; warming = true; near = FINE[level]; // (nobody sees it change now)
      for (;;) {
        seek(); sort(); seat(tables);
        if (build(performance.now() + 12)) break;
        await new Promise((r) => setTimeout(r, 0));
      }
      for (const s of known) if (s.ready) { light(s); s.shown = s.shade; s.since = -1; }
      warming = false; warmed = true;
    },
    dispose() {
      cliffs.dispose(); needles.dispose(); skins.dispose(); blocks.dispose(); hulks.dispose(); casts.dispose(); marks.dispose(); stands.dispose(); broad.dispose(); slim.dispose();
      group.removeFromParent();
    },
  };
  return rocks;
}
