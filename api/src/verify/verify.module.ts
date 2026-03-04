import { Module } from '@nestjs/common';
import { DbModule } from '../db/db.module';
import { VerifyController } from './verify.controller';
import { VerifyService } from './verify.service';

@Module({
  imports: [DbModule],
  controllers: [VerifyController],
  providers: [VerifyService],
})
export class VerifyModule {}