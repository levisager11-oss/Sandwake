// What is special about each room for whoever draws it.
import { Vector4 } from "three";
import { HIDDEN } from "../../inside/dunes/hidden";
import { SAILS } from "../../inside/dunes/loft";
import type { RoomName } from "../../inside/rooms";
import { PROOF } from "../../inside/whale/proof";
import { COAST_BOATS, COAST_HALL, COAST_HIDDEN, COAST_REST } from "./coast.glsl";
import { CELL, HALL as CANYON, TIDE } from "./canyon.glsl";
import { showView } from "./canyon/outside";
import { DUNES } from "./dunes.glsl";
import { IRON, IRON_ROOM } from "./iron.glsl";
import { LEFT_HALL, LEFT_PAINTED, LEFT_ROOM } from "./left.glsl";
import { PLAIN, PLAIN_SUN, type Look } from "./room.glsl";
import { SALT_GARDEN, SALT_HALL, SALT_REST, SALT_ROOM, SALT_SHELLS } from "./salt.glsl";
import { SEA_CAVE, SEA_STAIR } from "./sea.glsl";
import { WHALE_HALL } from "./whale.glsl";

export { PLAIN };

export const LOOKS: Partial<Record<RoomName, Look>> = {
  dunes: DUNES, "salt-hall": SALT_HALL, "salt-garden": SALT_GARDEN, "salt-pan": SALT_ROOM, "salt-rest": SALT_REST, "salt-shells": SALT_SHELLS,
  "coast-hall": COAST_HALL, "coast-rest": COAST_REST, "coast-boats": COAST_BOATS, "coast-hidden": COAST_HIDDEN,
  "canyon-hall": CANYON, "canyon-rest": { ...CELL, view: showView }, "canyon-dye": CELL, "canyon-wool": CELL, "canyon-tide": TIDE,
  "iron-hall": IRON, "iron-rest": IRON_ROOM, "iron-forms": IRON_ROOM, "iron-forge": IRON_ROOM, "iron-anchor": IRON_ROOM,
  "sea-stair": SEA_STAIR, "sea-cave": SEA_CAVE, ...(PROOF && { "whale-hall": WHALE_HALL }),
  "left-hall": LEFT_HALL, "left-hearth": LEFT_ROOM, "left-rest": LEFT_ROOM, "left-hidden": LEFT_PAINTED,
  loft: { ...PLAIN, uniforms: () => ({ uVeils: { value: SAILS.map((s) => new Vector4(...s)) } }) },
  hidden: { ...PLAIN, uniforms: () => ({ uPool: { value: new Vector4(HIDDEN.x, HIDDEN.z, HIDDEN.r, 1) } }) },
};
