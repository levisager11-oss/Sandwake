# How the inside of a haven is built

For whoever builds the inside of another kind of haven. The design is in `docs/superpowers/specs/2026-12-26-inside-design.md`; the dunes (`src/inside/dunes`) are the finished example and the standard everything else is held against.

## What there is to write for one kind

| File | What it says |
|---|---|
| `src/inside/<kind>/*.ts` | The rooms as surfaces, one file each: forms, lamps, openings, `floor`, `solid`, `probes`. No picture. |
| `src/inside/<kind>/house.ts` | A `House` (`src/inside/house.ts`): which rooms there are and where they lie, in which part a place is, floor and walls of all of it, what can be seen from where, doors, tile, board, cloths, sounds, stands. |
| `src/inside/<kind>/spots.ts` | Where one can sit, work, look out of the window. |
| `src/inside/<kind>/folk.ts` | A `Cast` (`src/inside/life.ts`): who is there and does what, who shows the way, and `path`: how they walk through the house. |
| `src/render/inside/works/<kind>.ts` | What works there (`Works`): how it goes, how it is drawn, what it does. |
| `src/render/inside/<kind>.glsl.ts` | A `Look` (`room.glsl.ts`) for the great room, if it needs more than `PLAIN`: where the sun reaches, and GLSL of its own. |
| `tools/stone`, `tools/paint` | Its own four kinds of stuff (`<kind>-0..3.webp`) and its own paintings, if it needs them. |

It becomes known in: `src/inside/rooms.ts` (names of the rooms are the same everywhere: call them `salt-hall`, `salt-pan`), `src/inside/kinds.ts`, `src/render/inside/kinds.ts`, `src/render/inside/looks.ts`, `PAINTS` in `stuff.ts`, and at the very end `BUILT` in `src/inside/trail.ts`.

## The last sea, and what else is behind a gate

`src/inside/sea` is a house too (kind `sea`), but no haven: nobody lives there, it has neither tile nor board (`part: 99`), and one of its `Works` can be ridden (`Rides`: the boat). It is reached by a stair in the sand beside Varrak (`Under` in `kinds.ts`). A cold haven is the house of its land with `cold: true`.

Rooms are laid out one by one, a picture each (`layRooms`), before the house is built of them: no single room may take longer than some 15 ms on a phone.

## The belly of the whale, and aircraft in a room

`src/inside/whale` is a house (kind `whale`) without a gate, a door or anybody who lives there. It begins in the air and ends there. Who has to do with it:

| File | What it says |
|---|---|
| `shape.ts` | How wide and high it is, its ribs (every 4 m), its floor and the sand on it, the hole it breathes through and where its light falls, four places for aircraft, where one wakes up beside each. |
| `clock.ts` | The three minutes, as functions of the seconds since the whale swallowed somebody last: depth, daylight, breath, heart, how low the lamp burns. The same for the picture, for the ear and for everybody who is in there. |
| `visit.ts` | How a visit goes, without a picture: three things hold one's aircraft, one thing may be taken along, one climbs in, it breathes, one beats and is thrown out; or it is too late. `Whaled` is what a visit is for all who have to do with it. |
| `hall.ts`, `finds.ts`, `holds.ts` | The room; what it has swallowed, and what of it one cannot walk through; what holds an aircraft, and the two things one can take (these move). |
| `render/inside/whale.glsl.ts`, `whale/air.ts`, `works/whale.ts` | Skin with the sun behind it, the wet floor, the shaft of light, sand in the air; and all that moves and is heard. |
| `src/belly.ts` | The game's side: who is swallowed, whose clock counts, what is said, how it ends. |

