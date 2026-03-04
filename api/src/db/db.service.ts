import { Injectable } from '@nestjs/common';
import { Pool } from 'pg';

@Injectable()
export class DbService {
  pool: Pool;

  constructor() {
    const url = process.env.DATABASE_URL;
    console.log('DATABASE_URL present?', Boolean(url));

    this.pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: { rejectUnauthorized: false },
    });
  }
}
