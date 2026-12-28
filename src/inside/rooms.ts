// All rooms one can walk into.
import { boatsRoom } from "./coast/boats";
import { coastHall } from "./coast/hall";
import { hiddenRoom as coastHidden } from "./coast/hidden";
import { restRoom as coastRest } from "./coast/rest";
import { duneHall } from "./dunes/hall";
import { hearthRoom } from "./dunes/hearth";
import { hiddenRoom } from "./dunes/hidden";
import { loftRoom } from "./dunes/loft";
import { restRoom } from "./dunes/rest";
import { leftHall } from "./left/hall";
import { leftHearth } from "./left/hearth";
import { leftHidden } from "./left/hidden";
import { leftRest } from "./left/rest";
import { saltGarden } from "./salt/garden";
import { saltHall } from "./salt/hall";
import { saltPan } from "./salt/pan";
import { saltRest } from "./salt/rest";
import { saltShells } from "./salt/shells";
import type { Room } from "./form";

export type RoomName = "dunes" | "hearth" | "loft" | "rest" | "hidden" | "salt-hall" | "salt-garden" | "salt-pan" | "salt-rest" | "salt-shells" | "coast-hall" | "coast-rest" | "coast-boats" | "coast-hidden" | "left-hall" | "left-hearth" | "left-rest" | "left-hidden";
export const ROOMS: Record<RoomName, () => Room> = { dunes: duneHall, hearth: hearthRoom, loft: loftRoom, rest: restRoom, hidden: hiddenRoom, "salt-hall": saltHall, "salt-garden": saltGarden, "salt-pan": saltPan, "salt-rest": saltRest, "salt-shells": saltShells, "coast-hall": coastHall, "coast-rest": coastRest, "coast-boats": boatsRoom, "coast-hidden": coastHidden, "left-hall": leftHall, "left-hearth": leftHearth, "left-rest": leftRest, "left-hidden": leftHidden };
