import { Injectable } from '@nestjs/common';
import { DbService } from '../db/db.service';
import { buildPreimage, sha256 } from '../crypto/chain';
import { verifyEcdsaSha256 } from '../crypto/ecdsa';

@Injectable()
export class IngestService {
  constructor(private db: DbService) {}

  async ingestBulk(deviceCode: string, tripId: string, samples: any[]) {
    const client = await this.db.pool.connect();
    try {
      await client.query('begin');

      // Lock trip row to ensure strict seq and chain continuity
      const tripQ = `
        select t.id, t.device_id, t.last_seq, t.last_chain, d.public_key_spki
        from trips t
        join devices d on d.id=t.device_id
        where t.id=$1 and d.device_code=$2
        for update
      `;
      const tripR = await client.query(tripQ, [tripId, deviceCode]);
      if (tripR.rowCount === 0) throw new Error('Trip not found for device');

      const { last_seq, last_chain, public_key_spki } = tripR.rows[0];

      let expectedSeq = Number(last_seq) + 1;
      let prevChain = last_chain ? Buffer.from(last_chain) : Buffer.alloc(32, 0);
      const pubKeyDer = Buffer.from(public_key_spki);

      let accepted = 0;

      for (const s of samples) {
        if (s.seq !== expectedSeq) throw new Error(`Seq mismatch. Expected ${expectedSeq}, got ${s.seq}`);

        const preimage = buildPreimage(prevChain, {
          seq: s.seq,
          t_ms: s.t_ms,
          hash64_u64_hex: s.hash64_hex.toLowerCase(),
          gps_lat_e7: s.gps_lat_e7 ?? 0,
          gps_lon_e7: s.gps_lon_e7 ?? 0,
          speed_cms: s.speed_cms ?? 0,
        });

        const computedChain = sha256(preimage);
        const providedChain = Buffer.from(s.chain_b64, 'base64');
        if (!computedChain.equals(providedChain)) throw new Error(`Chain mismatch at seq=${s.seq}`);

        const sig = Buffer.from(s.sig_b64, 'base64');
        const ok = verifyEcdsaSha256(preimage, sig, pubKeyDer);
        if (!ok) throw new Error(`Invalid signature at seq=${s.seq}`);

        // store hash as numeric string (unsigned)
        const hashU64 = BigInt('0x' + s.hash64_hex).toString();

        await client.query(
          `insert into trip_samples(trip_id, seq, t_ms, hash64, chain, sig, gps_lat_e7, gps_lon_e7, speed_cms)
           values ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
          [tripId, s.seq, s.t_ms, hashU64, computedChain, sig, s.gps_lat_e7 ?? 0, s.gps_lon_e7 ?? 0, s.speed_cms ?? 0],
        );

        prevChain = computedChain;
        expectedSeq++;
        accepted++;
      }

      await client.query(`update trips set last_seq=$2, last_chain=$3 where id=$1`, [tripId, expectedSeq - 1, prevChain]);
      await client.query('commit');

      return { ok: true, accepted, nextExpectedSeq: expectedSeq };
    } catch (e: any) {
      await client.query('rollback');
      throw e;
    } finally {
      client.release();
    }
  }
}