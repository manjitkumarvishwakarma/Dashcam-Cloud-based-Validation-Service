import { Body, Controller, Post } from '@nestjs/common';
import { z } from 'zod';
import { TripsService } from './trips.service';

const StartDto = z.object({
  device_code: z.string(),
  trip_id: z.string().uuid(),
  started_at_iso: z.string(),
  interval_ms: z.number().int().min(500).max(5000).default(2000),
});

const StopDto = z.object({
  trip_id: z.string().uuid(),
  ended_at_iso: z.string(),
});

@Controller('/api/device/trips')
export class TripsController {
  constructor(private trips: TripsService) {}

  @Post('/start')
  async start(@Body() body: any) {
    const dto = StartDto.parse(body);
    return this.trips.start(dto.device_code, dto.trip_id, dto.started_at_iso, dto.interval_ms);
  }

  @Post('/stop')
  async stop(@Body() body: any) {
    const dto = StopDto.parse(body);
    return this.trips.stop(dto.trip_id, dto.ended_at_iso);
  }
}