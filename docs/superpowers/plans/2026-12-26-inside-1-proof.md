# Inside the havens, part 1: proof

> **For agentic workers:** carried out natively in one session (the owner's go covers building it).
> Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** the owner climbs out on the table of a haven in the dunes, walks through a gate into the bare hall, goes round and up the stairs, and it is smooth and already beautiful by its light alone, on phone and laptop.

**Architecture:** a room is a *form*: surfaces made by functions, each with its own piece of one light map, and beside them floors and walls in plain numbers for whoever walks. A program of its own (C, run by hand, not part of the game) follows the light
through that form and writes the light maps, which are loaded when somebody lands. While one is inside the stage draws the room's own scene instead of the desert, through the same last pass.

**Tech Stack:** TypeScript, Three.js, own GLSL; a small path tracer in C under `tools/bake`; Vitest.

**Spec:** `docs/superpowers/specs/2026-12-26-inside-design.md`

## Global Constraints

- 60 pictures a second in the hall on the iPhone 17 at the level of the flight; at most half a second of dark at the gate; no picture later than 50 ms on foot.
- Whoever never goes in notices nothing: no longer first load than a second more, no memory for rooms before somebody lands, no shader built in flight.
- Every new shader is built and drawn with by the compiler of Chrome on Windows before the link goes up.
- The daily run and the school keep their gates shut; points, repairs and the plate stay as they are.
- What is baked belongs to one form exactly: a form that has changed since must be noticed (a sum over its surfaces in the file and in the test).

## Review Focus

- One lands, climbs out, and the page is hidden, or the graphics are lost, while one is inside: one stands in the same room afterwards.
- One walks off the rim of the table, into the fire, behind the gate: none of it is possible or does harm.
- The plate: a tap meant for walking never chooses a way; climbing in brings it back as it was.
- The light map does not load (no net): the gate stays shut, and nothing else is wrong.
- In a group: whoever goes in stands at the gate for the others, and nobody waits for ever.

---

### Task 1: The form of a room (`src/inside/form.ts`, `src/inside/dunes.ts`)

**Interfaces:** `interface Surface { name: string; skin: Skin; nu: number; nv: number; at(u, v): P3; area: number; two?: boolean }`; `interface Lamp { at: P3; tint: P3; size: number }`;
`interface Room { surfaces: Surface[]; lamps: Lamp[]; openings: Opening[]; floor(x, z, y): number; solid(at, y): void; gate: Spot; sum: number }`; `duneHall(): Room`.

- [ ] Floors and surfaces agree: from every floor point a ray down meets a surface within 3 cm; test over a grid, on the stairs and the gallery too.
- [ ] One can walk from the gate to the gallery and back with `walk()`, and nowhere through a wall, into the well or off the gallery.

### Task 2: The light (`tools/bake/bake.c`, `tools/bake/bake.mjs`, `public/inside/dunes.*`)

**Produces:** light maps: *sky* (all the light that comes from outside, but the sun), *lamps*, each 1024 x 1024 with the direction it mostly comes from; *sun*, what the patch of sun throws back into the room, for 8 directions and 3 heights of the sun, 128 x 128 each.

- [ ] A closed white box with a lamp gives what one can work out by hand (tested in C against the known sum).
- [ ] No light through walls, no black seams: every texel of the map that is used has a neighbour that is.

### Task 3: The picture (`src/render/inside/*`, `src/render/stage.ts`)

- [ ] `stage.within(scene | null)`; inside nothing of the outside is worked out but the time of day.
- [ ] Stone and plaster with relief under the baked direction; the patch of sun sharp and live; the shaft of light in the dust; one's eyes take a second to get used to it.

### Task 4: On the table (`src/run/afoot.ts`, `src/inside/table.ts`, `src/app.ts`, `src/course.ts`)

- [ ] On a table of rock one can climb out, walk to the rim and no further; the plate goes while one is on foot and is back afterwards.
- [ ] The gate: a frame of stone with a lamp at the rim before the wall; `Hinein` / `Go in` before it, `Hinaus` / `Go out` inside; half a second of dark each way.

### Task 5: Measured and shown

- [ ] `Messen` walks through the hall by itself and writes down each picture.
- [ ] All tests, the Windows compiler, the closed frame, then the link.
