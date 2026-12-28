// All rooms one can walk into.
import { duneHall } from "./dunes/hall";
import { hearthRoom } from "./dunes/hearth";
import { hiddenRoom } from "./dunes/hidden";
import { loftRoom } from "./dunes/loft";
import { restRoom } from "./dunes/rest";
import { saltGarden } from "./salt/garden";
import { saltHall } from "./salt/hall";
import { saltPan } from "./salt/pan";
import { saltRest } from "./salt/rest";
import { saltShells } from "./salt/shells";
import type { Room } from "./form";

export type RoomName = "dunes" | "hearth" | "loft" | "rest" | "hidden" | "salt-hall" | "salt-garden" | "salt-pan" | "salt-rest" | "salt-shells";
export const ROOMS: Record<RoomName, () => Room> = { dunes: duneHall, hearth: hearthRoom, loft: loftRoom, rest: restRoom, hidden: hiddenRoom, "salt-hall": saltHall, "salt-garden": saltGarden, "salt-pan": saltPan, "salt-rest": saltRest, "salt-shells": saltShells };
