// What of an aircraft does not move by itself: its forms, in full, plain and for the shadow, and its paint.
import { CELLS } from "./cells";
import { buildSores } from "./harm";
import { buildRings } from "./hitch";
import { petAt, sideOf } from "./joints";
import type { Kit } from "./kit";
import type { Painted } from "./paint";
import { buildPet } from "./pet";
import { buildPillion } from "./pillion";
import type { SailId } from "./sails";
import { createSkin, type Skin } from "./skin";
import { AFAR, CAST, FULL, Solid } from "./solid";
import { buildLeg, buildTail } from "./tail";

/** Sharpness of surfaces seen at a slant. */
export const SMOOTH = 8;
const KINDS = ["none", "light", "heavy", "fragile", "urgent"] as const;

type Form = ReturnType<Solid["geometry"]>;
/** What does not move by itself: the forms and the paint. `first` is the skin that was needed for the paint. */
export interface Stock { body: Form; small: Form | null; metal: Painted; linen: Painted; /** The sail it is painted with. */ sail: SailId | null; first: Skin | null; users: number }
/** Of those that share it, while one of them is there. */
export const alive = new Map<Kit, Stock>();

export function discard({ body, small, metal, linen }: Stock): void {
  body.dispose(); small?.dispose();
  for (const set of [metal, linen]) { set.map.dispose(); set.form.dispose(); }
}

export function* makeStock(kit: Kit, fine: boolean, sail: SailId | null): Generator<void, Stock> {
  const { wing: bones, tail: fanPlan } = kit.skin, side = (left: number): number => sideOf(left, bones.ribs.length), forms: Solid[] = [];
  // In full, as it looks from where one flies, and for the shadow.
  for (const detail of kit.common ? [AFAR, CAST] : [FULL, AFAR, CAST]) {
    const solid = new Solid(detail, kit.seen, kit.spare?.[detail]);
    forms.push(solid);
    solid.opens = detail !== CAST;
    yield* kit.build(solid, CELLS, side);
    buildTail(solid, fanPlan, CELLS);
    for (let left = 0; left < 2; left++) buildLeg(solid, kit.legs, side(left), left === 1, CELLS);
    yield;
    for (const kind of KINDS) solid.variant(kind, () => kit.cargo(solid, CELLS, kind));
    if (kit.sores && detail !== CAST) buildSores(solid, kit.sores, bones, CELLS);
    if (kit.hitches && detail !== CAST) buildRings(solid, kit.hitches, CELLS);
    yield;
    if (kit.pillion) yield* buildPillion(solid, kit.pillion, CELLS);
    if (kit.pet) buildPet(solid, CELLS, petAt(bones.ribs.length, kit.ropes.length));
    yield;
  }
  const cast = forms.pop()!, body = forms[0].castBy(cast).geometry();
  yield;
  const small = forms[1]?.castBy(cast).geometry() ?? null;
  yield;
  const first = createSkin(kit.skin);
  yield;
  const share = fine ? 1 : 0.5, metal = yield* kit.paintHard(share, SMOOTH), linen = yield* kit.paintSoft(first.plan, share, SMOOTH, sail);
  return { body, small, metal, linen, sail, first, users: 0 };
}
