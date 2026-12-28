// What is special about each room for whoever draws it.
import { Vector4 } from "three";
import { HIDDEN } from "../../inside/dunes/hidden";
import { SAILS } from "../../inside/dunes/loft";
import type { RoomName } from "../../inside/rooms";
import { CELL, HALL as CANYON, TIDE } from "./canyon.glsl";
import { DUNES } from "./dunes.glsl";
import { PLAIN_SUN, type Look } from "./room.glsl";

/** A room behind a door, with a few round holes at most. */
export const PLAIN: Look = { sun: PLAIN_SUN, panes: "skin == 10 || skin == 11", ends: "smoothstep(13.97, 14.03, vW.z)", dust: 0.011 };
export const LOOKS: Partial<Record<RoomName, Look>> = {
  dunes: DUNES,
  "canyon-hall": CANYON, "canyon-rest": CELL, "canyon-dye": CELL, "canyon-wool": CELL, "canyon-tide": TIDE,
  loft: { ...PLAIN, uniforms: () => ({ uVeils: { value: SAILS.map((s) => new Vector4(...s)) } }) },
  hidden: { ...PLAIN, uniforms: () => ({ uPool: { value: new Vector4(HIDDEN.x, HIDDEN.z, HIDDEN.r, 1) } }) },
};
