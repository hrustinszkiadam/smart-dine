import { defineConfig } from 'drizzle-kit';

const url = process.env['DATABASE_URL_UNPOOLED'];

export default defineConfig({
  dialect: 'postgresql',
  schema: './src/schema/index.ts',
  out: './migrations',
  ...(url && { dbCredentials: { url } }),
});
