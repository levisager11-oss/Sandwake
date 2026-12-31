# Goods for the ship: plan

**Goal:** a mission "ship" on hard and crazy ways: land on the trader's deck, hand the goods over, be paid there, fly on.

**Spec:** `docs/superpowers/specs/2026-12-31-goods-for-the-ship-design.md`

**Architecture:** a new ask at the END of `ASKS` in `src/run/tasks.ts` (its number goes over the net). The ship's line for such a leg comes from `crossing` in `src/run/passage.ts`; whether there is one is found before the cards are shown, in small steps, the way stranded people are looked for in `prepare` of `src/course.ts`. `src/trader.ts` hands over and pays.

## Constraints
- 60 pictures a second: nothing that takes longer than about 2 ms in one step, no garbage in every picture.
- All follows from the journey's dice, the leg and the places: friends come to the same without a word more, unless a word is needed (then in `src/net`, with tests). `TALK` stays 6: 1.4 is not out.
- The daily run before `WAYS_FROM` and journeys of 1.3 saved half-way stay to the letter as they are (tests/ways-before.*).
- Texts in English and German, short; plates readable in every size (`tools/plates/measure.mjs`).
- Comments and names in the way of the code around them.

## Tasks
1. **Rules** (`tasks.ts`, `journey.ts`, `passage.ts`, `dares.ts`, tests beside `tests/trader.test.ts` and the tests of the ways): the ask "ship"; `fits` asks whether a line was found; pay on deck and at the haven; the share of the way where it crosses by danger. Tests: comes only on dangerous ways, never twice running, never where no line is; same for all friends; what is paid and that it is paid once; old journeys unchanged; how often it comes over 400 journeys (between a tenth and a quarter of dangerous ways).
2. **Looking ahead** (`course.ts`): the line is found while one still flies to the haven, never holds a picture up, and a card is never shown that cannot be kept.
3. **The ship keeps its word** (`trader.ts`): on such a leg this ship comes, on time, also after a page was closed and the journey goes on; trading stays possible after it.
4. **Handing over** (`trader.ts`, `src/ui`): at the table, one key; paid with the usual sign and sound; the goods are off the wings; the chain of the journey as ever at the haven.
5. **Being led there** (`app.ts`, chart, line, mark): to where the ship will be when one gets there, then with it, then to the haven. Whoever is past it is led on to the haven by themselves after a while.
6. **What one sees and reads:** sign, card, freight sign, first hint, texts en/de.
7. **With friends** and on the second seat: everybody their own, late comers and lost ones as for other missions.
8. **Whole:** simulated flights (`tests/`, as for the other missions): how often it can be done on hard and crazy ways with each aircraft, and how long one has on deck; then the real game, by hand of a script, with pictures. A section in `docs/decisions.md`.

## Where it is likely to break
- The storm reaches the ship before the pilot does, on crazy ways with slow aircraft (Kestrel, Fulmar).
- The ship is over high rock or beside a haven, and nobody can land.
- The page is closed on deck, before or after the goods are handed over: paid twice, or never.
- One crashes on the deck with the goods still on board; one is swallowed by the whale on the way.
- One lands, trades the goods away as if they were plain cargo.
