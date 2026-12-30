// The map: a courier's worn chart that one opens in flight. It is drawn in small steps, a few milliseconds in each picture,
// and what the desert has not told yet appears on it as it is found.
import { LAST, waves } from "../inside/trail";
import { havensNear, lookAhead as havensAhead, type Haven } from "../world/havens";
import { createTilesUi } from "./tiles";
import { lookAhead, placesNear } from "../world/places";
import type { Storm } from "../world/storm";
import { F } from "./free-texts";
import { COLOURS } from "./crew";
import { C } from "./crew-texts";
import { cloth, DRAWN, paint, spin, TILE, type Look } from "./map-ink";
import { bird, chosen, friend, front, mark, measure, name, print, thread, unprint, type MarkKind, type View } from "./map-marks";
import { T } from "./texts";
import { wishButton } from "./wish";

export type GoalKind = "haven" | "cave" | "giant" | "ship" | "falls" | "boat" | "observatory" | "village" | "stair" | "bones" | "courier" | "fallen" | "friend";
export interface Goal { x: number; z: number; /** What it is called, for the mark over it in flight. */ name: string; kind: GoalKind }
export interface Mate { id: string; name: string; seat: number; x: number; z: number; heading: number }
export interface Opened {
  /** The others, as they fly, and oneself: asked for again and again. */
  friends?: () => readonly Mate[]; me?: () => { x: number; z: number; heading: number };
  /** The aircraft. */
  x: number; z: number; heading: number;
  storm: Storm | null; /** The flight's clock: how the storm's front bulges now. */ t?: number;
  goal: { x: number; z: number } | null;
  /** The tiles one has found (inside/tiles.ts): the nearest haven of every kind one still lacks gets a small wave. */
  tiles?: readonly number[];
  /** The stair beside Varrak: whoever knows of it sees its sign; and as long as the trail ends there, the wave. */
  stair?: "sign" | "wave";
  /** Has been to the graveyard of whales: from then on it stands here, too. */
  bones?: boolean;
}
export interface MapUi {
  /** Whether it can be opened now: then its button is there, and M does the same. */
  offer(on: boolean): void;
  /** Somebody wants to see it: time to call `open`. */
  onWish: () => void;
  open(o: Opened): void;
  close(): void;
  readonly isOpen: boolean;
  /** Nothing of the desert can be seen behind it: it need not be drawn. */
  readonly covers: boolean;
  /** Once a picture while it is open: works for some three milliseconds at most. */
  frame(dt: number): void;
  onGoal: (goal: Goal | null) => void;
  /** One wants to be with this friend. */
  onFriend: (id: string) => void;
  onClose: () => void;
}

/** What it may take in one picture (ms). */
const BUDGET = 2.6;
/** Places are looked for as far as this (m), the nearest first: farther out places.ts would forget the first ones over the last. */
const PLACES = 16000;
/** How near a finger or the mouse has to come (px), and how far it may tremble in a tap. */
const TOUCH = 27, MOUSE = 17, STILL = 9;
const clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v;

interface Tile { i: number; j: number; c: HTMLCanvasElement; g: CanvasRenderingContext2D; done: boolean; shown: number }
interface Layer { k: number; tiles: Map<string, Tile> }
interface Mark { goal: Goal; sign: MarkKind; shown: number; haven?: Haven }

