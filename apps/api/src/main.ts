import 'reflect-metadata';
import { ConsoleLogger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { logRequests } from './common/log-requests.js';
import { parseEnv } from './config/env.js';
import { configureApp } from './configure-app.js';

async function bootstrap() {
  const env = parseEnv(process.env);
  const isDeployed = env.VERCEL_ENV !== undefined;
  const app = await NestFactory.create(AppModule.forRoot(env), {
    abortOnError: false,
    logger: new ConsoleLogger({ json: isDeployed }),
    // Stripe signs the exact bytes it sent
    rawBody: true,
  });
  if (isDeployed) app.use(logRequests);
  configureApp(app, env);
  await app.listen(env.PORT);
}

// Not awaited: Vercel only completes listen() after this module has loaded.
void bootstrap();
