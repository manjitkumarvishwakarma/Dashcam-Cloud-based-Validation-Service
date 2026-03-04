import { Controller, Get } from '@nestjs/common';
import { DbService } from './db/db.service';

@Controller('/api/health')
export class HealthController {
  constructor(private db: DbService) {}

  @Get()
  async health() {
    try {
      const r = await this.db.pool.query('select now() as now');
      return { ok: true, dbTime: r.rows[0].now };
    } catch (e: any) {
      console.error('DB HEALTH ERROR:', e); // <-- prints full error in Nest console
      return { ok: false, error: String(e?.message || e) };
    }
  }
}