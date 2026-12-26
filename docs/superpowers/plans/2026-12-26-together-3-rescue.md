# Flying together, part 3: the rescue

> **For agentic workers:** carried out natively in one session (the owner's go covers building it).
> Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** whoever crashes stands beside the wreck with a flare; a friend lands, one climbs in, rides on the second seat looking backwards, mends in flight, and has an aircraft again in the haven.

**Architecture:** the rules are there (`run/together.ts`: down, flare, rides, lost). New are: where one comes to (`run/comes.ts`, a plain function), what is said about somebody on foot (`Word.w`), and in `convoy.ts` one's own
way through down, rides, arrived. On foot everything is as it is alone (`afoot`, `walk/`). Wrecks are those of the daily run (`places/fallen`), figures, seats and flare come from the helpers.

**Spec:** `docs/superpowers/specs/2026-12-26-together-design.md`

## Global Constraints

- One flare for each person and leg, 90 s, storm at a quarter meanwhile. Comes to at most 300 m away and never nearer to the storm than the wreck. In the sea farther than 300 m from any shore: lost.
- What happens to you is decided in your own game. The passenger's game says "I ride with you"; the pilot's game takes that for true if there is no other passenger.
- One passenger for each aircraft; it flies as with heavy cargo.
- Alone nothing changes.

## Review Focus

- Two want the same seat at once: one of them gets it, the other stays where they are and sees that at once.
- The pilot takes off while somebody is climbing in; the pilot leaves the game; the pilot crashes with a passenger; the passenger leaves.
- Down on a slope, in a gorge, on a lava field, in shallow water, right under a haven, on its table.
- The storm comes over somebody who is just climbing in.
- A flare lit in the last second before the leg ends.

---

### Task 1: Where one comes to (`src/run/comes.ts`)

**Interfaces:** `comesTo(x, z, storm: number): { x: number; z: number } | null`: the nearest place where somebody can stand and an aircraft can land (slope under 0.2 over 24 m, no water, no lava, no rock within 14 m, 60 m of free run in at least one direction).

- [ ] Tests: 200 crashes in all lands: a place within 300 m and not nearer to the storm, or none far out at sea; every place can be walked and landed on
- [ ] Implement, commit

### Task 2: Down, riding, arriving in `convoy.ts`, `course.ts`

**Interfaces:** `Convoy` gains `down(at)`, `light(t)`, `ride(id)`, `leaves()` (out of the seat, on the ground), `climb()` (up the ladder of a haven); `course.stay()` (the leg goes on though the aircraft is lost), `course.arrive()` (there without landing).
`Facts` as they are. `Said` gains `harm: number[]`, `spares: number`, `fix: [many, place]`.

- [ ] Tests in `journeys.test.ts`: a rescue from crash to haven, points as the rules say; two for one seat; the pilot crashes with a passenger: both down, the pilot's flare still there; the pilot leaves: the passenger is down where they were; running to the haven; the storm takes the one who waits
- [ ] Implement, commit

### Task 3: People on foot over the line (`src/net/word.ts`, `src/net/walker.ts`)

- [ ] `Word.w`: place, look, pace, gait, slide, what the hands do and how far that is; a friend on foot is shown 0.12 s late between two words, never sliding with standing feet
- [ ] Tests like those of the aircraft (within 0.3 m, no jerk), commit

### Task 4: In the game

- [ ] The crash: dark for a moment, then on foot beside the wreck; the flare: hold; the storm slows; friends see mark, smoke and light
- [ ] Climbing in and out, the second seat with its own eyes (drag to look, 100 degrees to each side), the pilot sees who sits there, the aircraft is heavier
- [ ] Mending in flight; *danger* marks what the passenger looks at
- [ ] The ladder of a haven; sitting out the storm together
- [ ] Helpers' figures, seats, flare and pennants joined; pictures of a whole rescue; commit

### Task 5: How hard is it?

- [ ] Practice pilots fly rescues from 200 crashes in all lands: how many can be reached and flown out before the storm, at the start, in the middle and at the end of a leg, on legs 1, 5 and 10. Set the three numbers by it
- [ ] Link, tell the owner
