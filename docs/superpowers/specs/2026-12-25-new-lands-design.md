# Sandwake 1.1: four new lands

Asked and answered on 25 December 2026. "Owner" marks the answers, everything else is a call that can still be changed.

## What it is for

The dune sea is good, but it is all there is. Whoever flies far should find that the world goes on and is different there: a reason to fly
farther than the next haven, and four places one tells others about.

**It has worked when** somebody comes over the last dune, sees the salt lie there like a second sky, and does not want to turn back.

**What would spoil it:** the same desert in another colour; four lands of which none is really good; a border one can see like a seam; a phone
that begins to stutter; signs and texts that explain what one could find out.

**Not in 1.1:** flying with friends (1.2), walking inside havens (1.3), storms of their own for the lands, new sails, a written story.

## What the owner decided

- One endless world: one simply flies on, without loading, and without choosing a land on the title of a journey.
- Salt flat, canyon, coast, black land. All four go live together; until then each comes onto the test link as soon as it is good.
- Reached on a journey after two or three havens. In free flight one can start in each.
- Each land has its own way of flying, its own danger, its own way to score, and its own havens. The aircraft stay the same.
- Salt: one loses the horizon, and the crust breaks.
- Canyon: the wind in the gorges, and narrow, daring ways.
- Coast: riding the cliffs, and out over the water.
- Black land: vents that carry one, heat that eats the wings, ash in the air.
- With it come a piece of music for each land, a fifth aircraft, and things to find on foot.

## Where the lands lie

The dunes are home: some 50 km to all sides of the middle, and every journey begins there. Beyond, one land lies in each direction, so that it can be said in
a sentence: **the salt in the west, the canyon in the north, the black land in the east, the coast in the south.** Each is about 60 km deep. Behind the first three
come dunes again, with smaller pieces of all three among them, for ever. Behind the coast there is only the sea.

- Between the dunes and a land lie one to three kilometres in which one turns into the other: dunes run out onto the salt, lava breaks through the sand.
- A way to a haven in another land shows its sign on the card, so one goes there on purpose. The map of the free flight draws all lands.
- Some days of the daily run begin in one of them, the same for everybody.

## The four lands

### Salt (west)

*Seen:* white to the edge of the world. Two thirds are covered by a finger of water that is a perfect mirror: clouds, sun, moons, one's own aircraft from below. Between them pale
crust in large plates with raised rims. A few islands of dark rock stand in it, each with its reflection.

*Flying:* the air is still, no slope carries one. Close above the mirror the wings sink less, so one skims, a few metres high, towards one's own reflection. **Skimming scores.**

*Danger:* the horizon is gone when haze lies over it, and the height on the display shows a dash above water: only the reflection, the shadow and the wake tell how high one is.
Pale crust carries an aircraft; dark, thin crust breaks. Whoever has broken in is stuck and has to free the feet by hand while the storm comes on.

*Havens:* houses on tall stilts with walkways and lanterns, salt heaped in white cones below. *On foot:* a ship that has stood upright in the salt since there was a sea.

### Canyon (north)

*Seen:* a high red plateau, and in it gorges 150 to 250 m deep, with bands of colour, bridges of rock, pillars, green water at the bottom here and there. Light falls in only at noon.

*Flying:* wind is pressed through the gorges like water. With it one shoots along, against it one hardly gets on; it turns round at every junction, and streaming sand shows
which way it goes. **The deeper below the rim and the closer to the rock, the more it counts.** Above, on the plateau, it is safe and brings almost nothing.

*Danger:* the narrows. Every gorge can be flown through by every aircraft; the narrowest ones only just.

*Havens:* houses that hang on the walls, with bridges of rope and platforms to land on. *On foot:* a cave behind a waterfall.

### Coast (south)

*Seen:* the desert ends at cliffs 120 to 220 m high. Below them surf, wrecks, white birds in hundreds, and the sea to the horizon, with sand blowing out over it.

*Flying:* the wind from the sea rises at the cliffs. Along the edge one glides for kilometres without a beat; a little too far out and one sinks. **Gliding close along the edge scores.**

*Danger:* some havens lie out at sea, on stacks of rock three to eight kilometres off the land. There is nothing to land on in between, and one's strength has to be enough. Water is the end of a flight.

*Havens:* lighthouses and towers on the cliffs and on the rocks in the sea. *On foot:* a sunken village that the water lets go of twice a day.

### Black land (east)

*Seen:* old lava like frozen cloth, cones of ash, a great volcano that one sees from 30 km away, cracks that glow at night.

