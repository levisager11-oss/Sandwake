# Sandwake: design

Decided with the owner in question rounds on 23 December 2026. "Owner" marks what they chose,
"call" marks what was filled in for them and can be overruled at any time.

## Intent

A game for [Toki](https://playtoki.app) in which you fly heavy flapping-wing aircraft
(ornithopters) across one huge dune sea while a sandstorm wall comes after you. It has some of the
feeling of Dune, but its own world, names and designs.

**The flying has to feel great. That is the most important part, and it comes first.**

Goals (owner): runs in the browser on phone and desktop, looks really beautiful, stays smooth.

What would make it a failure even if it works (owner):

- **Generic look**: standard fonts, purple gradients, glowing buttons, emoji in menus.
- **Empty world**: endless terrain in which nothing happens.
- **Too much at half quality**: better to leave something out than to ship it half done. Nothing is
  agreed as cuttable, so ask the owner before moving anything out of 1.0.
- **Talking too much**: pop-ups, long texts, tutorials that interrupt, rewards flashing.

Not in 1.0: landscapes other than dunes, live multiplayer, permanent power upgrades, fuel, trials,
walking inside havens, a written story.

## Flight

Owner: a bird with weight. Momentum is everything: **beat** the wings to climb and accelerate,
**fold** them to dive and gain speed, **spread** them to glide and ride rising air. The reference
is the ornithopters of Dune (2021): heavy, real, powerful, sand everywhere.

- **Wing strain** is the only limit (no fuel). Hard beating and sharp pull-outs strain the wings,
  gliding and diving cool them. At the limit the wings seize until they have cooled (call).
- The air: warm columns that lift, lift on the windward side of dunes, sinking air behind ridges,
  dust devils, lightning at the storm's edge.
- Near the sand the air carries better and the wings drag up dust (call).
- **Phone** (owner): the left thumb steers with a stick that appears where it touches; the right
  thumb held beats the wings, pulled down it folds them, let go you glide. Sideways is best and the
  game suggests it; upright works fully.
- **Computer** (owner): mouse, keyboard and gamepad. The mouse steers the nose, its buttons beat
  and fold; everything also works on the keyboard alone.

## Aircraft

Owner: three to four that are very different, one of them armed. Birds and bats built by hand: two
large jointed wings with ribs and tensioned skin that fold like a bat's, a tail that spreads, worn
metal, leather and cloth, every joint seen working. Never a dragonfly.

Working names (call):

| Name | Flies like | Special |
|---|---|---|
| Heron | balanced courier, the first one | carries normal cargo |
| Swift | light, fast, turns on a wingtip, breaks easily | small cargo only |
| Lammer | a huge slow glider that hardly loses height | heavy cargo |
| Shrike | nervous and strong | two homing darts, no cargo bonus |

The Shrike's darts lock on when a raider stays in view for a moment (owner: lock and release).
Downing a raider gives no points, so the lists stay fair (call).

**Views** (owner): a living camera behind the aircraft, and a cockpit of its own for every aircraft
in which speed, height, wing strain and distance to the storm are read from working instruments.

## The storm

Owner: a towering wall that hunts you and that you can play with. Its edge gives strong tailwind
and points; inside it you are thrown about and the aircraft breaks up.

## The desert

Owner: **dunes only, perfect**, with rock islands (cliffs, arches, gaps, caves) and wrecks (crashed
ornithopters, huge stranded carriers) standing in them. A real day cycle: the light moves on while
you fly, a full day in about 20 minutes.

Havens are cut into single cliffs: landing ledges, lights, cloth sails, heavy storm gates.

The world tells its story by the place alone: wrecks, havens, short radio lines. You are a courier
who carries what the havens need.

## A run

Owner: haven to haven. Pick the next leg on a map (short and risky, or long and safe), fly it, land
yourself on a forgiving pad, make quick choices (deliver, repair, one of three upgrades for this
run, new cargo), go on. Damage carries over. A crash ends the run. 10 to 20 minutes for a good one.

- **Score** (owner): distance and delivered cargo, times a multiplier that grows by flying low,
  close to rock and along the storm's edge, and is lost by hitting something or playing it safe.
- **Difficulty** (owner): one. Nearly everyone reaches the second or third haven at the first try,
  then storm, wind and raiders get tougher until everyone fails.
- **Kept after a run** (owner): new things, never more power: aircraft, liveries, starting cargo.
- **Raiders** (owner: hostile pilots). They fire slow darts you can see and dodge (call). Unarmed
  aircraft lose them between rocks, in the dunes, or in the storm.

## On the ground

Owner: land anywhere. Get out and walk in first person to salvage wrecks, repair the aircraft,
hide with folded wings, or anchor in the lee of rock and let the storm roll over you. Usually 30 to
90 seconds. A handful of wrecks and caves have small interiors to explore with a lamp.

## Modes in 1.0

Owner: the **run**; the **daily run** (same desert, storm and offers for everyone, changes at 00:00
UTC) with other players' crash sites as wrecks; **free flight** with a choice of light and pictures;
a separate **flying school** of short lessons, which must not talk too much.

Crash sites come from an own small Cloudflare Worker that keeps only today's (place, aircraft, Toki
name) and deletes them after a day. Without a connection there are simply none. Toki's privacy text
needs a line about it before release.

