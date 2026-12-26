# Flying together, part 1: proof

> **For agentic workers:** carried out natively in one session (the owner's go covers building it).
> Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** phone and laptop see each other fly side by side, smoothly, over the test page; and we know what four aircraft cost a device.

**Architecture:** each game flies its own aircraft and says ten times a second where it is and what the hands do. The others fly that aircraft on with the real flight model from what they last heard, and ease what was
wrong into place. Sending is one small interface with several kinds behind it.

**Tech Stack:** TypeScript, Three.js, Vitest; the `room` of the test page (presence: whole state, sent at most some 30 times a second, latest wins, may be lost).

**Spec:** `docs/superpowers/specs/2026-12-26-together-design.md`

## Global Constraints

- Alone nothing changes: no connection, no message, no millisecond, the same points.
- Friends stay smooth with messages up to 300 ms late and one in twenty lost. One's own aircraft never jerks, whatever the net does.
- At most ten messages a second from each.
- What is heard may be anything: every number is checked before it is used.
- Four aircraft and two raiders on the owner's iPhone: at most 1.5 ms more for a picture, 40 MB more memory, no shader built in flight.
- Everything of the proof that is only for testing stays out of the released build (`TESTING`).

## Review Focus

- A friend whose game stops (page hidden) while turning: must fly on level, not spiral into the ground.
- Messages that arrive out of order or twice: an old one must never move a friend back.
- Two devices whose clocks differ by hours, and one whose clock jumps when it wakes: positions stay right.
- A friend who is set somewhere else (new start, other land): appears there, does not race across the desert.
- Rubbish or a missing field in a message: ignored, nothing thrown.

---

### Task 1: What is said (`src/net/word.ts`)

**Files:** create `src/net/word.ts`, `tests/word.test.ts`

**Interfaces:** produces
`interface Word { n: number; c: number; k: Craft; s: SailId | null; f: number[]; h: [number, number, number, number]; e?: Record<string, [number, number]> }` (n counts up, c the sender's clock in ms, e: for each other the clock last heard and how long ago that was);
`say(kind: Craft, sail: SailId | null, f: Flight, hands: Controls, n: number, c: number): Word`; `take(told: unknown): Word | null`; `lay(w: Word, f: Flight): void` (puts what was heard into a flight).

- [ ] Tests: a word laid into a fresh flight gives back every field that `step` reads, within its rounding (place 1 cm, speed 1 cm/s, angles 0.001); the JSON text is under 420 bytes; `take` gives null for `null`, `"x"`, `{}`, a list with NaN, a place beyond 250 km, an unknown aircraft; numbers outside their range are refused, not cut
- [ ] Implement, pass, commit

### Task 2: One clock (`src/net/clock.ts`)

**Files:** create `src/net/clock.ts`, `tests/clock.test.ts`

**Interfaces:** produces `createClock(): { heard(theirs: number, echo: [mine: number, held: number] | undefined, now: number): void; ago(theirs: number, now: number): number; readonly delay: number; readonly loop: number }`:
`ago` is how old something is that was said at `theirs` (ms, never negative), `loop` the round trip.

- [ ] Tests: clocks 5 hours apart and 40 to 160 ms of delay: `ago` right within 15 ms after ten words; no echo yet: `ago` counts from the quickest word so far; a clock that jumps by a minute: right again within two seconds
- [ ] Implement (the offset of the quickest round trip of the last 20 s counts), pass, commit

### Task 3: A friend flies on (`src/net/friend.ts`)

**Files:** create `src/net/friend.ts`, `tests/friend.test.ts`, `tests/lossy.ts`

**Interfaces:** consumes `Word`, `lay`, `step`, `createClock`. Produces
`createFriend(world: World): Friend` with `hear(w: Word, now: number): void`, `step(now: number, dt: number): void`, `readonly f: Flight` (as one sees it), `readonly hands: Controls`, `readonly silent: number` (s since the last word), `readonly off: number` (m, how far the last guess was from the truth), `readonly jumped: boolean`.
`tests/lossy.ts`: `createLossy({ delay, jitter, loss, seed })`: a net inside the computer that delays, loses, doubles and swaps.

How: on a word, a hidden flight takes over the state and is stepped on to now with the hands it came with (at most 0.45 s, 1/60 s each). What one sees is that flight plus a difference; the difference is taken up so that place and speed
do not jump, and falls to nothing like a critically damped spring (0.22 s). Beyond 60 m it jumps. After 0.6 s without a word the hands go to rest and the practice pilot keeps it level.

- [ ] Tests, with real flights by a restless pilot over real dunes, 60 s, for each aircraft: with 90 ms ± 40 and 5 % lost the friend is within 0.4 m of the truth in 95 of 100 pictures and never farther than 1.5 m; with 300 ms ± 60 within 3 m in 95 of 100 (there smooth comes before exact). From picture to picture
  in 99 of 100 pictures the friend is not pulled harder than the real one ever is plus 25 m/s², and in the worst (wings thrown open in a dive) not by more than 120 m/s² beyond it. The five points of the review focus, each with its test
- [ ] Implement, pass, commit

### Task 4: Sending and hearing (`src/net/line.ts`, `src/net/group.ts`)

**Files:** create both, `tests/group.test.ts`

**Interfaces:** `interface Line { readonly me: string; say(data: object): void; hear(fn: (from: string, data: unknown) => void): void; gone(fn: (who: string) => void): void; close(): void }`; `pageLine(name: string): Promise<Line | null>` over the room of the test page (presence of a named room);
`createGroup(line: Line, o: { mine(): Word; world: World }): Group` with `readonly friends: ReadonlyMap<string, Friend>`, `step(now, dt)`, `close()`, `numbers` (delay, loop, words heard a second, off).

- [ ] Tests over `lossy`: three groups see two friends each; one that closes is gone for the others at once, one that falls silent after 60 s; ten words a second, not more
- [ ] Implement, pass, commit

### Task 5: Friends in the picture (`src/friends.ts`)

**Files:** create `src/friends.ts`; modify `src/app.ts`

- [ ] Models are fetched like those of the raiders, one for each friend with their aircraft and sail, wings beating with `poseWings`; own shadow only for one's own aircraft, a soft dark patch below for the others
- [ ] `app.together` in test builds: joins, sends, steps, shows. Two pages in one browser with a line between them see each other: a check of my own (`six/pair.cjs`) takes pictures of both and compares places

### Task 6: The test on the owner's devices

- [ ] A button *Together (test)* on the title of the test page: free flight, same place and hour for all, one starts 25 m beside a friend who is there already; a button back to the friend; one that adds practice pilots up to four aircraft, sent through a net of the measured delay
- [ ] *Messen* there writes: delay, how much it varies, words lost, how far off the guesses were, and the time for a picture with one, two and four aircraft
- [ ] Declare `room`, update the link, look at both ends with two browsers as far as that goes, tell the owner what to do

## Afterwards

The owner's numbers decide: is the test page's room quick enough (under 150 ms, few lost), does a wingtip at 8 m hold still, what does a friend cost. Then part 2.
