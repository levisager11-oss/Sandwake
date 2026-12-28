// All rooms one can walk into.
import { duneHall } from "./dunes/hall";
import { hearthRoom } from "./dunes/hearth";
import { hiddenRoom } from "./dunes/hidden";
import { loftRoom } from "./dunes/loft";
import { restRoom } from "./dunes/rest";
import type { Room } from "./form";
import { anchorRoom } from "./iron/anchor";
import { forgeRoom } from "./iron/forge";
import { formsRoom } from "./iron/forms";
import { ironHall } from "./iron/hall";
import { ironRest } from "./iron/rest";

export type RoomName = "dunes" | "hearth" | "loft" | "rest" | "hidden" | "iron-hall" | "iron-rest" | "iron-forms" | "iron-forge" | "iron-anchor";
export const ROOMS: Record<RoomName, () => Room> = { dunes: duneHall, hearth: hearthRoom, loft: loftRoom, rest: restRoom, hidden: hiddenRoom, "iron-hall": ironHall, "iron-rest": ironRest, "iron-forms": formsRoom, "iron-forge": forgeRoom, "iron-anchor": anchorRoom };
