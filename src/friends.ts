// Friends in the air as one sees them: a model for each, fetched a few milliseconds a picture, wearing the sail its pilot has chosen, and let go of when they leave.
import type { Scene, WebGLRenderer } from "three";
import type { Pose } from "./core/types";
import { newPose, poseWings } from "./flight/wings";
import { put } from "./formation";
import type { Flying } from "./crowd";
import type { Friend } from "./net/friend";
import { bringCraft, type Coming, type Craft as Model } from "./render/craft";

interface One { harm: string; what: string; body: Model | null; coming: Coming | null; pose: Pose }
export interface Friends {
  /** A picture. `all`: everybody who flies with one. */
  show(all: Iterable<readonly [who: string, f: Friend, harm?: readonly number[]]>, origin: { x: number; z: number }, dt: number, /** Who is still in the group, seen or not. */ stay?: ReadonlyMap<string, unknown>): void;
  /** Whose aircraft are in this picture. */
  readonly flying: ReadonlyMap<string, Flying>;
  /** Somebody's aircraft, seen or not; null: it has not been built. */ bodyOf(who: string): Model | null;
  /** How many can be seen, and how many are still being built. */
  readonly many: number; readonly awaited: number;
  setLevel(level: number): void;
}

export function createFriends(scene: Scene, renderer: WebGLRenderer, level: number): Friends {
  const here = new Map<string, One>(), flying = new Map<string, Flying>();
  let many = 0;
  const letGo = (who: string): void => { const o = here.get(who); if (!o) return; o.coming?.cancel(); if (o.body) { scene.remove(o.body.group); o.body.dispose(); } here.delete(who); };
  const busy = (): boolean => { for (const o of here.values()) if (o.coming) return true; return false; };
  /** One after the other. (With sheets of half the size: nobody comes nearer than some metres, and there may be three of them.) */
  function fetch(who: string, f: Friend): void {
    const o: One = { harm: "", what: f.kind + (f.sail ?? ""), body: null, coming: bringCraft(f.kind, renderer, { level, sail: f.sail, fine: false }), pose: newPose() };
    here.set(who, o);
    void o.coming!.ready.then((body) => {
      o.coming = null;
      if (!body) return;
      if (here.get(who) !== o) { body.dispose(); return; }
      body.group.rotation.order = "YXZ"; body.group.visible = false; body.setLevel(level); body.sores.forEach((_, k) => body.harm(k, -1));
      scene.add(body.group); o.body = body;
    });
  }
  return {
    flying, bodyOf: (who) => here.get(who)?.body ?? null, get many() { return many; }, get awaited() { let n = 0; for (const o of here.values()) if (!o.body) n++; return n; },
    setLevel(l) { level = l; for (const { body } of here.values()) body?.setLevel(l); },
    show(all, origin, dt, stay) {
      const now = new Set<string>(); many = 0; flying.clear();
      for (const [who, f, harm] of all) {
        if (!f.there) continue;
        now.add(who);
        const o = here.get(who);
        if (o && o.what !== f.kind + (f.sail ?? "")) { letGo(who); continue; }
        if (!o) { if (!busy()) fetch(who, f); continue; }
        if (!o.body) continue;
        o.body.group.visible = true; many++;
        // (What is broken on it is seen by all, and so is every patch.)
        if (harm) { const now0 = harm.join(); if (now0 !== o.harm) { const was = o.harm.split(","); o.harm = now0; for (const k of o.body.sores.keys()) o.body.harm(k, (harm[k] ?? 0) > 0.02 ? harm[k] : Number(was[k]) > 0.02 ? 0 : -1); } }
        if (dt > 0) poseWings(f.f, f.hands, o.pose, dt);
        put(o.body as never, f.f, o.pose, origin, dt); o.body.group.updateMatrixWorld(); flying.set(who, { body: o.body, f: f.f });
      }
      // (Whoever only is not seen just now, on foot or on somebody's seat, keeps their aircraft: it would have to be built anew in flight.)
      for (const [who, o] of here) if (!now.has(who)) { if (stay?.has(who)) { if (o.body) o.body.group.visible = false; } else letGo(who); }
    },
  };
}
