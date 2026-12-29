import {
  type INestApplication,
  StandardSchemaSerializerInterceptor,
  StandardSchemaValidationPipe,
  VersioningType,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
  type ApiResponseSchemaHost,
  DocumentBuilder,
  SwaggerModule,
} from '@nestjs/swagger';
import { problemSchema } from '@smartdine/contracts';
import { toNodeHandler } from 'better-auth/node';
import type { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { type Auth, authRoutes } from './auth/auth.js';
import { AUTH } from './auth/auth.token.js';
import { ProblemFilter } from './common/problem.filter.js';
import { ValidationException } from './common/validation.exception.js';
import type { Env } from './config/env.js';
import { RedisIoAdapter } from './realtime/redis-io.adapter.js';

// Vercel leaves the package's own files out of the deployment.
const swaggerUi = 'https://cdn.jsdelivr.net/npm/swagger-ui-dist@5.36.0';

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
  // Better Auth reads the request itself, so this comes before Nest's body parser
  const handleAuth = toNodeHandler(app.get<Auth>(AUTH));
  app.use(
    '/api/auth',
    (request: Request, response: Response, next: NextFunction) =>
      authRoutes.includes(request.path)
        ? handleAuth(request, response)
        : next(),
  );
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
  SwaggerModule.setup('api/docs', app, () => createDocument(app), {
    customCssUrl: `${swaggerUi}/swagger-ui.css`,
    customJs: [
      `${swaggerUi}/swagger-ui-bundle.js`,
      `${swaggerUi}/swagger-ui-standalone-preset.js`,
    ],
  });
}
