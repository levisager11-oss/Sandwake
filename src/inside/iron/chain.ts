// The great chain that hangs under the roof of the casting hall: links as long as a man's leg, from a girder over the river through the dark to a hole in the far wall, over the bellows. Nobody works with it. It holds what lies behind that wall.
import type { Surface } from "../form";
import { BAR, kit, links } from "./kit";

/** Its way: from place to place, and how far it sags between them (m). */
export const WAY = [[[4.3, 11.35, 6.0], [-0.7, 12.55, -4.0], 1.7], [[-0.7, 12.55, -4.0], [-4.65, 8.9, -18.4], 1.25]] as const;
/** How long a link is outside, how thick (half); and so many of them there are. */
export const LINK = { long: 1.0, r: 0.078, many: 36 } as const;
/** One link round the origin, along x. */
export const greatLink = (): Surface[] => { const k = kit(), h = LINK.long / 2; k.bars("great link", { ...BAR, tint: [0.17, 0.135, 0.115], rough: 1.2 }, links([[-h, 0, 0], [h, 0, 0]], LINK.long, LINK.r, 0.27, 10).slice(0, 1), 5); return k.surfaces; };
