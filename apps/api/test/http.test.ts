import 'reflect-metadata';
import { type INestApplication, Logger } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { problemSchema } from '@smartdine/contracts';
import { DrizzleQueryError } from 'drizzle-orm';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { configureApp, createDocument } from '../src/configure-app.js';
import { HealthService } from '../src/health/health.service.js';
import { createApp } from './create-app.js';
import { testEnv } from './env.js';

const nowhere = {
  DATABASE_URL: 'postgresql://postgres:toor@127.0.0.1:1/smartdine',
  REDIS_URL: 'redis://127.0.0.1:1',
};

describe('with the database and Redis up', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await createApp(testEnv());
    await app.init();
  });
  afterAll(() => app.close());

  it('is ready', async () => {
    const response = await request(app.getHttpServer()).get('/api/ready');
    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      status: 'ready',
      checks: { database: 'up', redis: 'up' },
    });
  });

  it('answers an unknown route with problem+json', async () => {
    const response = await request(app.getHttpServer()).get('/api/v1/nope');
    expect(response.status).toBe(404);
    expect(response.type).toBe('application/problem+json');
    expect(problemSchema.parse(response.body).code).toBe('NOT_FOUND');
  });

  it('serves the document with unique operation ids', async () => {
    const response = await request(app.getHttpServer()).get('/api/docs-json');
    expect(response.status).toBe(200);
    const operations = Object.values(createDocument(app).paths).flatMap(
      (path) => Object.values(path),
    );
    expect(operations.map((operation) => operation.operationId)).toEqual([
      'getMe',
      'getHealth',
      'getReadiness',
      'listRestaurants',
      'getRestaurantFacets',
      'getRestaurant',
      'getMenu',
      'getAvailability',
      'holdTable',
      'confirmReservation',
      'payDeposit',
      'cancelReservation',
      'listMyReservations',
      'listDayReservations',
      'getLinkedReservation',
      'acceptOffer',
      'payLinkedDeposit',
      'cancelLinkedReservation',
      'payBill',
      'stopPayingBill',
      'cancelCheckout',
      'getKiosk',
      'unlockKiosk',
      'lockKiosk',
      'addEmployee',
      'listEmployees',
      'changeEmployee',
      'deactivateEmployee',
      'getFloor',
      'seatReservation',
      'markNoShow',
      'seatWalkIn',
      'getKitchen',
      'placeOrder',
      'moveTicket',
      'voidItem',
      'changeTab',
      'closeTab',
      'createTableSession',
      'getTableSession',
      'getTableMenu',
      'orderFromTable',
      'joinWaitlist',
      'listMyWaitlist',
      'leaveWaitlist',
      'addCategory',
      'renameCategory',
      'removeCategory',
      'addItem',
      'changeItem',
      'removeItem',
      'reorderMenu',
      'replaceOpeningHours',
      'addClosure',
      'removeClosure',
      'changeFloorPlan',
      'listMembers',
      'addMember',
      'removeMember',
      'getReport',
      'listHistory',
      'listManagedRestaurants',
      'publishRestaurant',
    ]);
  });

  it('documents a problem+json default response on every operation', () => {
    const document = createDocument(app);
    const operations = Object.values(document.paths).flatMap((path) =>
      Object.values(path),
    );
    for (const operation of operations) {
      expect(operation.responses.default.content).toEqual({
        'application/problem+json': {
          schema: { $ref: '#/components/schemas/Problem' },
        },
      });
    }
    expect(document.components?.schemas?.Problem).toMatchObject({
      required: ['type', 'title', 'status', 'code'],
    });
  });
});

describe('with the database and Redis down', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await createApp(testEnv({ ...nowhere, VERCEL_ENV: 'production' }));
    await app.init();
  });
  afterAll(() => app.close());

  it('is still healthy', async () => {
    const response = await request(app.getHttpServer()).get('/api/health');
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: 'ok' });
  });

  it('is not ready and logs why', async () => {
    const warn = vi.spyOn(Logger.prototype, 'warn');
    const response = await request(app.getHttpServer()).get('/api/ready');
    expect(response.status).toBe(503);
    expect(response.body).toEqual({
      status: 'unavailable',
      checks: { database: 'down', redis: 'down' },
    });
    expect(warn.mock.calls.join('\n')).toContain('ECONNREFUSED');
    warn.mockRestore();
  });
});

describe('an unexpected error', () => {
  let app: INestApplication;
  const getReadiness = vi.fn(() =>
    Promise.reject(new Error('password=hunter2')),
  );

  beforeAll(async () => {
    const env = testEnv();
    const testingModule = await Test.createTestingModule({
      imports: [AppModule.forRoot(env)],
    })
      .overrideProvider(HealthService)
      .useValue({ getReadiness })
      .compile();
    app = testingModule.createNestApplication();
    configureApp(app, env);
    await app.init();
  });
  afterAll(() => app.close());

  it('becomes INTERNAL without its message', async () => {
    const response = await request(app.getHttpServer()).get('/api/ready');
    expect(response.status).toBe(500);
    expect(problemSchema.parse(response.body).code).toBe('INTERNAL');
    expect(response.text).not.toContain('hunter2');
  });

  it('is logged without query values', async () => {
    const error = vi.spyOn(Logger.prototype, 'error');
    getReadiness.mockRejectedValueOnce(
      new DrizzleQueryError(
        'select $1',
        ['guest@example.com'],
        Object.assign(new Error('guest@example.com'), { code: '23505' }),
      ),
    );
    await request(app.getHttpServer()).get('/api/ready');
    const log = error.mock.calls.join('\n');
    expect(log).toContain('23505');
    expect(log).not.toContain('guest@example.com');
    error.mockRestore();
  });
});
