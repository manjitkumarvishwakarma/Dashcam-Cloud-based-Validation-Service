import { useState } from "react";
import { supabase } from "../supabaseClient";
import { Link, useNavigate } from "react-router-dom";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState("");

  return (
    <div style={{ maxWidth: 420, margin: "50px auto" }}>
      <h2>Insurance Login</h2>
      <input value={email} onChange={e=>setEmail(e.target.value)} placeholder="Email" style={{width:"100%", marginBottom:8}} />
      <input value={password} onChange={e=>setPassword(e.target.value)} placeholder="Password" type="password" style={{width:"100%", marginBottom:8}} />
      <button onClick={async ()=>{
        setMsg("");
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) setMsg(error.message);
      }}>Login</button>
      <div style={{marginTop:10, color:"crimson"}}>{msg}</div>
      <div style={{marginTop:10}}>
        Don't have an account? <Link to="/signup">Sign Up</Link>
      </div>
    </div>
  );
}