## Look and sound

- **Realistic** (owner): physical light, fine sand, detailed metal and cloth.
- **Pale and monumental** (owner, after flying step 1): like the 2021 film: hazy, bleached, huge,
  almost no colour, strong shapes and scale. Sand that is real up close, higher and sharper dunes
  with a few giants you see from far away, layers of dust that let crests stand behind one another.
- **Clearly another world** (owner): two different moons, a large pale one and a small dark reddish
  one, each on its own path. Nights with stars and moonlight strong enough to fly by.
- **The Heron** (owner): finer materials and livelier movement; its shape stays.
- **Smooth first** (owner): 60 pictures a second on phones about four years old (iPhone 13, a
  mid-range Android of 2023). The game lowers detail by itself until it is smooth.
- **Interface from the aircraft's world** (owner): engraved metal, enamel dials, stitched cloth,
  stamped cargo tags. In the outside view only a few thin marks at the edge.
- **Sound** (owner): wings, wind, strain and storm are made live so they follow the flying; a few
  music tracks from ElevenLabs that react to danger, used sensibly.
- **Models** (owner: AI or libraries are fine where better, but not Higgsfield): built in code (call),
  because the wings need exact joints; CC0 surfaces or objects where they look better.

## Constraints

- Everything works in Toki's small box on a phone (about 390x291), at 320x568, 390x844, 844x390,
  820x1100, 1280x760 and 1920x1080. In fullscreen on a phone keep the top right 56x56 free.
- English and German ("ss", never "ß"; „…“ quotes).
- Nothing is loaded from other companies' servers. Under 100 MB, and as small as possible.
- `toki.json`, GitHub Actions publishing and Toki's lists, achievements and moments as in the
  owner's other games.
- **Nothing goes to Toki, and no game goes on `main`, until the owner approves version 1.0.**

## Approaches considered

1. **Three.js with WebGL2 and own shaders for sand, sky and storm (chosen).** Runs on every target
   phone, same base as Lowtide. The sand and the storm need custom graphics code.
2. Three.js with WebGPU: more dust and particles, but a second version for phones without it.
3. Godot or Unity for the web: ready-made tools, but a large download and a slow start on phones,
   and unlike the owner's other repositories.

## Order

Each step ends with a new private test link for the owner.

1. **Flying only**, tuned until the owner says it feels great. *Done: the owner's values (heavier,
   stronger wings, camera farther away) are now the Heron itself.*
   Then **better graphics** with a link of their own (owner: graphics first), with the moving day.
2. Storm, rock islands, landing, score.
3. Havens, map, cargo, upgrades, day cycle.
4. The other aircraft, cockpits, raiders.
5. On foot.
6. Flying school, daily run, crash sites, free flight, music, Toki.

## Step 1 in detail

One Heron over endless dunes, in good low light. In it: the flight model with beat, glide, fold,
strain, ground effect and moving air; the jointed wings; the camera; all four ways to steer; live
sound of wind and wings; a few thin marks for speed, height and strain; German and English.

Touching the sand gently is a skid or a stop and you can take off again; hitting it hard is a crash
that puts you back in the air within two seconds. Real landing comes with step 2.

A small **tuning sheet** (only in test builds) lets the owner change how heavy, strong and quick the
Heron is and the time of day, and copy the values to send them back.

Left to the builder: every number of the flight model, the shapes of the Heron, how the dunes are
made and drawn.

## Step 2 in detail

Decided with the owner after step 1.

**The flight** (owner): one leg with a goal. From one rock to a landing place about 3 to 5 minutes
away, the storm behind you from the first second. Land there and you have made it. Then the result,
and the next leg starts from where you stand, a little longer (call).

