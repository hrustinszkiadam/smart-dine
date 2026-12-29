import {
  Global,
  Inject,
  Module,
  type OnApplicationShutdown,
} from '@nestjs/common';
import { createDatabase } from '@smartdine/db';
import { ENV, type Env } from '../config/env.js';

export const DATABASE = Symbol('DATABASE');
const HANDLE = Symbol('DATABASE_HANDLE');

type Handle = ReturnType<typeof createDatabase>;

@Global()
@Module({
  providers: [
    {
      provide: HANDLE,
      inject: [ENV],
      useFactory: (env: Env) => createDatabase(env.DATABASE_URL),
    },
    {
      provide: DATABASE,
      inject: [HANDLE],
      useFactory: (handle: Handle) => handle.db,
    },
  ],
  exports: [DATABASE],
})
export class DatabaseModule implements OnApplicationShutdown {
  constructor(@Inject(HANDLE) private readonly handle: Handle) {}

  async onApplicationShutdown() {
    await this.handle.close();
  }
}