- **Being swallowed.** `belly.ready(true)` while the whale is near: its belly is made ready in flight, 4 ms a picture. `belly.swallow()` when its mouth shuts: it is dark at once, whatever is ready by then; what is missing is made in the dark, faster. In flight nobody ever stands still, so nothing is drawn for the first time there (`stage.early(..., "dark")`): that happens in the dark, one thing with each picture (`sink` in `stay.ts`), a second at least and nine at most. If nothing of it ever comes over the net one is let go after sixteen. `belly.onOut` says where one has been thrown out. For scripts: `sandwake.belly.call()` and `.leave()`; Measure has a row for it.
- **A house that says `berth`** has one's own aircraft in it (`render/inside/guests.ts`): the same model, taken out of the desert's scene and put back; those of friends as well (`among`). Such a house keeps the walker out of its hull (`long`, `wide`: filled in when it comes) and offers no way out on foot.
- **Its light.** An aircraft is of Three.js' own stuff and wants a lamp and a mirror ball; its shaders are built for one far lamp with a sharp shadow and a ball of one size. The room gets just those (`farLamp`, `mirrorBall` in `light.ts`: whoever changes them changes both). What both tell comes from the probes of the room, as for people: the lamp takes four fifths of what comes from one side, the ball has the rest (`lampOf`, and `BALL` in `guests.glsl.ts`). In there its two large materials are changed for copies whose lamp is a near one (`byHand`): brighter at the bow, if one stands there, and dark at the tail. In the desert it wears its own, and pays nothing for that. There is one lamp for all the aircraft in there: it belongs to the one that whoever carries the light stands closest to (`goes`), so one sees what one does at a friend's as well.
- **Its shadows** are two soft pictures any `Look` can ask for (`UNDER_GLSL`, `underUniforms`): the dark place under it, taken once from straight above, and the one that the lamp in somebody's hand throws, which goes about.
- **What breathes** says `hangs: 5` and moves in `own.moves`. The floor does not: somebody stands on it.
- **Its skin** is worked out as something thin with the sun behind it: `thick` (veins, folds, ribs, clouds in it) goes through `through_`, so thin places are amber and thick ones a red that is nearly none. The light that falls into the room was worked out for the mean of that (`lets`).
- `sunless: true`: no sun gets into a room by itself; its picture of the sun is empty and never looked into.
- **Its stone** (`tools/stone/whale.py`: hide, veins, bone, salt) is unpacked a few rows at a time (`GENTLY` in `stuff.ts`), and so is its light: each of them at once took nine milliseconds, and somebody is flying. Its room is laid out in steps for the same reason (`whaleHallSteps`).

## Friends inside

Everybody has the house to themselves: rooms, people, what works, the tile and the board are made and moved by one's own game, and of friends only what they *say* is taken over. So nothing has to be agreed upon over a line that loses words, and nothing in a new kind of house has to know of friends. What has to hold for them:

- **Where somebody is** is said in the space of the house (`net/within.ts`, ten times a second, inside of the ordinary word). Two games may turn rooms differently, but never the house. Every kind has to give the same house for the same haven in every game: nothing in `houseOf` may be thrown with `Math.random`.
- **Their figures** (`render/inside/visitors.ts`) are the pilots of the desert in the light of the room: the probe, `sunlit` and the shade are those of the people who live there. In a room that is not drawn nobody is drawn; their name then stands at the way there.
- **The board**: `House.board` gives the place before it, `acrossOf` in `spots.ts` works out the one across from there. A house needs 1.5 m of free floor on the far side.
- **What works** is `much` (0 to 1) and `House.opened`: whoever comes later has it turned on, unheard, until it is as far as the others have it. So `Works.step` must reach the same state from the same steps.
- **Lamps in hands** (abandoned haven, `render/inside/lamps.ts`): the nearest friend's falls on walls and floor, only in the room they are in, for no shader there knows of walls.
- **In the belly of the whale** each has a place for their aircraft, by their seat in the group, and everybody's game draws all of them. What is said (`Swam` in `net/within.ts`): when one was swallowed, when it breathed last, how far one has got with what holds one's aircraft, what one holds on to (one's own or a friend's: then it goes twice as fast), whether one sits in it. The clock is that of the group, counted from whoever was swallowed last: to swallow somebody the whale has to come up.
- **Boats** (`inside/sea/others.ts`): each seat of the group has a boat and a place on the beach (`BERTHS`).

## Rooms

