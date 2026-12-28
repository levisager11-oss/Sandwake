// All rooms one can walk into.
import { dyeRoom } from "./canyon/dye";
import { canyonHall } from "./canyon/hall";
import { restRoom as canyonRest } from "./canyon/rest";
import { tideCave } from "./canyon/tide";
import { woolRoom } from "./canyon/wool";
import { boatsRoom } from "./coast/boats";
import { coastHall } from "./coast/hall";
import { hiddenRoom as coastHidden } from "./coast/hidden";
import { restRoom as coastRest } from "./coast/rest";
import { duneHall } from "./dunes/hall";
import { hearthRoom } from "./dunes/hearth";
import { hiddenRoom } from "./dunes/hidden";
import { loftRoom } from "./dunes/loft";
import { restRoom } from "./dunes/rest";
import { anchorRoom } from "./iron/anchor";
import { forgeRoom } from "./iron/forge";
import { formsRoom } from "./iron/forms";
import { ironHall } from "./iron/hall";
import { ironRest } from "./iron/rest";
import { leftHall } from "./left/hall";
import { leftHearth } from "./left/hearth";
import { leftHidden } from "./left/hidden";
import { leftRest } from "./left/rest";
import { saltGarden } from "./salt/garden";
import { saltHall } from "./salt/hall";
import { saltPan } from "./salt/pan";
import { saltRest } from "./salt/rest";
import { saltShells } from "./salt/shells";
import { seaCave } from "./sea/cave";
import { stairShaft } from "./sea/stair";
import type { Room } from "./form";

/** Every room there is, by its name: those of the dunes have none of another land before theirs. */
export const ROOMS = {
  dunes: duneHall, hearth: hearthRoom, loft: loftRoom, rest: restRoom, hidden: hiddenRoom,
  "salt-hall": saltHall, "salt-garden": saltGarden, "salt-pan": saltPan, "salt-rest": saltRest, "salt-shells": saltShells,
  "coast-hall": coastHall, "coast-rest": coastRest, "coast-boats": boatsRoom, "coast-hidden": coastHidden,
  "canyon-hall": canyonHall, "canyon-rest": canyonRest, "canyon-dye": dyeRoom, "canyon-wool": woolRoom, "canyon-tide": tideCave,
  "iron-hall": ironHall, "iron-rest": ironRest, "iron-forms": formsRoom, "iron-forge": forgeRoom, "iron-anchor": anchorRoom,
  "left-hall": leftHall, "left-hearth": leftHearth, "left-rest": leftRest, "left-hidden": leftHidden,
  "sea-stair": stairShaft, "sea-cave": seaCave,
} satisfies Record<string, () => Room>;
export type RoomName = keyof typeof ROOMS;