*Flying:* vents breathe in a rhythm of their own, 14 to 22 seconds. One hears and sees it coming, and at the right moment it throws one hundreds of metres up; low above it at the wrong
moment the cloth is singed. **Low over glowing cracks everything counts double,** and the heat eats at the wings the longer one stays.

*Danger:* the heat, and ash: it settles on the wings until one is a third heavier, and flies off in a long grey plume when one dives.

*Havens:* forges built into the lava, chimneys, glowing windows. *On foot:* an old observatory on the rim of the volcano.

## The fifth aircraft

**The Fulmar:** a sea bird with the longest, narrowest wings of all. It glides twice as far as the Heron, hardly needs to beat, turns unwillingly and is lost in a gorge. It is earned by landing at
a haven out at sea. It gets a cabin of its own like the others, and one feat on Toki. No sails to earn for now.

## Music

Four pieces in the voice of those there are, one for each land: some 900 credits each at what the last two really cost, 3,600 together. They play where the calm piece plays today. As now, no
more than two are kept unpacked.

## How it is built

### Approaches

1. **One height field, lands added on top (chosen).** Everything the game knows about the ground comes from one function of the place, on the processor and once more on the graphics card. Each land is a function of
   the same kind with a weight that is zero outside it. Heights simply add up, so slopes do as well, and no seam can arise.
2. *A world of its own for each land,* with a flight through a storm as the door. Much simpler, but it is the loading screen in disguise, and the owner wants to fly there.
3. *One big ground function and one big shader for everything.* The least to write. But the shader of the sand is already the one that takes Windows longest to build, and every pixel over the dunes
   would pay for lands that are 50 km away.

### The parts

- **`world/lands.ts`**: the weights of the lands at a place, their borders, their signs. Everything else asks here. Over the dunes it must cost next to nothing.
- **Ground on the graphics card:** it is worked out in strips as one flies on. A strip that touches a land is drawn once more by that land's own small shader and added on top. Over the dunes nothing changes.
- **Colour and light of the ground:** a build of the ground's shader for each land; the one of the land one is near is used. These are not built while loading but in the background, in the minutes before
  one can get there. (As today there is one build for flying and one for standing on the ground.)
- **What a height cannot show** (bridges, pillars, stacks, hanging houses) is made of rock shapes like those there are: what is drawn is also what stops the aircraft.
- **The mirror:** the sky from the picture of it that already lights the aircraft, the clouds from their own sheet, the aircraft itself drawn once more upside down. No second picture of the world.
- **The air** (`world/air.ts`) asks the land: ground cushion, wind in the gorges, lift at the cliffs, vents.
- **Havens and places** get a kind for each land; how they find their spot stays as it is.

### What must not get worse

- Phones: at most 1 ms more for a picture than over the dunes, 15 MB more memory, no shader built while one flies that holds up a picture.
- Loading: at most two seconds longer than today. The game grows by no more than 12 MB, half of that is music.
- The dunes, the daily run so far, the points and everything players have earned stay as they are.

### What could go wrong, and what then

- **Building shaders in the background holds up the picture on some device.** Then the lands' shaders are built while loading, only for the lands within reach of where one starts.
- **Adding heights is not supported by a device.** Then that land's strip is worked out in one go by a larger shader, only on that device.
- **The canyon is too much for the ground's net of points** (its walls are steep). Then walls are rock shapes and the net only draws floor and plateau.

These three are tried first, before anything beautiful is built.

## Order

Each part ends with a new version on the test link. Nothing of it goes live before the owner has said yes to all of it.

1. **Proof:** the lands on the map, the ground added on top, shaders in the background, all four only as bare shapes. Measured on the owner's phone and laptop.
2. **Salt**, complete: ground, mirror, flying, crust, havens, the ship, music.
3. **Black land**, complete.
4. **Canyon**, complete.
5. **Coast**, complete, with the Fulmar.
6. **Everything together:** signs on the cards, the map, free flight, days of the daily run, pictures and words for Toki, fresh eyes on all of it, then 1.1.

## How it is checked

- *By tests:* weights are smooth and zero at home; heights on the processor and on the graphics card agree; every gorge is wide enough for every aircraft; every haven can be reached, also those at sea with the weakest
  aircraft in still air; no haven or place stands in water, in a gorge or on a vent; a day is the same for everybody.
- *By flying:* a practice pilot crosses each border in both directions and lands at havens in each land. The longest picture, memory and late shaders are measured on the way.
- *By eye:* pictures of each land at eight hours of the day, from the air, from the ground, at the border, on the phone's size, compared with the dunes: is it as good?
- *By the owner:* each land on the test link, until they say it is good.
