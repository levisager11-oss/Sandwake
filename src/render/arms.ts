// What one carries, before one's eyes: no hands (the owner's wish), only the thing itself. It has weight: it comes after when
// one turns the head, dips with every step, and is lifted up from the sand and let down again.
import { Group, Quaternion, Vector3, type Object3D } from "three";
import type { FindKind } from "../world/places";
import type { Walker } from "../walk/walker";

/** Where it is held, from the eyes: ahead, below (m), and turned how. A crate is carried low with both arms. */
const HELD: Record<FindKind, { x: number; y: number; z: number; turn: number; tilt: number }> = {
  part: { x: 0.17, y: -0.34, z: -0.72, turn: 0.5, tilt: 0.16 }, cargo: { x: 0, y: -0.53, z: -0.80, turn: 0.06, tilt: 0.12 }, rare: { x: 0.05, y: -0.36, z: -0.68, turn: -0.35, tilt: 0.14 },
};

export interface Arms {
  group: Object3D;
  /** Every picture, after the camera stands. `kind`: what one holds, or null. `eye`, `turn`: the camera in the scene. `dark`: how dark it is there, 0 to 1. */
  update(kind: FindKind | null, w: Walker | null, eye: Vector3, turn: Quaternion, storm: number, dark: number, dt: number): void;
}

export function createArms(make: (kind: FindKind) => { group: Object3D }): Arms {
  const group = new Group(), own: Partial<Record<FindKind, Object3D>> = {}, side = new Vector3(), q = new Quaternion(), z = new Vector3(0, 0, 1);
  let up = 0, shown: FindKind | null = null, yaw = 0, pitch = 0, swing = 0, sway = 0, nod = 0, dip = 0;
  group.visible = false; group.name = "arms";
  return {
    group,
    update(kind, w, eye, turn, storm, dark, dt) {
      if (kind && kind !== shown) {
        if (shown) own[shown]!.visible = false;
        (own[kind] ??= (() => { const m = make(kind).group; m.renderOrder = 0.13; group.add(m); return m; })()).visible = true;
        shown = kind; up = 0; if (w) { yaw = w.yaw; pitch = w.pitch; } swing = sway = nod = dip = 0;
      }
      up = kind ? Math.min(1, up + dt / 0.55) : Math.max(0, up - dt / 0.3);
      group.visible = up > 0 && !!w && !!shown;
      if (!group.visible || !shown || !w) return;
      // A weight on a soft spring behind the turning head.
      const h = Math.min(dt, 0.05), dy = Math.atan2(Math.sin(w.yaw - yaw), Math.cos(w.yaw - yaw)), dp = w.pitch - pitch; yaw = w.yaw; pitch = w.pitch;
      sway -= dy * 0.55; swing += (-62 * sway - 11 * swing) * h; sway += swing * h;
      nod -= dp * 0.35; dip += (-62 * nod - 11 * dip) * h; nod += dip * h;
      sway = Math.max(-0.16, Math.min(0.16, sway)); nod = Math.max(-0.12, Math.min(0.12, nod));
      const at = HELD[shown], much = Math.min(1.4, w.pace / 2), step = Math.sin(w.gait * Math.PI), rise = up * up * (3 - 2 * up);
      // Looking down one sees it from above and it comes nearer to the body; looking up it stays below.
      const low = Math.max(-0.5, Math.min(0.5, -w.pitch));
      side.set(at.x + sway + 0.012 * much * Math.cos(w.gait * Math.PI), at.y + nod - 0.016 * much * Math.abs(step) - 0.45 * (1 - rise) + 0.10 * low + 0.004 * w.breath * Math.sin(w.t * 3), at.z + 0.06 * low).applyQuaternion(turn);
      group.position.copy(eye).add(side);
      group.quaternion.copy(turn).multiply(q.setFromAxisAngle(z, -0.35 * sway + 0.012 * much * Math.cos(w.gait * Math.PI) + 0.05 * storm * Math.sin(w.t * 11)));
      const m = own[shown]!; m.userData.day = 1 - dark; m.rotation.order = "YXZ"; m.rotation.set(at.tilt + 0.5 * nod, at.turn + 0.8 * sway, 0); m.position.set(0, 0, 0);
    },
  };
}
