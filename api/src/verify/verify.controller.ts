import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { SupabaseJwtGuard } from '../auth/supabase-jwt.guard';
import { VerifyService } from './verify.service';

const CreateJobDto = z.object({
  claim_case_id: z.string().uuid(),
  video_path: z.string().min(3),
  params: z.object({
    interval_ms: z.number().int().min(500).max(5000).default(2000),
    threshold: z.number().int().min(1).max(32).default(10),
  }).default({ interval_ms: 2000, threshold: 10 }),
});

@Controller('/api/verify')
export class VerifyController {
  constructor(private verify: VerifyService) {}

  @UseGuards(SupabaseJwtGuard)
  @Post('/jobs')
  async createJob(@Body() body: any) {
    const dto = CreateJobDto.parse(body);
    return this.verify.createJob(dto.claim_case_id, dto.video_path, dto.params);
  }

  @UseGuards(SupabaseJwtGuard)
  @Get('/jobs/:jobId')
  async getJob(@Param('jobId') jobId: string) {
    return this.verify.getJob(jobId);
  }
}