import { Module } from '@nestjs/common';
import { DbModule } from '../db/db.module';
import { ClaimsController } from './claims.controller';
import { ClaimsService } from './claims.service';

@Module({
  imports: [DbModule],
  controllers: [ClaimsController],
  providers: [ClaimsService],
})
export class ClaimsModule {}