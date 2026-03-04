import { useEffect, useRef, useState } from "react";
import { supabase } from "../supabaseClient";
import { createClaim, getSignedUploadUrl, createVerifyJob, getVerifyJob } from "../api";

type Phase = "idle" | "uploading" | "queued" | "running" | "done" | "failed";

export default function Verify() {
  const [tripId, setTripId] = useState("");
  const [policy, setPolicy] = useState("");
  const [claimant, setClaimant] = useState("");
  const [file, setFile] = useState<File | null>(null);

  const [jobId, setJobId] = useState<string>("");
  const [output, setOutput] = useState<any>(null);
  const [err, setErr] = useState("");

  // Progress UI
  const [isVerifying, setIsVerifying] = useState(false);
  const [progress, setProgress] = useState(0); // 0..100
  const [phase, setPhase] = useState<Phase>("idle");

  const pollRef = useRef<number | null>(null);

  // Cleanup polling on unmount
  useEffect(() => {
    return () => {
      if (pollRef.current) window.clearInterval(pollRef.current);
    };
  }, []);

  async function runVerification() {
    if (!tripId || !file) {
      setErr("Trip ID and video file required");
      return;
    }

    setErr("");
    setOutput(null);
    setJobId("");

    setIsVerifying(true);
    setPhase("uploading");
    setProgress(5);

    try {
      // 1) Create claim
      const claim = await createClaim(tripId, policy || undefined, claimant || undefined);
      setProgress(15);

      // 2) Get signed upload URL
      const up = await getSignedUploadUrl(claim.id, file.name);
      setProgress(25);

      // 3) Upload video to Supabase Storage (direct upload)
      setPhase("uploading");
      const { error: uploadErr } = await supabase.storage
        .from("claim-videos")
        .uploadToSignedUrl(up.video_path, up.token, file);

      if (uploadErr) throw uploadErr;
      setProgress(45);

      // 4) Create verification job
      // IMPORTANT: threshold set to 15 here
      const job = await createVerifyJob(claim.id, up.video_path, { interval_ms: 2000, threshold: 15 });
      setJobId(job.id);
      setPhase("queued");
      setProgress(55);

      // 5) Poll for result
      if (pollRef.current) window.clearInterval(pollRef.current);

      pollRef.current = window.setInterval(async () => {
        const res = await getVerifyJob(job.id);
        setOutput(res);

        const st: Phase = res.job?.status;

        if (st === "queued") {
          setPhase("queued");
          setProgress(60);
        } else if (st === "running") {
          setPhase("running");
          setProgress(85);
        } else if (st === "done") {
          setPhase("done");
          setProgress(100);
          setIsVerifying(false);
          if (pollRef.current) window.clearInterval(pollRef.current);
          pollRef.current = null;
        } else if (st === "failed") {
          setPhase("failed");
          setProgress(100);
          setIsVerifying(false);
          if (pollRef.current) window.clearInterval(pollRef.current);
          pollRef.current = null;
        }
      }, 2000);
    } catch (e: any) {
      setErr(String(e?.message || e));
      setPhase("failed");
      setProgress(100);
      setIsVerifying(false);
      if (pollRef.current) window.clearInterval(pollRef.current);
      pollRef.current = null;
    }
  }

  return (
    <div style={{ maxWidth: 900, margin: "30px auto" }}>
      <h2>Verify Claim Video</h2>

      <div style={{ display: "grid", gap: 8 }}>
        <input
          placeholder="Trip ID (uuid)"
          value={tripId}
          onChange={(e) => setTripId(e.target.value)}
        />

        <input
          placeholder="Policy No (optional)"
          value={policy}
          onChange={(e) => setPolicy(e.target.value)}
        />

        <input
          placeholder="Claimant name (optional)"
          value={claimant}
          onChange={(e) => setClaimant(e.target.value)}
        />

        <input
          type="file"
          accept="video/*"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
        />

        <button
          disabled={isVerifying || !tripId || !file}
          onClick={() => runVerification()}
        >
          {isVerifying ? "Verifying..." : "Run Verification"}
        </button>

        {isVerifying && (
          <div style={{ marginTop: 8 }}>
            <div style={{ marginBottom: 6 }}>
              Progress: {progress}% — {phase.toUpperCase()}
            </div>

            <div style={{ width: "100%", height: 10, background: "#eee", borderRadius: 6 }}>
              <div
                style={{
                  width: `${progress}%`,
                  height: "100%",
                  background: phase === "failed" ? "#d9534f" : "#4caf50",
                  borderRadius: 6,
                  transition: "width 0.4s ease",
                }}
              />
            </div>
          </div>
        )}
      </div>

      {err && <pre style={{ color: "crimson", marginTop: 12 }}>{err}</pre>}

      {jobId && <div style={{ marginTop: 15 }}>Job ID: {jobId}</div>}

      {output && (
        <div style={{ marginTop: 15 }}>
          <h3>Status</h3>
          <pre>{JSON.stringify(output.job, null, 2)}</pre>

          <h3>Result</h3>
          <pre>{JSON.stringify(output.result, null, 2)}</pre>

          {output.result && (
            <button
              onClick={() => {
                const blob = new Blob([JSON.stringify(output, null, 2)], {
                  type: "application/json",
                });
                const url = URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = url;
                a.download = `verification_${jobId}.json`;
                a.click();
                URL.revokeObjectURL(url);
              }}
            >
              Download Report (JSON)
            </button>
          )}
        </div>
      )}
    </div>
  );
}