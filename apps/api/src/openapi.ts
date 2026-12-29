import 'reflect-metadata';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createApp, createDocument } from './app.js';

// Nothing connects to these: both clients wait for their first command.
const app = await createApp({
  DATABASE_URL: 'postgresql://localhost/openapi',
  REDIS_URL: 'redis://localhost',
  APP_URL: 'http://localhost:3000',
  PORT: 4000,
});
await writeFile(
  join(import.meta.dirname, '../openapi.json'),
  `${JSON.stringify(createDocument(app), null, 2)}\n`,
);
await app.close();
