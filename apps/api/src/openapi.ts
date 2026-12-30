import 'reflect-metadata';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import type { Env } from './config/env.js';
import { configureApp, createDocument } from './configure-app.js';

// Nothing connects to these: both clients wait for their first command.
const env: Env = {
  DATABASE_URL: 'postgresql://localhost/openapi',
  REDIS_URL: 'redis://localhost',
  APP_URL: 'http://localhost:3000',
  BETTER_AUTH_SECRET: 'only-used-to-write-the-api-document',
  PORT: 4000,
  RESEND_API_URL: 'http://localhost',
};
const app = await NestFactory.create(AppModule.forRoot(env));
configureApp(app, env);
await writeFile(
  join(import.meta.dirname, '../openapi.json'),
  `${JSON.stringify(createDocument(app), null, 2)}\n`,
);
await app.close();
