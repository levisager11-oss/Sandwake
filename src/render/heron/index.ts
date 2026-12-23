// The Heron: a courier's ornithopter, built from nothing but numbers.
//
// Three draw calls: everything hard is one mesh whose parts hang on joints, the skin of wings and
// tail is one soft mesh shaped on the processor, and the canopy glass is the third.
import { Box3, Group, Mesh, MeshStandardMaterial, Skeleton, SkinnedMesh, Sphere, Vector3 } from "three";
import type { AircraftModel, Pose } from "../api";
import { CELLS } from "./cells";
import { clothMaterial } from "./cloth";
import { buildCockpit, glassGeometry } from "./cockpit";
import { aim, frame, type Frame } from "./frame";
import { glassMaterial } from "./glass";
import { buildHull, gillAt, onHull } from "./hull";
import {
  ARM, BODY, EDGE, EDGE_JOINTS, FORE, GILL, GILLS, HAND, JOINTS, RAM, RIB, RIB_JOINTS, SHANK, SPUR, TAIL, TAIL_WIRE, THIGH, TOES, VANE, VANES, WIRE, sideOf,
} from "./joints";
import { paintCloth } from "./paint-cloth";
import { paintMetal } from "./paint-metal";
import { NODES, PLAN, RIBS, createRig, solve } from "./rig";
import { createSkin } from "./skin";
import { Solid } from "./solid";
import { buildLeg, buildTail, createLeg, createTail, solveLeg, solveTail } from "./tail";
import { RAMS, buildWing } from "./wing";

/** Joints written straight into the texture the graphics card reads, without a tree of objects. */
class Joints extends Skeleton {
  constructor(count: number) {
    super(new Array(count).fill(null), []);
    this.computeBoneTexture();
  }
  override calculateInverses(): void { /* parts are modelled in their joint's own space */ }
  override update(): void { if (this.boneTexture) this.boneTexture.needsUpdate = true; }
}

/** Sharpness of surfaces seen at a slant. */
const SMOOTH = 8;

