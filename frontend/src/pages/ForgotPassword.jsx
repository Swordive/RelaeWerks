import { useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api/client";
import AuthPage from "../components/layout/AuthPage";
import AuthField from "../components/ui/AuthField";
import PasswordRules from "../components/ui/PasswordRules";

// Two steps on one page: ask for a reset code, then type the code with a new password.
export default function ForgotPassword() {
  const [step, setStep] = useState(1);
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function send(e) {
    e.preventDefault();
    setError("");
    try { const out = await api("/auth/forgot-password", { method: "POST", auth: false, body: { email: email.trim() } }); setMessage(out.message); setStep(2); }
    catch (err) { setError(err.message); }
  }
  async function reset(e) {
    e.preventDefault();
    setError("");
    try { const out = await api("/auth/reset-password", { method: "POST", auth: false, body: { email: email.trim(), code, new_password: password } }); setMessage(out.message); setStep(3); }
    catch (err) { setError(err.message); }
  }

  return (
    <AuthPage title="Reset password." subtitle="Recover access to your account.">
      {step === 1 && (
        <form key="ask" onSubmit={send}>
          <AuthField label="Email" type="email" autoComplete="email" required value={email} onChange={setEmail} />
          <p className="form-error" role="alert">{error}</p>
          <button type="submit" className="rx-btn">Send reset code</button>
        </form>
      )}
      {step === 2 && (
        <form key="reset" onSubmit={reset}>
          <p role="status">{message}</p>
          <AuthField label="6-digit code" inputMode="numeric" autoComplete="one-time-code" required minLength={6} value={code} onChange={setCode} />
          <AuthField label="New password" type="password" autoComplete="new-password" required value={password} onChange={setPassword} />
          <PasswordRules password={password} />
          <p className="form-error" role="alert">{error}</p>
          <button type="submit" className="rx-btn">Change password</button>
        </form>
      )}
      {step === 3 && <p role="status">{message}</p>}
      <p className="rxn-links"><Link to="/login">{step === 3 ? "Go to sign in" : "Back to sign in"}</Link></p>
    </AuthPage>
  );
}
