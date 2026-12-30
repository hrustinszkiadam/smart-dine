# SmartDine

A restaurant platform. Guests find a restaurant, reserve a table and order from their phones, and the restaurant runs reservations, orders and bills in one place. It works in English and Hungarian.

**[Open SmartDine](https://smartdine.hrustinszki.com)** and reserve a table, without signing up.

It is a portfolio project, and every restaurant in it is made up. Payments run in Stripe's test mode, so no real money moves.

## What it does

- **Guests** compare menus and prices, reserve a table without an account, pay a deposit where the restaurant asks for one, and order and pay by scanning a QR code. If a day is full, they join a waitlist.
- **Staff** see who arrives next, seat guests, take orders and close bills on a live view of the room. A 4-digit PIN records who did what.
- **Owners** edit the menu, the tables and the hours, manage the staff, and see reports and who changed what.
- **The kitchen** gets each order at once, and the guest's phone shows when it is ready.

## How it is built

```mermaid
flowchart LR
  guest[Guest's browser or phone] --> web
  staff[Floor, cashier and kitchen] --> web
  subgraph Vercel
    web["Website<br>Next.js"]
    api["API<br>NestJS, Socket.IO"]
  end
  guest -- REST and live events --> api
  staff -- REST and live events --> api
  web -- cached pages --> api
  api -- row-level security --> db[(PostgreSQL)]
  api -- events and rate limits --> redis[(Redis)]
  api <-- test payments --> stripe[Stripe]
  api -- emails --> resend[Resend]
```

| Folder               | Holds                                                  |
| -------------------- | ------------------------------------------------------ |
| `apps/web`           | The website. It never touches the database             |
| `apps/api`           | The API, with an OpenAPI description at `/api/docs`    |
| `packages/contracts` | Zod schemas that both apps share                       |
| `packages/db`        | Drizzle schema, migrations, security policies and seed |
| `e2e`                | Playwright, accessibility and Lighthouse tests         |

[docs/decisions.md](docs/decisions.md) explains the choices behind it.

## The hardest parts

1. **Two guests never get the same table.** Requests for one table wait for each other, and an exclusion constraint in PostgreSQL rejects overlapping reservations even if the code is wrong. [Code](apps/api/src/bookings/bookings.service.ts), [test](apps/api/test/bookings.test.ts)
2. **The kitchen never misses an order.** The event is saved in the same transaction as the order and retried until Redis has it. After a lost connection, each screen loads the current state again. [Code](apps/api/src/outbox/outbox.service.ts), [test](apps/api/test/realtime.test.ts)
3. **Restaurants can't see each other's data.** Every request runs in a restricted database role, and policies check each row. A phone that opened a QR code reaches only its own table's bill. [Code](packages/db/src/tenant.ts), [test](apps/api/test/isolation.test.ts)

## Run it locally

You need Node.js 26, pnpm 12 and Docker. No cloud account is needed.

```bash
cp .env.example .env
docker compose up -d
pnpm install
pnpm db:migrate
pnpm db:seed
pnpm dev
```

The website runs on <http://localhost:3000> and the API on port 4000.

Payments and emails are off at first. To try them without accounts, fill in the values that `.env.example` suggests and run `pnpm --filter @smartdine/stand-ins start`.

| Command                                            | Does                                                               |
| -------------------------------------------------- | ------------------------------------------------------------------ |
| `pnpm lint`, `pnpm typecheck`, `pnpm format:check` | Static checks                                                      |
| `pnpm test`, `pnpm test:db`                        | Unit tests; tests against real PostgreSQL and Redis (needs Docker) |
| `pnpm build`                                       | Build everything                                                   |
| `pnpm --filter @smartdine/e2e e2e`                 | Browser tests (needs a build and Playwright's browsers)            |
| `pnpm generate:client`                             | Regenerate the website's API client                                |
| `pnpm db:generate`                                 | Write a migration after a schema change                            |

## Where it comes from

SmartDine began as a school team project. This version was rebuilt from scratch by Adam Hrustinszki.
