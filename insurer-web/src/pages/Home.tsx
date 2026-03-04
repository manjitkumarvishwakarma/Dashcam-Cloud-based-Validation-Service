import { supabase } from "../supabaseClient";

export default function Home() {
  return (
    <div style={{maxWidth:900, margin:"30px auto"}}>
      <h2>Insurance Dashboard</h2>
      <a href="/verify">Go to Verification</a>
      <div style={{marginTop:20}}>
        <button onClick={() => supabase.auth.signOut()}>Logout</button>
      </div>
    </div>
  );
}