**The storm** (owner): slow and unstoppable. It always comes at the same pace: you can win a lead,
but every detour, landing and mistake costs. Being caught is **a fight you can win**: dark, violent,
hardly any view, the wings tire fast; with skill you are out again within about 20 seconds.
Along its edge the tailwind carries you and the multiplier grows. Pace (call): about 34 m/s, a bit
slower than an unhurried glide, so that beating or diving wins ground and climbing loses it.

**Landing** (owner): by hand with a helping hand. You slow down, pull up and beat to touch down
yourself; close to the landing place the aircraft steadies itself, so that nearly everyone manages
it the first time. Landing anywhere else stays possible, without the help.

**Rock islands** (owner): giant lone cliffs you see from kilometres away and steer by; forests of
needles you weave between; wrecks among them, half buried, some big enough to fly through. Arches and
gaps as their own kind of island were not chosen; a wreck's ribs are the gaps (call).

**Score** (owner): in flight only the multiplier, one small mark that grows when you fly low, close
to rock or along the storm. The points come at the end.

## After the first whole flight

The owner flew it on an iPhone 17: difficulty good, landing worked the first time, smooth enough.
"The storm looks absolutely atrocious", and the graphics should become perfect.

**The storm, new** (owner): it looked solid, with hard edges, and moved wrongly. Wanted: real soft
billows from afar that turn into a dark, blurred mass that swallows everything the closer it comes;
rust and ochre, glowing where the sun shines through its edge; soft lightning inside, by day too.
Inside one hardly sees anything: one's own wings, racing sand, a slightly brighter side where the
way out is. No whirlwinds, no arms, no long announcement (not chosen).

**The picture** (owner): the sand looks flat, above all away from the sun; the rocks look artificial.
Rocks like **Wadi Rum**: massive, rounded sandstone mountains with deep vertical cracks and dark
streaks, half drowned in sand. Film light (glow, rays through dust, flare over the wings, stronger
evenings), a feeling of speed (blur at the edges in a dive, sand racing below, shimmering heat), more
detail on the ground (stones, cracked earth in the valleys, dry shrubs, half-buried ruins). Every
flight begins at another hour, and the afternoon gets better light. All out: up to 10 seconds of
loading and a warm phone are fine, 60 pictures a second stay, weaker phones get a simpler picture.

**Working through the night** (owner): look and feel first, until nothing big is left to improve;
then step 3. The flying may be refined gently where it has flaws (landing, stall); weight, power and
turning stay. ElevenLabs may be used sensibly for a few recordings and one or two pieces of music.
Music: **lonely and beautiful**, a few winds and strings, much silence. Havens: **each one
different**, some warm, some cold or half abandoned. Open decisions are taken and written down in
[the list for the owner](../../decisions.md).

## Step 3 in detail

The frame is the owner's ("A run" above, and "each haven different"). What follows are calls, made
at night, and can be changed.

**Havens** stand in a loose net, 7 to 16 km apart, each at the foot of a rock massif: a landing table,
and beside it what people have cut into the wall. Every haven has a name, a temper (**warm**, **cold**
or **half abandoned**) and something it lacks. They are always in the same place.

**Arriving.** The plate with the result as now, with the delivered cargo. Then two quick choices:

1. **One of three** for the aircraft, for this run only: usually three improvements; when the hull is
   badly worn, one of them is a full repair. (A little is repaired at every haven anyway.)
2. **The next leg on the map**: an engraved plate with the havens within reach, two or three of them
   offered. Each shows its distance, how much rock lies on the way, and the cargo that goes there.

Then a beat of the wings, and off. Nobody has to read more than a few words.

**Cargo** is what the next haven lacks. It changes the flight a little and is worth points, times how
well it arrived: *light* (letters, seeds), *heavy* (water, ore: the Heron climbs worse), *fragile*
(glass, medicine: hard touches spoil it), *urgent* (worth more the farther the storm is behind).

**Improvements** are small and can be felt: the wings tire more slowly, a second skin, a tighter turn,
a better glide, softer landings, longer hands on the storm's edge. Never raw power.

**Harder far out**: the storm keeps its pace, but it stands closer at every start; gusts grow; the
short ways lead through more rock.

## Step 4 in detail

Asked and answered on 24 December. "Owner" marks the answers, the rest are calls.

**Order** (owner): the aircraft first (Swift and Lammer), then raiders with the armed Shrike, then the
cockpits. Beside it the graphics go on in all four fields (owner): the Heron, sand and dunes, rocks and
havens, sky, light and storm.

