import { Body, Controller, Post } from '@nestjs/common';
import { z } from 'zod';
import { DevicesService } from './devices.service';

const RegisterDto = z.object({
  device_code: z.string().min(3),
  vehicle_no: z.string().optional(),
  public_key_spki_b64: z.string().min(20),
});

@Controller('/api/devices')
export class DevicesController {
  constructor(private devices: DevicesService) {}

  @Post('/register')
  async register(@Body() body: any) {
    const dto = RegisterDto.parse(body);
    return this.devices.register(dto.device_code, dto.vehicle_no ?? null, dto.public_key_spki_b64);
  }
}