- Everything is a `Surface`: a function of u and v, with a stuff. `src/inside/things.ts` has walls with arches, boxes with worn edges, turned things, cushions, cloths, logs, lamps, carpets. Seen from the side one looks at it from, u goes right and v up.
- **The gate** of the great room lies in the direction of +z; one comes in there and looks to -z. Way out: `|x| < 1.6` and `z > gate.z - 1.5`.
- **From outside** the gate is a little house on the table. From afar it is a part of the haven's mesh (`render/havens/gate.ts`); nearer than 34 m a finer one takes its place, point by point of the picture (`doorway.ts`, one more call, 14,000 triangles), and in the abandoned havens a dark one with rags in it. Both have the same outlines: whoever changes one changes the other. It stands beside the bridge, and nobody is placed before it (`gateOf` in `inside/table.ts`, `before` in `gate.ts`, `tests/gate.test.ts`).
- **A side room** has its door in the direction of -z: the hall's wall ends at z = 13.2, the room begins at z = 14 (`DOORWAY`), the door is `DOOR` in `dunes/door.ts` for all havens, and `behind(...)` closes it for whoever works out the light. The house puts the room in its place with `turn`, `x`, `z`. So one door, one curtain (`hangs: 2 + j` on a cloth of the hall, `CURTAIN`, `CLOTH`), one way of walking through for all.
- Heights are the same in all parts: a room that lies lower has its floor lower in its own form.
- The hidden room is never behind a plain door. At least two quiet signs lead there (a draught, light through a crack, wear on the floor, a sound), and somebody shows the way after two minutes.
- Panes with something drawn behind them (the sea of the coast) are surfaces whose names begin with `glass`: neither they nor their bars stop any light when it is worked out.
- A thing that is part of a room and moves by itself, like the plank door of the coast, says `hangs: 5` or more; how it moves stands in `own.moves` of the room's `Look`.
- `solid` keeps a walker 0.3 m from everything. Nothing may throw them farther than they have walked; no gap between two things may hold them fast.

## Light

- Worked out beforehand by `tools/bake` for each room: `node tools/bake/bake.mjs <room> <samples> <threads>`. 14 samples are good enough to look at; the final 96 to 128 come at the very end. **After any change of the form, `nu`, `nv` or `gives`/`lets` it has to be worked out again**, or the room refuses to appear.
- Points of the mesh that lie behind a wall or inside of a bench may lie in the sun there, and that shines out under it. The program now asks their neighbours instead; still nothing should reach much farther behind a wall than it has to.
- It knows: lamps, fires (`fire`), holes and windows (`openings`), surfaces that glow by themselves (`gives`: glowing iron, a lamp of salt), and thin ones that daylight shines through (`lets`: salt, oiled paper, sailcloth). It mixes with the hour: daylight, 24 places of the sun, lamps.
- `spread` of a surface says how large it lies on the light map, if that shall be another size than its own: finer where one stands before it, coarser far up in the dark; and many bars packed into one piece have to say it.
- What glows and stands close before a wall (a lump of salt with a lamp in it) says `broad`: else its light is worked out as if it came from one point in its middle, and burns a hard patch into the wall. What it shall give the room far off comes from a small light before it (`beyond`, with its sheet under the floor: `salt/rest.ts`).
- A house may keep out some of the light outside, by the height of the sun and by night: `comes` in its `Look` (salt: the moon is seen in the panes, but the lamps and the water light the hall). If its walls grow darker between the lamps by night, `deepens` does the same for people and moving things.
- `uFlare` (a uniform of every room, 1): what works in a haven may let all lamps and fires of the hall burn brighter for a moment; people and moving things get it too.
- `eyes`: how bright one sees in there by day and by night; `burn`: how much of the lamps there is; `white`: what of their colour eyes get used to. A room is right when it looks like a photograph taken in there: deep shadows with something in them, no grey fog, no burnt-out walls, warm lamps against cool daylight.
- Whatever else gives light (what works, a torch) is added live, and sparingly.
- Light in the air: under round holes hang tubes of light, good enough for a small room. In a great hall where one sees them from the side its own shader draws them (`air: true` in its `Look`; the ironworks: `shafts` in `iron.glsl.ts`, and `inside/iron/shafts.ts` for what they fall on; the canyon: `air`): only so one looks through them as far as one sees, and they end on what they fall on.
- What one sees through a window can be hung in a room by its `Look` (`view`): the room to rest in the canyon looks into the same canyon as the hall, with the same shader.
- Where no lamp burns but the guest's own (the abandoned haven, `src/render/inside/lantern.ts`), its light is worked out live, and what walls throw back of it beforehand: for lamps that stand everywhere and that nobody sees (`unseen` in `src/inside/left/kit.ts`, handed over as `beyond`). The shader turns that up only round the guest. Such a `Look` says `unlit`.
- `Works.show` is told whose eyes look (the camera, already in its place): so something can be held in one's hand. What has to be seen in every room is hung in the hall first and then put into `inside.scene`.

## What the owner has said, and what follows from it

