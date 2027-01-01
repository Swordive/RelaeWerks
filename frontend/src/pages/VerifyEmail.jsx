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

  if (done) {
    return (
      <AuthPage title="Email verified." subtitle={message}>
        <div className="rxn-done">
          <svg className="rxn-tick" viewBox="0 0 64 64" aria-hidden="true">
            <circle cx="32" cy="32" r="29" pathLength="1" />
            <path d="M20 33 L28.5 41.5 L45 24" pathLength="1" />
          </svg>
          <Link to="/login" className="rx-btn">Go to sign in</Link>
        </div>
      </AuthPage>
    );
  }

  const sentTo = params.get("email");
  return (
    <AuthPage title={sentTo ? "Check your inbox." : "Verify email."} subtitle={sentTo ? `Enter the 6-digit code we emailed to ${sentTo}.` : "Enter the 6-digit code we emailed you."}>
      <form onSubmit={verify}>
        <AuthField label="Email" type="email" autoComplete="email" required value={email} onChange={setEmail} />
        <AuthField label="6-digit code" inputMode="numeric" autoComplete="one-time-code" required minLength={6} value={code} onChange={setCode} />
        <p className="form-error" role="alert">{error}</p>
        {message && <p className="rxn-status" role="status"><span aria-hidden="true" />{message}</p>}
        <button type="submit" className="rx-btn">Verify email</button>
        <button type="button" className="rx-btn rx-btn--quiet" onClick={resend}>Send a new code</button>
      </form>
      <p className="rxn-links"><Link to="/login">Back to sign in</Link></p>
    </AuthPage>
  );
}
