import { Injectable } from '@nestjs/common';
import { DbService } from '../db/db.service';

@Injectable()
export class TripsService {
  constructor(private db: DbService) {}

  async start(deviceCode: string, tripId: string, startedAtIso: string, intervalMs: number) {
    const client = await this.db.pool.connect();
    try {
      await client.query('begin');

      const dev = await client.query(`select id from devices where device_code=$1 and status='active'`, [deviceCode]);
      if (dev.rowCount === 0) throw new Error('Unknown/inactive device');
      const deviceId = dev.rows[0].id;

      await client.query(
        `insert into trips(id, device_id, started_at, interval_ms)
         values ($1,$2,$3,$4)
         on conflict (id) do nothing`,
        [tripId, deviceId, startedAtIso, intervalMs],
      );

      await client.query('commit');
      return { ok: true, trip_id: tripId };
    } finally {
      client.release();
    }
  }

  async stop(tripId: string, endedAtIso: string) {
    await this.db.pool.query(`update trips set ended_at=$2 where id=$1`, [tripId, endedAtIso]);
    return { ok: true };
  }
}