- "Can you make the walls detailed and look real, not so flat?" Everything one can walk up to is looked at from 40 cm: joints, chips, wear where hands and feet have been, soot over lamps, dirt at the foot of the wall. Nothing is one plain colour. Nothing repeats so that one sees it.
- "You can see behind the stairs." Walk behind, under and beside everything; look up from the floor and down from every gallery. No back sides, no gaps, no black.
- "You can clip into people." People keep 0.86 m from the guest, and are never placed where one has to pass.
- "Walking through the doors feels weird and looks weird." Doors are open, one sees through them, both sides fit together, eyes get used to the other light on the way.
- Round things are round (24 to 40 pieces round a big vessel), cloth is soft, flames stand in their lamps, things stand on the ground and throw a shadow (the light does it, if they really touch it).
- Monumental, few words, like a film. One great room that one remembers, and one look from its gate that makes one stop. Then many small things for whoever goes near.
- What must never happen: that it looks like any game's room.

## Budget (iPhone 17 and an Intel laptop, 60 pictures a second)

- What lies outside of the picture is not drawn (`src/render/inside/aside.ts`): rooms whose door is not in it, and people who have been out of it for a second; they live on meanwhile. The board with stones has simpler forms beyond 3.5 and 6 m.
- At most 140,000 triangles and 25 draw calls for everything seen from one place, people included (they take about 40,000). 250 surfaces and 25,000 points a room.
- The shader of the great room may cost what that of the dunes costs. In `own` no loops over many textures, no `discard`, no derivatives inside branches (Chrome on Windows refuses them: use `textureGrad` or take them before the branch), arrays only with constant indices or in a `for` with constant bounds.
- The files of one kind: 3 MB at most.
- Everything is made in small steps while one stands on the table outside: no step longer than 4 ms.

## Checks

- `tests/inside.test.ts` (no piece built inside out, light fits the form), and for the house what `tests/house.test.ts`, `tests/walkers.test.ts` and `tests/life.test.ts` do for the dunes: one can walk everywhere and out again, nobody is thrown, nobody is walked through, somebody shows the way, everybody finds back.
- Look at pictures from the dev page (`dev/inside.html?kind=<kind>&house=0..2`, or `?room=<name>`), at 9, 13, 17.2 and 22 o'clock, from where one really stands (eyes at 1.62 m) and from 40 cm before things.
- Every new shader is built and drawn with by Chrome's own compiler for Windows before anybody gets it.

## How it gets onto the screen without a picture standing still

- Whatever is large goes to the graphics card beforehand, in strips and one list of points at a time, 768 KB with a picture (`src/render/pieces.ts`; `stage.early` sees to it). The maps of a great room are up to 45 MB: all at once they held up an iPhone for a third of a second.
- A room is seen, and its curtain drawn aside, only once its shaders are there and all of it has been drawn once, unseen (`Raising.shows`). Before, it was drawn as soon as it had been raised, and the picture stood still for half a second.
- Whatever is hung in a room later (`hang`, `moving`, `late`) stays hidden until the same has happened to it (`Shown.fresh`; `reveal` in `stay.ts`). So nobody who writes `Works` has to think of it.
- What is the same for a whole picture (where the eye is, where the sun stands) is worked out once by the processor and handed over, not for every point of the picture.
- The gate waits only for what one sees on coming in: the hall, what works in it, its people. The rooms round it, the tile and the board come after that (`rooms` and `ahead` in `stay.ts`).
- Patches of rust, soot, limewash, salt: `clouds: true` in a `Look`, then `cloud`, `clouds` and `die` in its GLSL (`src/render/inside/clouds.ts`). They lie ready in a small picture. Worked out with a sine for every point they cost most of what the ironworks cost, and shaders that long hold up a phone for a quarter of a second at their first picture.
- What moves is drawn with a shader of its own (`MOVES`): what is only on walls and floors belongs between `#ifndef MOVES` and `#endif`.
- A shader holds only what lies in its room (`Holds`, worked out from its surfaces), and that of what moves only what the look says in `moving` (tests/works.test.ts looks it up again). All of it together takes a computer's graphics card most of a second at its first use.
- That first use waits until the picture stands still (`src/render/calm.ts`): while one stands, reads, or looks at the gate; whoever never stops has to put up with one every two seconds. Whoever goes in before it is done has the rest of it in the dark of the gate (`stage.hurry`).
- A stair that winds turns whoever walks on it (`House.winds`): one only walks on.
