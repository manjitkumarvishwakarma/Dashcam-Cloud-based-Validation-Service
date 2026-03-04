import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { SupabaseJwtGuard } from '../auth/supabase-jwt.guard';
import { ClaimsService } from './claims.service';

const CreateClaimDto = z.object({
  trip_id: z.string().uuid(),
  policy_no: z.string().optional(),
  claimant_name: z.string().optional(),
});

@Controller('/api/claims')
export class ClaimsController {
  constructor(private claims: ClaimsService) {}

  @UseGuards(SupabaseJwtGuard)
  @Post()
  async create(@Body() body: any, @Req() req: any) {
    const dto = CreateClaimDto.parse(body);
    return this.claims.createClaim(dto.trip_id, dto.policy_no ?? null, dto.claimant_name ?? null, req.user.sub);
  }
}