import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { api } from "../api/client";
import { useAuth } from "../context/AuthContext";
import AuthPage from "../components/layout/AuthPage";
import { useTheme } from "../components/visual/ThemeSwitch";

// Google/Microsoft sign-in can return tokens directly or require an authenticator code.
export default function OAuthCallback() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { finishLogin } = useAuth();
  const [error, setError] = useState("");
  const { dark } = useTheme();
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const code = params.get("code");
    if (!code) return setError("The sign-in did not return a code.");
    api("/auth/oauth/exchange", { method: "POST", auth: false, body: { code } })
      .then(async (result) => {
        if (result?.mfa_required) {
          navigate("/login", { replace: true, state: { mfaChallenge: result } });
          return;
        }
        await finishLogin(result);
        navigate("/", { replace: true });
      })
      .catch((e) => setError(e.message));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (error) return <AuthPage title="Sign-in failed."><p className="form-error" role="alert">{error}</p><p className="rxn-links"><Link to="/login">Back to sign in</Link></p></AuthPage>;
  // A short wait gets one calm, centred screen instead of the whole sign-in layout.
  return (
    <div className={dark ? "rx rx--dark rw-signing" : "rx rw-signing"} role="status">
      <i aria-hidden="true" />
      <h1>Signing you in</h1>
      <p>This only takes a moment.</p>
    </div>
  );
}
