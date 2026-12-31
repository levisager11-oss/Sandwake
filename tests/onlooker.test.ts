// The camera that looks on while somebody comes running, climbs up behind one and is met at the haven: it never goes into sand, rock or the aircraft, has in the picture what it is about, gives
// way at the first touch, and is back behind the aircraft without a jump.
import { Euler, PerspectiveCamera, Quaternion, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { CRAFTS, SPECS, type Craft } from "../src/flight/spec";
import { createOnlooker, type Scene } from "../src/render/onlooker";
import { footprint } from "../src/render/craft";
import { wayUp } from "../src/run/climb";
import { footOf } from "../src/run/stranded";
import { height } from "../src/world/dunes";

const DT = 1 / 60, flat = (): number => 0, far = (): number => 99, WIDE = { width: 844, height: 390 }, TALL = { width: 390, height: 844 };
interface Stage { kind: Craft; heading: number; from: number; away: number; ground(x: number, z: number): number; stone(x: number, y: number, z: number): number; screen: { width: number; height: number }; calm?: boolean }
const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

/** An aircraft stands at 40, 90, and somebody comes running to it from `away` metres off, from the side `from` (against its nose); they climb up, sit, and it stands on for a while. Every picture is handed to `each`. */
function play(s: Stage, each: (q: { t: number; act: string; share: number; eye: Vector3; turn: Quaternion; fov: number; scene: Scene | null; chase: { eye: Vector3; turn: Quaternion; fov: number } }) => void, touch = Infinity, after = 5): void {
  const { long, wide, back } = footprint(s.kind), way = wayUp(s.kind), spec = SPECS[s.kind], x = 40, z = 90, sn = Math.sin(s.heading), cs = Math.cos(s.heading), base = s.ground(x, z), a = s.heading + s.from;
  const hip = { x: x - sn * 0.6, y: base + way.path[way.path.length - 1][1] + 0.3, z: z + cs * 0.6 }, hull = { x, z, heading: s.heading, long, wide, back, hip, vx: 0, vz: 0, above: 0, stands: true }, side = wrap(s.from) >= 0 ? 1 : -1, foot = footOf(hull, side);
  const who = { x: x + Math.sin(a) * s.away, y: 0, z: z - Math.cos(a) * s.away }, o = createOnlooker(), eye = new Vector3(), turn = new Quaternion(), chase = { eye: new Vector3(), turn: new Quaternion(), fov: 62 }, size = 0.55 + 0.45 * long / 5;
  chase.eye.set(x - sn * 18 * size, Math.max(base + spec.stand + 5.5 * size, s.ground(x - sn * 18 * size, z + cs * 18 * size) + 1.4), z + cs * 18 * size); chase.turn.setFromEuler(new Euler(-0.2, -s.heading, 0, "YXZ"));
  let act: Scene["act"] | null = "comes", been = 0;
  for (let t = 0; t < 40 && been < after + 40; t += DT) {
    if (act === "comes") { const dx = foot.x - who.x, dz = foot.z - who.z, l = Math.hypot(dx, dz); if (l < 0.1) { act = "climbs"; been = 0; } else { who.x += dx / l * Math.min(l, 4.9 * DT); who.z += dz / l * Math.min(l, 4.9 * DT); } }
    else if (act === "climbs") { been += DT; if (been > way.lasts) { act = null; been = 0; } } else { been += DT; if (been > after) break; }
    who.y = act === "climbs" ? base + Math.max(0, been / way.lasts - 0.3) * (hip.y - base) : s.ground(who.x, who.z);
    const scene: Scene | null = act && { of: o, act, craft: { x, y: base, z, heading: s.heading, long, wide, back, high: hip.y - base + 0.5 }, side, pivot: { x: foot.x, y: base, z: foot.z }, seat: hip, who: { ...who }, from: { x: x + Math.sin(a) * s.away, y: s.ground(x + Math.sin(a) * s.away, z - Math.cos(a) * s.away), z: z - Math.cos(a) * s.away }, also: null };
    if (t >= touch) o.leave();
    o.update(scene, { ground: s.ground, stone: s.stone }, { ...s.screen, sun: { x: 0.6, y: 0.5, z: -0.6 }, calm: !!s.calm, plate: false }, chase.eye, DT);
    eye.copy(chase.eye); turn.copy(chase.turn); const fov = o.place(eye, turn, chase.fov, { x, z, heading: s.heading }); each({ t, act: act ?? "sits", share: o.share, eye, turn, fov, scene, chase });
  }
}
const camera = (q: { eye: Vector3; turn: Quaternion; fov: number }, { width, height: h }: { width: number; height: number }): PerspectiveCamera => { const c = new PerspectiveCamera(q.fov, width / h, 0.1, 3000); c.position.copy(q.eye); c.quaternion.copy(q.turn); c.updateMatrixWorld(); return c; };
const seen = (c: PerspectiveCamera, p: { x: number; y: number; z: number }, up = 0): { x: number; y: number } => { const v = new Vector3(p.x, p.y + up, p.z).project(c); return v.z > 1 ? { x: 99, y: 99 } : { x: v.x, y: v.y }; };
/** How far a place is out from the hull, in halves of its own size: 1 is right at it. */
const beside = (k: Craft, heading: number, x: number, z: number): number => { const { long, wide, back } = footprint(k), s = Math.sin(heading), c = Math.cos(heading), dx = x - 40, dz = z - 90, on = dx * s - dz * c + back, out = dx * c + dz * s; return Math.hypot(on / (long + 0.5), out / (wide + 0.5)); };

describe("the camera that looks on", () => {
  it("goes to them, shows whoever comes and the aircraft, comes near for the climb, and is all behind the aircraft again soon after they sit", () => {
    const narrow: number[] = [];
    for (const kind of ["heron", "lammer", "kestrel"] as const) for (const from of [0.4, 1.2, 2.1, 2.8, -0.7, -1.6, -2.5]) for (const screen of [WIDE, TALL]) {
      let most = 0, lost = 0, all = 0, both = 0, near = 0, large = 0, climbs = 0, end = 1; const what = kind + " " + from + " " + screen.width;
      play({ kind, heading: 0.7, from, away: 48, ground: flat, stone: far, screen }, (q) => {
        most = Math.max(most, q.share); if (q.act === "sits") { end = q.share; return; } if (q.share < 1) return; const c = camera(q, screen), head = seen(c, q.scene!.who, 1.7), feet = seen(c, q.scene!.who), seat = seen(c, q.scene!.seat); all++;
        if (Math.abs(head.x) > 0.96 || Math.abs(head.y) > 0.98 || feet.y < -1) lost++;
        if (q.act === "comes" && Math.hypot(q.scene!.who.x - q.scene!.pivot.x, q.scene!.who.z - q.scene!.pivot.z) < 11) { near++; const { craft: b } = q.scene!; if ([-0.9, -0.5, 0, 0.5].some((k) => { const p = seen(c, { x: b.x + Math.sin(b.heading) * b.long * k, y: q.scene!.seat.y - 0.3, z: b.z - Math.cos(b.heading) * b.long * k }); return Math.abs(p.x) < 1 && Math.abs(p.y) < 1; })) both++; } if (q.act === "climbs") { climbs++; large += (head.y - feet.y) / 2; if (Math.abs(seat.x) > 1 || Math.abs(seat.y) > 1) lost++; }
      });
      expect(most, what).toBe(1); expect(lost / all, what + ": they are lost out of the picture").toBeLessThan(0.02); if (screen === WIDE) expect(both / near, what + ": the aircraft is in it as well").toBeGreaterThan(0.95); else narrow.push(both / near); expect(large / climbs, what + ": so much of the height of the picture they fill climbing").toBeGreaterThan(screen === WIDE ? kind === "lammer" ? 0.22 : 0.27 : 0.14); expect(end, what).toBe(0);
    }
    // (On an upright screen both do not always fit; mostly they do.)
    expect(narrow.reduce((a, b) => a + b) / narrow.length).toBeGreaterThan(0.75);
  });
  it("never goes into sand, rock or the aircraft, wherever it stands and wherever they come from", () => {
    const rock = { x: 40 + 9, z: 90 + 6, r: 5 }, stone = (x: number, y: number, z: number): number => Math.hypot(x - rock.x, (y - height(40, 90)) * 0.4, z - rock.z) - rock.r;
    for (const kind of CRAFTS) for (const [heading, from] of [[0, 0.9], [1.4, -1.3], [2.9, 2.4], [-1.8, 0.2], [-0.6, -2.9]] as const) for (const ground of [height, (x: number, z: number): number => 0.3 * (x - 40) + 0.12 * (z - 90)]) {
      const hard = ground === height ? stone : far; let low = 9, close = 9, into = 9;
      play({ kind, heading, from, away: 40, ground, stone: hard, screen: WIDE }, (q) => { if (!q.share) return; low = Math.min(low, q.eye.y - ground(q.eye.x, q.eye.z)); close = Math.min(close, beside(kind, heading, q.eye.x, q.eye.z)); into = Math.min(into, hard(q.eye.x, q.eye.y, q.eye.z)); });
      expect(low, kind + ": over the sand").toBeGreaterThan(0.85); expect(close, kind + ": beside the hull").toBeGreaterThan(1.15); expect(into, kind + ": from the rock").toBeGreaterThan(0.6);
    }
  });
  it("moves and turns gently: there and back, and from the run to the climb, without a jump", () => {
    for (const kind of ["heron", "lammer", "shrike"] as const) for (const from of [0.3, 1.5, 2.9, -1.1]) {
      let was: { eye: Vector3; turn: Quaternion; fov: number } | null = null, quick = 0, spin = 0, zoom = 0;
      play({ kind, heading: 2.2, from, away: 44, ground: height, stone: far, screen: WIDE }, (q) => { if (was) { quick = Math.max(quick, q.eye.distanceTo(was.eye) / DT); spin = Math.max(spin, q.turn.angleTo(was.turn) / DT); zoom = Math.max(zoom, Math.abs(q.fov - was.fov) / DT); } was = { eye: q.eye.clone(), turn: q.turn.clone(), fov: q.fov }; });
      expect(quick, kind + " m/s").toBeLessThan(26); expect(spin, kind + " radians a second").toBeLessThan(2.6); expect(zoom, kind + " degrees a second").toBeLessThan(70);
    }
  });
  it("keeps the aircraft in the picture and stays clear of it when that turns on its feet under whoever has just sat down", () => {
    for (const kind of ["heron", "lammer", "kestrel"] as const) for (const by of [3.0, -3.0, 1.6]) for (const wait of [0, 1.8]) {
      const { long, wide, back } = footprint(kind), x = 40, z = 90, h0 = 0.7, foot = { x: x + Math.cos(h0) * (wide + 0.5), y: 0, z: z + Math.sin(h0) * (wide + 0.5) }, seat = { x, y: 2.6, z }, o = createOnlooker(), size = 0.55 + 0.45 * long / 5, eye = new Vector3(), turn = new Quaternion(); let was: { eye: Vector3; turn: Quaternion } | null = null, quick = 0, spin = 0, out = 0, close = 9, heading = h0;
      for (let t = 0; t < 14; t += DT) {
        // (They sit after seven seconds; it turns in some two, and the camera behind it comes along.)
        heading = h0 + by * Math.min(1, Math.max(0, (t - 7) / 1.8)); const chase = new Vector3(x - Math.sin(heading) * 18 * size, 7 * size, z + Math.cos(heading) * 18 * size), look = new Quaternion().setFromEuler(new Euler(-0.2, -heading, 0, "YXZ"));
        const scene: Scene | null = t < 7 + wait ? { of: o, act: "climbs", craft: { x, y: 0, z, heading, long, wide, back, high: 2.8 }, side: 1, pivot: foot, seat, who: { x, y: t < 7 ? 0 : 2.2, z }, from: { x: x + 40, y: 0, z }, also: null } : null;
        o.update(scene, { ground: flat, stone: far }, { ...WIDE, sun: { x: 0.6, y: 0.5, z: -0.6 }, calm: false, plate: false }, chase, DT); eye.copy(chase); turn.copy(look); const fov = o.place(eye, turn, 62, { x, z, heading }); if (o.share) close = Math.min(close, beside(kind, heading, eye.x, eye.z)); const p = seen(camera({ eye, turn, fov }, WIDE), { x, y: 1.8, z }); if (Math.abs(p.x) > 1 || Math.abs(p.y) > 1) out++;
        if (was) { quick = Math.max(quick, eye.distanceTo(was.eye) / DT); spin = Math.max(spin, turn.angleTo(was.turn) / DT); } was = { eye: eye.clone(), turn: turn.clone() };
      }
      const what = kind + " " + by + " " + wait; expect(out, what + ": pictures without it").toBe(0); expect(close, what).toBeGreaterThan(1.1); expect(quick, what + " m/s").toBeLessThan(wait ? 38 : kind === "lammer" ? 90 : 62); expect(spin, what + " radians a second").toBeLessThan(wait ? 2.9 : 5.5);
    }
  });
  it("gives way at the first touch, at once and for good, and is back within a second and a half", () => {
    let on = 0, late = 1, again = 0, back = 0, off = 9;
    play({ kind: "heron", heading: 0.7, from: 1.2, away: 48, ground: flat, stone: far, screen: WIDE }, (q) => { if (q.t < 5) { on = Math.max(on, q.share); return; } if (q.t > 5.05 && q.t < 5.3) back = Math.max(back, q.share); if (q.t > 6.5) { late = Math.min(late, q.share); again = Math.max(again, q.share); off = Math.min(off, q.eye.distanceTo(q.chase.eye)); } }, 5);
    expect(on).toBe(1); expect(back).toBeLessThan(1); expect(late).toBe(0); expect(again, "it does not come back").toBe(0); expect(off).toBe(0);
  });
  it("with calm it stays where it is and only turns a little, slowly", () => {
    let moved = 0, turned = 0, spin = 0, was: Quaternion | null = null, fov = 0;
    play({ kind: "heron", heading: 0.7, from: 1.4, away: 48, ground: flat, stone: far, screen: WIDE, calm: true }, (q) => { moved = Math.max(moved, q.eye.distanceTo(q.chase.eye)); turned = Math.max(turned, q.turn.angleTo(q.chase.turn)); fov = Math.max(fov, Math.abs(q.fov - q.chase.fov)); if (was) spin = Math.max(spin, q.turn.angleTo(was) / DT); was = q.turn.clone(); });
    expect(moved).toBe(0); expect(fov).toBe(0); expect(turned).toBeGreaterThan(0.2); expect(turned).toBeLessThan(0.65); expect(spin, "radians a second").toBeLessThan(0.6);
  });
  it("shows the meeting at the haven beside the plate: to the left of it on a wide screen, above it on an upright one", () => {
    for (const screen of [WIDE, TALL, { width: 1280, height: 720 }]) for (const side of [1, -1] as const) for (const kind of ["heron", "lammer", "kestrel"] as const) {
      const { long, wide, back } = footprint(kind), heading = 0.4, x = 40, z = 90, s = Math.sin(heading), c = Math.cos(heading), out = { x: c * side, z: s * side }, foot = { x: x + out.x * (wide + 0.5), z: z + out.z * (wide + 0.5) }, meet = { x: foot.x + out.x * 4, y: 0, z: foot.z + out.z * 4 }, gate = { x: foot.x + out.x * 17, y: 0, z: foot.z + out.z * 17 };
      const o = createOnlooker(), eye = new Vector3(), turn = new Quaternion(), chase = new Vector3(x - s * 18, 7, z + c * 18), look = new Quaternion().setFromEuler(new Euler(-0.2, -heading, 0, "YXZ")); let out0 = 0, all = 0;
      for (let t = 0; t < 11; t += DT) {
        const u = Math.max(0, Math.min(1, (t - 3.3) / 1.5)), v = Math.max(0, Math.min(1, t / 3.6)), who = { x: foot.x + (meet.x - foot.x) * 0.93 * u, y: t < 3 ? 2 - t * 0.6 : 0, z: foot.z + (meet.z - foot.z) * 0.93 * u }, also = { x: gate.x + (meet.x - gate.x) * 0.97 * v, y: 0, z: gate.z + (meet.z - gate.z) * 0.97 * v };
        const scene: Scene = { of: o, act: t < 5 ? "home" : "meets", craft: { x, y: 0, z, heading, long, wide, back, high: 2.8 }, side, pivot: meet, seat: { x, y: 2.2, z }, who, from: gate, also };
        o.update(scene, { ground: flat, stone: far }, { ...screen, sun: { x: 0.6, y: 0.5, z: -0.6 }, calm: false, plate: true }, chase, DT); eye.copy(chase); turn.copy(look); const fov = o.place(eye, turn, 62, { x, z, heading }); if (t < 2.6) continue;
        // (First whoever climbs down is in it, then both.)
        const cam = camera({ eye, turn, fov }, screen); for (const p of t < 5.9 ? [who] : [who, also]) for (const up of [0, 1.9]) { const q = seen(cam, p, up), px = (q.x * 0.5 + 0.5) * screen.width, py = (0.5 - q.y * 0.5) * screen.height; all++; if (px < 0 || py < 0 || (screen === TALL ? px > screen.width || py > screen.height * 0.5 : px > screen.width - 324 || py > screen.height)) out0++; }
      }
      expect(out0 / all, kind + " " + side + " " + screen.width).toBeLessThan(0.02);
    }
  });
});
