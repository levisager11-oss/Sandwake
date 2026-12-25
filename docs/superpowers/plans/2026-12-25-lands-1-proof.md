# New lands, part 1: the proof

**Goal:** all four lands lie in the one world as bare shapes, one can fly into each, and nothing over the dunes has become slower.

**Spec:** `docs/superpowers/specs/2026-12-25-new-lands-design.md`. Executed natively, in this order; each task ends with its check and a commit.

## Global constraints

- The dunes stay as they are to the centimetre: `height` within 40 km of the middle gives the same numbers as before.
- Nothing is built or worked out over the dunes that was not before, except one comparison of two numbers.
- Processor and graphics card agree on every height to 5 cm.
- 60 pictures a second on phones; no shader built in flight that holds up a picture.

## What is decided

- `src/world/lands.ts`: `Land = "salt" | "black" | "canyon" | "coast"`. `depthOf(land, x, z)` is how far inside its border a place lies (m, negative outside; it never changes faster than 1.8 m per
  metre). Weight = `smooth(0, 2600, depth)`. `landAt(x, z)` gives the one land there is at a place and its weight; two never meet, dunes lie between them on the diagonals.
- West salt from 50 to 110 km, east black land, north canyon, south coast without an end behind it. The borders wander by up to 5 km.
- `height = dunes · (1 − w) + land · w`. The graphics card draws the first part with the shader there is (it learns the factor), the second with a small one for each land, added on top.
  A strip that lies wholly in a land is drawn by that land alone.
- Levels: salt 24 m, black land 58 m and up, canyon plateau 240 m with gorges down to 20 m, coast plateau 160 to 210 m, sea 0 m.
- The look of each land is a build of the ground's shader with one define, built in the background once one is within 14 km of its border.

## Tasks

- [x] **1. Borders and heights** (`lands.ts`, `dunes.ts`, `noise.ts`; `tests/lands.test.ts`): weights smooth and zero at home; no two lands at one place; `depthOf` never steeper than 1.8; heights without a
  step anywhere (no more than 0.2 m in 0.1 m except on walls); dunes unchanged (20 000 places against numbers written down before).
- [x] **2. The same on the graphics card** (`render/lands.glsl.ts`, `dunes.glsl.ts`, `ground.ts`): strips sorted by land; a check in the browser compares heights of all rings at places in each land and on each border.
- [x] **3. Colours, built in the background** (`sand.ts`, `sand.glsl.ts`): plain colours per land, enough to see what one looks at. Count the shaders and the longest picture while they are built.
- [x] **4. Nothing stands where it must not** (`rocks.ts`, `havens.ts`, `places.ts`, `air.ts`, scatter): dune things only over dunes.
- [x] **5. Free flight begins in each land** (title row), and a flight across each border by the practice pilot: longest picture, memory, late shaders.
- [ ] **6. Onto the test link**, with a measurement by the owner on phone and laptop. Its numbers decide whether the approach holds.
