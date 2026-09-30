# Saadman Sakif — portfolio

Personal site of Saadman Sakif, a software and game developer in Chittagong, Bangladesh, built around real-time 3D and motion.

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
  app/(frontend)/   Public site (its own root layout)
  content/          Typed content; seeds the CMS later
  lib/              Shared helpers (cn, GSAP setup)
  styles/           Global CSS and design tokens
  env.ts            Validated environment variables
public/images/      Project covers and portrait
```
