import { Module } from '@nestjs/common';
import { DbModule } from '../db/db.module';
import { IngestController } from './ingest.controller';
import { IngestService } from './ingest.service';

@Module({
  imports: [DbModule],
  controllers: [IngestController],
  providers: [IngestService],
})
export class IngestModule {}