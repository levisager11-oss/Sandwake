// Small signs, drawn as one would scratch them into metal: 32 by 32, one line width.
import type { GainId } from "../run/journey";
import type { Lack } from "../world/havens";
import type { Land } from "../world/lands";

/** Things friends carry together on ropes. */
type Huge = "bell" | "mast" | "figure";
const SIGNS: Record<Lack | GainId | "repair" | Huge, string> = {
  bell: "M4 3l12 7M28 3l-12 7M13 12h6M10 25c3-2 2-12 6-13 4 1 3 11 6 13zM8 25h16M16 25v3", mast: "M4 3l12 8M28 3l-12 8M16 11v18M9 16h14M11 23h10M9 16l2 7M23 16l-2 7", figure: "M4 2l12 8M28 2l-12 8M12 13c1-3 6-3 7 0M12 13l-4 1 4 2M19 13c1 5 6 7 8 6-2 5-6 6-9 6M12 16c-1 5 1 8 3 9M11 28h12",
  letters: "M4 9h24v15H4zM4 9l12 9 12-9", seeds: "M16 28C7 22 8 11 16 4c8 7 9 18 0 24zM16 28V12M16 19l-4-3M16 16l4-3",
  water: "M16 4c6 8 9 11 9 16a9 9 0 0 1-18 0c0-5 3-8 9-16zM11 21a5 5 0 0 0 4 5", ore: "M5 21l5-10 9-3 8 8-2 9-12 3zM10 11l6 7 11-2M16 18l-3 10",
  glass: "M10 4h12l-1 8a5 5 0 0 1-10 0zM16 17v8M10 28h12M12 9h8", medicine: "M13 4h6M14 4v8L7 24a3 3 0 0 0 3 4h12a3 3 0 0 0 3-4l-7-12V4M16 17v7M12.5 20.5h7",
  cloth: "M5 8c4-4 7 3 11 0s7-4 11 0v16c-4-4-7 3-11 0s-7-4-11 0zM5 14c4-4 7 3 11 0s7-4 11 0", oil: "M5 13h14v13H5zM8 13V9h8v4M19 16l9-7M26 15c2 3 2 5 0 5s-2-2 0-5z",
  lungs: "M4 10h24M4 22h24M6 10l3 3-3 3 3 3-3 3M26 10l-3 3 3 3-3 3 3 3M16 22v6", rudder: "M16 5v8M16 13L5 27M16 13l-6 15M16 13v16M16 13l6 15M16 13l11 14M5 27c7 3 15 3 22 0",
  span: "M2 14c6-6 11-3 14 2 3-5 8-8 14-2M5 13l2 7M10 12l1 7M22 12l-1 7M27 13l-2 7M16 16v8", legs: "M11 4v8l-4 6 5 4M21 4v8l4 6-5 4M4 28l8-6 2 6M28 28l-8-6-2 6",
  skin: "M7 6h18v20H7zM11 10h10v12H11zM11 8.5v3M16 8.5v3M21 8.5v3M11 20.5v3M16 20.5v3M21 20.5v3", edge: "M3 22c4 0 5-12 11-12 5 0 5 7 1 7-3 0-3-4 0-4M15 25c5 0 5-8 10-8 4 0 4 5 1 5",
  charm: "M16 3v6M16 9l8 9-8 11-8-11zM16 14a4 4 0 1 0 .1 0zM16 17.5v1", repair: "M6 26l11-11M14 9a6 6 0 0 1 8-5l-4 4 1 4 4 1 4-4a6 6 0 0 1-8 8M6 26a2 2 0 0 0 3 2l10-10",
};
export const sign = (name: Lack | GainId | "repair" | Huge): string => `<svg class="sign" viewBox="0 0 32 32" aria-hidden="true"><path d="${SIGNS[name]}"/></svg>`;
/** The other lands: a hill and its mirror image, a volcano, a gorge, a cliff over the waves. Only what is drawn inside, to be put where one likes. */
export const LAND_SIGNS: Record<Land, string> = {
  salt: "M9 14l7-9 7 9M2 14h28M9 19l7 8 7-8M5 19h2M25 19h2", black: "M2 27L12 11h8l10 16zM12 11c2 3 6 3 8 0M16 7c-2-2 2-3 0-5",
  canyon: "M2 6h9v8H8v7h4v6h8v-6h4v-7h-3V6h9", coast: "M2 8h10l3 13M18 21c2-3 4 0 6 0s4-3 6 0M2 27c3-3 5 0 8 0s5-3 8 0 5-3 8 0",
};
