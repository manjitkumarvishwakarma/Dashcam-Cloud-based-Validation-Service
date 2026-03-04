import { useEffect, useState } from "react";
import { BrowserRouter, Routes, Route, Navigate, Link } from "react-router-dom";
import { supabase } from "./supabaseClient";
import Login from "./pages/Login";
import Home from "./pages/Home";
import Verify from "./pages/Verify";
import Signup from "./pages/Signup";

function Protected({ children }: { children: JSX.Element }) {
  const [ok, setOk] = useState<boolean | null>(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setOk(!!data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => setOk(!!session));
    return () => sub.subscription.unsubscribe();
  }, []);

  if (ok === null) return <div>Loading...</div>;
  return ok ? children : <Navigate to="/login" replace />;
}

export default function App() {
  return (
    <BrowserRouter>
      <div style={{ padding: 10, borderBottom: "1px solid #ddd" }}>
        <Link to="/">Home</Link> {" | "}
        <Link to="/verify">Verify</Link>
      </div>

      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/" element={<Protected><Home /></Protected>} />
        <Route path="/verify" element={<Protected><Verify /></Protected>} />
      </Routes>
    </BrowserRouter>
  );
}