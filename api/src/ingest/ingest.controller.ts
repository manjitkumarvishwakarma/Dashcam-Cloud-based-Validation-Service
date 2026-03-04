import { Body, Controller, Param, Post } from '@nestjs/common';
import { z } from 'zod';
import { IngestService } from './ingest.service';

const SampleDto = z.object({
  seq: z.number().int().min(0),
  t_ms: z.number().int().min(0),
  hash64_hex: z.string().regex(/^[0-9a-fA-F]{16}$/),
  chain_b64: z.string().min(10),
  sig_b64: z.string().min(10),
  gps_lat_e7: z.number().int().optional().default(0),
  gps_lon_e7: z.number().int().optional().default(0),
  speed_cms: z.number().int().optional().default(0),
});

const BulkDto = z.object({
  device_code: z.string(),
  samples: z.array(SampleDto).min(1).max(2000),
});

@Controller('/api/device/trips')
export class IngestController {
  constructor(private ingest: IngestService) {}

  @Post('/:tripId/samples/bulk')
  async bulk(@Param('tripId') tripId: string, @Body() body: any) {
    const dto = BulkDto.parse(body);
    return this.ingest.ingestBulk(dto.device_code, tripId, dto.samples);
  }
}