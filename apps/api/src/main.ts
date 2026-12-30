import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { parseEnv } from './config/env.js';
import { configureApp } from './configure-app.js';

async function bootstrap() {
  const env = parseEnv(process.env);
  const app = await NestFactory.create(AppModule.forRoot(env), {
    abortOnError: false,
    // Stripe signs the exact bytes it sent
    rawBody: true,
  });
  configureApp(app, env);
  await app.listen(env.PORT);
}

// Not awaited: Vercel only completes listen() after this module has loaded.
void bootstrap();
