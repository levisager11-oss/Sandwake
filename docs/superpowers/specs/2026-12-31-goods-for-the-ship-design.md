# Goods for the ship: a mission of 1.4

Asked for by the owner on 2026-12-31 ("missions where you deliver goods to ships"), approved the same day as described here.

**Why.** The trader's flying ship and the missions are both new in 1.4, and nothing connects them: one lands on the ship only if it happens to pass, on every third or fourth leg. Landing on a flying deck is one of the best things in the game; a mission shall lead there on purpose.

**What one meets**
- At a haven the hard or the crazy way sometimes asks for this. One takes goods for the ship on board: water, lamp oil or cloth.
- The arrow, the mark and the line on the chart lead to the ship first. It crosses the way about halfway.
- One lands on the moving deck, walks to the trader's table and hands the goods over with the same key as everything else.
- One is paid there and then. The marks are one's own, even after a crash. From then on the arrow leads to the haven.
- On the crazy way the storm is close behind: there is only a short time on deck.
- Whoever misses the ship, or flies on without landing, sells the goods at the haven for much less.
- With friends everybody lands and hands over their own.

**Goals.** The landing on deck as the heart of a mission; few words on the screen; the same for all friends and from the journey's dice alone.

**Not goals.** Other kinds of ships. A mission in free flight, in the daily run before `WAYS_FROM`, or on the safe way. New models: crates and bales are there.

**It would be a failure if** the ship did not come on a way that promises it; if one had to search for it; if one could be paid twice; or if the storm always caught one on deck.

## Approaches

1. **A mission like the others** (chosen): a new kind in `src/run/tasks.ts`, and the ship comes on that leg because the mission says so. Everything that is drawn, told and shared is already there. It has to be known before the card is shown that there is room for the ship on this way.
2. The crew asks on deck for something from the next haven. Nothing new at the havens, but whoever never meets the ship never sees it, and the next ship is three legs away: too long to remember.
3. Ships that stand in the desert and wait. Easy to reach, but then it is a haven and not a ship.

## Calls made here (the builder's, not the owner's)

- **Pay:** as for glass by the kilometre, times 1.25 for the landing. All of it on deck, times how whole the goods are; 35 % at the haven instead. The danger's factor counts for both.
- **The chain and the lead over the storm count at the haven,** as for every leg: the deck pays only the goods.
- **Trading as well** stays possible on the same ship, after the goods are handed over.
- **On the crazy way** the ship crosses a little earlier (from three tenths of the way on), so that a quick pilot has about forty seconds on deck.
