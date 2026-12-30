# Inside the havens, part 2: the haven in the dunes, complete

> **For agentic workers:** tasks B, C and D go to one helper each, in a worktree of their own; A and E are carried out in the main session. Steps use checkbox (`- [ ]`) syntax.

**Goal:** behind the gate lies a haven that people live in: five rooms, one of them hidden, people who do things for a reason, their voices, a wheel that works, a place to sit, a window to one's aircraft, and a game with stones. This one shows how good all the others have to be.

**Architecture:** a house is made of *parts*, each a room of its own (form, light, stone) in one common space, turned to the door it lies behind; only the parts one can see are drawn. Who is there and what they do is worked out without any picture (`src/inside/life.ts`); figures, board and sounds each show what they are told.

**Spec:** `docs/superpowers/specs/2026-12-26-inside-design.md`. **Before it:** `2026-12-26-inside-1-proof.md`, `docs/decisions.md` ("1.3, part 1").

## Global constraints

- 60 pictures a second on the iPhone 17 and the owner's laptop, no picture later than 50 ms while walking. Whatever is made, is made in small steps (generators, at most some 2 ms each) while one stands on the table or in the hall.
- No text but the few words on buttons, German and English. Nobody's face is ever seen. The sea is shown, never named.
- Pale, monumental, film-like. The hall as it is now (the owner: "it's good") sets the look.
- Every new shader is drawn with by the compiler of Chrome on Windows before anybody gets it; `atan(y, x)` only through `turnOf` (`src/render/sure.glsl.ts`); no function with many returns inside another call.
- ElevenLabs sparingly, and written down what was used. Never Higgsfield.

## The common space

Metres, y up, the gate of the hall at +z, angles `a` from +z towards +x: `x = sin a * r, z = cos a * r`. `yaw` as in `src/walk/walker.ts`: 0 looks towards -z, positive turns to the right; forward is `(sin yaw, -cos yaw)`.
Light at a place is told by twelve numbers, a *probe* (`src/render/inside/probe.glsl.ts`): daylight and where it mostly comes from, lamplight and where that comes from. The sun's own discs come from `sunlit(p)`, which each part brings along.

## The house in the dunes

| Part | Where | What is there |
|---|---|---|
| hall | the middle | the well, now with its bucket wheel; the gallery goes on to a window over the gate, with a bench in it |
| hearth | behind one of the three doors below | a great hearth under a hood, bread, jars, a round hole for the smoke with one beam of sun; under the soot of the wall a frieze of waves |
| loft | behind the second | sails hung up in rows, somebody who mends them; behind the last sail, which moves in a draught, the wall is open |
| rest | behind the third | carpets and cushions round a low table with the board, niches with lamps, somebody asleep |
| hidden | behind the loft | a round chamber, and all round it the great wave, painted; before it the tile |

Which door leads where differs from haven to haven (three ways). The two doors on the gallery are of wood, and shut.

---

### Task A: the house (main session)

**Files:** `src/inside/house.ts`, `src/inside/dunes/*.ts`, `src/inside/things.ts`, `src/render/inside/{index,room.glsl,cloth}.ts`, `tools/bake/*`, `src/stay.ts`, `tests/house.test.ts`

- [ ] Parts, each with its own light and place; doors open once the part behind them is ready; one can walk from the gate into every room and back, nowhere through a wall (test, for all three arrangements).
- [ ] The baker works out probes too: a grid in every part.
- [ ] Cloths hang and give way to whoever walks through.
- [ ] Hearth, loft, rest, hidden, and the changes in the hall. Every room has a picture I would hang up.
- [ ] The wheel; sitting; the window.

### Task B: the people (`src/render/inside/folk/*`, `dev/folk.*`, `tests/folk.test.ts`)

**Consumes:** `src/inside/folk.ts` (types, below), `src/render/inside/probe.glsl.ts`, the skeleton and gait of `src/render/pilot/*`. **Produces:** `createFolk(o): Folk`, exactly as in `src/inside/folk.ts`.

- [ ] Figures dressed as people of the desert: wound cloths, long robes, hoods, goggles, masks of leather, brass, glass or woven cloth, aprons, belts with things on them. No two alike. The traveller: a mask of green glass.
- [ ] All deeds of `Does`, soft from one to the next, never quite the same twice; hands reach where they are told; heads turn to whom they look at.
- [ ] Up to twelve at once, one draw call, their shade under them; on the processor under 1 ms for ten on a laptop.

### Task C: the game with stones (`src/inside/stones.ts`, `src/render/inside/board.ts`, `dev/stones.*`, `tests/stones.test.ts`)

- [ ] Rules without a picture: two rows of six hollows, three stones in each; one empties a hollow of one's own and sows its stones one by one round the board; what is caught and how is chosen so that one understands it by watching a single round. Two to three minutes; it always ends.
- [ ] A player who thinks a little: a beginner who thinks beats it one time in two (measured over many games against simple ways of playing).
- [ ] The board of old wood and stones of three colours, each stone moved for itself; tapping a hollow, keys and a pad; whose turn it is one sees without a word.

### Task D: sounds and voices (`src/audio/inside.ts`, `public/audio/in-*.mp3`, `tests/inside-sound.test.ts`)

- [ ] A language that does not exist: five or six voices, short pieces for greeting, muttering, calling, laughing, humming, hushing, thinking; nothing that sounds like a real language or a real word.
- [ ] Fire, well, wheel, cloths, stones, pouring, the draught behind the wall; the sound of steps in a large hall and in a small room.
- [ ] One piece of music for resting.

### Task E: everything together (main session)

- [ ] `src/inside/life.ts`: who is in which room at which hour, what they do, whom they look at, the beckoning; test: nobody stands in the way, whoever finds nothing is beckoned after two minutes, whoever ignores it is left alone.
- [ ] `Messen` goes through all rooms; all tests; the Windows compiler; the closed frame; pictures of every room at three hours; then the link, and the owner says whether this is the standard.
