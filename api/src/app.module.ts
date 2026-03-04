import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { DbModule } from './db/db.module';
import { DevicesModule } from './devices/devices.module';
import { TripsModule } from './trips/trips.module';
import { IngestModule } from './ingest/ingest.module';
import { StorageModule } from './storage/storage.module';
import { ClaimsModule } from './claims/claims.module';
import { VerifyModule } from './verify/verify.module';
import { HealthController } from './health.controller';

@Module({
  imports: [ConfigModule.forRoot({ isGlobal: true }), DbModule, DevicesModule, TripsModule, IngestModule, StorageModule, ClaimsModule, VerifyModule],
  controllers: [HealthController]
})
export class AppModule {}