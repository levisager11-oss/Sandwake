// Which haven gets which plan. Its number seeds the dice, so it looks the same on every flight.
import type { Kit } from "./kit";
import type { Site } from "./site";
import { cold } from "./cold";
import { hanging } from "./hanging";
import { forge } from "./forge";
import { left } from "./left";
import { lighthouse } from "./lighthouse";
import { stilts } from "./stilts";
import { warm } from "./warm";

export function* plan(k: Kit, s: Site): Generator<void> {
  if (s.stilts) yield* stilts(k, s, s.stilts);
  else if (s.light) yield* lighthouse(k, s, s.light);
  else if (s.forge) yield* forge(k, s, s.forge);
  else if (s.hanging) yield* hanging(k, s, s.hanging);
  else if (s.haven.temper === "cold") yield* cold(k, s);
  else if (s.haven.temper === "left") yield* left(k, s);
  else yield* warm(k, s);
}
