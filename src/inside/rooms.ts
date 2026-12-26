// All rooms one can walk into.
import { duneHall } from "./dunes";
import type { Room } from "./form";

export type RoomName = "dunes";
export const ROOMS: Record<RoomName, () => Room> = { dunes: duneHall };
