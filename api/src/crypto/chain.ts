import { createHash } from 'crypto';

export type SampleFields = {
  seq: number;
  t_ms: number;
  hash64_u64_hex: string; // 16 hex chars
  gps_lat_e7: number;
  gps_lon_e7: number;
  speed_cms: number;
};

function u64HexToBufBE(hex: string): Buffer {
  const clean = hex.startsWith('0x') ? hex.slice(2) : hex;
  if (clean.length !== 16) throw new Error('hash64 hex must be 16 chars');
  return Buffer.from(clean, 'hex'); // already big-endian bytes
}

export function buildPreimage(prevChain32: Buffer, s: SampleFields): Buffer {
  if (prevChain32.length !== 32) throw new Error('prevChain must be 32 bytes');

  const hashBuf = u64HexToBufBE(s.hash64_u64_hex);

  const buf = Buffer.alloc(60);
  let off = 0;
  prevChain32.copy(buf, off); off += 32;
  hashBuf.copy(buf, off); off += 8;

  buf.writeInt32BE(s.seq, off); off += 4;
  buf.writeInt32BE(s.t_ms, off); off += 4;
  buf.writeInt32BE(s.gps_lat_e7 ?? 0, off); off += 4;
  buf.writeInt32BE(s.gps_lon_e7 ?? 0, off); off += 4;
  buf.writeInt32BE(s.speed_cms ?? 0, off); off += 4;

  return buf;
}

export function sha256(buf: Buffer): Buffer {
  return createHash('sha256').update(buf).digest();
}