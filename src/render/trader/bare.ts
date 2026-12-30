// The trader's ship in bare shapes, for the proof (testing builds only): a deck with a few battens across it, so that one sees it lie still or not, a hull, four bags of gas and two pairs of wings that beat slowly. Five draws.
// Everything that can be touched is where src/run/aboard.ts has it; the wings are only to be seen, and never come up over the deck.
import { BoxGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, SphereGeometry, type Material } from "three";
import type { Ship } from "../../run/aboard";
const THICK = 0.9, HULL = { long: 72, wide: 22, deep: 7 }, BAGS = { r: 9, down: 13.5, along: 24, aside: 7.5 };
import { DECK } from "../../world/ship-way";

/** The wings: how long and how wide, how far below the deck and how far ahead or behind the middle they sit (m), seconds to a beat, and how they swing (radians). */
const WING = { long: 34, wide: 12, below: 4, ahead: 8, beat: 6, low: -0.28, swing: 0.35 };
const BATTENS = 19;

export interface BareShip {
  group: Group;
  /** Puts it where the ship is at the moment it was last asked for; null: there is none. `t`: the flight's clock at that moment. */
  show(ship: Ship | null, t: number, origin: { x: number; z: number }): void;
}

export function createBareShip(): BareShip {
  const group = new Group(), m = new Matrix4(), out = new Matrix4(), plain = (color: number): Material => new MeshStandardMaterial({ color, roughness: 0.85, metalness: 0 });
  group.rotation.order = "YXZ"; group.visible = false; group.name = "trader";
  const deck = new Mesh(new BoxGeometry(DECK.wide, THICK, DECK.long), plain(0x9a7b55)); deck.position.y = DECK.up - THICK / 2;
  const battens = new InstancedMesh(new BoxGeometry(DECK.wide, 0.03, 0.16), plain(0x5b452e), BATTENS); for (let k = 0; k < BATTENS; k++) battens.setMatrixAt(k, m.makeTranslation(0, DECK.up, (k - (BATTENS - 1) / 2) * 4));
  const hull = new Mesh(new BoxGeometry(HULL.wide, HULL.deep - THICK, HULL.long), plain(0x6d5238)); hull.position.y = DECK.up - (HULL.deep + THICK) / 2;
  const bags = new InstancedMesh(new SphereGeometry(BAGS.r, 28, 18), plain(0xc3ab84), 4); for (let k = 0; k < 4; k++) bags.setMatrixAt(k, m.makeTranslation((k % 2 ? 1 : -1) * BAGS.aside, DECK.up - BAGS.down, (k < 2 ? 1 : -1) * BAGS.along));
  const wings = new InstancedMesh(new BoxGeometry(WING.long, 0.4, WING.wide), plain(0xb09468), 4);
  for (const part of [deck, battens, hull, bags, wings]) { part.receiveShadow = true; part.castShadow = false; part.frustumCulled = false; group.add(part); }
  return {
    group,
    show(ship, t, origin) {
      group.visible = !!ship; if (!ship) return;
      const { at } = ship; group.position.set(at.x - origin.x, at.y, at.z - origin.z); group.rotation.set(at.nod, -at.way, -at.roll);
      for (let k = 0; k < 4; k++) { const side = k % 2 ? 1 : -1, pair = k < 2 ? 1 : -1, up = WING.low + WING.swing * Math.sin(2 * Math.PI * ((t - ship.since) / WING.beat + (pair > 0 ? 0 : 0.18))); m.makeRotationZ(side * up).setPosition(side * HULL.wide / 2, DECK.up - WING.below, pair * WING.ahead); wings.setMatrixAt(k, m.multiply(out.makeTranslation(side * WING.long / 2, 0, 0))); }
      wings.instanceMatrix.needsUpdate = true;
    },
  };
}
