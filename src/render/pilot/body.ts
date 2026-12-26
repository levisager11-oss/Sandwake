// All of the pilot, laid in three forms, and what each of them costs.
import type { BufferGeometry } from "three";
import { layBelt, layCoat } from "./coat";
import { Cut, FORMS } from "./cut";
import { EACH } from "./form";
import { layGear } from "./gear";
import { layHead } from "./head";
import { layHands, layLegs } from "./limbs";

export interface Body { geometry: BufferGeometry; forms: readonly { from: number; count: number }[]; triangles: readonly number[]; points: number }

/** In small steps. */
export function* makeBody(): Generator<void, Body> {
  const cut = new Cut();
  for (let form = 0; form < FORMS; form++) yield* cut.all(form, (c) => { layCoat(c, EACH); layBelt(c); layHead(c); layHands(c); layLegs(c); layGear(c); });
  return { geometry: cut.geometry(), forms: cut.forms, triangles: cut.forms.map((_, i) => cut.triangles(i)), points: cut.points };
}
