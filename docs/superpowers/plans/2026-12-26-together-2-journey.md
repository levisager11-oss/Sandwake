# Flying together, part 2: the journey

> **For agentic workers:** carried out natively in one session (the owner's go covers building it).
> Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** up to four meet on the title, fly from haven to haven before one storm, vote on the way, earn one score, and know each other by pennant, name and four signals.

**Architecture:** every game says about itself what is so (*facts*: whole, short, may be lost). One game, the keeper, makes of that what holds for all (*shared*: whole as well, once a second and at every change).
`run/together.ts` is those rules as plain functions. `course.ts` stays the course of a leg; for a group it is told which leg, and does not go on by itself.

**Spec:** `docs/superpowers/specs/2026-12-26-together-design.md`

## Global Constraints

- Alone nothing changes: the same points, the same dice, no connection.
- What happens to you is decided in your own game; what belongs to all by the keeper alone. Everything said is the whole of it, never a difference.
- The rescue (part 3) needs no change to what is said: its words are here already (`down`, `rides`, `flare`, `lost`).
- Start values: lead at least 750 m; flare 90 s, storm at a quarter meanwhile; 30 s to choose; a lost friend costs a quarter; a rescue 500 + 100 for each haven, once for each friend.

## Review Focus

- The keeper leaves or falls silent in the middle of a leg, in a haven, one second before the end of the vote.
- Two become keeper at once (the net was cut in two for a while): one gives way, nothing is counted twice.
- Somebody comes in the middle of a leg, in a haven, after the end.
- Everybody votes differently; nobody votes; somebody votes for a way of the leg before.
- A leg in which nothing more can happen still ends.

---

### Task 1: The rules (`src/run/together.ts`)

**Interfaces:** produces
`type Doing = "meets" | "flies" | "lands" | "down" | "rides" | "arrived" | "lost"`,
`interface Facts { leg: number; doing: Doing; of: string; points: number; flare: number; fixed: boolean; vote: number }`,
`interface Shared { epoch: number; t: number; stage: "meets" | "flies" | "haven" | "over" | "roams"; seed: number; hour: number; leg: Leg | null; come: number; pace: number; crew: string[]; many: number; came: string[]; lost: string[]; saved: string[]; offers: Spot[]; until: number; stood: number; tally: Record<string, number>; log: Entry[] }`,
`interface Leg { n: number; to: Spot; from: Spot | null; x: number; z: number; heading: number; gap: number; haste: number; began: number }`, `type Spot = [x: number, z: number]` (a haven is known by where it stands),
`meet(seed, hour): Shared`, `setOff(s, who, at: { x; z; heading }, to: Spot, t): Shared`, `advance(s, facts: ReadonlyMap<string, Facts>, t, ways: (at: Spot, heading: number, legs: number, seed: number) => Spot[]): Shared`,
`stormOf(s, t): Storm`, `burning(f: Facts, t): boolean`.

- [ ] Tests: a leg of two; quarter pace while a flare burns and when all are on the ground, and only then; the leg ends when all are there or lost, at the latest 30 s after the storm has reached the haven; the end only when nobody has arrived and nobody can fly, and it costs nothing;
  points divided by those who set out; a rescue paid once; a quarter off every tally; whoever comes later has only what was earned since; votes, ties, nobody votes; whoever leaves while down is lost, else not; the five points of the review focus that are about rules
- [ ] Implement, commit

### Task 2: Facts and shared state over the line (`src/net/crew.ts`, `src/net/word.ts`)

**Interfaces:** `Word` gains `p?: Facts & { name: string; since: number; sign: [number, number] }` and `s0?: Shared` (only from the keeper); both checked in `take`.
`createCrew(group): Crew` with `readonly me: string; readonly keeper: string; readonly shared: Shared; time(now): number` (the group's clock, s), `readonly people: ReadonlyMap<string, Person>` (name, colour 0 to 3, facts, friend), `say(facts)`, `begin(...)`.

- [ ] Tests over `lossy` with four devices: one keeper everybody agrees on; the clock the same within 60 ms; the same shared state within a second; keeper closed or silent for 2 s: the next goes on from there; cut in two and joined again: one keeper, one state
- [ ] Implement, commit

### Task 3: A leg that is given (`src/course.ts`) and whole journeys in a test

- [ ] `course.join(leg, shared)`: sets out on that leg with the storm where all have it (its front, gusts and tide by the group's clock); `over` tells the group instead of showing the plate; `wait` does not go on by itself
- [ ] `tests/journeys.test.ts`: two to four headless games with practice pilots fly three legs over a lossy net, land, choose, vote: same haven, same storm (within 5 m), same points at the end
- [ ] Implement, commit

### Task 4: Meeting (`src/ui/ways.ts`, `src/ui/meeting.ts`, `src/toki.ts`, `src/app.ts`)

- [ ] *Together* on the title: a code, a link to copy, Toki's `room`, `onHost`, `onName`, `?room=`; friends fly beside one there, with their aircraft and sails; the one who opened it chooses journey or free flight and sets off after three seconds
- [ ] Pictures at phone and laptop size, one browser with two games; commit

### Task 5: Knowing each other

- [ ] Pennants (helper), names and marks at the edge (`src/ui/crew.ts`), four signals: button, keys 1 to 4, cross of the gamepad; a horn of its own for each, a light on the aircraft
- [ ] Commit

### Task 6: The haven together

- [ ] The first to land looks back at the others; a beat and one is out again; improvement and vote at once; who has chosen what, thirty seconds, the plate of the group at the end; *Again*
- [ ] Commit, whole check with two games, link, tell the owner
