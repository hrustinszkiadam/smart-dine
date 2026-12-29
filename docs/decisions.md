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
