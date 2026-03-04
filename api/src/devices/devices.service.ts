import { Injectable } from '@nestjs/common';
import { DbService } from '../db/db.service';

@Injectable()
export class DevicesService {
  constructor(private db: DbService) {}

  async register(deviceCode: string, vehicleNo: string | null, publicKeySpkiB64: string) {
    const spkiDer = Buffer.from(publicKeySpkiB64, 'base64');

    // 1) check existing
    const existing = await this.db.pool.query(
      `select id, device_code, vehicle_no from devices where device_code=$1`,
      [deviceCode],
    );

    if ((existing.rowCount ?? 0) > 0) {
      const row = existing.rows[0];

      if ((row.vehicle_no ?? null) === (vehicleNo ?? null)) {
        return {
          status: 'exists',
          id: row.id,
          device_code: row.device_code,
          vehicle_no: row.vehicle_no,
        };
      }

      const upd = await this.db.pool.query(
        `update devices set vehicle_no=$2, public_key_spki=$3 where device_code=$1
         returning id, device_code, vehicle_no`,
        [deviceCode, vehicleNo, spkiDer],
      );

      return { status: 'updated', ...upd.rows[0] };
    }

    // 2) insert new
    const ins = await this.db.pool.query(
      `insert into devices(device_code, vehicle_no, public_key_spki)
       values ($1,$2,$3)
       returning id, device_code, vehicle_no`,
      [deviceCode, vehicleNo, spkiDer],
    );

    return { status: 'created', ...ins.rows[0] };
  }
}