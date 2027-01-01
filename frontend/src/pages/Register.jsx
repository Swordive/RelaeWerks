import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../api/client";
import AuthPage from "../components/layout/AuthPage";
import AuthField from "../components/ui/AuthField";

// Create an account. The backend then emails a 6-digit code to verify the address.
export default function Register() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setError("");
    try {
      await api("/auth/register", { method: "POST", auth: false, body: { email: email.trim(), password } });
      navigate(`/verify-email?email=${encodeURIComponent(email.trim())}`);
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  return (
    <AuthPage title="Create account." subtitle="Set up your RelaeWerks workspace account.">
      <form onSubmit={submit}>
        <AuthField label="Work email" type="email" autoComplete="email" required value={email} onChange={setEmail} />
        <AuthField label="Password" type="password" autoComplete="new-password" required value={password} onChange={setPassword} />
        {error && <p className="form-error" role="alert">{error}</p>}
        <button type="submit" className="rx-btn" disabled={busy}>{busy ? "Creating…" : "Create account"}</button>
      </form>
      <p className="rxn-links"><Link to="/login">Already have an account? Sign in</Link></p>
    </AuthPage>
  );
}
