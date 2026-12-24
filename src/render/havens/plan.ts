// Which haven gets which plan. Its number seeds the dice, so it looks the same on every flight.
import type { Kit } from "./kit";
import type { Site } from "./site";
import { cold } from "./cold";
import { left } from "./left";
import { warm } from "./warm";

export function* plan(k: Kit, s: Site): Generator<void> {
  if (s.haven.temper === "cold") yield* cold(k, s);
  else if (s.haven.temper === "left") yield* left(k, s);
  else yield* warm(k, s);
}
