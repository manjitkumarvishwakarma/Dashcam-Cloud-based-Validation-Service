import { supabase } from "./supabaseClient";

const API = import.meta.env.VITE_API_BASE_URL;

async function authHeaders() {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error("Not logged in");
  return {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  };
}

export async function createClaim(trip_id: string, policy_no?: string, claimant_name?: string) {
  const headers = await authHeaders();
  const res = await fetch(`${API}/api/claims`, {
    method: "POST",
    headers,
    body: JSON.stringify({ trip_id, policy_no, claimant_name }),
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

export async function getSignedUploadUrl(claim_case_id: string, filename: string) {
  const headers = await authHeaders();
  const res = await fetch(`${API}/api/storage/claim-video/upload-url`, {
    method: "POST",
    headers,
    body: JSON.stringify({ claim_case_id, filename }),
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json() as Promise<{ video_path: string; signed_url: string; token: string }>;
}

export async function createVerifyJob(
  claim_case_id: string,
  video_path: string,
  params: { interval_ms: number; threshold: number }
) {
  const headers = await authHeaders();
  const res = await fetch(`${API}/api/verify/jobs`, {
    method: "POST",
    headers,
    body: JSON.stringify({ claim_case_id, video_path, params }),
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

export async function getVerifyJob(jobId: string) {
  const headers = await authHeaders();
  const res = await fetch(`${API}/api/verify/jobs/${jobId}`, { headers });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}