**The Swift** (owner: like a swift): narrow sickle wings, a deeply forked tail, a slim body, dark oiled silk
over fine ribs. Elegant and sharp. Light and fast, turns on a wingtip, tires quickly, breaks easily. Takes
light cargo only.

**The Lammer** (owner: like a bearded vulture): enormous broad wings with spread fingers at the tips, a wedge
tail, patched sailcloth, the cargo hanging under its belly in nets and crates. Slow and heavy, hardly loses
height, lives on rising air. Heavy cargo does not trouble it and is worth more.

**Very different to fly** (owner): each has to be learned anew. The Swift is nervous and wants good hands,
the Lammer has to plan ahead. Both must be able to finish a journey: simulated pilots prove it. The storm
keeps the same pace for all.

**Earned by deeds** (owner), each shown beforehand: the Swift for reaching the third haven of one journey, the
Lammer for ten loads delivered in all. In builds for testing all are open, because the owner's test page
keeps nothing between two visits.

**Chosen on the title** (owner): one swipes from one aircraft to the next, and each really flies over the
desert. One that is not earned yet shows as a dark shape with its deed.

**Raiders** (owner: rare and frightening): one or two, not on every leg. Seen from far away, they hunt you, and
one loses them between rocks, low in the dunes or in the storm.

### Raiders and the Shrike in detail

All calls, made on 24 December within what the owner has said: rare and frightening, one or two, not on every leg, seen
from far away, they hunt you, one loses them between rocks, low in the dunes or in the storm; darts that can be seen and
dodged; the Shrike locks on and releases.

**When.** Never on the first two legs of a journey. From the third on about every third leg has one, far out every
second, and from the sixth leg on there can be two. Never two legs in a row before the sixth.

**How it goes.**
1. *A sign.* Two to three kilometres ahead and to one side a dark thing circles over a rock, like a vulture. A horn, far
   off. Whoever keeps low and out of sight is never noticed at all.
2. *It has seen you.* It turns, folds its wings and comes. The horn again, nearer.
3. *The hunt.* It climbs behind you and stoops. A little faster than the Heron in straight flight, so one cannot simply
   fly away, but it turns more widely.
4. *The dart.* Before each one its lamp flares for a good second: that is the moment to break away. The dart is slow and
   trails sparks and smoke. It follows only a little. A hit takes about a fifth of the aircraft and throws it about; it
   never ends a whole aircraft at once. Then it has to reload for some seconds.
5. *Losing it.* Rock between you, a dune between you, or the storm: after some seconds it does not know any more where you
   are, searches where it saw you last, and gives up. It does not follow into the storm, and turns away near a haven.
   Chasing somebody through rocks it can fly into them. That is allowed to happen.

**The raider's aircraft** is nobody's to fly: long crooked wings bent like an M, ragged sails in rust and soot, a hooked
ram, chains and strips of cloth that trail behind, one lamp. Its outline alone must tell what it is.

**The Shrike**: nervous and strong. Two darts, new ones at every haven. A raider that stays in view before the nose for a
good second is locked on to; then one releases. A hit breaks a wing, and it goes down turning over into the sand. No
points for that. It carries everything, for half the pay.

**Its deed**: three raiders shaken off, in all. In builds for testing it is open, and the tuning sheet has a switch that
brings a raider on every leg, the first one too.

## The cockpits in detail

The owner asked for a cockpit of its own for every aircraft, in which speed, height, wing strain and the distance
to the storm are read from working instruments. The rest are calls.

**One sits between the wings.** The eye is where the shoulders are, not under the glass one sees from outside: from
there the wings, the arms and the rams beat past the side windows. That is what a flapping aircraft is from within.

**Nothing but the instruments.** Inside, the numbers, the wing mark and the line with the storm go away. The mark over
the haven stays, and what concerns a raider. Every cabin shows the same six things in its own way: speed, height,
strain, how close the storm is, where the haven lies, and how hard one is pressed into the seat.

| Cabin | Feels like | Read from |
|---|---|---|
| Heron | a courier's place of work: bronze hoops, oxblood leather, letters under a strap | three round dials, a storm glass |
| Swift | worn, not entered: hardly any frame, dark silk, thin pale ribs | thin arcs and strings that tremble |
| Lammer | the bridge of an old ship: many panes, horn and rope, wide | a tall column, great slow pointers, a plumb bob |
| Shrike | behind a mask: black plates, a narrow view, a ring to aim with | small red-lined dials; the ring closes as the lock does |

