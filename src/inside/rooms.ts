// All rooms one can walk into.
import { coastHall } from "./coast/hall";
import { duneHall } from "./dunes/hall";
import { hearthRoom } from "./dunes/hearth";
import { hiddenRoom } from "./dunes/hidden";
import { loftRoom } from "./dunes/loft";
import { restRoom } from "./dunes/rest";
import type { Room } from "./form";

export type RoomName = "dunes" | "hearth" | "loft" | "rest" | "hidden" | "coast-hall";
export const ROOMS: Record<RoomName, () => Room> = { dunes: duneHall, hearth: hearthRoom, loft: loftRoom, rest: restRoom, hidden: hiddenRoom, "coast-hall": coastHall };
