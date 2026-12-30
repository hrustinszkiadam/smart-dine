# SmartDine

Restaurant platform: guests find a restaurant, reserve a table and order by phone, and the restaurant runs reservations, orders and bills in one place. Portfolio project, in English and Hungarian, with Stripe in test mode only.

Differences from the original plan are recorded in `docs/decisions.md`. Read it before changing the stack or architecture.

## Commands

| Command                                            | Does                                                               |
| -------------------------------------------------- | ------------------------------------------------------------------ |
| `docker compose up -d`                             | PostgreSQL and Redis for local work                                |
| `pnpm db:migrate`, `pnpm db:seed`                  | Prepare the database                                               |
| `pnpm dev`                                         | Web on 3000, API on 4000                                           |
| `pnpm lint`, `pnpm typecheck`, `pnpm format:check` | Static checks                                                      |
| `pnpm test`, `pnpm test:db`                        | Unit tests; tests against real PostgreSQL and Redis (needs Docker) |
| `pnpm --filter @smartdine/stand-ins start`         | Payments and emails without accounts (values in `.env.example`)    |
| `pnpm generate:client`                             | Regenerate the web app's API client                                |
| `pnpm db:generate`                                 | Write a migration after a schema change                            |

## Layout

- `apps/api`: NestJS 12, ESM only, built with `tsc`. There is no Nest CLI.
- `apps/web`: Next.js 16 App Router. It never touches the database.
- `packages/contracts`: Zod schemas, enums, transitions and event types for both apps.
- `packages/db`: Drizzle schema, migrations, seed and database roles.
- `tools/api-client`: client generator, the only package on TypeScript 6.
- `tools/stand-ins`: answers like Stripe and Resend, for tests and local work.
- `e2e`: Playwright.

## Rules

- Relative imports end in `.js` everywhere except `apps/web`.
- In NestJS, import injected classes as values. `import type` breaks injection.
- Every table with a `restaurant_id` needs a row-level security policy.
- Requests use the restricted `smartdine_app` role. Only migrations, the outbox and its handlers, the hourly run and what Stripe reports use the owner role.
- Never use `drizzle-kit push`. Migrations must work with the previous deployed version.
- Money is an integer in the smallest unit plus a currency. Totals are calculated, never stored.
- The API returns error codes, never sentences for users.
- No interface text in components. Add it to `messages/en.json` and `messages/hu.json`. Hungarian addresses the user informally.
- Next.js documentation for the installed version is in `apps/web/node_modules/next/dist/docs`.
- US English in code, docs and texts. `docs/brand.md` says what SmartDine promises and which words it uses. Read it before writing text that visitors see.
- Never weaken a test, a type or a security rule to make something pass.
