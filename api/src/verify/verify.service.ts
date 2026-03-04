import { Injectable } from '@nestjs/common';
import { DbService } from '../db/db.service';

@Injectable()
export class VerifyService {
  constructor(private db: DbService) {}

  async createJob(claimCaseId: string, videoPath: string, params: any) {
    const days = Number(process.env.CLAIM_VIDEO_RETENTION_DAYS ?? '60');
    const r = await this.db.pool.query(
      `insert into verification_jobs(claim_case_id, video_path, status, params, delete_after)
       values ($1,$2,'queued',$3, now() + ($4 || ' days')::interval)
       returning id, status, created_at`,
      [claimCaseId, videoPath, params, String(days)],
    );
    return r.rows[0];
  }

  async getJob(jobId: string) {
    const job = await this.db.pool.query(`select * from verification_jobs where id=$1`, [jobId]);
    const res = await this.db.pool.query(`select * from verification_results where job_id=$1`, [jobId]);
    return { job: job.rows[0] ?? null, result: res.rows[0] ?? null };
  }
}