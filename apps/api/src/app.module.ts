import { type DynamicModule, Module } from '@nestjs/common';
import { AdminModule } from './admin/admin.module.js';
import { AuthModule } from './auth/auth.module.js';
import { BookingsModule } from './bookings/bookings.module.js';
import { DatabaseModule } from './common/database.module.js';
import { RedisModule } from './common/redis.module.js';
import { ConfigModule } from './config/config.module.js';
import type { Env } from './config/env.js';
import { EmailsModule } from './emails/emails.module.js';
import { FloorModule } from './floor/floor.module.js';
import { HealthModule } from './health/health.module.js';
import { KioskModule } from './kiosk/kiosk.module.js';
import { MaintenanceModule } from './maintenance/maintenance.module.js';
import { OrdersModule } from './orders/orders.module.js';
import { OutboxModule } from './outbox/outbox.module.js';
import { OwnerModule } from './owner/owner.module.js';
import { PaymentsModule } from './payments/payments.module.js';
import { ReportsModule } from './reports/reports.module.js';
import { RestaurantsModule } from './restaurants/restaurants.module.js';
import { TableSessionsModule } from './table-sessions/table-sessions.module.js';
import { WaitlistModule } from './waitlist/waitlist.module.js';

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
        BookingsModule,
        OutboxModule,
        PaymentsModule,
        KioskModule,
        FloorModule,
        OrdersModule,
        TableSessionsModule,
        EmailsModule,
        WaitlistModule,
        OwnerModule,
        ReportsModule,
        AdminModule,
        MaintenanceModule,
      ],
    };
  }
}
