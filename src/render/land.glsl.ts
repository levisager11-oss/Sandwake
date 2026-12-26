// The look of the lands beyond the dunes: a shader of its own for each, so that nobody pays for a land that is not there.
// Where a land begins it is drawn once more over the last dunes and lets them through: how much of it covers a place, it says itself.
import { BLACK_FRAGMENT } from "./black.glsl";
import { CANYON_FRAGMENT } from "./canyon.glsl";
import { COAST_FRAGMENT } from "./coast.glsl";
import { SALT_FRAGMENT } from "./salt.glsl";
import type { Land } from "../world/lands";

const LOOKS: Readonly<Record<Land, string>> = { salt: SALT_FRAGMENT, black: BLACK_FRAGMENT, canyon: CANYON_FRAGMENT, coast: COAST_FRAGMENT };
export const landFragment = (land: Land): string => LOOKS[land];
