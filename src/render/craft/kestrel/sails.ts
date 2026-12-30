// The Kestrel has no sail of its own so far: only those that fit everybody. The line of light of the last sea runs over the cloth and on from feather to feather.
import type { Sail } from "../dyes";
import { forEverybody } from "../shared";
import type { SailOf } from "../sails";
import { FAN, PANELS } from "./plan";

export const SAILS: Record<string, Sail | undefined> & Record<SailOf<"kestrel">, Sail> = { ...forEverybody({ fan: FAN, at: [0.46, 0.44], wide: 0.075, thread: 0.7, thin: 0.95, feathers: { panels: PANELS, from: FAN.vanes, at: 0.36 } }) };
