import { describe, expect, it } from "vitest";
import { WIDTHS } from "../src/render/clouds";
import { SMALL, SOFT } from "../src/render/havens";
import { CLEARLY, FINELY, FINEST, PLAINLY } from "../src/render/bones";
import { FULLY } from "../src/render/places";
import * as rocks from "../src/render/rocks";
import * as scatter from "../src/render/scatter";
import { SMALL_WARES, WARES_SEEN } from "../src/render/trader";
import { SIZES } from "../src/render/trader/shade";
import { GRIDS } from "../src/render/smoke";
import { FINE, LEVELS, WIDE } from "../src/render/stage";
import { STREAKS } from "../src/render/storm/race";
import * as veil from "../src/render/storm/veil";
import { CLOUDS } from "../src/render/whale/billows";
import { ALONG, PLATES, ROUND } from "../src/render/whale/build";
import { SHELLS as BARNACLES } from "../src/render/whale/crusts";
import { FOLDS, ROUND_EYE } from "../src/render/whale/eye";
import { LIPS, THICK } from "../src/render/whale/mouth";
import { LUMPS } from "../src/render/whale/pours";
import { DESK, PHONE } from "../src/shoot";

const tables = { stage: LEVELS, "aircraft in the water, phone": FINE.touch, "aircraft in the water": FINE.desk, "rocks in the water, phone": WIDE.touch, "rocks in the water": WIDE.desk, sky: WIDTHS, "the trader's small wares": SMALL_WARES, "the trader's wares": WARES_SEEN, "the shadows on the trader's ship": SIZES, smoke: GRIDS, "how far stones": scatter.FAR, "how many stones": scatter.SHARE, trees: scatter.TREES, "rocks, near": rocks.FINE, "rocks, all": rocks.MOST, "wrecks, whole": rocks.WHOLE, "havens, small things": SMALL, "havens, soft light": SOFT, places: FULLY, "bones, finest": FINELY, "bones, clearly": CLEARLY, "bones, plainly": PLAINLY, "how many bones finest": FINEST, storm: veil.LEVELS, streaks: STREAKS, "the whale, along it": ALONG, "the whale, round it": ROUND, "its baleen": PLATES, "what has grown on it": BARNACLES, "the folds of its eye": FOLDS, "round its eye": ROUND_EYE, "along its lips": LIPS, "round its lips": THICK, "sand it throws up": LUMPS, "dust round it": CLOUDS, "photo, phone": PHONE, "photo, computer": DESK };

describe("the levels of quality", () => {
  for (const [name, table] of Object.entries(tables)) it("are all in the table of: " + name, () => {
    expect(table.length).toBe(5);
    for (const v of table) if (typeof v === "number") expect(v).toBeGreaterThan(0);
  });
  it("never show less on the fifth than on the fourth, and on a phone the same", () => {
    for (const t of [WIDTHS, GRIDS, scatter.FAR, scatter.SHARE, scatter.TREES, rocks.FINE, rocks.MOST, rocks.WHOLE, SMALL, SOFT, FULLY, STREAKS, ALONG, ROUND, PLATES, BARNACLES, FOLDS, ROUND_EYE, LIPS, THICK, LUMPS, CLOUDS, SMALL_WARES, WARES_SEEN, SIZES, DESK, FINE.desk, WIDE.desk]) expect(t[4]).toBeGreaterThanOrEqual(t[3]);
    expect(FINE.touch[4]).toBe(FINE.touch[3]); expect(WIDE.touch[4]).toBe(WIDE.touch[3]); expect(PHONE[4]).toBe(PHONE[3]);
    // (A picture of a 4K screen, point for point.)
    expect(LEVELS[4].pixels).toBeGreaterThanOrEqual(3840 * 2160);
    // (The sand is shaded with the data of the next finer ring, which reaches no farther.)
    for (const l of LEVELS) expect(l.side).toBeLessThanOrEqual(120);
  });
});
