// What the camera that looks on (render/onlooker.ts) is told: whether there is something to be seen just now, somebody who runs to one's own aircraft, climbs up, or is met at the haven; what stands in its
// way there; and whether the player wants to fly instead. From within the cabin it is one's own head that turns to them.
import type { Controls } from "./core/types";
import type { Course } from "./course";
import type { Flight } from "./flight/flight";
import type { Source } from "./input";
import { tableSolid } from "./inside/table";
import type { Chase } from "./render/camera";
import { createOnlooker, type Room, type Scene, type Spot } from "./render/onlooker";
import { footOf, type Homecoming, type Hull, type Stranded } from "./run/stranded";
import type { Solid } from "./walk/walker";
import type { Haven } from "./world/havens";
import { nearestStone } from "./world/places";
import type { Near } from "./world/rocks";
import type { Quaternion, Vector3 } from "three";
import "./ui/filmed.css";

export interface View { eye: Vector3; turn: Quaternion; fov: number; width: number; height: number; /** The picture is taken from within the cabin. */ inside: boolean; calm: boolean; /** Nothing else has the picture: one sits in it, flies, and looks at no map. */ free: boolean; dt: number }
/** Who runs to one's own aircraft or sits in it, or who has been brought home with it; the aircraft; how high its second seat is, in the world; and where the feet of whoever climbs there are. */
export interface Shows { s: Stranded | null; home: { c: Homecoming; h: Haven } | null; hull(): Hull; seat(): number; figure: Spot | null; /** Something else of that kind (animal.ts), if there is nothing of theirs. */ more?: { q: Scene; h: Haven } | null }
export interface Witness {
  /** The camera has its place behind the aircraft: from there to where it looks on, if it does. Gives back the angle of view. */
  films(v: View, what: Shows): number;
  /** The head turns to them, in the cabin; and for those who want it calm that is all there is. */ glance(chase: Chase, inside: boolean): void;
  /** Buttons and marks step aside meanwhile. */ readonly on: boolean;
  /** Where it stands, if it looks on: whoever waves, waves there. */ readonly at: Spot | null;
}

/** With the storm so near nobody looks at anything else (m); from so near somebody running is worth looking at; and so long the hands have to be still before it begins (s). */
const STORM = 340, WORTH = 95, STILL = 0.35;
/** A mouse that is moved so far in half a second wants something (pixels). */
const MOVED = 130;
/** So long one still looks at it after they have sat down, if it turns on its feet (s). */
const TURNS = 2.4;

