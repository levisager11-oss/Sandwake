// All rooms one can walk into.
import { duneHall } from "./dunes/hall";
import { hearthRoom } from "./dunes/hearth";
import { hiddenRoom } from "./dunes/hidden";
import { loftRoom } from "./dunes/loft";
import { restRoom } from "./dunes/rest";
import { dyeRoom } from "./canyon/dye";
import { canyonHall } from "./canyon/hall";
import { restRoom as canyonRest } from "./canyon/rest";
import { tideCave } from "./canyon/tide";
import { woolRoom } from "./canyon/wool";
import type { Room } from "./form";

export type RoomName = "dunes" | "hearth" | "loft" | "rest" | "hidden" | "canyon-hall" | "canyon-rest" | "canyon-dye" | "canyon-wool" | "canyon-tide";
export const ROOMS: Record<RoomName, () => Room> = { dunes: duneHall, hearth: hearthRoom, loft: loftRoom, rest: restRoom, hidden: hiddenRoom, "canyon-hall": canyonHall, "canyon-rest": canyonRest, "canyon-dye": dyeRoom, "canyon-wool": woolRoom, "canyon-tide": tideCave };
