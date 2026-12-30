# Saadman Sakif — portfolio

Personal site of Saadman Sakif, a software developer in Chattogram, Bangladesh: a 2D site with two sides, and a garden to walk through in 3D. The site before this one, with its 3D island, is on the `legacy` branch.

## Stack

- [Next.js](https://nextjs.org) 16 (App Router, Turbopack, React Compiler) and React 19
- Tailwind CSS 4
- three.js for the garden
- GSAP (ScrollTrigger, SplitText) and Lenis for animation and scrolling
- Zod for validation

A CMS (Payload, Postgres and Cloudflare R2) and a contact form (Resend and Cloudflare Turnstile) come next.

## Getting started

Requires Node.js 22 or newer.

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open http://localhost:3000.

## Scripts

| Script              | What it does                                    |
| ------------------- | ----------------------------------------------- |
| `npm run dev`       | Start the dev server                            |
| `npm run build`     | Production build                                |
| `npm run start`     | Serve the production build                      |
| `npm run lint`      | ESLint (`lint:fix` to apply fixes)              |
| `npm run typecheck` | Generate route types, then type-check           |
| `npm run format`    | Format with Prettier (`format:check` to verify) |
| `npm run check`     | Type-check, lint and format check in one go     |

## Structure

```
src/
  app/(frontend)/     The 2D site (its own root layout)
  app/(garden)/       /garden, the game (its own root layout)
  assets/site/        The front's pictures, day and night; imported, so a changed one gets a new address
  components/site/    The 2D site: two sides and the cut between them
  components/garden/  The game: engine/ and hero/ in plain three.js, screens/ in React
  content/            Typed content; seeds the CMS later
  lib/                Shared helpers; garden.ts says which place holds what
  styles/             globals.css (tokens), site.css (the 2D site)
  env.ts              Validated environment variables
public/garden/        The garden's shapes and baked light; evening/, hall/, dojo/, lake/, street/ and people/ are fetched late
backup/               His earlier models: old moves, and before he was refined
```

## The 2D site

Two sides and one red cut. The day side is ice grey and holds his work; the night side is obsidian and holds his games and 3D. Racing red is the cut and the line under an action, nothing else. `site/cut.ts` moves the cut, `site/cut-stage.tsx` holds a scene that has two sides.

The 3D page shows the renders of what stands in the garden, set by set. To add one, put a `.webp` into `public/images/renders` (2560×1440 wide, 1200×1500 for a figure on `#060607`) and name it in `content/renders.ts`.

## The garden

`/garden` is his home as a place to walk through. Seven places hold his work; each has a desk with a stamp for the stamp book. When the book is full, evening falls.

- **Words** come from the content through `lib/garden.ts`: which project lies where, the years on the milestones, the lines of the film at the end.
- **`engine/game.mjs`** starts everything and runs once a frame. It knows nothing about projects or panels; it reports what happens through `tell`, and `garden.tsx` draws the words.
- **Light** was worked out once in Blender and lies in the pictures in `public/garden`. What is live: water, haze, plants, his shadow, him. For the evening, `evening/` holds how much brighter or darker every spot gets, so the change runs as one movement.
- **What lies outside the fence** (`engine/outside.mjs`) is where one really gets to: the hill with the dojo, the lake with its gate, the festival street, and the woods between them. They are light shapes that take their colours from one picture rendered from the middle of the garden (`near.avif`, `near.bin`); what is still farther off is `pano.avif`, with `far.bin` for how far off it is and for the morning's sky. In the evening fireworks go up over the town (`engine/afar.mjs`).
- **From the air** it all has to be there from every side. `above/` holds pictures of the land taken from high up, and in `backs.bin` lie the backs of roofs and walls, which nobody on foot can see (`engine/backs.mjs`). Round the festival street stands a whole town (`engine/town.mjs`). At the end of the sky a cloud takes him in, and he comes out of it over the next place.
- **Keyboard, mouse, touch or gamepad** (`engine/controls.mjs`): every game and every panel can be played with each of them, and the screen names the buttons of the one in his hands (`screens/parts.tsx`, `roam.ts`).
- **Places and paths** are in `engine/places.mjs`, the camera in `engine/follow.mjs`, all sound in `engine/sound.mjs`, the film's shots in `engine/ending.mjs`.
- **What he does with his hands** outside the games: he walks up to it by himself (`engine/errand.mjs`), stamps the sheet on a desk (`engine/stamping.mjs`) or rings the bell at the shrine and bows (`engine/bell.mjs`).
- **Games** each have a file in `engine/games/`, fetched the first time somebody plays, and their words in `screens/games/`. A game takes over the camera, the keys and the pace of time (`start`, `stop`, `update`, `look`, `key`); `play` and `leave` in `game.mjs` go in and out through black. Moves only one game needs are in `public/garden/moves/` (glTF, gzipped). What stands about to be played with is in `engine/things.mjs`.
  - Bamboo yard: rows to cut by pressing keys in order, then a man of straw. The sword is out, through and home again; only then does anything fall.
  - Pond: fishing, with nine kinds of koi and one thing that is no fish.
  - Smithy in the workshop: heat, hammer and cool a blade. The last three hang on the wall.
  - Potter's wheel beside it: shape the clay with the mouse, pour a glaze over it, fire it. The last six stand on the shelf.
  - Porch: a koto to play freely, or along an old song.
  - Hall, kit table: a war machine to build, another one every time. He cuts each part out of its frame and presses it on (`cutters.mjs`). A number says which machine it is, so a number is all that has to be remembered (`games/boxes.mjs`): first the six that were drawn, Kite, Bastion, Mantis, Ronin, Barrage and Wraith, then the same in seven other sets of colours, some with parts of several, and now and then Kuro-Oni itself. The six were built in Blender piece by piece and lie in `public/garden/machines`; `drawn.mjs` opens and paints them, `joined.mjs` puts their pieces together, as the parts of a box or as a machine that moves. Numbers below a million are older ones that `mech.mjs` works out from the number alone. The last twelve stand in the cabinet.
  - Hall, computer: programs for the garden in plain sentences ("When he jumps, it snows."). `wishes.ts` has the words, `engine/wishes.mjs` makes them come true.
  - Hall, two arcade machines: `carts.mjs` holds their games, drawn pixel by pixel.
- **The hall** lies under the workshop and has a light, a floor and a camera of its own (`engine/hall.mjs`). It's fetched when he comes near the lift (`engine/lift.mjs`). Down there the page changes from cream and amber to ice and red.
  - The dock behind the lift (`engine/vault.mjs` is how it looks, `engine/dock.mjs` what happens there): four suits in glass cases round a platform, and four big swords on a rack. He takes one of each, walks to the middle and powers up. He sinks into his iai stance, the scabbard grows into the big blade, the suit forms from his heart outwards, and the mask comes last. <kbd>Space</kbd> twice, and he goes up through the shaft and out of a lid in the lawn (`engine/hatch.mjs`). Any key cuts the scene short.
  - The lab (`engine/lab.mjs`): a table that draws the machines and suits in lines of light, two robot arms that build a small machine and weld it together, and a reactor that flares when he powers up. In the shooting range the plates count what hits them (`engine/range.mjs`). The three screens of his computer show what is going on (`engine/screens.mjs`).
- **Places beyond the fence** are fetched when he comes near the way there, one at a time (`BEYOND` and `WAYS` in `game.mjs`). `engine/site.mjs` is what they have in common: their own shapes, light, sun, sky, plants and map; the garden and they share `engine/land.mjs`.
  - The dojo on the hill (`engine/dojo.mjs`), behind the little gate in the north-west: steps under red gates, and a terrace where the sun is just going down. There he fights the machines he has built, the newest first, then the six, and then strangers with parts of several (`engine/games/duel.mjs`). Hold and let go in time, stop blow after blow, get out of the way of what shines red, cut when it has lost its balance; the last cut decides. Each of the six has its own way to fight (`styles.mjs`): two swords, blades of light, a shield and a cannon, a rifle from far away, two machine guns, or daggers out of nowhere. What they shoot he cuts out of the air, and just in time it flies back. `foe.mjs` is what a machine can do in a duel, `blows.mjs` how a blow goes, `puppet.mjs` and `armed.mjs` how it stands, holds on and walks. `flair.mjs` draws the slash every blade leaves. The names of those he has beaten hang on the wall (`plates.mjs`), in Bangla, drawn with Galada (SIL Open Font License).
  - The lake (`engine/lake.mjs`), behind the west gate and always by night: a great gate in the water and seven stone lanterns. The far shore is a picture that knows how far off everything in it is, so it moves rightly as one goes about (`nightF` in `lake-shaders.mjs`). There are two of these pictures: from the middle of the lake, and from its bank for whoever stands there and looks back at the garden (`engine/bank.mjs`, the files `bank*` in `public/garden/lake/`). `engine/water.mjs` swings the water, `engine/spray.mjs` throws it into the air.
    - On foot he comes to a jetty with a rowing boat (`engine/boat.mjs` is how it swims, `engine/games/boat.mjs` what he does in it). Out there he writes on a paper lantern with a brush and puts it on the water; the last twelve stay (`engine/floats.mjs`). On the islet stands a bench under an old cherry tree. The brushes are Yuji Boku and, for Bangla, Galada, both in `public/garden/pens` (SIL Open Font License).
    - From the hall he gets there in Kuro-Oni, the black demon (`engine/games/wade.mjs`): it rises out of the water, wades, glides, flies and lights the lanterns with its blade. A katana sits in its greatsword (<kbd>V</kbd>), two cannons lie behind its shoulders (hold <kbd>R</kbd>, let go), and the tail strikes too (<kbd>Q</kbd>). When all seven lanterns burn, something comes through the gate (`engine/dragon.mjs`); later it also finds him in the boat. `titan.mjs` is how it moves, `oni.mjs` how it stands and holds its blades, `oni-moves.mjs` its blows. It was drawn in Blender, piece by piece, and comes as `public/garden/machines/oni.bin` (`games/drawn.mjs` opens it).
  - The festival street (`engine/street.mjs`), through the great gate in the south, a night market by a river. The signs are in Bangla and Japanese, drawn with Galada and Yuji Boku. Almost sixty people walk, look, talk and dance there (`engine/people.mjs`): one drawing for all of them, their moves in a texture, kimonos and masks by chance. They make way for him and never walk through him.
    - The drum in the tower (`engine/games/drum.mjs`): lanterns glide along a cord, he strikes when one is in the hoop. <kbd>F</kbd> <kbd>J</kbd> are the skin, <kbd>D</kbd> <kbd>K</kbd> the rim. The dancers in the square go by his beat.
    - Goldfish to catch with a hoop of paper that tears (`goldfish.mjs`). They live in the pond at home from then on. What he wins with the cork gun (`shoot.mjs`) stands on a board in the workshop (`engine/treasures.mjs`).
    - A bowl of noodles as one likes it, eaten to the last drop (`ramen.mjs`).
    - Eight masks to choose from, one of them Kuro-Oni's own face (`masks.mjs`). He ties one on himself; <kbd>G</kbd> pushes it to the side of his head and takes it off, everywhere.
    - A tube of bamboo that spits fire while the fireworks go up over the river, and then as many shells as one likes, wherever the mouse points (`works.mjs`, `engine/fireworks.mjs`).
- **Less motion**: whoever asks their computer for it gets cuts instead of camera flights, and nothing sways or shakes.
- **What a visitor found** stays in their browser (`memory.ts`). To start over: `localStorage.removeItem("sakif-garden")`.

Phones get a picture and the way to the site.

## Him

`public/models/sakif.glb` holds his body, 34 moves and poses (those for the games lie in `public/garden/moves`), 16 movements of his face, and the cut of his coat and cloak. It's made with Blender and scripts that aren't in this repository.

- **Moves**: `hero/walker.mjs` picks and blends them. The timings are there too: when a cut lands, when the next may follow, when the blade is home.
- **His sword** has one key. Drawn, one cut flows into the next, five of them. In the scabbard it comes out for every cut and goes straight home again, and what it went through falls when it clicks. Tap for a quick cut, hold and let go for a heavy one.
- **Four skills of his sword** (`engine/skills/`). <kbd>1</kbd> throws a crescent that cuts whatever stands in its way and leaves a furrow. <kbd>2</kbd> is a storm of cuts: the light goes, he is in eight places at once, and nothing falls until the sword is home. <kbd>3</kbd> is a leap that breaks the ground open; in flight it is a fall out of the sky onto his blade. <kbd>4</kbd> sends a dragon of red light round him and away. On a gamepad the right trigger is held for them. `index.mjs` says what happens when, the others draw one thing each: `crescent`, `scar`, `storm`, `ghosts` (what the eye still sees of him), `quake` and `wyrm`. Their moves are in `public/garden/moves/skills.bin`.
- **Out of the way**: a right click, <kbd>K</kbd> or <kbd>X</kbd> throws him two and a half metres to where he is steered, also out of a cut; the next cut can follow at once.
- **His metal arm** is a weapon (`engine/weapon.mjs`). Tap <kbd>R</kbd> for a shot out of the open palm, also on the run. Hold it and the arm becomes a cannon that loads until the key is let go. <kbd>V</kbd> makes it a blade: with the sword at home he fights with the arm, with the sword drawn with both. Its lines show how much is left in it. `arm.mjs` lets its plates fly from one shape into the other, `blast.mjs` draws what comes out, `targets.mjs` says what it can hit in the garden: bamboo, the men of straw on the lawn (`dolls.mjs`), the pond, the bell and the blossoms. In a duel a shot throws a machine out of its blow, and every blow he stops fills the arm again. In the festival street, among people, he only shoots into the sky, and it opens there as a firework.
- **The mask in his collar** (`engine/fang.mjs`): <kbd>N</kbd> brings it out and sends it back. It comes as hundreds of splinters that climb out of the collar on both sides, run round his jaw and lock in the middle; in the end it's one smooth piece, thin and close to the face, with a line of light that is a closed mouth with two fangs. His beard lies flat under it meanwhile. `engine/nano.mjs` does this for any set of plates in such a file.
- **He flies** (`engine/wings.mjs`), once he has powered up at the dock: <kbd>Space</kbd> twice, everywhere under the open sky. <kbd>Space</kbd> goes up, <kbd>C</kbd> down, <kbd>Shift</kbd> flat out to where the lens looks. `flyer.mjs` says where he is and how fast, `hero/flight.mjs` how he holds himself up there. Slowly down he lands on his feet, quickly on one knee, and on any roof too: `above.mjs` looks at a place from straight above, once, and knows then how high everything reaches. Sword and arm work up there, and a right click rolls him aside. <kbd>Z</kbd> takes the suit off.
- **Four suits** (`engine/gear.mjs`): Kuro-Oni, the knife wings, the jet and the halo of blades. Each is a whole set, with its own arms, legs and back. Kuro-Oni's two cannons turn round and become engines, and its tail steers. The knife wings beat, close when he is fast and hang behind him like a cloak when he walks. The jet has two slim engines and a swept wing that folds. The halo is a ring with six great blades that float behind him: a star, a pair of wings, or a tail, depending on what he does. Without a suit he wears his crimson arm and legs. `suit.mjs` and `nano.mjs` let the plates come out of his collar, `armour.mjs` changes arms and legs: before the wave the old plates let go and whirl round him, behind it they lock again in the new shape. The plates lie in `public/garden/armour` (`suit-*.bin`, `set-*.glb`), on the bones of his model file. Every arm has a blade of its own, and a cannon that shoots in its own way.
- **Four big swords** (`engine/great.mjs`): the long sabre, the frame blade, the spine blade and the cleaver. While a suit is on, his katana grows into the one he took from the rack each time he draws it, and shrinks again on its way home. Any sword goes with any suit. They lie in `public/garden/armour/sword-*.bin`.
- **Hands**: `hero/hands.mjs` puts them exactly where a thing is and closes his fingers round it, whatever the move under it does. A game hangs itself in with `walker.act.fit`, anything else with `walker.fit`.
- **Face**: `hero/face.mjs` mixes the 16 movements into ten emotions, blinks, and turns his eyes. `engine/game.mjs` says when he feels what; photo mode lets the visitor choose.
- **Coat and cloak** are real cloth: `hero/cloth.mjs` works out every point of it live, `hero/dress.mjs` tells it where his body, arms and scabbard are. <kbd>H</kbd> puts the cloak on, then the hood up, then takes both off.

Walking and running come from recordings of real people: The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217.

## Sounds

Everything one hears was recorded or composed by somebody, and is cut and packed into `public/garden/sound`. All of it is in the public domain or under CC0, so nothing has to be paid or asked for. Thanks to those who gave it away:

- **Kenney**: Impact Sounds, RPG Audio, Sci-fi Sounds, Interface Sounds (steps, cloth, books, blades, the engine and thrusters of the war machine, the shots of his arm, the dock)
- **rubberduck** on OpenGameArt: 100 CC0 SFX, 100 CC0 SFX #2, 100 CC0 metal and wood SFX, 80 CC0 RPG SFX, 40 CC0 water SFX, 25 CC0 bang and firework SFX, 25 CC0 mud SFX, 75 CC0 breaking, falling and hit SFX, 30 CC0 SFX loops
- **Ben Burnes** (abstractionmusic.com): cutters, plastic lids, cubes, knives, keyboards, toolbox, ratchets, spring blades, fans, books, swishes, blades out of their sheaths, a cello; also the hiss of the quenched steel and the hydraulics of the dock from the MM Retro Arcade Sounds Pack
- **Versilian Studios** (VCSL, Sam Gossner): the strings of the koto (a đàn tranh), tenor recorder, anvil, gongs, brake drum, bells, finger cymbals, bass drum, tom, frame drum, claves, slit drum, woodblock, ratchet
- **Freesound**: bush warbler in Yokohama (warukunai), forest birds at Fujinomiya (florianreichelt), bamboo at Yukinoura (RutgerMuller), crickets (ES335-001), a pond from below (odilonmarcenaro), birds (kvgarlic), stream (gluckose), wind (felix.blume), night woods in Pennsylvania (widgetstudios), tree frogs in Petrolia (CVLTIV8R), an owl in Brittany (bruno.auzet), water against a boat (Falcet)
- **SoundKit** by Soundza: corks, torn paper, a glass, clapping hands
- **SoundBible**: the voices at the stalls ("Restaurant Ambiance", public domain)
- **OpenGameArt**: fire (PagDev), waves (RandomMind), rain (Ylmir), storm (Luke.RUSTLTD), grass (Fantozzi)
- **Juhani Junkala**: "Level 1" and "Stage Select" on the two arcade machines, and the noises of their games (512 Sound Effects)

Some of it is new music on those recordings: the melodies of the evening, the koto and the lake, and the festival's dance with the song he drums to. The echo of the garden and the hall is worked out by code.
