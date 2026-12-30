import type { INestApplication } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../src/app.module.js';
import type { Env } from '../src/config/env.js';
import { configureApp } from '../src/configure-app.js';

export async function createApp(env: Env): Promise<INestApplication> {
  const app = await NestFactory.create(AppModule.forRoot(env), {
    abortOnError: false,
    rawBody: true,
  });
  configureApp(app, env);
  return app;
}
