// The tile in the hidden room as one meets it: it lies on its pillar, one holds on to it, it comes up to one's eyes for a moment, and goes into one's bag. (The rules: inside/tiles.ts; how it looks: render/inside/tile.ts.)
import { Matrix4, Quaternion, Vector3, type PerspectiveCamera } from "three";
import type { House } from "./inside/house";
import { COMES, nearness, newFind, sinks, stepFind, type Find } from "./inside/tiles";
import type { Shown } from "./render/inside/part";
import { layTile, showTile, type TileShown } from "./render/inside/tile";

export interface Finding {
  readonly find: Find;
  /** Somebody stands before the pillar, sees the tile and can reach it. */
  reach(x: number, y: number, z: number, yaw: number): boolean;
  /** It is in one's hands: nobody walks about with it. */
  readonly holds: boolean;
  /** A friend has it in their hands, there (in the space of the house, and which way they look): so one sees it go there, and it does not lie here any more. Null: they have put it away, or nobody has. */
  borne(at: { x: number; y: number; z: number; yaw: number } | null): void;
  /** A friend has taken it. */
  taken(): void;
  /** Once a picture, after the camera stands. */
  frame(dt: number, holding: boolean, leaves: boolean, cam: PerspectiveCamera, calm: boolean, t: number): "takes" | "has" | null;
  dispose(): void;
}
export function createFinding(part: Shown, house: House, piece: number, have: boolean): Finding {
  const { part: at } = house.tile, find = newFind(have), rests = layTile(new Matrix4(), house.tile), m = new Matrix4(), q = { x: 0, z: 0 }, turn = new Quaternion(), into = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), -house.parts[at].turn), p0 = new Vector3(), q0 = new Quaternion(), s = new Vector3(), p1 = new Vector3(), q1 = new Quaternion(), lag = new Quaternion(), tilt = new Quaternion(), way = new Vector3(), X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0), one = new Vector3(1, 1, 1); rests.decompose(p0, q0, s);
  let hands: { x: number; y: number; z: number; yaw: number } | null = null, lifted = 0, lost = false, waits = 0;
  let shown: TileShown | null = null, over = false, fresh = true; void showTile(part, piece, house.tile).then((x) => { if (over) x.dispose(); else shown = x; }, (e) => console.error(e));
  return {
    find,
    reach(x, y, z, yaw) { if (find.state !== "lies" || lost || lifted || !shown || Math.abs(y + 1 - house.tile.y) > 1.1 || house.part(x, z) !== at) return false; house.into(at, x, z, q); const dx = house.tile.x - q.x, dz = house.tile.z - q.z, d = Math.hypot(dx, dz), a = Math.atan2(dx, -dz) - (yaw + house.parts[at].turn); return d < 1.25 && Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 0.9; },
    get holds() { return find.state === "comes" || find.state === "near"; },
    borne(at) { hands = at; }, taken() { lost = true; },
    frame(dt, holding, leaves, cam, calm, t) {
      // In the hands of a friend: from its pillar it goes there, and with them it is gone.
      if (find.state === "lies" && (hands || lifted || lost)) {
        // (That they have it is known a moment before one sees them take it.)
        if (!hands) { if (!lifted && (waits += dt) < 1.2) { shown?.show(rests, 0); return null; } find.state = "gone"; shown?.show(null, 1); return null; } lifted = Math.min(1, lifted + dt / COMES); if (!shown) return null; const k = lifted * lifted * (3 - 2 * lifted);
        house.into(at, hands.x, hands.z, q); q1.setFromAxisAngle(Y, -hands.yaw - house.parts[at].turn).multiply(tilt.setFromAxisAngle(X, -0.62)); p1.set(q.x, hands.y, q.z).lerpVectors(p0, p1, k); p1.y += 0.10 * Math.sin(Math.PI * k); turn.slerpQuaternions(q0, q1, k); shown.show(m.compose(p1, turn, one), 0); return null;
      }
      const what = stepFind(find, holding, leaves, dt), k = nearness(find); if (!shown) return what; if (find.state === "gone") { shown.show(null, 1); return what; } if (find.state === "lies") { fresh = true; shown.show(rests, 0); return what; }
      // Before the eyes it hangs a little behind every turn of the head, so that its glaze lives.
      house.into(at, cam.position.x, cam.position.z, q); turn.copy(into).multiply(cam.quaternion); if (fresh) { lag.copy(turn); fresh = false; } else lag.slerp(turn, 1 - Math.exp(-7 * dt)); const big = cam.aspect < 1 ? 0.56 : 0.37, down = sinks(find), sway = calm ? 0 : 1;
      tilt.setFromAxisAngle(X, -0.20 + sway * 0.055 * Math.sin(t * 0.9) - 0.5 * down); q1.copy(lag).multiply(tilt).multiply(tilt.setFromAxisAngle(Y, 0.16 + sway * 0.13 * Math.sin(t * 0.63))); way.set(0, -0.012 + sway * 0.003 * Math.sin(t * 1.3) - down * 0.5, -big + down * 0.12).applyQuaternion(lag); p1.set(q.x, cam.position.y, q.z).add(way);
      p1.lerpVectors(p0, p1, k); p1.y += 0.10 * Math.sin(Math.PI * k); turn.slerpQuaternions(q0, q1, k); m.compose(p1, turn, one); shown.show(m, k); return what;
    },
    dispose() { over = true; shown?.dispose(); },
  };
}