**The head is alive:** it sinks when pulled up hard, leans, looks into the turn and after a raider that sweeps past.
The calm camera takes most of that away.

**Changing over:** a button at the upper right, V, or Y on a gamepad, at any time in flight. It is remembered. The
title, landings and results are always seen from outside.

**Cost:** one more draw with the shader the aircraft already have, and it covers sand that then need not be drawn.
The cabin of what one flies is made ready a little in each picture, so changing over never waits.

## Step 5 in detail: on foot

Asked and answered on 24 December. "Owner" marks the answers, the rest are calls. (Walking inside havens stays out of 1.0.)

**What it is for:** a breath between two flights. **Quiet and lonely** out there (owner), wild inside the storm, golden after it.
What would spoil it: hurry all the time, marks and arrows on the picture, a place that is the third of its kind in a row.

**Getting out.** Whoever stands still on the sand can climb out: a button, E, or A on a gamepad. The wings fold. One stands beside
the aircraft at eye height, 1.7 m, in the same world: nothing is loaded, nothing cut. The same button leads back in.

**Walking.** Phone: the left thumb walks, the right one looks round. Computer: WASD or arrows and the mouse. Sand is heavy: slow up a
slope, sliding down a steep one, faster with Shift or the stick pushed right out. Where something can be done a thin ring shows in the middle
of the picture; one holds the right thumb, the mouse button or E until it is done. Footprints stay until the storm takes them.

**What one sees of oneself** (owner): only what one carries, and one's shadow. No hands.

**The storm waits a little:** while one is out it comes on at a quarter of its pace. One sees and hears it all the time. Whoever is caught
by the wall away from shelter has about twenty seconds to reach the aircraft, a wreck or a cave; then the journey ends.

**Places** (owner: crashed couriers, a stranded giant, caves; few and perfect rather than many). One or two lie near the way of a leg. From the air
one finds them by a torn sail that beats in the wind, a glint in low sun, birds that circle: never by a mark on the picture.

- *Crashed couriers:* half buried, a wing standing up as a sail. Each lies another way, of another aircraft.
- *The stranded giant:* an old carrier as long as a street, broken in two. One walks in with a lamp; light falls through holes in the hull.
- *Caves:* cool and dark, sand blown in, old drawings, forgotten stores. Shelter from the storm.

**What one finds** (owner: parts, lost cargo, rarely something that improves the aircraft for this journey; no story objects):

- *Parts* mend one damaged place each. *Cargo* is one crate, carried before one's eyes, which slows one down; the next haven pays for
  it. *A rare part* is one of the improvements the havens offer. All of it lies there as a thing one can see, never as a list.

**Repairing** (owner: go to each damaged place). Harm to the aircraft shows: torn cloth, a bent rib, a loose cable, up to five places. One goes round, holds
at each for a few seconds and sees it stitched or hammered straight. Without parts one can still tie up one place roughly.

**Letting the storm roll over one** (owner: hold on by hand). Four ropes from nose, tail and both wings to pegs one drives into the sand; the lee of a rock
helps. Then the wall comes: about a minute, hardly six metres of sight, wind that pushes. Ropes tear loose with a crack, one
feels one's way along the others and makes them fast again. Every loose rope costs harm. Fewer pegs than four: more tear.

**Afterwards** (owner): it is calm, the air clear and golden for a minute or two, all tracks are gone, and close by the wind has laid something bare. Then
the next wall rises behind, a little faster than the last.

**Raiders** (owner): only one that was hunting already. It circles over the place and leaves if one keeps still or in the shade.

**Sound:** steps, breath, cloth, wind at the ear, the storm far off. The music falls silent.

### Approaches

1. **The same world, another body (chosen).** The walker is a second way to move through the desert that is there: same sand, light, storm, rocks. Nothing
   loads, one sees one's own aircraft standing in the dunes and the storm behind it. The sand needs finer detail close by, and places need solid walls.
2. *A small stage of its own for each place:* easier to make fine, but it cuts one out of the desert, and that is the point of getting out.
3. *Seen from behind:* needs a person that moves perfectly from all sides. The owner wants first person.

### Order, each with a link

1. Get out, walk, the sand from close by, footprints, the aircraft from the ground, its damage and mending it.
2. Crashed couriers and what one finds.
3. Ropes, the storm rolling over one, the calm, the next storm.
4. The stranded giant and caves with a lamp; hiding from a raider.


## Step 6 in detail: the way to 1.0

