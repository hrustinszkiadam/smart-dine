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

The plan allows 150 KB compressed. Public pages load 231 to 322 KB, and React and the Next.js router alone take about 120 KB of it. The input checks (Zod) load only where a visitor fills in a form. Lighthouse CI warns about this size and fails on every other target from the plan.

## Speed of the finished site

Lighthouse on the live site on 2026-12-31, the median of five runs in both languages, for the home page, the restaurant list, a restaurant and the about page:

|                               | Phone     | Desktop   |
| ----------------------------- | --------- | --------- |
| Performance                   | 99–100    | 100       |
| Accessibility, practices, SEO | 100       | 100       |
| Largest content               | 0.9–2.0 s | 0.3–0.5 s |
| Layout shift                  | 0         | 0.001     |
| Blocking time                 | 4–8 ms    | 0 ms      |

- The JavaScript size is the only target that isn't reached, for the reason above.
- The staff and owner screens score 100 for performance, accessibility and practices. They were measured on a local production build, because they need a signed-in account.
- After some quiet minutes the database sleeps. The first answer with live data then takes about 4 seconds, and the ones after it 0.2.

## Sign-in

- Better Auth is mounted directly, and only the five routes in `authRoutes` answer. The rest of its routes would be reachable without anyone having thought about them.
- The navigation asks `GET /me` after the page has loaded, because the public pages are the same for everyone. It shows My restaurants only to members and admins, and offers to sign in to everyone without an account. Without a session cookie this doesn't reach the database.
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

## Payments

- Paying is off unless `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` are set. Restaurants then ask for no deposit and bills are paid at the cashier, so previews and a fresh checkout work without an account. The API refuses to start with a live key.
- A deposit is confirmed by Stripe's webhook, never by the page the guest returns to. The event's id is saved in the same transaction as its effect, so a repeated event does nothing.
- Stripe is asked only between two transactions, so that no lock waits for it. If the answer gets lost, the hourly run asks Stripe about every payment that is still open after 45 minutes.
- If a payment arrives after the table is gone or the bill is closed, the whole amount goes back. Refunds go through the outbox with a fixed idempotency key, so a retry never pays twice.
- While a phone is on Stripe's page, the bill can't be changed or closed. The staff can stop the online payment and take cash or a card instead. No phone can pay then until they open the bill again, so that nobody pays twice.
- A deposit comes off the bill. If it is more than the bill, closing the bill returns the rest. Canceling up to 24 hours before returns all of it, and after that the restaurant keeps it.

## Emails

- They leave through the outbox and are sent with Resend. Without `RESEND_API_KEY` they are only logged, by type and id, and there is no waitlist.
- The link in an email opens one reservation without signing in. It is signed with a key derived from `BETTER_AUTH_SECRET`, so changing that secret breaks older links.
- The link has no dot, because the web app takes an address with a dot for a file.

## Waitlist

- A guest waits for a day and a range of times. The first one in line gets a free table held for 15 minutes and an email, and each entry gets one offer.
- Free tables are looked for when a reservation is canceled, when an offer runs out and in the hourly run. An ordinary hold that runs out sends no event, so its table may wait for the hourly run.

## Stand-ins for Stripe and Resend

`tools/stand-ins` answers like the parts of both that SmartDine uses, so tests and local work need no accounts. Previews have neither, because Stripe sends events to one fixed address, so the browser tests for payments run only beside a local site.

## Who uses the owner role

Migrations, the outbox and the cleanup were planned. What Stripe reports and the waitlist's search also run without a user, so they use it as well.

## No demo

The plan has a `/demo` page that gives every visitor a private restaurant for a day. It was built and then removed, because the product doesn't need it. The staff screens therefore open only for members of a restaurant.

## Employees and PINs

- A PIN is stored as an HMAC with a key derived from `BETTER_AUTH_SECRET`. Changing that secret makes every PIN invalid.
- The kiosk's cookie belongs to one session and one restaurant and lasts 12 hours. Reading the floor and the kitchen also needs a PIN, because they show guests' names.
- `audit_log` can only be added to and read. The database refuses changes from the API's role.

## Owner's tools

- The owner's pages need an owner's account but no PIN, because the account already says who it is. A shared tablet should be signed in with a staff account.
- The editor changes tables only. Walls, windows and the kitchen come from the seed, because a wrong wall would move every table's place with it.
- A removed table keeps its row with `removed_at`, because old reservations and bills point to it. A table with guests, an open bill or a coming reservation can't be removed.
- Saving the floor plan sends only what has changed. If a table was removed meanwhile, the API answers `OUTDATED`.
- There are no uploads. Dishes use the included photos, because storing files needs another service.
- A new member has to have signed in once. Inviting an unknown address would need another email and a pending state.
- Adding an account shows the owner the name behind an email address, at most 20 times an hour. The person isn't asked first.
- An owner can always delete their account, because the privacy page promises it. If it was the last owner, someone has to add a new one to `memberships` in the database.
- A removed account keeps its open live connection until it disconnects. It only learns that something changed; reading what changed is refused.
- An owner may lower a table's seats below a party that has already reserved it.
- After a change, a server action asks the API whether the visitor owns the restaurant and then expires the cached public pages.
- Admins are set in the database: `UPDATE users SET is_admin = true WHERE email = '…'`. No page can make one.

## Reports

- They are calculated from reservations and bills on each visit. With 100,000 reservations over 1,000 days, a report over a year takes 14 ms for the visits and 69 ms for the revenue in the database. `apps/api/test/report-speed.test.ts` fails above 200 ms.
- The indexes that were there are enough. Covering indexes for the revenue query were measured and made no difference.
- A day is the restaurant's calendar day on which the guests sat down. Deposits kept from no-shows are not part of the revenue.

## Motion

- There is no animation library. One small spring covers the floor plan, the booking sheet and the table editor, and the browser does the rest. Public pages already load more JavaScript than planned.
- The kitchen's movements are added to each other by the browser (`composite: 'add'`), so a ticket that has to move again on its way doesn't jump.
- The photo grows into the restaurant's page only when a link is followed. The browser's back button shows the list at once.
- With the processor slowed down six times, zooming, throwing the plan and pulling the sheet dropped no frames in Chromium.

## Interface guidelines

The whole interface was checked against Vercel's web interface guidelines, and what didn't follow them was corrected.

- An order that isn't sent yet stays in the memory of the page. It survives a change between floor, cashier and kitchen and a locked screen, and the browser asks before a reload drops it. It isn't stored on the device, because a kiosk is shared.

## Logs

The deployed API writes one line of JSON per request with the route, the status and the time it took, never the address itself, a name or a token. There are no traces, because Vercel's need a paid plan or another service.
