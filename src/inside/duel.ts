// The game with stones between two friends, each at their own screen. What goes to and fro is always the whole of it: which game it is, and every move from its beginning (`Told` in net/within.ts). Everybody works out the board for themselves, from the same moves by the same rules, so all have the same one, and there is nothing to be won by a slow line:
// a move counts once, in its turn, if one may make it, and neither side can take one back or make one for the other. Whoever gets up has given up; nobody says anything about it. No picture and no net in here.
import { choices, type Who } from "./stones";
import { after, type Play } from "./play";
import type { Told } from "../net/within";

export type Side = 0 | 1;
/** "alone": one sits where guests sit, and plays against whoever lives there; "two": against a friend; "waits": one sits across, and nobody else is there (any more); "watches": two friends play, and one stands by; "none": nothing of all this. */
export type Mode = "none" | "alone" | "two" | "waits" | "watches";
/** A friend who sits at the board, and what their game says of it. */
export interface Seated { id: string; told: Told }
export interface Duel {
  readonly mode: Mode;
  /** What one says of it oneself, while one sits there. */
  readonly told: Told | null;
  /** One looks on at a game that is far on already, or has not seen all of it: the board has to be laid out anew, as it is after these moves. Then `caught` up. */
  readonly behind: { begins: Who; record: string } | null; caught(): void;
  /** Once a picture, before the stones move on. `side`: where one sits, null: nowhere; `said`: what friends say who sit on either side. */
  step(play: Play, side: Side | null, said: readonly [Seated | null, Seated | null]): void;
  /** Another game, once this one is over. */
  again(play: Play): void;
}
/** So many moves one may be behind before the board is laid out anew: a hand that sows takes its time. */
const LATE = 3;
/** Which side begins: the one, then the other. */
const begins = (nth: number): Side => (nth % 2) as Side;

export function createDuel(): Duel {
  let whom = "", mode: Mode = "none", side: Side | null = null, nth = 0, moves = "", behind: Duel["behind"] = null, how: "them" | "friend" | "watched" = "them";
  /** Who begins, as one sees it from one's own side (0: oneself); who only looks on stands where guests sit. */
  const first = (): Who => (begins(nth) === (side ?? 0) ? 0 : 1);
  function anew(play: Play, n: number): void { nth = n; moves = ""; behind = null; how = mode === "watches" ? "watched" : "friend"; play.against({ told: true, begins: first(), ...(how === "watched" ? { watched: true } : {}) }); }
  /** Whether whoever sits on that side may add this to the game. */
  const may = (k: string, who: Side): boolean => { const g = after(moves, begins(nth)); return !g.over && g.turn === who && choices(g).includes(Number(k)); };
  const it: Duel = {
    get mode() { return mode; }, get told(): Told | null { return side === null ? null : [side, nth, moves]; }, get behind() { return behind; }, caught() { behind = null; },
    step(play, now, said) {
      const sits = now === null ? null : said[1 - now], other = sits?.told ?? null, to: Mode = now === null ? said[0] && said[1] ? "watches" : "none" : other ? "two" : now === 0 ? "alone" : "waits", was = mode, moved = now !== side;
      if (moved && now !== null) { nth++; moves = ""; } side = now; mode = to;
      if (to === "two") {
        // (Somebody else has taken the place of whoever sat there: that is another game.)
        if (was !== "two" || moved) anew(play, Math.max(nth, other![1])); else if (sits!.id !== whom) anew(play, Math.max(nth + 1, other![1])); else if (other![1] > nth) anew(play, other![1]); whom = sits!.id;
        if (other![1] === nth) {
          const t = other![2]; if (t.startsWith(moves)) { for (const k of t.slice(moves.length)) if (may(k, (1 - now!) as Side)) moves += k; else break; }
          // (Two who do not agree on what has been: that can only be a mistake, and then they begin again.)
          else if (!moves.startsWith(t)) { anew(play, nth + 1); return; }
        }
        // One's own move: it stands from the moment one lets go of the hollow.
        const { record } = play; if (record.length === moves.length + 1 && record.startsWith(moves)) moves = record; else if (record.length < moves.length) play.tell(Number(moves[record.length])); return;
      }
      if (to === "watches") {
        const [a, b] = [said[0]!.told, said[1]!.told], n = Math.max(a[1], b[1]), best = (a[1] === n ? a[2] : "").length > (b[1] === n ? b[2] : "").length ? a[2] : b[1] === n ? b[2] : a[2];
        if (was !== "watches" || n !== nth) { nth = n; moves = ""; behind = null; if (best.length > 1) how = "watched"; else anew(play, n); }
        if (best.startsWith(moves)) moves = best; if (!behind && moves.length > play.record.length + LATE) behind = { begins: first(), record: moves }; else if (!behind && play.record.length < moves.length) play.tell(Number(moves[play.record.length])); return;
      }
      // Nobody is there who plays against one (any more): whoever lives there sits down again.
      if (to === "alone" && (how !== "them" || was === "two")) { if (was === "two") nth++; moves = ""; how = "them"; play.against({ told: false, begins: 0 }); }
      if (to === "waits" && was !== "waits") { if (was === "two") nth++; moves = ""; how = "friend"; play.against({ told: true, begins: 1 }); }
    },
    again(play) { if (mode === "two") anew(play, nth + 1); else play.again(); },
  };
  return it;
}
