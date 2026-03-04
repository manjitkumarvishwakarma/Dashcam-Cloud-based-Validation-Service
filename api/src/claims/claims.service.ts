import { Injectable } from '@nestjs/common';
import { DbService } from '../db/db.service';

@Injectable()
export class ClaimsService {
  constructor(private db: DbService) {}

  async createClaim(tripId: string, policyNo: string | null, claimant: string | null, userId: string) {
    const r = await this.db.pool.query(
      `insert into claim_cases(trip_id, policy_no, claimant_name, created_by)
       values ($1,$2,$3,$4)
       returning id, trip_id, status, created_at`,
      [tripId, policyNo, claimant, userId],
    );
    return r.rows[0];
  }
}