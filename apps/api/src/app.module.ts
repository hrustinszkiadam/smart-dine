import { type DynamicModule, Module } from '@nestjs/common';
import { AuthModule } from './auth/auth.module.js';
import { DatabaseModule } from './common/database.module.js';
import { RedisModule } from './common/redis.module.js';
import { ConfigModule } from './config/config.module.js';
import type { Env } from './config/env.js';
import { ExperimentsModule } from './experiments/experiments.module.js';
import { HealthModule } from './health/health.module.js';
import { RestaurantsModule } from './restaurants/restaurants.module.js';

@Module({})
export class AppModule {
  static forRoot(env: Env): DynamicModule {
    return {
      module: AppModule,
      imports: [
        ConfigModule.forRoot(env),
        DatabaseModule,
        RedisModule,
        AuthModule,
        HealthModule,
        RestaurantsModule,
        ...(env.VERCEL_ENV === 'production' ? [] : [ExperimentsModule]),
      ],
    };
  }
}
