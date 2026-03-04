# Dashcam Cloud-based Validation Service (Insurance Video Verification)

A cloud-based system that helps **insurance companies validate accident videos** submitted by drivers, without continuously uploading/storing full dashcam trip videos in the cloud.

Instead of uploading full footage, the driver app generates a compact **fingerprint stream** using **perceptual hashing (dHash64)** at a fixed interval (default: **2 seconds**). These fingerprints are stored as a timeline per trip. At claim time, the insurer uploads a claim video, the system extracts hashes from that video and **aligns + matches** the hash sequence against the stored trip hashes.

---

## Key Outcomes (Verdict)

- **Verified** → strong match (original/consistent with the trip)
- **Suspicious** → partial match / low confidence (possible trim/splice / too short)
- **Rejected** → no meaningful match (wrong trip video or modified)

---

## Evidence Integrity (Anti-Tamper)

To prevent tampering with stored fingerprints, the mobile app uses:

- **SHA-256 hash chain** (sequence integrity; prevents reordering/removal without detection)
- **Android Keystore ECDSA signature** (device authenticity; proves samples came from the registered device)

---

## Tech Stack

- **Mobile:** Kotlin, CameraX, Room, WorkManager, Android Keystore (ECDSA)
- **Backend:** Node.js, NestJS
- **Cloud:** Supabase (Postgres + Storage + Auth)
- **Verification Worker:** Python, ffmpeg
- **Web Dashboard:** React + Vite

---

# Setup and Run Guide

## 1) Supabase Setup (Required)

Create a Supabase project and configure:

### 1.1 Create Storage Buckets (Private)
Create two private buckets:
- `claim-videos`
- `reports`

### 1.2 Run SQL Schema
Run `schema.sql` in Supabase SQL Editor (tables + indexes).

### 1.3 Create Job Claim RPC (Queue Function)
If not already in schema, create the function:
- `claim_verification_job()`

This is used by the worker to atomically claim queued jobs.

### 1.4 Get Keys and URLs
Supabase Dashboard → **Settings → API**
- Project URL → `SUPABASE_URL`
- Publishable/anon key → for web login (`VITE_SUPABASE_ANON_KEY`)
- Service role key / `sb_secret` → for server and worker (`SUPABASE_SERVICE_ROLE_KEY`)  
  **Do not expose service role key in frontend/mobile.**

Supabase Dashboard → **Settings → Database**
- Get DB password and connection details
- Build `DATABASE_URL`

---

## 2) Backend API (NestJS) Setup

### 2.1 Create `api/.env`
Create `api/.env` (do not commit secrets):

```env
PORT=8080

SUPABASE_URL=https://<PROJECT_REF>.supabase.co
SUPABASE_SERVICE_ROLE_KEY=<SERVICE_ROLE_OR_SB_SECRET_KEY>

# Windows/SSL note:
# Use sslmode=require (and if needed: uselibpqcompat=true&sslmode=require)
DATABASE_URL=postgresql://postgres:<DB_PASSWORD>@db.<PROJECT_REF>.supabase.co:5432/postgres?sslmode=require

SUPABASE_JWKS_URL=https://<PROJECT_REF>.supabase.co/auth/v1/.well-known/jwks.json
CLAIM_VIDEO_RETENTION_DAYS=60
```

### 2.2 Bind NestJS to all interfaces (Phone access)
In `api/src/main.ts`, ensure:

```ts
await app.listen(port, '0.0.0.0');
```

### 2.3 Run API
```bash
cd api
npm install
npm run start:dev
```

### 2.4 Test API
Open:
- `http://localhost:8080/api/health`

If using phone on same LAN:
- `http://<PC_IP>:8080/api/health`

---

## 3) Python Worker Setup (Verification Engine)

### 3.1 Install ffmpeg
On Windows, install ffmpeg and ensure you know the full path, e.g.:
- `C:\ffmpeg\bin\ffmpeg.exe`

### 3.2 Create `worker/.env`
```env
SUPABASE_URL=https://<PROJECT_REF>.supabase.co/
SUPABASE_SERVICE_ROLE_KEY=<SERVICE_ROLE_OR_SB_SECRET_KEY>

FFMPEG_PATH=C:\ffmpeg\bin\ffmpeg.exe
```

Note: `SUPABASE_URL` should end with a trailing `/`.

### 3.3 Setup venv and run
```bash
cd worker
python -m venv .venv
.\.venv\Scripts\activate
pip install -r requirements.txt
python main.py
```

Expected worker logs:
- `No queued jobs...` when idle
- `CLAIMED JOB ... DONE JOB ...` when processing

---

