from dotenv import load_dotenv
load_dotenv()

import os, time, tempfile, requests
from datetime import datetime, timezone

from supabase_client import supa
from video import extract_claim_hashes
from match import align_match, verdict_from


def download_video_to_temp(supabase, video_path: str) -> str:
    resp = supabase.storage.from_("claim-videos").create_signed_url(video_path, 3600)

    # supabase-py sometimes returns dict, sometimes response with .data/.error
    data = getattr(resp, "data", None) or resp
    err = getattr(resp, "error", None)

    if err:
        raise Exception(f"create_signed_url failed: {err}")

    if not data:
        raise Exception(f"create_signed_url returned no data for path={video_path} (file missing?)")

    url = data.get("signedURL") or data.get("signedUrl") or data.get("signed_url")
    if not url:
        raise Exception(f"create_signed_url missing signedURL field: {data}")

    r = requests.get(url, stream=True, timeout=300)
    r.raise_for_status()

    fd, fname = tempfile.mkstemp(suffix=".mp4")
    with os.fdopen(fd, "wb") as f:
        for chunk in r.iter_content(chunk_size=1024*1024):
            if chunk:
                f.write(chunk)
    return fname


def claim_job(supabase):
    res = supabase.rpc("claim_verification_job", {}).execute()

    # supabase-py puts errors in res.error (when present)
    if getattr(res, "error", None):
        print("RPC ERROR:", res.error)
        return None

    if not res.data:
        return None

    return res.data[0]


def fetch_trip_id(supabase, claim_case_id: str) -> str:
    res = supabase.table("claim_cases").select("trip_id").eq("id", claim_case_id).single().execute()

    if getattr(res, "error", None):
        raise Exception(f"claim_cases lookup failed: {res.error}")

    if not res.data:
        raise Exception(f"claim_case_id not found: {claim_case_id}")

    return res.data["trip_id"]


def fetch_trip_hashes(supabase, trip_id: str) -> list[int]:
    hashes = []
    page_size = 1000
    offset = 0
    while True:
        res = (supabase.table("trip_samples")
               .select("hash64,seq")
               .eq("trip_id", trip_id)
               .order("seq", desc=False)
               .range(offset, offset + page_size - 1)
               .execute())
        rows = res.data or []
        if not rows:
            break
        hashes.extend([int(r["hash64"]) for r in rows])
        if len(rows) < page_size:
            break
        offset += page_size
    return hashes


def write_result(supabase, job_id: str, verdict: str, best, interval_ms: int, flags: list[str], threshold: int):
    """
    Stores verification result into verification_results.

    best dict is returned by align_match() and includes:
      - offset
      - score
      - max_run
      - compared
      - distances
      - range_j: (start_j, end_j)
    """

    payload = {
        "job_id": job_id,
        "verdict": verdict,
        "tamper_flags": flags,
        "details": {
            "interval_ms": interval_ms,
            "threshold": threshold,
        }
    }

    if best is None:
        # No match computed
        payload.update({
            "best_offset": None,
            "score": 0.0,
            "max_run": 0,
            "matched_trip_start_ms": None,
            "matched_trip_end_ms": None,
        })
        payload["details"].update({
            "note": "no match",
            "compared": 0,
            "distances": []
        })

    else:
        off = int(best["offset"])
        start_j, end_j = best["range_j"]
        start_j = int(start_j)
        end_j = int(end_j)

        matched_trip_start_ms = (off + start_j) * interval_ms
        matched_trip_end_ms = (off + end_j) * interval_ms

        payload.update({
            "best_offset": off,
            "score": float(best["score"]),
            "max_run": int(best["max_run"]),
            "matched_trip_start_ms": int(matched_trip_start_ms),
            "matched_trip_end_ms": int(matched_trip_end_ms),
        })

        payload["details"].update({
            "compared": int(best.get("compared", end_j - start_j)),
            "range_j": [start_j, end_j],
            "distances": best.get("distances", [])[:2000],
        })

    supabase.table("verification_results").upsert(payload).execute()

def update_job_status(supabase, job_id: str, status: str, error: str | None = None):
    data = {
        "status": status,
        "updated_at": datetime.now(timezone.utc).isoformat()
    }
    if error:
        data["error"] = error
    supabase.table("verification_jobs").update(data).eq("id", job_id).execute()


def process_one_job(supabase):
    j = claim_job(supabase)
    if not j:
        return False

    job_id = j["job_id"]
    video_path = j["video_path"]
    params = j.get("params") or {}
    claim_case_id = j["claim_case_id"]

    interval_ms = int(params.get("interval_ms", 2000))
    threshold = int(params.get("threshold", 10))

    print("CLAIMED JOB:", job_id, "video:", video_path)

    try:
        trip_id = fetch_trip_id(supabase, claim_case_id)
        trip_hashes = fetch_trip_hashes(supabase, trip_id)

        local_video = download_video_to_temp(supabase, video_path)
        try:
            claim_hashes = extract_claim_hashes(local_video, interval_ms)
            print("claim_hashes =", len(claim_hashes), "trip_hashes =", len(trip_hashes))
        finally:
            os.remove(local_video)

        best = align_match(trip_hashes, claim_hashes, threshold=threshold)
        verdict, flags = verdict_from(best, len(claim_hashes))

        write_result(supabase, job_id, verdict, best, interval_ms, flags, threshold)
        update_job_status(supabase, job_id, "done")
        print("DONE JOB:", job_id, "verdict:", verdict)
        return True

    except Exception as e:
        update_job_status(supabase, job_id, "failed", str(e))
        print("FAILED JOB:", job_id, "error:", str(e))
        return True


def main():
    print("SUPABASE_URL =", os.environ.get("SUPABASE_URL"))

    supabase = supa()

    # debug: see if queued jobs are visible to this worker
    q = supabase.table("verification_jobs").select("id,status").eq("status", "queued").limit(5).execute()
    print("Queued jobs visible to worker:", q.data)

    while True:
        did = process_one_job(supabase)
        if not did:
            print("No queued jobs. Sleeping 5s...")
            time.sleep(5)


if __name__ == "__main__":
    main()