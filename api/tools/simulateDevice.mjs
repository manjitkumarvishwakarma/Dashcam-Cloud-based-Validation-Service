import { generateKeyPairSync, createHash, createSign, randomBytes, randomUUID } from "crypto";


const API = "http://localhost:8080";
const device_code = "DEV_SIM_001";
const trip_id = randomUUID(); // valid UUID v4
const interval_ms = 2000;

async function post(path, body) {
  const r = await fetch(API + path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const txt = await r.text();
  if (!r.ok) throw new Error(`${path} ${r.status}: ${txt}`);
  return JSON.parse(txt);
}

function buildPreimage(prevChain32, hashHex16, seq, t_ms, lat_e7, lon_e7, speed_cms) {
  const buf = Buffer.alloc(60);
  let off = 0;
  prevChain32.copy(buf, off); off += 32;
  Buffer.from(hashHex16, "hex").copy(buf, off); off += 8;
  buf.writeInt32BE(seq, off); off += 4;
  buf.writeInt32BE(t_ms, off); off += 4;
  buf.writeInt32BE(lat_e7, off); off += 4;
  buf.writeInt32BE(lon_e7, off); off += 4;
  buf.writeInt32BE(speed_cms, off); off += 4;
  return buf;
}

(async () => {
  // Generate P-256 keypair like Android Keystore would
  const { publicKey, privateKey } = generateKeyPairSync("ec", { namedCurve: "prime256v1" });

  // Export public key as SPKI DER base64 for DB
  const publicSpkiDer = publicKey.export({ type: "spki", format: "der" });
  const public_key_spki_b64 = Buffer.from(publicSpkiDer).toString("base64");

  // 1) Register device
  console.log("Registering device...");
  await post("/api/devices/register", {
    device_code,
    vehicle_no: "TESTCAR",
    public_key_spki_b64,
  });

  // 2) Start trip
  console.log("Starting trip...");
  await post("/api/device/trips/start", {
    device_code,
    trip_id,
    started_at_iso: new Date().toISOString(),
    interval_ms,
  });

  // 3) Create 30 samples (1 minute at 2s interval)
  console.log("Ingesting samples...");
  let prevChain = Buffer.alloc(32, 0);
  const samples = [];

  for (let seq = 0; seq < 30; seq++) {
    const t_ms = seq * interval_ms;

    // fake “hash64” (in real app, it comes from dHash)
    const hashHex = randomBytes(8).toString("hex"); // 16 hex chars

    const lat_e7 = 127000000;   // example
    const lon_e7 = 775000000;   // example
    const speed_cms = 1200;     // 12 m/s

    const preimage = buildPreimage(prevChain, hashHex, seq, t_ms, lat_e7, lon_e7, speed_cms);
    const chain = createHash("sha256").update(preimage).digest();

    // IMPORTANT: sign preimage with SHA256 (matches server verifyEcdsaSha256)
    const sig = createSign("SHA256").update(preimage).sign(privateKey); // DER signature

    samples.push({
      seq,
      t_ms,
      hash64_hex: hashHex,
      chain_b64: chain.toString("base64"),
      sig_b64: sig.toString("base64"),
      gps_lat_e7: lat_e7,
      gps_lon_e7: lon_e7,
      speed_cms,
    });

    prevChain = chain;
  }

  const res = await post(`/api/device/trips/${trip_id}/samples/bulk`, {
    device_code,
    samples,
  });

  console.log("DONE:", res);

  console.log("Using trip_id:", trip_id);
})();