# SmartDine

SmartDine will be a restaurant platform where guests book on the real floor plan and order by phone, staff run live floor and kitchen screens, and owners manage the restaurant. It is a portfolio project in English and Hungarian. It is still being built: so far there is only the skeleton, without those features.

Every restaurant in it is made up.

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

The web app runs on <http://localhost:3000> and the API on port 4000.

## Commands

| Command                                            | Does                                                               |
| -------------------------------------------------- | ------------------------------------------------------------------ |
| `pnpm dev`                                         | Start the web app and the API                                      |
| `pnpm build`                                       | Build everything                                                   |
| `pnpm lint`, `pnpm typecheck`, `pnpm format:check` | Static checks                                                      |
| `pnpm test`, `pnpm test:db`                        | Unit tests; tests against real PostgreSQL and Redis (needs Docker) |
| `pnpm --filter @smartdine/e2e e2e`                 | Browser tests (needs a build and Playwright's browsers)            |
| `pnpm generate:client`                             | Regenerate the web app's API client                                |
| `pnpm db:generate`                                 | Write a migration after a schema change                            |