export function createHeron(): AircraftModel {
  const group = new Group();
  const solid = new Solid();
  buildHull(solid, CELLS);
  buildCockpit(solid, CELLS);
  buildTail(solid, CELLS);
  for (let side = 0; side < 2; side++) { buildWing(solid, side, CELLS); buildLeg(solid, side, CELLS); }

  const metal = paintMetal(SMOOTH);
  const hard = new MeshStandardMaterial({ map: metal.map, normalMap: metal.normalMap, roughnessMap: metal.formMap, metalnessMap: metal.formMap, roughness: 1, metalness: 1, vertexColors: true });
  const skin = createSkin(), linen = paintCloth(skin.plan, SMOOTH);
  const cloth = clothMaterial(linen), glass = glassMaterial();

  const joints = new Joints(JOINTS);
  const machine = new SkinnedMesh(solid.geometry(), hard);
  machine.bindMode = "detached";
  machine.skeleton = joints;
  // Known beforehand: working it out would mean moving every point on the processor.
  const room = new Box3(new Vector3(-7.6, -1.6, -4.2), new Vector3(7.6, 1.4, 6));
  machine.boundingSphere = new Sphere(new Vector3(0, 0, 1), 9.5);
  machine.boundingBox = room;
  skin.geometry.boundingBox = room;
  skin.geometry.boundingSphere = machine.boundingSphere;
  const sails = new Mesh(skin.geometry, cloth);
  const canopy = new Mesh(glassGeometry(), glass);
  for (const m of [machine, sails, canopy]) { m.frustumCulled = false; m.castShadow = m !== canopy; m.receiveShadow = true; group.add(m); }
  canopy.renderOrder = 2;
  canopy.userData.shadow = false;

  const wings = [createRig(), createRig()], fan = createTail(), legs = [createLeg(), createLeg()];
  const tips = { left: new Vector3(), right: new Vector3() };
  const spare = frame();

  /** Writes one joint. `along` shifts the part back along its own x axis. */
  function put(joint: number, f: Frame, mirror: boolean, along = 0): void {
    const m = joints.boneMatrices as Float32Array, a = joint * 16, s = mirror ? -1 : 1;
    m[a] = f[0]; m[a + 1] = f[1] * s; m[a + 2] = f[2] * s;
    m[a + 4] = f[3] * s; m[a + 5] = f[4]; m[a + 6] = f[5];
    m[a + 8] = f[6] * s; m[a + 9] = f[7]; m[a + 10] = f[8];
    m[a + 12] = (f[9] - f[0] * along) * s; m[a + 13] = f[10] - f[1] * along; m[a + 14] = f[11] - f[2] * along;
    m[a + 15] = 1;
  }
  put(BODY, frame(), false);

  function wire(joint: number, ax: number, ay: number, az: number, bx: number, by: number, bz: number, mirror: boolean): void {
    const d = aim(spare, ax, ay, az, bx, by, bz, 0.1, 1, 0.2);
    spare[0] *= d; spare[1] *= d; spare[2] *= d;
    put(joint, spare, mirror);
  }

  /** Turns a part modelled in the aircraft's space about a hinge on the hull that runs round it. */
  const hinges = Array.from({ length: GILLS }, (_, g) => {
    const { z, angle } = gillAt(g), p = onHull(z, angle, 0.02, [0, 0, 0]), q = onHull(z, angle + 0.05, 0.02, [0, 0, 0]);
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    return [p[0], p[1], p[2], (q[0] - p[0]) / l, (q[1] - p[1]) / l];
  });
  function hinge(joint: number, h: readonly number[], angle: number, mirror: boolean): void {
    const [x, y, z, a, b] = h, c = Math.cos(angle), s = Math.sin(angle), v = 1 - c;
    // Rotation about the axis (a, b, 0).
    spare[0] = c + a * a * v; spare[1] = a * b * v; spare[2] = -b * s;
    spare[3] = a * b * v; spare[4] = c + b * b * v; spare[5] = a * s;
    spare[6] = b * s; spare[7] = -a * s; spare[8] = c;
    spare[9] = x - (spare[0] * x + spare[3] * y + spare[6] * z);
    spare[10] = y - (spare[1] * x + spare[4] * y + spare[7] * z);
    spare[11] = z - (spare[2] * x + spare[5] * y + spare[8] * z);
    put(joint, spare, mirror);
  }

  /** A place given in a joint's own space. */
  const px = (f: Frame, x: number, y: number, z: number): number => f[9] + f[0] * x + f[3] * y + f[6] * z;
  const py = (f: Frame, x: number, y: number, z: number): number => f[10] + f[1] * x + f[4] * y + f[7] * z;
  const pz = (f: Frame, x: number, y: number, z: number): number => f[11] + f[2] * x + f[5] * y + f[8] * z;

  function update(pose: Pose, speed: number, t: number, _dt: number): void {
    const shiver = Math.min(1, Math.max(0, pose.shiver));
    for (let side = 0; side < 2; side++) {
      const p = side ? pose.left : pose.right, rig = wings[side], j = sideOf(side), mirror = side === 1;
      solve(rig, p, shiver, t, side * 1.3);
      skin.wing(side, rig, p, speed, shiver, t);
      put(j + ARM, rig.arm, mirror);
      put(j + FORE, rig.fore, mirror);
      put(j + HAND, rig.hand, mirror);
      for (let r = 0; r < RIBS; r++) {
        const step = PLAN[r].length / (RIB_JOINTS - 1);
        for (let k = 0; k < RIB_JOINTS; k++) put(j + RIB + r * RIB_JOINTS + k, rig.ribs[r][k * 2], mirror, k * step);
      }
      for (let e = 0; e < EDGE_JOINTS; e++) put(j + EDGE + e, skin.edges[side][e], mirror, e);

      const a = rig.arm;
      for (let i = 0; i < RAMS.length; i++) {
        const { from, to, barrel, rod } = RAMS[i];
        const x = px(a, to[0], to[1], to[2]), y = py(a, to[0], to[1], to[2]), z = pz(a, to[0], to[1], to[2]);
        aim(spare, from[0], from[1], from[2], x, y, z, 0, 0, 1);
        put(j + RAM + i * 2, spare, mirror);
        if (rod) {
          aim(spare, x, y, z, from[0], from[1], from[2], 0, 0, 1);
          put(j + RAM + i * 2 + 1, spare, mirror);
        } else {
          const k = Math.min(1, barrel / Math.hypot(x - from[0], y - from[1], z - from[2]));
          wire(j + RAM + i * 2 + 1, x, y, z, x + (from[0] - x) * (1 - k), y + (from[1] - y) * (1 - k), z + (from[2] - z) * (1 - k), mirror);
        }
      }
      // Tendons: from the shoulder over the elbow's pulley to the hand, one in front, one behind.
      const f = rig.fore, h = rig.hand;
      for (let w = 0; w < 2; w++) {
        const z = w ? 0.075 : -0.075;
        const ex = px(f, 0, 0.21, z), ey = py(f, 0, 0.21, z), ez = pz(f, 0, 0.21, z);
        wire(j + WIRE + w * 2, px(a, 0.3, 0.17, z * 2), py(a, 0.3, 0.17, z * 2), pz(a, 0.3, 0.17, z * 2), ex, ey, ez, mirror);
        wire(j + WIRE + w * 2 + 1, ex, ey, ez, px(h, 0.1, 0.1, z), py(h, 0.1, 0.1, z), pz(h, 0.1, 0.1, z), mirror);
      }
      solveLeg(legs[side], pose.legs);
      put(j + THIGH, legs[side].thigh, mirror); put(j + SHANK, legs[side].shank, mirror);
      put(j + TOES, legs[side].toes, mirror); put(j + SPUR, legs[side].spur, mirror);

      // The gills breathe with every beat and stand open when the wings are strained.
      const open = Math.min(1, 0.75 * pose.strain + 0.3 * pose.power * (0.5 + 0.5 * Math.cos(pose.phase * 2 * Math.PI)));
      for (let g = 0; g < GILLS; g++) hinge(j + GILL + g, hinges[g], -0.85 * open * (1 - 0.08 * g), mirror);

      const tip = rig.ribs[RIBS - 1][NODES - 1];
      (side ? tips.left : tips.right).set(tip[9] * (mirror ? -1 : 1), tip[10], tip[11]);
    }
    solveTail(fan, pose.tailSpread, pose.tailPitch, pose.tailRoll, shiver, t);
    skin.tail(fan.vanes, -0.05 + pose.tailPitch * 0.25, shiver, t);
    put(TAIL, fan.hub, false);
    for (let k = 0; k < VANES; k++) put(VANE + k, fan.vanes[k], false);
    for (let i = 0; i < 4; i++) put(TAIL_WIRE + i, fan.wires[i], false);
  }

  return {
    group, tips, update,
    dispose() {
      for (const m of [machine, sails, canopy]) m.geometry.dispose();
      for (const set of [metal, linen]) { set.map.dispose(); set.normalMap.dispose(); set.formMap.dispose(); }
      hard.dispose(); cloth.dispose(); glass.dispose(); joints.dispose();
    },
  };
}