## 4) React Insurance Dashboard Setup

### 4.1 Create `insurer-web/.env`
```env
VITE_SUPABASE_URL=https://<PROJECT_REF>.supabase.co
VITE_SUPABASE_ANON_KEY=<PUBLISHABLE_OR_ANON_KEY>
VITE_API_BASE_URL=http://localhost:8080
```

Important: Do not add a trailing `/` to `VITE_API_BASE_URL`.

### 4.2 Run dashboard
```bash
cd insurer-web
npm install
npm run dev
```

Open:
- `http://localhost:5173`

Login/signup → go to **Verify** → upload claim video → run verification → see verdict.

---

## 5) Android Dashcam App Setup

### 5.1 Configure API URL
In the Android project, update:

**`AppConfig.kt`**
```kotlin
const val API_BASE_URL = "http://<PC_IP>:8080"
```

Examples:
- Emulator: `http://10.0.2.2:8080`
- Real phone on same Wi‑Fi: `http://192.168.x.x:8080`
- College Wi‑Fi / isolated networks: use **ngrok** or a deployed API URL:
  - `https://xxxx.ngrok-free.app`

### 5.2 Run Android app
- Open Android project in Android Studio
- Install on phone
- Register device → Start Trip
- Confirm rows appear in Supabase `trip_samples`

---

# Typical Demo Workflow (End-to-End)

1) Start NestJS API  
2) Start Python worker  
3) Start React dashboard  
4) On Android app:
   - Register device
   - Start trip (generate hashes)
5) On dashboard:
   - Select Trip ID
   - Upload claim video
   - Click **Run Verification**
6) Observe:
   - Job status becomes `done`
   - Verdict appears (Verified/Suspicious/Rejected)
   - Download report JSON

---

# Configuration Notes

## IP Address / API URL Configuration
- Android: `AppConfig.kt` → `API_BASE_URL`
- Dashboard: `insurer-web/.env` → `VITE_API_BASE_URL`
- API should bind to: `0.0.0.0` for LAN access

## Campus Wi‑Fi / AP Isolation
Many college Wi‑Fi networks block device-to-device LAN access. If your phone cannot open:
- `http://<PC_IP>:8080/api/health`

Use:
- **ngrok**: `ngrok http 8080` → put public HTTPS URL in app + web  
or deploy the API to cloud.

---

# Troubleshooting (Common Issues)

## A) Mobile shows “Online” but buffered samples do not clear
Cause: “Online” means internet exists, but the API may be unreachable or rejecting data.  
Fix:
- Check `http://<PC_IP>:8080/api/health` from phone browser
- Check Android Logcat tag `UPLOAD` (HTTP code + response body)
- Verify no `Seq mismatch` / `Chain mismatch` errors in API logs
- Ensure correct API URL (PC IP changes across Wi‑Fi networks)

## B) Worker error: `[WinError 2] The system cannot find the file specified`
Cause: ffmpeg not found by Python.  
Fix:
- Install ffmpeg
- Set `FFMPEG_PATH` in `worker/.env` to full path
- Restart worker

## C) Worker says “No queued jobs” but dashboard shows queued
Cause: worker connected to wrong Supabase URL/key or `.env` not loaded.  
Fix:
- Ensure `worker/main.py` has `load_dotenv()`
- Confirm correct `SUPABASE_URL` and service key
- Ensure `SUPABASE_URL` ends with `/`

## D) Dashboard error: `Cannot POST //api/claims`
Cause: trailing slash in `VITE_API_BASE_URL`.  
Fix:
- Use `VITE_API_BASE_URL=http://host:8080` (no trailing slash)
- Optionally trim in code: `.replace(/\/+$/, "")`

## E) Keys leaked / exposed
If secrets were shared publicly:
- Rotate keys in Supabase Dashboard immediately
- Reset DB password
- Update all `.env` files

## F) Windows Firewall blocks phone access
If phone can’t reach API on same LAN:
- Allow inbound TCP port `8080`
- Ensure Nest listens on `0.0.0.0`
- Network profile set to Private (if possible)

---

# Security Notes
- Never expose `SUPABASE_SERVICE_ROLE_KEY` or DB credentials in frontend/mobile.
- Share `.env.example` files, not real `.env`.
- Treat any leaked keys as compromised and rotate immediately.

---

## Author / Contact
- Name: **Manjit Kumar Vishwakarma**
- Email: **manjit.vishwakarma16@gmail.com**
- LinkedIn: **https://www.linkedin.com/in/manjit-kumar-vishwakarma-444049250/**
- GitHub: **https://github.com/manjitkumarvishwakarma**
