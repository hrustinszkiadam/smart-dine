import {
  type INestApplication,
  StandardSchemaSerializerInterceptor,
  StandardSchemaValidationPipe,
  VersioningType,
} from '@nestjs/common';
import { NestFactory, Reflector } from '@nestjs/core';
import {
  type ApiResponseSchemaHost,
  DocumentBuilder,
  SwaggerModule,
} from '@nestjs/swagger';
import { problemSchema } from '@smartdine/contracts';
import { z } from 'zod';
import { AppModule } from './app.module.js';
import { ProblemFilter } from './common/problem.filter.js';
import { ValidationException } from './common/validation.exception.js';
import type { Env } from './config/env.js';
import { RedisIoAdapter } from './realtime/redis-io.adapter.js';

export function createDocument(app: INestApplication) {
  const config = new DocumentBuilder()
    .setTitle('SmartDine API')
    .setVersion('1')
    .addGlobalResponse({
      status: 'default',
      content: {
        'application/problem+json': {
          schema: { $ref: '#/components/schemas/Problem' },
        },
      },
    })
    .build();
  const document = SwaggerModule.createDocument(app, config, {
    operationIdFactory: (_controller, method) => method,
  });
  document.components = {
    ...document.components,
    schemas: {
      ...document.components?.schemas,
      Problem: z.toJSONSchema(problemSchema, {
        target: 'openapi-3.0',
      }) as ApiResponseSchemaHost['schema'],
    },
  };
  return document;
}

export function configureApp(app: INestApplication, env: Env): void {
  app.setGlobalPrefix('api');
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
  app.useGlobalPipes(
    new StandardSchemaValidationPipe({
      exceptionFactory: (issues) => new ValidationException(issues),
    }),
  );
  app.useGlobalInterceptors(
    new StandardSchemaSerializerInterceptor(app.get(Reflector)),
  );
  app.useGlobalFilters(new ProblemFilter());
  app.useWebSocketAdapter(new RedisIoAdapter(app, env));
  app.enableShutdownHooks();
  SwaggerModule.setup('api/docs', app, () => createDocument(app));
}

export async function createApp(env: Env): Promise<INestApplication> {
  const app = await NestFactory.create(AppModule.forRoot(env), {
    abortOnError: false,
  });
  configureApp(app, env);
  return app;
}
