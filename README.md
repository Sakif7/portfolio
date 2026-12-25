# Saadman Sakif — portfolio

Personal site of Saadman Sakif, a software developer in Chattogram, Bangladesh: a 2D site with two sides, and a garden to walk through in 3D.

## Stack

- [Next.js](https://nextjs.org) 16 (App Router, Turbopack, React Compiler) and React 19
- Tailwind CSS 4
- three.js with React Three Fiber, drei and postprocessing
- GSAP (ScrollTrigger, SplitText), Motion and Lenis for animation and scrolling
- Zustand for shared client state, Zod for validation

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
  components/site/    The 2D site: two sides and the cut between them
  components/garden/  The game: engine/ and hero/ in plain three.js, screens/ in React
  components/canvas/  The first island, still open from the foot of the site
  content/            Typed content; seeds the CMS later
  lib/                Shared helpers; garden.ts says which place holds what
  styles/             globals.css (tokens), site.css (the 2D site)
  env.ts              Validated environment variables
public/images/site/   The front's pictures, day and night
public/garden/        The garden's shapes and baked light; evening/ is fetched late
scripts/moves/        Makes his moves and poses
backup/               His model with the old moves
```

## The 2D site

Two sides and one red cut. The day side is ice grey and holds his work; the night side is obsidian and holds his games and 3D. Racing red is the cut and the line under an action, nothing else. `site/cut.ts` moves the cut, `site/cut-stage.tsx` holds a scene that has two sides.

## The garden

`/garden` is his home as a place to walk through. Seven places hold his work; each has a desk with a stamp for the stamp book. When the book is full, evening falls.

- **Words** come from the content through `lib/garden.ts`: which project lies where, the years on the milestones, the lines of the film at the end.
- **`engine/game.mjs`** starts everything and runs once a frame. It knows nothing about projects or panels; it reports what happens through `tell`, and `garden.tsx` draws the words.
- **Light** was worked out once in Blender and lies in the pictures in `public/garden`. What is live: water, haze, plants, his shadow, him. For the evening, `evening/` holds how much brighter or darker every spot gets, so the change runs as one movement.
- **Places and paths** are in `engine/places.mjs`, the camera in `engine/follow.mjs`, all sound (made in code, no files) in `engine/sound.mjs`, the film's shots in `engine/ending.mjs`.
- **What a visitor found** stays in their browser (`memory.ts`). To start over: `localStorage.removeItem("sakif-garden")`.

Phones get a picture and the way to the site.

## His moves

`public/models/sakif.glb` holds 28 moves and poses. They are written as numbers over time in `scripts/moves/moveset.mjs`; its first lines say what each number means. After a change:

```bash
node scripts/moves/bake.mjs cut_1                     # only that one (no name: all)
node scripts/moves/bake.mjs --raw sakif-blender.glb   # also a copy for Blender
```

It prints how far each wrist bends, leans and turns, and whether an arm falls short or a foot slides. The world's timings (when a cut lands, when the blade leaves the scabbard) are in `combat.ts` and `player.tsx`, next to the names of the clips.

Walking and running come from recordings of real people: The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217.