Asked and answered on 24 December. "Owner" marks the answers, the rest are calls.

**What it is for:** the game is there; now one has to find into it, come back tomorrow, and meet others in it without ever being online together.
What would spoil it: menus, a school that lectures, a daily run one has to study, marks all over the desert.

**The title** stays what it is: the aircraft in the light, one tap and one flies. Under the name four words in thin letters: *Journey*, *Today*, *School*,
*Free flight*. Whoever opens Sandwake for the very first time is asked one thing (owner: let them choose): *Learn to fly* or *Fly right away*.

**Flying school** (owner: follow the teacher). An old courier in a much-mended Heron flies ahead and one does as it does. Six lessons of 30 to 60
seconds, one short line each: beating and gliding; leaning round rocks; folding, diving and what the speed gives back; warm air without a beat; landing on
a haven's table; the edge of the storm, then down into the sand and four ropes. The teacher waits for whoever falls behind and never scolds. A lesson is done
when one has stayed with it. Each can be taken alone and again. No points, no raiders, nobody dies: after a crash one is behind the teacher again.

**The daily run** (owner: until one crashes, three tries, the day decides the aircraft). From 00:00 UTC on everybody has the same start, hour, storm, offers,
raiders and aircraft, also one that is not earned yet. The best of three counts and goes on the list. A try is used up with its first haven or its crash, so
a false start in the first half minute is given back. After three one can fly the day again, without it counting.

**Crash sites** (owner: land and salvage). Where others came down today in the daily run their aircraft lies as a wreck, with the Toki name on a stamped
plate. One can land there and take one thing: a bundle of parts or the cargo it carried. At most a dozen on a leg, never at a haven's table, chosen so that they are spread out.
A tiny server of its own keeps them (Cloudflare, like the rooms of Coastr): day, place, aircraft, leg, name; nothing else, and all of it is deleted after a day. Without
a connection there are none, and the game says nothing about it.
*To know:* the server cannot check a name. It lets through letters and digits only, at most 20, and few from one address; still somebody with bad intent
could send a wrong one. Toki's privacy text needs one sentence about it; the owner gets it written out.

**Free flight** (owner: photo mode, storm on or off, places on the map; no flock). One chooses the aircraft, the hour, one of the eight starts and whether there is a storm;
it plays along but never ends the flight. A map shows havens, caves, the giant and couriers within some twenty kilometres; tapping one sets it as the goal. Photo
mode stops time: the camera moves freely, the hour can be turned, the picture is saved without anything written on it.

**Sails** (owner: earned by deeds). Three for each aircraft, twelve in all, painted by the game itself: patterns of our own world (storm spiral, feathers, haven
signs), never a flag. Chosen on the title below the aircraft. Each for one deed that suits it, told in a few words as long as it is not done.

**Deeds on Toki** (owner: a mix). Twenty: ten moments and finds (first haven, the drawings in a cave, the cabin of the giant, a storm that rolled over one, a raider that
gave up, a stranger's cargo brought home, a flight through the gap of the giant, a night landed, mended in the last light, a rare part), ten of skill (third, fifth and
eighth haven, 5,000 and 15,000 points, three soft landings in a row, a leg without a beat in warm air, all six lessons, three days of the daily run, all twelve sails). Five of them say
only a hint until they are done.

**Lists** (owner): best journey; today (Toki's list that starts anew each day); farthest, by havens reached.

**Music** (owner: two more pieces, about 3,000 credits): one for the golden calm after the storm, one for the title and the nights. Same voice as the two there are.

**Toki:** `toki.json` in both languages, a cover and five pictures out of the real game, the publishing workflow as in the owner's other games. All of it lies on the branch;
nothing goes to `main` before the owner has said that this is 1.0.

### Approaches

1. **All modes are the one flight there is, with other rules (chosen).** A mode is a small table: where, when, which aircraft, what ends it, what counts. School, day and free
   flight reuse course, storm, places and havens, and everything learned about smoothness stays true.
2. *A game of its own for each mode:* freer, but four times the faults.
3. For crash sites: *Toki's own sharing of creations* instead of a server. It would need nothing new, but every crash would lie as an entry in the game's gallery and stay there.

### Order, each with a link

1. The title with its four ways, and the flying school.
2. The daily run with its three tries, and the crash sites (first with made-up ones; the server is put up only after the owner's yes).
3. Free flight with map and photo mode.
4. Sails, deeds, lists, music, everything for Toki. Then the whole game is played through and checked once more: that is the candidate for 1.0.
