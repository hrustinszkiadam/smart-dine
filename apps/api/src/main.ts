import 'reflect-metadata';
import { createApp } from './app.js';
import { parseEnv } from './config/env.js';

const env = parseEnv(process.env);
const app = await createApp(env);
await app.listen(env.PORT);