export function createMap(root: HTMLElement): MapUi {
  const box = document.createElement("div"); box.className = "atlas"; box.hidden = true;
  box.innerHTML = `<canvas role="img"></canvas><button type="button" class="tag atlas-back"></button><div class="atlas-goal" role="status"><b></b><i></i><button type="button" class="atlas-to" hidden></button><button type="button"><svg viewBox="-8 -8 16 16" aria-hidden="true"><path d="M-5 -5L5 5M5 -5L-5 5"/></svg></button></div>`;
  const wish = wishButton(root, "to-map", F.map, "M5 8L12 5.5L20 8L27 5.5V24L20 26.5L12 24L5 26.5ZM12 5.5V24M20 8V26.5", "KeyM", () => { if (!isOpen) ui.onWish(); });
  root.append(box);
  const canvas = box.querySelector("canvas")!, g = canvas.getContext("2d", { alpha: false })!, back = box.querySelector<HTMLButtonElement>(".atlas-back")!, plate = box.querySelector<HTMLElement>(".atlas-goal")!, [title, way, fly, drop] = [plate.querySelector("b")!, plate.querySelector("i")!, plate.querySelector<HTMLButtonElement>(".atlas-to")!, plate.querySelector<HTMLButtonElement>("button:last-child")!];
  const six = createTilesUi(box, true); canvas.setAttribute("aria-label", F.map); back.textContent = T.close; drop.setAttribute("aria-label", F.noGoal); fly.textContent = C.flyTo;

  /** The others, and whom of them one has touched. */
  let mates: readonly Mate[] = [], met = "", asked = 0;
  function meet(who: string): void {
    met = who; const m = mates.find((q) => q.id === who); dirty = true; fly.hidden = !m;
    if (m) { goal = null; plate.classList.add("on"); title.textContent = m.name; way.textContent = distance(m); }
  }
  let at: Opened = { x: 0, z: 0, heading: 0, storm: null, goal: null }, isOpen = false, since = 0, dirty = true;
  // The middle of the view in the world, CSS pixels to a metre, and where the middle is on its way to.
  let x = 0, z = 0, s = 0.04, to: { x: number; z: number } | null = null, vx = 0, vz = 0;
  let wide = 0, tall = 0, d = 1, still = 0; // the box (px), device pixels to one of them; for how long nobody has zoomed (s)
  let layer: Layer = { k: 0, tiles: new Map() }, under: Layer | null = null, job: { tile: Tile | null; work: Generator<true | undefined, void> } | null = null, ready = false, long = false, turn = false;
  const pool: HTMLCanvasElement[] = [], marks: Mark[] = [];
  let sought = 0, found = 0, looked = 0, goal: Mark["goal"] | null = null, sewn = 0;

  const least = (): number => Math.max(0.014, Math.max(wide, tall) / 46000), most = (): number => 0.24;
  const view = (): View => { const k = s * d; return { k, d, w: canvas.width, h: canvas.height, ox: Math.round(canvas.width / 2 - x * k), oz: Math.round(canvas.height / 2 - z * k) }; };
  const look = (): Look => ({ k: layer.k, d, x: at.x, z: at.z });

  // --- Tiles --------------------------------------------------------------------------------------
  /** A few are kept for the next ones, the others give their memory back at once. */
  const spare = (c: HTMLCanvasElement): void => { if (pool.length < 12) pool.push(c); else c.width = c.height = 0; };
  const free = (l: Layer | null): void => { for (const t of l?.tiles.values() ?? []) spare(t.c); l?.tiles.clear(); };
  /** The tiles that a view needs, `more` of them beyond each edge. */
  function need(v: View, more: number): { i: number; j: number; off: number }[] {
    const out: { i: number; j: number; off: number }[] = [], a = Math.floor(-v.ox / TILE) - more, b = Math.floor(-v.oz / TILE) - more, c = Math.floor((v.w - v.ox) / TILE) + more, e = Math.floor((v.h - v.oz) / TILE) + more;
    for (let j = b; j <= e; j++) for (let i = a; i <= c; i++) out.push({ i, j, off: Math.hypot(v.ox + (i + 0.5) * TILE - v.w / 2, v.oz + (j + 0.5) * TILE - v.h / 2) });
    return out;
  }
  /** The next tile to be drawn: the one nearest to the middle. */
  function next(v: View): Tile | null {
    for (const more of [0, 1]) {
      if (more && layer.tiles.size > 34) return null; // (What lies beyond the edge is drawn ahead only while memory allows it.)
      const open = need(v, more).filter((q) => !layer.tiles.has(q.i + "," + q.j)).sort((p, q) => p.off - q.off)[0];
      if (!open) continue;
      for (const [key, t] of layer.tiles) if (layer.tiles.size > 30 && (Math.abs(v.ox + (t.i + 0.5) * TILE - v.w / 2) > v.w / 2 + 2.5 * TILE || Math.abs(v.oz + (t.j + 0.5) * TILE - v.h / 2) > v.h / 2 + 2.5 * TILE)) { spare(t.c); layer.tiles.delete(key); }
      const c = pool.pop() ?? document.createElement("canvas");
      if (c.width !== TILE) c.width = c.height = TILE;
      const t: Tile = { i: open.i, j: open.j, c, g: c.getContext("2d", { alpha: false })!, done: false, shown: 0 };
      layer.tiles.set(t.i + "," + t.j, t);
      return t;
    }
    return null;
  }
  /** What has to be there before the first tile. */
  function* begin(): Generator<undefined, void> {
    yield* spin(d);
    yield* print(d);
    ready = true; dirty = true;
  }
  function work(until: number): void {
    if (!long && performance.now() >= until) return;
    if (!job) {
      if (!ready) job = { tile: null, work: begin() };
      else {
        const v = view();
        if (Math.abs(v.k / layer.k - 1) > 1e-6) {
          if (still < 0.12) return;
          // Sharp again: what there was lies under it until it is drawn.
          if ([...layer.tiles.values()].some((t) => t.done)) {
            free(under); under = layer;
            const side = TILE * v.k / layer.k;
            for (const [key, t] of layer.tiles) if (!t.done || v.ox + (t.i + 1) * side < 0 || v.oz + (t.j + 1) * side < 0 || v.ox + t.i * side > v.w || v.oz + t.j * side > v.h) { spare(t.c); layer.tiles.delete(key); }
          } else free(layer);
          layer = { k: v.k, tiles: new Map() };
        }
        const t = next(v);
        if (!t) return;
        job = { tile: t, work: paint(t.g, t.i * TILE / layer.k, t.j * TILE / layer.k, look()) };
      }
    }
    // (A long step has a picture to itself.)
    if (long) { long = false; until = 0; }
    do {
      const r = job.work.next();
      if (r.done) { if (job.tile) job.tile.done = true; job = null; dirty = true; return; }
      if (r.value) { long = true; return; }
    } while (performance.now() < until);
  }

  // --- What lies out there -------------------------------------------------------------------------
  /** Looks for havens and places, farther and farther out, for a millisecond at most. */
  function search(): void {
    if (sought >= DRAWN) return;
    const far = Math.min(DRAWN, sought + 4000), near = Math.min(far, PLACES);
    if (!havensAhead(at.x, at.z, far, 0.6)) return;
    const all = lookAhead(at.x, at.z, near, 0.6);
    // (Those that are known are asked for a few times a second.)
    if (!all && ++looked % 8) return;
    const known = new Set(marks.map((m) => m.goal.x + "," + m.goal.z)), add = (q: Goal, sign: MarkKind, haven?: Haven): void => { if (known.has(q.x + "," + q.z)) return; marks.push({ goal: q, sign, shown: 0, haven }); if (goal && Math.hypot(goal.x - q.x, goal.z - q.z) < 60 && !goal.name) choose(q, false); };
    for (const h of havensNear(at.x, at.z, far)) add({ x: h.x, z: h.z, name: h.name, kind: "haven" }, h.temper, h);
    for (const p of placesNear(at.x, at.z, near, true)) if (p.kind === "stair" ? at.stair : p.kind !== "bones" || at.bones) add({ x: p.x, z: p.z, name: "name" in p && p.name ? String(p.name) : F[p.kind], kind: p.kind }, p.kind);
    if (marks.length !== found) { found = marks.length; const rank = (m: Mark): number => ["fallen", "courier", "boat", "cave", "giant", "ship", "falls", "observatory", "village", "bones", "haven"].indexOf(m.goal.kind); marks.sort((a, b) => rank(a) - rank(b)); }
    if (all) sought = far;
  }
  const distance = (q: { x: number; z: number }): string => (Math.hypot(q.x - at.x, q.z - at.z) / 1000).toFixed(1) + " " + T.km;
  function choose(q: Goal | null, tell = true): void {
    met = ""; fly.hidden = true; goal = q; dirty = true;
    if (tell) sewn = 0;
    plate.classList.toggle("on", !!q && !!q.name);
    if (q) { title.textContent = q.name; way.textContent = distance(q); }
    if (tell) ui.onGoal(q);
  }

  // --- The picture ---------------------------------------------------------------------------------
  function compose(): void {
    const v = view();
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1;
    cloth(g, -v.ox / v.k, -v.oz / v.k, v.w, v.h, { ...look(), k: v.k });
    let open = false;
    for (const l of [under, layer]) {
      if (!l?.k) continue;
      const q = v.k / l.k, side = TILE * q, exact = Math.abs(q - 1) < 1e-6;
      if (l === layer && under) open = need(v, 0).some((n) => !exact || !((layer.tiles.get(n.i + "," + n.j)?.shown ?? 0) >= 1));
      for (const t of l.tiles.values()) {
        const px = v.ox + t.i * side, py = v.oz + t.j * side;
        if (!t.done || px > v.w || py > v.h || px + side < 0 || py + side < 0) continue;
        g.globalAlpha = t.shown;
        // (A little larger while it is not in its own size, or lines of light would show between them.)
        if (exact) g.drawImage(t.c, px, py); else g.drawImage(t.c, px, py, side + 0.7, side + 0.7);
      }
    }
    g.globalAlpha = 1;
    if (under && !open) { free(under); under = null; }
    if (!ready) return;
    if (at.storm) front(g, v, at.storm, at.t ?? 0);
    if (goal) thread(g, v, at.x, at.z, goal.x, goal.z, sewn);
    for (const m of marks) if (apart(v, m)) mark(g, v, m.sign, m.goal.x, m.goal.z, m.shown);
    for (const m of marks) if (m.goal.kind === "haven") name(g, v, m.goal.name, m.goal.x, m.goal.z, m.shown, !!goal && goal.x === m.goal.x && goal.z === m.goal.z, marks);
    for (const { h, px, py, away } of trail(v)) {
      if (!away) { const [ox, oz] = beside(h); mark(g, v, "wave", h.x + ox * v.d / v.k, h.z + oz * v.d / v.k, 1); continue; }
      // (Beyond the edge: the wave, which way, and how far.)
      const a = Math.atan2(v.oz + h.z * v.k - v.h / 2, v.ox + h.x * v.k - v.w / 2), down = py > v.h / 2 ? -1 : 1, tx = clamp(px, 34 * d, v.w - 34 * d); g.save(); g.fillStyle = "rgba(236, 226, 202, 0.94)"; g.beginPath(); g.arc(px, py, 16 * d, 0, Math.PI * 2); g.roundRect(tx - 28 * d, py + down * 23 * d - 8 * d, 56 * d, 16 * d, 8 * d); g.fill(); g.restore(); mark(g, v, "wave", (px - v.ox) / v.k, (py - v.oz) / v.k, 1); g.save(); g.translate(px, py); g.rotate(a); g.beginPath(); g.moveTo(17 * d, -5 * d); g.lineTo(22 * d, 0); g.lineTo(17 * d, 5 * d); g.lineWidth = 1.8 * d; g.strokeStyle = "#1d5a86"; g.stroke(); g.restore(); g.save();
      g.font = `${11.5 * d}px ${getComputedStyle(box).fontFamily}`; g.fillStyle = "#1d5a86"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(distance(h), tx, py + down * 23 * d); g.restore();
    }
    if (goal) chosen(g, v, goal.x, goal.z, sewn);
    for (const m of mates) friend(g, v, m.x, m.z, m.heading, COLOURS[m.seat] ?? "#fff", m.id === met);
    const [bx, by, away] = birdAt(v);
    if (away) { g.save(); g.translate(bx, by); g.rotate(Math.atan2(by - v.h / 2, bx - v.w / 2)); g.beginPath(); g.moveTo(15 * d, -5 * d); g.lineTo(20 * d, 0); g.lineTo(15 * d, 5 * d); g.lineWidth = 2 * d; g.strokeStyle = "#9a3413"; g.stroke(); g.restore(); }
    bird(g, v, bx, by, at.heading, away ? 0.72 : 1);
    measure(g, v, T.km);
  }
  /** Seen from far up the stair would lie under the sign of the haven beside it: it is only shown where there is room between them. */
  const apart = (v: View, m: Mark): boolean => m.goal.kind !== "stair" || v.k / v.d > 0.085;
  /** Where the wave stands beside a sign (px): over a haven's shoulder; at the stair below it, clear of Varrak and its name. */
  const beside = (h: { x: number; z: number }): readonly [number, number] => h.x === LAST.x && h.z === LAST.z ? [3, 21] : [-19, -10];
  /** Where the trail leads on: on the sheet, or at its edge. (Its left lower corner belongs to the picture of six, the upper one to the button.) */
  function trail(v: View): { h: { name: string; x: number; z: number }; px: number; py: number; away: boolean }[] {
    if (!at.tiles?.length) return []; const e = 34 * d, low = 128 * d; return waves(marks.flatMap((m) => m.haven && m.shown > 0.5 ? [m.haven] : []), at.x, at.z, at.tiles, undefined, at.stair === "wave" ? { name: F.stair, ...LAST } : null).map((h) => { const x0 = v.ox + h.x * v.k, y0 = v.oz + h.z * v.k, away = x0 < 0 || y0 < 0 || x0 > v.w || y0 > v.h; if (!away) return { h, px: x0, py: y0, away }; const cx = v.w / 2, cy = v.h / 2, dx = x0 - cx, dy = y0 - cy, k = Math.min((cx - e) / Math.max(1, Math.abs(dx)), (cy - e) / Math.max(1, Math.abs(dy))); let px = cx + dx * k, py = cy + dy * k; if (px < 120 * d && py > v.h - low) py = v.h - low; if (px < 120 * d && py < 74 * d) py = 74 * d; return { h, px, py, away }; });
  }
  /** Where the bird is on the canvas; at the edge, if it has gone out of the view. */
  function birdAt(v: View): [number, number, boolean] { const px = v.ox + at.x * v.k, py = v.oz + at.z * v.k, e = 30 * d, qx = clamp(px, e, v.w - e), qy = clamp(py, e, v.h - e); return Math.abs(px - qx) > 24 * d || Math.abs(py - qy) > 24 * d ? [qx, qy, true] : [px, py, false]; }
  function fit(): void {
    const w = box.clientWidth, h = box.clientHeight;
    if (!w || !h || w === wide && h === tall) return;
    const first = !wide;
    wide = w; tall = h;
    // (Not more than some eight million pixels, however large the screen.)
    const fine = Math.min(devicePixelRatio || 1, 3, Math.sqrt(8.4e6 / (w * h)));
    if (fine !== d) { d = fine; unprint(); ready = long = false; job = null; free(under); under = null; free(layer); layer.k = 0; }
    canvas.width = Math.round(w * d); canvas.height = Math.round(h * d);
    if (first) s = clamp(Math.max(w, h) / 22000, 0.024, 0.07);
    s = clamp(s, least(), most()); dirty = true;
  }

  // --- Hands ----------------------------------------------------------------------------------------
  const fingers = new Map<number, { x: number; y: number }>();
  let moved = 0, thrown = 0;
  /** Moves the sheet by so many pixels; the middle stays within what has been drawn. */
  function shift(dx: number, dy: number): void { x -= dx / s; z -= dy / s; const r = Math.hypot(x - at.x, z - at.z), k = Math.min(1, DRAWN * 0.92 / Math.max(1, r)); x = at.x + (x - at.x) * k; z = at.z + (z - at.z) * k; dirty = true; }
  function zoom(by: number, px: number, py: number): void {
    const now = clamp(s * by, least(), most()), ax = x + (px - wide / 2) / s, az = z + (py - tall / 2) / s;
    if (now === s) return;
    s = now; x = ax - (px - wide / 2) / s; z = az - (py - tall / 2) / s; still = 0; to = null; shift(0, 0);
  }
  function tap(px: number, py: number, reach: number): void {
    const v = view(), [bx, by, away] = birdAt(v);
    let best = reach + 4, hit: Mark | null = null;
    for (const m of marks) if (apart(v, m)) { const off = Math.hypot((v.ox + m.goal.x * v.k) / d - px, (v.oz + m.goal.z * v.k) / d - py) - (m.goal.kind === "courier" ? 0 : 4); if (off < best) { best = off; hit = m; } }
    if (Math.hypot(bx / d - px, by / d - py) < Math.min(reach, best + 6)) { if (away) { to = { x: at.x, z: at.z }; vx = vz = 0; } else ui.close(); return; }
    for (const { h, px: ex, py: ey, away: far } of trail(v)) { const [ox, oz] = beside(h); if (h.x === LAST.x && h.z === LAST.z && !far && Math.hypot(ex / d + ox - px, ey / d + oz - py) < Math.min(reach, best)) { choose({ name: h.name, x: h.x, z: h.z, kind: "stair" }); return; } }
    for (const { h, px: ex, py: ey, away: far } of trail(v)) if (far && Math.hypot(ex / d - px, ey / d - py) < Math.min(reach + 6, best)) { choose({ name: h.name, x: h.x, z: h.z, kind: h.x === LAST.x && h.z === LAST.z ? "stair" : "haven" }); return; }
    let who = ""; for (const m of mates) { const off = Math.hypot((v.ox + m.x * v.k) / d - px, (v.oz + m.z * v.k) / d - py) - 6; if (off < best) { best = off; who = m.id; } }
    if (who) meet(who); else if (hit) choose(hit.goal);
  }
  const local = (e: PointerEvent | WheelEvent): [number, number] => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  canvas.addEventListener("pointerdown", (e) => { const [px, py] = local(e); if (!fingers.size) { moved = 0; thrown = 0; } else moved = 99; vx = vz = 0; to = null; fingers.set(e.pointerId, { x: px, y: py }); try { canvas.setPointerCapture(e.pointerId); } catch { /* it is gone already */ } canvas.classList.add("held"); });
  canvas.addEventListener("pointermove", (e) => {
    const f = fingers.get(e.pointerId);
    if (!f) return;
    const [px, py] = local(e), dx = px - f.x, dy = py - f.y;
    if (fingers.size === 1) {
      moved += Math.hypot(dx, dy);
      if (moved > STILL) { shift(dx, dy); const now = performance.now(), past = Math.max(4, now - thrown), k = Math.min(1, past / 60); thrown = now; vx += (dx / past * 1000 - vx) * k; vz += (dy / past * 1000 - vz) * k; }
    } else if (fingers.size === 2) {
      const o = [...fingers].find(([id]) => id !== e.pointerId)![1], before = Math.hypot(f.x - o.x, f.y - o.y), after = Math.hypot(px - o.x, py - o.y);
      shift(dx / 2, dy / 2); if (before > 8) zoom(after / before, (px + o.x) / 2, (py + o.y) / 2);
    }
    f.x = px; f.y = py;
  });
  const lift = (e: PointerEvent): void => {
    if (!fingers.delete(e.pointerId)) return;
    if (!fingers.size) canvas.classList.remove("held");
    if (e.type === "pointerup" && !fingers.size && moved <= STILL) { const [px, py] = local(e); tap(px, py, e.pointerType === "mouse" ? MOUSE : TOUCH); }
    if (fingers.size || performance.now() - thrown > 90) vx = vz = 0;
  };
  canvas.addEventListener("pointerup", lift); canvas.addEventListener("pointercancel", lift);
  canvas.addEventListener("wheel", (e) => { e.preventDefault(); const [px, py] = local(e); zoom(Math.exp(-clamp(e.deltaY * (e.deltaMode ? 30 : 1), -240, 240) * (e.ctrlKey ? 0.01 : 0.0021)), px, py); }, { passive: false });
  back.addEventListener("click", () => ui.close()); drop.addEventListener("click", () => { drop.blur(); choose(null); }); fly.addEventListener("click", () => { fly.blur(); if (met) ui.onFriend(met); });
  // Its keys must not reach the aircraft: caught before anybody else hears of them.
  const held = new Set<string>(), KEYS: Record<string, [number, number]> = { ArrowLeft: [1, 0], KeyA: [1, 0], ArrowRight: [-1, 0], KeyD: [-1, 0], ArrowUp: [0, 1], KeyW: [0, 1], ArrowDown: [0, -1], KeyS: [0, -1] };
  addEventListener("keydown", (e) => {
    if (!isOpen || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.code in KEYS) held.add(e.code);
    else if (e.code === "Escape" || e.code === "Tab" || e.code === "KeyM") { if (!e.repeat) ui.close(); }
    else if (e.key === "+" || e.key === "=" || e.key === "-") zoom(e.key === "-" ? 1 / 1.25 : 1.25, wide / 2, tall / 2);
    else if ((e.code === "Enter" || e.code === "Space") && !(e.target instanceof HTMLButtonElement)) { if (!e.repeat) tap(wide / 2, tall / 2, 60); }
    else return;
    e.preventDefault(); e.stopImmediatePropagation();
  }, { capture: true });
  addEventListener("keyup", (e) => { held.delete(e.code); }, { capture: true });
  addEventListener("blur", () => held.clear());

  const ui: MapUi = {
    get isOpen() { return isOpen; }, get covers() { return isOpen && since > 0.4; },
    offer: wish, onWish: () => {}, onGoal: () => {}, onFriend: () => {}, onClose: () => {},
    open(o) {
      if (isOpen) return;
      if (Math.hypot(o.x - at.x, o.z - at.z) > 1) { marks.length = found = sought = 0; }
      for (const m of marks) m.shown = 1;
      at = { ...o }; mates = o.friends?.() ?? []; met = ""; isOpen = true; since = 0; x = o.x; z = o.z; vx = vz = 0; to = null; wide = tall = 0; still = 1; layer.k = 0; fingers.clear(); held.clear();
      const known = o.goal && marks.find((m) => Math.hypot(m.goal.x - o.goal!.x, m.goal.z - o.goal!.z) < 60)?.goal;
      if (o.tiles?.length) six.show(o.tiles); else six.hide();
      // (It may lie farther off than places are looked for.)
      const last: Goal | null = o.stair && o.goal && Math.hypot(LAST.x - o.goal.x, LAST.z - o.goal.z) < 60 ? { ...LAST, name: F.stair, kind: "stair" } : null;
      choose(known ?? last ?? (o.goal ? { ...o.goal, name: "", kind: "haven" } : null), false); sewn = 1;
      box.hidden = false; fit(); requestAnimationFrame(() => box.classList.add("on"));
    },
    close() {
      if (!isOpen) return;
      isOpen = long = false; job = null; box.classList.remove("on"); back.blur();
      // A phone gets its memory back at once when it cannot be seen any more.
      setTimeout(() => { if (isOpen) return; box.hidden = true; free(under); under = null; free(layer); layer.k = 0; for (const c of pool) c.width = c.height = 0; pool.length = 0; canvas.width = canvas.height = 0; unprint(); ready = false; }, 340);
      ui.onClose();
    },
    frame(dt) {
      if (!isOpen) return;
      const until = performance.now() + BUDGET;
      since += dt; still += dt;
      fit();
      let kx = 0, ky = 0; for (const c of held) { kx += KEYS[c][0]; ky += KEYS[c][1]; }
      if (kx || ky) { to = null; const l = 520 * dt / Math.hypot(kx, ky); shift(kx * l, ky * l); }
      if (to) { const k = 1 - Math.exp(-7 * dt); x += (to.x - x) * k; z += (to.z - z) * k; dirty = true; if (Math.hypot(to.x - x, to.z - z) * s < 0.4) { x = to.x; z = to.z; to = null; } }
      else if (!fingers.size && Math.hypot(vx, vz) > 6) { shift(vx * dt, vz * dt); const k = Math.exp(-4.5 * dt); vx *= k; vz *= k; }
      if (at.friends && (asked -= dt) <= 0) { asked = 0.25; mates = at.friends(); if (at.me) { const { x: mx, z: mz, heading } = at.me(); at.x = mx; at.z = mz; at.heading = heading; } dirty = true; if (met) meet(mates.some((m) => m.id === met) ? met : ""); if (!met && !goal) plate.classList.remove("on"); }
      if (goal && sewn < 1) { sewn = Math.min(1, sewn + dt / 0.55); dirty = true; }
      for (const l of [under, layer]) for (const t of l?.tiles.values() ?? []) if (t.done && t.shown < 1) { t.shown = Math.min(1, t.shown + dt / 0.3); dirty = true; }
      for (const m of marks) if (m.shown < 1) { m.shown = Math.min(1, m.shown + dt / 0.45); dirty = true; }
      if (ready && !long && (!dirty || (turn = !turn))) search();
      if (dirty && !long) { dirty = false; compose(); }
      work(until);
    },
  };
  return ui;
}
