import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "../supabaseClient";

export default function Signup() {
  const nav = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState<string>("");
  const [err, setErr] = useState<string>("");

  async function onSignup() {
    setErr("");
    setMsg("");

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      // optional: after email confirmation redirect
      options: {
        emailRedirectTo: window.location.origin,
      },
    });

    if (error) {
      setErr(error.message);
      return;
    }

    // If email confirmations are OFF, you may already be logged in
    if (data.session) {
      setMsg("Signup success. Logged in.");
      nav("/verify");
      return;
    }

    // If confirmations are ON, user must confirm email
    setMsg("Signup success. Please check your email to confirm, then login.");
  }

  return (
    <div style={{ maxWidth: 420, margin: "50px auto" }}>
      <h2>Create Insurance Account</h2>

      <input
        placeholder="Email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        style={{ width: "100%", marginBottom: 8 }}
      />

      <input
        placeholder="Password"
        type="password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        style={{ width: "100%", marginBottom: 8 }}
      />

      <button onClick={onSignup}>Sign Up</button>

      {err && <div style={{ marginTop: 10, color: "crimson" }}>{err}</div>}
      {msg && <div style={{ marginTop: 10, color: "green" }}>{msg}</div>}

      <div style={{ marginTop: 12 }}>
        Already have an account? <Link to="/login">Login</Link>
      </div>
    </div>
  );
}