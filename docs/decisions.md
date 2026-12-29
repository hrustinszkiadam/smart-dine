# Decisions

Where the build differs from the original plan, and why.

## Local databases

`docker-compose.yml` starts PostgreSQL and Redis, so a new developer needs nothing else. If PostgreSQL already runs on port 5432, start only Redis with `docker compose up -d redis` and create a `smartdine` database in the existing server.

## PostgreSQL 18

Neon offers 14 to 19, but databases created through Vercel get 18 and can't choose. `docker-compose.yml`, the tests and CI use 18 as well, so they match production.

## API entry point

Vercel looks for `main`, `app`, `index` or `server` in `apps/api/src` and takes the first one, whatever the configured `entrypoint`. The file must import from `@nestjs` itself. So `main.ts` creates the app, and no other file may have one of those names.

## Hourly run

Vercel limits the older `crons` setting to one run a day on the Hobby plan. The newer `schedules` setting allows an hourly run, so that is what this project uses.

## API_URL is only available at runtime

Vercel doesn't resolve service bindings during a build. The web app reads `API_URL` when it handles a request and never while it builds.

## Image settings are in vercel.json

With several services, Vercel ignores the `images` settings Next.js builds and answers `/_next/image` with 404. The top-level `images` setting turns resizing on. Its sizes, formats and paths must allow everything `next/image` asks for, so change both together.

## Phase 1 experiments

Run on Vercel previews on 29 December 2026.

| Question                                                                                   | Result                                                                                                                                                                                               |
| ------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Does ESM NestJS, built with TypeScript 7, run as a Vercel Service with workspace packages? | Yes. The entry file must not wait for `listen()` at its top level, because Vercel completes it only after the file has loaded                                                                        |
| Does Socket.IO work through it?                                                            | Yes. Vercel closed both connections after about 5 minutes, and they reconnected and exchanged messages again. Both clients were on one instance. The test with two instances runs in `apps/api/test` |
| Does the restricted database role work through Neon's pooler?                              | Yes. The policy hid the row, and the role and setting were gone in the next transaction on the same connection                                                                                       |
| Does each preview get its own database?                                                    | Yes. A migration on a branch created a table that never appeared in production                                                                                                                       |
| Can Next.js call the API through the binding, for free?                                    | Yes. The home page shows live API data. The usage page has no charge, and Hobby pauses a project instead of billing it                                                                               |

No fallback from the plan was needed.

## Shared Redis

Upstash's free plan has one database, so previews share it with production. Every key and channel starts with the environment, and with the branch in previews.

## Swagger UI from a CDN

Vercel leaves out the files that Swagger UI loads at runtime, so `/api/docs` gets them from jsDelivr, pinned to one version.

## The language cookie

next-intl sets its cookie on every `/hu` visit. `proxy.ts` removes it, so that only the language switch remembers a choice.

## Rooms are stored with their walls

The plan's schema only has tables. The floor plan also needs the outline of the room, windows, doors, the bar, the kitchen and plants, so that guests recognize where they will sit. `roomSchema` in `packages/contracts` describes them, and each restaurant will store one.

## The language and theme switches

- The theme lives in `data-theme` on `<html>`. A small script in the head sets it, because reading the cookie on the server would make every page uncacheable.
- WebKit doesn't store `Secure` cookies over plain HTTP. The browser tests for remembered choices therefore run in WebKit only against a deployment.

## Design pages

`/design` shows every control and the mockups. It exists in development and previews, and returns 404 in production.

## One axe rule doesn't fit the floor plan

`label-content-name-mismatch` wants the text drawn on a table to appear word for word in its spoken name. A table shows "3" and "4", and its name is "Table 3, 4 guests, Seated, 4 seats". Both facts are in the name, so WCAG 2.5.3 is met, but the rule can't tell, and in Hungarian ("3. asztal") it never could. Automated checks skip this rule for the plan's tables only.

## Made-up restaurants are seeded on every deploy

- The API's build runs `db:seed` after the migrations, so every preview and production has the same 15 restaurants. A slug that already exists is skipped, so later edits stay. A change to the seed therefore doesn't reach a restaurant that is already there.
- Street names were checked against OpenStreetMap and don't exist in their city. The coordinates are in a public square or park. We found no official range of fictional numbers for Hungary or Austria, so every phone number has a 0 after the area code. As far as we know, no local number starts that way.

## Share images have their own routes

Next.js's `opengraph-image` file would put `/en` in the address, which redirects, and can't describe the image in both languages. `share-image/route.tsx` avoids both, and `pageMetadata()` links to it.

## Only production is open to search engines

`robots.txt` and the `noindex` tag follow `VERCEL_ENV`. A local build that should pass Lighthouse's SEO checks therefore needs `VERCEL_ENV=production` and `APP_URL`.

## Public pages load more JavaScript than planned

The plan allows 150 KB compressed. The pages load 238 to 266 KB, and React and the Next.js router alone take about 120 KB of it. Lighthouse CI warns about this size and fails on every other target from the plan.
