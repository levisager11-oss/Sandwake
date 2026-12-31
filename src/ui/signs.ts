// Small signs, drawn as one would scratch them into metal: 32 by 32, one line width.
import type { GainId, StrongId, Task } from "../run/journey";
import type { WareId } from "../run/trade";
import type { Lack } from "../world/havens";
import type { Land } from "../world/lands";

/** Things friends carry together on ropes. */
type Huge = "bell" | "mast" | "figure";
/** What a mission can be about besides what havens lack. On one rope it is one's own. */
type Asked = "ice" | "animal" | "rescue" | "bellAlone" | "mastAlone" | "ship";
const SIGNS: Record<Lack | GainId | StrongId | WareId | "repair" | Huge | Asked, string> = {
  rope: "M16 7c7 0 11 3 11 7s-4 7-11 7S5 18 5 14s4-7 11-7zM16 11.500c3.500 0 5.500 1 5.500 2.500S19.500 16.500 16 16.500 10.500 15.500 10.500 14s2-2.500 5.500-2.500zM5 14v4c0 4 4 7 11 7 5 0 9-1.500 10.500-4M27 14c.5 6 1 9 4 12", lamp: "M12 10h8l3 12a7 4 0 0 1-14 0zM13 10c0-4 6-4 6 0M16 2.500v4.500M16 14c2.500 3 2.500 6 0 6.500-2.500-.5-2.500-3.500 0-6.500zM10 28.500h12", chart: "M4 7l8-3 8 3 8-3v21l-8 3-8-3-8 3zM12 4v21M20 7v21M6.500 14c2-2 3.500-1 5.500 1s4 2 6 0M22 17l4 4M26 17l-4 4",
  ice: "M7 12l9-5 9 5v10l-9 5-9-5zM7 12l9 5 9-5M16 17v10M11 21v3M21 28v2M12 29v1.5", animal: "M9 13C5 9 6 4 8 3c3 2 4 5 4 8M23 13c4-4 3-9 1-10-3 2-4 5-4 8M9 13c-1 5 2 8 3 12 1 3 7 3 8 0 1-4 4-7 3-12-4-3-10-3-14 0zM12.5 17v1.4M19.500 17v1.400M14.500 24.500h3",
  rescue: "M16 9.500a3 3 0 1 0-.1 0zM16 9.500v10M16 12.500l6.500-7M16 12.500l-5 6M16 19.500l-3.500 8.500M16 19.500l3.500 8.500M25 3.500c1.500.8 2.500 2 3 3.500M22.500 1.500M9 28.500h14", bellAlone: "M16 2v8M13 12h6M10 25c3-2 2-12 6-13 4 1 3 11 6 13zM8 25h16M16 25v3", mastAlone: "M16 2v27M9 14h14M11 22h10M9 14l2 8M23 14l-2 8",
  ship: "M6 21h20l-3.500 5.500h-13zM10 21C9 13 6.500 9 1.500 6 1 12 3 17 7.500 21M22 21c1-8 3.500-12 8.500-15 .5 6-1.500 11-6 15M16 21V8.500M16 8.500l5 2.500-5 2.500",
  heart: "M16 27C6 20 4 14 7 9c3-4 8-2 9 2 1-4 6-6 9-2 3 5 1 11-9 18zM9 16h4l2-4 3 8 2-4h4", feet: "M16 27c-6 0-7-4-4-7 2-3 6-3 8 0 3 3 2 7-4 7zM8 17a2 3 0 1 0-.1 0zM13.500 11a2 3 0 1 0-.1 0zM18.600 11a2 3 0 1 0-.1 0zM24 17a2 3 0 1 0-.1 0z",
  skin2: "M7 6h18v20H7zM3 13c5 0 6-4 11-4 5 0 5 5 1 5M3 20c6 0 8-3 14-3 6 0 6 6 1 6", quiet: "M4 20c6-10 14-13 24-14-2 9-9 15-19 16zM4 27l10-12M15 15l1 6M20 11l1 7",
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
/** The sign of what a way asks for: that of its cargo, if there is nothing else. */
export const signOf = (t: Task, what: Lack): Parameters<typeof sign>[0] => t.type === "clock" ? t.what : t.type === "rope" ? `${t.what}Alone` : t.type === "carry" ? what : t.type;
/** How much a way dares: one, two or three scratches of a claw. And a small moon, if one sets out at nightfall. */
export const claws = (many: number, says: string): string => `<svg class="claws" viewBox="0 0 ${7 + 7 * many} 20" role="img" aria-label="${says}"><path d="${Array.from({ length: many }, (_, i) => `M${8 + 7 * i} 2c.8 6-1.600 11-5.500 16 2.200-5 3.700-10 3.700-15.500z`).join("")}"/></svg>`;
export const MOON = `<svg class="moon" viewBox="0 0 20 20" aria-hidden="true"><path d="M13 3a7.500 7.500 0 1 0 4 11A6.500 6.500 0 0 1 13 3z"/></svg>`;
export const sign = (name: Lack | GainId | StrongId | WareId | "repair" | Huge | Asked): string => `<svg class="sign" viewBox="0 0 32 32" aria-hidden="true"><path d="${SIGNS[name]}"/></svg>`;
/** The animal's face, by how it is: it sleeps, its ears hang; it listens; it is afraid, its ears laid back and its eyes wide; and it is beside itself. */
export const FACES = [
  "M9 13C6 11 3 13 2 18c4 1.500 7-.5 7.500-3M23 13c3-2 6 0 7 5-4 1.500-7-.5-7.500-3M9 13c-1 5 2 8 3 12 1 3 7 3 8 0 1-4 4-7 3-12-4-3-10-3-14 0zM10.800 18c.8 1 2.300 1 3.100 0M18.100 18c.8 1 2.300 1 3.100 0M14.500 24.500h3",
  "M9 13C5 9 6 4 8 3c3 2 4 5 4 8M23 13c4-4 3-9 1-10-3 2-4 5-4 8M9 13c-1 5 2 8 3 12 1 3 7 3 8 0 1-4 4-7 3-12-4-3-10-3-14 0zM12.500 17v1.400M19.500 17v1.400M14.500 24.500h3",
  "M9.500 13C7 8.500 3 7 1 7.500c.8 4 4 6.500 8 7.500M22.500 13c2.500-4.500 6.500-6 8.500-5.500-.8 4-4 6.500-8 7.500M9 13c-1 5 2 8 3 12 1 3 7 3 8 0 1-4 4-7 3-12-4-3-10-3-14 0zM12.500 19.200a1.700 1.700 0 1 0-.1 0zM19.500 19.200a1.700 1.700 0 1 0-.1 0zM14 25c1-1 3-1 4 0",
  "M9.500 13.500C7 11 3 11 1 13c1.500 3 4.500 4 8 3M22.500 13.500c2.500-2.500 6.500-2.500 8.500-.5-1.500 3-4.500 4-8 3M9 13c-1 5 2 8 3 12 1 3 7 3 8 0 1-4 4-7 3-12-4-3-10-3-14 0zM12.300 20a2.300 2.300 0 1 0-.1 0zM19.700 20a2.300 2.300 0 1 0-.1 0zM16 24.200a2 1.600 0 1 0 .1 0zM16 2v4.500M9 2.500l2 4M23 2.500l-2 4",
] as const;
/** The other lands: a hill and its mirror image, a volcano, a gorge, a cliff over the waves. Only what is drawn inside, to be put where one likes. */
export const LAND_SIGNS: Record<Land, string> = {
  salt: "M9 14l7-9 7 9M2 14h28M9 19l7 8 7-8M5 19h2M25 19h2", black: "M2 27L12 11h8l10 16zM12 11c2 3 6 3 8 0M16 7c-2-2 2-3 0-5",
  canyon: "M2 6h9v8H8v7h4v6h8v-6h4v-7h-3V6h9", coast: "M2 8h10l3 13M18 21c2-3 4 0 6 0s4-3 6 0M2 27c3-3 5 0 8 0s5-3 8 0 5-3 8 0",
};
