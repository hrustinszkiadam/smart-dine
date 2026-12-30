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

## Sign-in

- Better Auth is mounted directly, and only the five routes in `authRoutes` answer. The rest of its routes would be reachable without anyone having thought about them.
- Guests need no account. Holding a table signs them in anonymously, and signing in with Google later moves their reservations over. Google is the only provider for now. The plan also had GitHub.
- With the cookie of an ended session, Better Auth 1.7 answers a sign-in with 200 but removes the new cookie. The access guard therefore clears a dead cookie, and the site asks `GET /me` before signing anyone in.
- The rate limiter is a few lines on the Redis connection the API already has, instead of `@upstash/ratelimit`, which needs Upstash's HTTP address and doesn't run against a local Redis. When Redis is down, requests go through without a limit.

## Booking

- A hold lasts 10 minutes. After that, it can still be confirmed as long as nobody else has taken the table, because a slow typist does no harm. That is why `expired` can change to `confirmed`.
- A transaction locks the guest first and then the tables in the order of their ids, so that two guests who swap tables can't wait for each other. The exclusion constraint has the last word.
- Limits count per address: 20 holds a minute and 40 confirmations an hour. A determined visitor can still fill a restaurant, because guests need no account. That is acceptable for made-up restaurants.
- Party, day, time and table are in the page's address. What the guest types is in the tab's session storage. Both survive a reload and a change of language.
- An unknown restaurant's booking page answers its first visit with 200 and the not-found page. It can't be fully static, because it depends on today's date, and search engines are told not to index it.

## Hourly cleanup

`vercel.json` calls `POST /api/v1/maintenance/cleanup` every hour. It expires old holds, removes guests' details 30 days after their visit, and deletes ended sessions and the anonymous accounts that nobody can open any more.

## Tables, orders and bills

- Whoever sits at a table has a reservation. Walk-ins get one without a guest account that starts now and ends before the next one, so the exclusion constraint also protects them. Seating opens the bill in the same transaction.
- A bill is `paying` once the guests ask for it, not only during an online payment. Nothing can be ordered or cancelled meanwhile, and staff can reopen it.
- Closing a bill sends the total that the cashier saw. If it has changed, the API answers `OUTDATED`.
- The kitchen moves whole tickets, and one step back is allowed, which is how its undo works. Each move sends the ticket's `version`, so a press on an outdated ticket changes nothing.
- Closing a bill leaves its unfinished orders in the kitchen, because guests may pay before their food is ready.
- The floor view has no undo. Actions that can't be taken back ask first.

## Live updates

- Events say only that tables or tickets changed. The screen then loads its state over REST, so a lost, repeated or late event does no harm.
- An event counts as handled only once Redis has it. Socket.IO doesn't report that, so the API asks Redis a question on the same connection and waits for the answer.
- A screen that nobody has touched for 10 minutes and that got no event disconnects, as the plan wants. In a quiet kitchen this hides new orders, so the kitchen waits an hour and then says so across its full width. It can't stay connected forever, because one forgotten screen keeps a server running and would use up Vercel's free memory allowance within days.
- `next start` redirects an address that ends in a slash, which breaks a websocket. Both sides therefore leave Socket.IO's trailing slash out.

## Ordering by QR code

- The code's address holds a random token. The database stores only its hash, and a policy compares it with the token of the request, so a phone can read and extend one open bill and nothing else. Closing the bill ends it.
- A phone listens to the events of the whole restaurant. They say only that something changed, and what it loads afterward is limited to its own bill.
- A guest's order has no entry in the audit log, which records employees. Its ticket says that it came from a guest.
- Sending an order again with the same key answers with the first one, so a lost answer never cooks a meal twice.

## The demo

- A demo is built from the seed's code, not copied from rows in the database, so nobody's edits can end up in it. It is an unpublished restaurant whose only member is the visitor. Members can read and book a restaurant that isn't published.
- Creating and deleting a whole restaurant needs the owner role. Only `DemoService` and the hourly cleanup do it.
- The token of the visitor's table is calculated from the restaurant's id and a secret, unlike any other. That way the page can show the code again after a reload, although only the hash is stored.
- The three panels are iframes with the site's real screens. Each has its own connection and cache, and nothing is shared except the restaurant. The staff's panel opens on the floor plan instead of the cashier, because a new reservation shows up there. The cashier is one press away.
- The plan wants `/demo` both in search results and with `noindex`. The page that explains the demo is indexed. The restaurants and the ordering pages are not.
- The reservation form is filled in with a made-up guest and offers the next free time, so that the staff see the guest among the next arrivals.
- The guide has three steps until online payment exists.
- The staff screens of a demo don't lock when nobody touches them. The panels share one kiosk, and a visitor busy with one panel would be locked out of the others.
- Signing in with Google takes the demo along, and deleting an account deletes its demo.
- An address can open 20 demos an hour, because a school or an office shares one. At most 200 exist at once. After that, the page shows a recording from `apps/web/public/recordings`.

## Employees and PINs

- A PIN is stored as an HMAC with a key derived from `BETTER_AUTH_SECRET`. Changing that secret makes every PIN invalid.
- The kiosk's cookie belongs to one session and one restaurant and lasts 12 hours. Reading the floor and the kitchen also needs a PIN, because they show guests' names.
- `audit_log` can only be added to and read. The database refuses changes from the API's role.
