import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api } from "../api/client";
import AuthPage from "../components/layout/AuthPage";
import AuthField from "../components/ui/AuthField";

// Enter the 6-digit code from the verification email.
export default function VerifyEmail() {
  const [params] = useSearchParams();
  const [email, setEmail] = useState(params.get("email") || "");
  const [code, setCode] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  async function verify(e) {
    e.preventDefault();
    setError(""); setMessage("");
    try { const out = await api("/auth/verify-email", { method: "POST", auth: false, body: { email: email.trim(), code } }); setMessage(out.message); setDone(true); }
    catch (err) { setError(err.message); }
  }
  async function resend() {
    setError(""); setMessage("");
    try { const out = await api("/auth/resend-verification", { method: "POST", auth: false, body: { email: email.trim() } }); setMessage(out.message); }
    catch (err) { setError(err.message); }
  }

  return (
    <AuthPage title="Verify email." subtitle="Enter the 6-digit code we emailed you.">
      <form onSubmit={verify}>
        <AuthField label="Email" type="email" autoComplete="email" required value={email} onChange={setEmail} />
        <AuthField label="6-digit code" inputMode="numeric" autoComplete="one-time-code" required minLength={6} value={code} onChange={setCode} />
        {error && <p className="form-error" role="alert">{error}</p>}
        {message && <p role="status">{message}</p>}
        <button type="submit" className="rx-btn" disabled={done}>Verify</button>
        <button type="button" className="rx-btn rx-btn--quiet" onClick={resend}>Send a new code</button>
      </form>
      <p className="rxn-links"><Link to="/login">{done ? "Go to sign in" : "Back to sign in"}</Link></p>
    </AuthPage>
  );
}