export function createWitness(o: { course: Course; seen(): Flight; solids: readonly Solid[]; sun(): Spot; input?: { readonly controls: Controls; readonly source: Source } }): Witness {
  const { course } = o, look = createOnlooker(), near: Near = { d: 0, nx: 0, ny: 0, nz: 0, rock: null }, at = { x: 0, z: 0, y: 0 };
  let touched = false, moved = 0, still = 0, waits = 0, on = false, target: Spot | null = null, headed = 0, turning = false;
  /** Whom one has begun to look at; from whom one has turned away; and where they came from. */
  let begun: object | null = null, left: object | null = null, came: { of: object; from: Spot; foot: { x: number; z: number } } | null = null, there: { h: Haven | null; room: Room } | null = null;
  if (typeof window !== "undefined") {
    for (const e of ["pointerdown", "keydown", "wheel"] as const) window.addEventListener(e, () => { touched = true; }, { capture: true, passive: true });
    window.addEventListener("pointermove", (e) => { if (e.pointerType === "mouse") moved += Math.min(60, Math.hypot(e.movementX, e.movementY)); }, { capture: true, passive: true });
  }
  /** Somebody holds the stick or beats. (A mouse that is a stick is always somewhere: of that only the buttons count, and how far it is moved.) */
  function busy(): boolean { const c = o.input?.controls; return touched || moved > MOVED || !!c && (c.beat > 0.25 || c.fold > 0.25 || o.input!.source !== "mouse" && Math.hypot(c.x, c.y) > 0.3); }
  /** Raiders, or the storm: then one needs one's eyes. */
  function danger(): boolean { const { run, raid } = course; return run.end !== "landed" && (run.storms && run.calm <= 0 && (run.inside > 0.02 || run.ahead < STORM) || !!raid?.raiders.some((r) => !r.done && (r.mood === "comes" || r.mood === "hunts" || r.mood === "aims" || r.mood === "searches") && r.far < 1500)); }
  function roomAt(h: Haven | null): Room {
    if (there && there.h === h) return there.room;
    const solids = h ? [tableSolid(h)] : o.solids, ground = (x: number, z: number): number => { const y = course.world.ground(x, z); return h && Math.hypot(x - h.x, z - h.z) < h.table.r + 1 ? Math.max(y, h.table.top) : y; };
    there = { h, room: { ground, stone(x, y, z) { const d = nearestStone(x, y, z, near).d, low = ground(x, z); if (d > 0 && y < low + 3) for (const s of solids) { at.x = x; at.y = low; at.z = z; s(at as never, low); if (Math.hypot(at.x - x, at.z - z) > 0.02) return 0; } return d; } } }; return there.room;
  }
  /** What there is to be seen, if anything; and at which haven. */
  function scene({ s, home, figure, hull, seat, more }: Shows): { q: Scene; h: Haven | null } | null {
    // (Once they sit it turns on its feet to where the air is free: one sees that as well, and only then is it known where behind it is.)
    const sits = !!s && s.mood === "rides" && begun === s && s.been < TURNS && (s.been < 0.25 || turning), comes = s && (s.mood === "runs" || s.mood === "boards" || sits) ? s : null, one = home?.c.one; if (!comes && (!one || one.mood === "gone" || one.mood === "home" && one.been > 0.5)) return more ?? null;
    const f = o.seen(), base = f.y - f.spec.stand, b = hull(), high = seat(), craft = { x: f.x, y: base, z: f.z, heading: f.heading, long: b.long, wide: b.wide, back: b.back, high: high - base + 0.4 }, chair = { x: b.hip.x, y: high, z: b.hip.z };
    if (comes) {
      const { w, side, mood } = comes, foot = sits && came?.of === comes ? came.foot : footOf(b, side); if (mood === "runs" && Math.hypot(w.x - foot.x, w.z - foot.z) > WORTH) return null; if (came?.of !== comes) came = { of: comes, from: { x: w.x, y: w.y, z: w.z }, foot }; came.foot = foot;
      return { h: null, q: { of: comes, act: mood === "runs" ? "comes" : "climbs", craft, side, pivot: { x: foot.x, y: base, z: foot.z }, seat: chair, who: sits ? { ...chair, y: high - 0.5 } : mood === "boards" && figure ? figure : w, from: came.from, also: null } };
    }
    const { c, h } = home!, { kin, gate, meet } = c, y = h.table.top;
    return { h, q: { of: c, act: one!.mood === "leaves" || one!.mood === "goes" ? "home" : "meets", craft, side: c.side, pivot: { x: meet.x, y, z: meet.z }, seat: chair, who: one!.mood === "leaves" && figure ? figure : one!.w, from: { x: gate.x, y, z: gate.z }, also: kin.mood === "gone" ? null : kin.w } };
  }
  return {
    get on() { return on; }, get at() { return look.share > 0.5 ? look.at : null; },
    films(v, what) {
      const { dt } = v; if (dt > 0) { const h = o.seen().heading; turning = Math.abs(Math.atan2(Math.sin(h - headed), Math.cos(h - headed))) > 0.12 * dt; headed = h; }
      const all = v.free ? scene(what) : null, hands = busy(); if (dt > 0) { touched = false; moved *= Math.exp(-2.2 * dt); still = hands ? 0 : still + dt; }
      // It begins once the hands are still, and is over for good as soon as they are not.
      if (all && hands && begun === all.q.of) { left = begun; look.leave(); }
      const q = all && all.q.of !== left && !danger() ? all : null; if (q && still > STILL) begun = q.q.of; const goes = !!q && begun === q.q.of; waits = q ? waits + dt : 0;
      target = goes ? { x: q.q.who.x, y: q.q.who.y + 1.2, z: q.q.who.z } : null; on = !!q && (goes || waits < 1.2);
      look.update(q && !v.inside ? q.q : null, roomAt(q ? q.h : there?.h ?? null), { width: v.width, height: v.height, sun: o.sun(), calm: v.calm, plate: q ? !!q.h : !!there?.h }, v.eye, dt, goes); return v.inside ? v.fov : look.place(v.eye, v.turn, v.fov, o.seen());
    },
    glance(chase, inside) {
      chase.gentle = false; if (!inside || !target) return; const f = o.seen(), dx = target.x - f.x, dz = target.z - f.z, to = Math.atan2(dx, -dz) - f.heading, aside = Math.atan2(Math.sin(to), Math.cos(to)), most = chase.calm ? 0.5 : 2.05;
      // (Not farther than over one's shoulder; and there one leans out a little. src/cockpit.ts turns the head 1.9 times as far to the side as it is told here, and 1.6 times as far up.)
      chase.gentle = true; chase.glanceX = Math.max(-most, Math.min(most, aside)) / 1.9; chase.glanceY = Math.max(-0.3, Math.min(0.2, Math.atan2(target.y - f.y - 1, Math.max(2, Math.hypot(dx, dz))))) / 1.6; chase.leans = Math.sign(aside) * 0.7 * Math.max(0, Math.min(1, (Math.abs(aside) - 0.9) / 0.9));
    },
  };
}
