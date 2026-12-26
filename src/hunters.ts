// The raiders as one sees them: their models are fetched while one stands in a haven or flies peacefully, a few
// milliseconds a picture, and are let go of when no raider is left.
import type { Object3D, Scene, WebGLRenderer } from "three";
import type { Pose } from "./core/types";
import type { Flight } from "./flight/flight";
import { newPose, poseWings } from "./flight/wings";
import { put } from "./formation";
import { bringCraft, type Coming, type Craft as Model } from "./render/craft";
import type { Raid, Raider } from "./run/raiders";

/** What only the raiders' model can do. */
type Wild = Model & { /** Its lamp, 0 an ember to 1. */ setLamp?(much: number): void; /** A wing snaps; 0: it is whole again. */ broken?(side: -1 | 0 | 1): void };
interface One { body: Wild; pose: Pose; seen: Flight | null; who: Raider | null; snapped: boolean }

export interface Hunters {
  /** As many models as this are wanted soon. None: they may go. */
  want(many: number): void;
  /** Where a raider is in this picture. */
  seen(r: Raider): Flight;
  show(raid: Raid | null, mix: (seen: Flight, last: Flight, f: Flight) => void, origin: { x: number; z: number }, dt: number): void;
  setLevel(level: number): void;
  /** All of them that are built. */
  readonly bodies: readonly Object3D[];
}

export function createHunters(scene: Scene, renderer: WebGLRenderer, level: number): Hunters {
  const here: One[] = [], moments = new WeakMap<Raider, Flight>();
  let wanted = 0, coming: Coming | null = null;
  function fetch(): void {
    if (coming || here.length >= wanted) return;
    const mine = coming = bringCraft("raider", renderer, { level });
    void mine.ready.then((body) => {
      if (coming === mine) coming = null;
      if (!body) return;
      if (here.length >= wanted) { body.dispose(); return; }
      body.group.rotation.order = "YXZ"; body.group.visible = false; body.setLevel(level);
      scene.add(body.group);
      here.push({ body, pose: newPose(), seen: null, who: null, snapped: false });
      fetch();
    });
  }
  return {
    want(many) {
      wanted = many;
      if (!many) coming?.cancel();
      while (here.length > many) { const o = here.pop()!; scene.remove(o.body.group); o.body.dispose(); }
      fetch();
    },
    get bodies() { return here.map((o) => o.body.group); },
    seen(r) { return moments.get(r) ?? r.f; },
    show(raid, mix, origin, dt) {
      if (raid) for (const r of raid.raiders) {
        let s = moments.get(r);
        if (!s) moments.set(r, s = { ...r.f });
        mix(s, r.last, r.f);
      }
      for (const [i, o] of here.entries()) {
        const r = raid?.raiders[i] ?? null, group = o.body.group;
        if (o.who !== r) { o.who = r; o.pose = newPose(); if (o.snapped) { o.snapped = false; o.body.broken?.(0); } }
        // (In a group one that has flown off for one may still be before the eyes of another.)
        group.visible = !!r && !(r.told !== undefined && r.done && r.mood !== "falls");
        if (!r) continue;
        const s = moments.get(r)!;
        if (r.mood === "falls" && !o.snapped) { o.snapped = true; o.body.broken?.(s.roll > 0 ? 1 : -1); }
        o.body.setLamp?.(r.mood === "falls" ? 0 : r.ready);
        if (dt > 0) poseWings(s, r.hands, o.pose, dt);
        put(o.body as never, s, o.pose, origin, dt);
      }
    },
    setLevel(l) { level = l; for (const o of here) o.body.setLevel(l); },
  };
}
