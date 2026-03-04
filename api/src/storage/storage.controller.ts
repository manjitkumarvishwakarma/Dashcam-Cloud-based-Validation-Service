import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { SupabaseJwtGuard } from '../auth/supabase-jwt.guard';
import { StorageService } from './storage.service';

const Dto = z.object({
  claim_case_id: z.string().uuid(),
  filename: z.string().min(1),
});

@Controller('/api/storage')
export class StorageController {
  constructor(private storage: StorageService) {}

  @UseGuards(SupabaseJwtGuard)
  @Post('/claim-video/upload-url')
  async uploadUrl(@Body() body: any) {
    const dto = Dto.parse(body);
    return this.storage.createSignedUpload(dto.claim_case_id, dto.filename);
  }
}