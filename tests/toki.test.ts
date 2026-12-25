import { describe, expect, it } from "vitest";
import { FEATS, type FeatId } from "../src/run/feats";
import { FEAT_TEXTS } from "../src/ui/feat-texts";
import pack from "../package.json";
import toki from "../toki.json";

describe("what Toki is told", () => {
  /** Feats the game has already and Toki hears of when what they are for goes live: the Fulmar comes with the coast. */
  const LATER: readonly FeatId[] = ["fulmar"];
  it("has every feat of the game, in the same words", () => {
    expect(toki.achievements).toEqual(FEATS.filter((id) => !LATER.includes(id)).map((id) => { const { icon, en, de } = FEAT_TEXTS[id]; return { id, name: en[0], name_de: de[0], description: en[1] + ".", description_de: de[1] + ".", icon }; }));
    for (const a of toki.achievements) for (const k of ["description", "description_de"] as const) expect(a[k].length).toBeLessThanOrEqual(120);
  });
  it("has the three lists the game sends points to, today's for one day", () => {
    expect(toki.boards.map((b) => b.id)).toEqual(["", "today", "havens"]); expect(toki.boards[1].day_list).toBe(true);
    for (const b of toki.boards) for (const k of ["name", "name_de"] as const) expect(b[k].length).toBeLessThanOrEqual(40);
  });
  it("says in both languages that a crash of the daily run is shown to others", () => { expect(toki.description).toMatch(/your aircraft are shown to other players/); expect(toki.description_de).toMatch(/sehen andere Spieler den Ort/); expect(toki.description + toki.description_de).not.toMatch(/Toki.name/i); expect(JSON.stringify(toki)).not.toContain("ß"); });
  it("is built as the released game: Toki runs \"build\"", () => { expect(pack.scripts.build).toContain("--mode release"); expect(toki.folder).toBe("dist"); });
  it("shows a cover and five pictures that are there", () => {
    const there = Object.keys(import.meta.glob("../public/toki/*.jpg")).map((f) => f.replace("../public/", ""));
    expect([toki.cover_image, ...toki.screenshots].sort()).toEqual(there.sort()); expect(there.length).toBe(6);
  });
});
