import { ArrowRight, Moon, Sun } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { API_BASE, api } from "../api/client";
import { InfoLinks } from "./Info";
import { pendingLogin } from "../api/pendingLogin";
import { useAuth } from "../context/AuthContext";
import FlowThread from "../components/visual/FlowThread";
import RibbonRing from "../components/visual/RibbonRing";
import SaidToDone from "../components/visual/SaidToDone";
import Reveal from "../components/ui/Reveal";

export default function Login() {
  const { user, login, finishLogin } = useAuth();
  const [dark, setDark] = useState(() => {
    try {
      const saved = localStorage.getItem("relaewerks-theme");
      if (saved) return saved === "dark";
    } catch { /* storage blocked */ }
    return window.matchMedia("(prefers-color-scheme: dark)").matches;
  });
  const [reveal, setReveal] = useState(false);
  const themeRun = useRef(null);
  const ring = useRef(null);

  // The new theme opens as a circle growing out of the switch.
  function toggleTheme(e) {
    const next = !dark;
    const apply = () => {
      setDark(next);
      try { localStorage.setItem("relaewerks-theme", next ? "dark" : "light"); } catch { /* storage blocked */ }
    };
    if (!document.startViewTransition || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      apply();
      return;
    }
    const box = e.currentTarget.getBoundingClientRect();
    const x = box.left + box.width / 2, y = box.top + box.height / 2;
    const r = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
    const root = document.documentElement;
    root.classList.add("rx-theming");
    ring.current?.hold(); // still until the reveal begins
    const run = document.startViewTransition(() => flushSync(apply));
    themeRun.current = run;
    run.ready.then(() => {
      ring.current?.release(next); // recolour in step with the reveal
      const d = r * 2.5; // the mask is solid to 80%, so this still covers the far corner
      root.animate(
        { maskSize: ["0px 0px", `${d}px ${d}px`], maskPosition: [`${x}px ${y}px`, `${x - d / 2}px ${y - d / 2}px`] },
      { duration: 1200, fill: "both", easing: "cubic-bezier(0.45, 0, 0.25, 1)", pseudoElement: "::view-transition-new(root)" },
    );
    }).catch(() => { // Skipped runs must not leave the ring frozen.
      if (themeRun.current === run) ring.current?.release(next);
    });
    run.finished.finally(() => {
      if (themeRun.current !== run) return;
      root.classList.remove("rx-theming");
    });
  }
  const navigate = useNavigate();
  const location = useLocation();
  const [resumed] = useState(() => pendingLogin.get());
  const [email, setEmail] = useState(resumed?.email || "");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState(resumed); // set when the login must be approved from an email
  const [wake, setWake] = useState(0);
  const from = location.state?.from || pending?.from || "/";
  const [pollNotice, setPollNotice] = useState("");
  const [mfa, setMfa] = useState(location.state?.mfaChallenge || null);
  const [mfaCode, setMfaCode] = useState("");
  // "/welcome" is the same screen with an invitation where the form goes.
  const landing = location.pathname === "/welcome" && !pending && !mfa;
  const [leaving, setLeaving] = useState(false);
  useEffect(() => { setLeaving(false); }, [location.pathname]);
  function goToSignIn() {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return navigate("/login");
    setLeaving(true);
    window.setTimeout(() => navigate("/login"), 240);
  }

  // Check again the moment the person comes back. A request frozen with the tab
  // may never return, so the polling loop is restarted rather than waited on.
  useEffect(() => {
    if (!pending?.login_id) return undefined;
    const onReturn = () => { if (document.visibilityState === "visible") setWake((n) => n + 1); };
    document.addEventListener("visibilitychange", onReturn);
    window.addEventListener("pageshow", onReturn);
    window.addEventListener("online", onReturn);
    return () => {
      document.removeEventListener("visibilitychange", onReturn);
      window.removeEventListener("pageshow", onReturn);
      window.removeEventListener("online", onReturn);
    };
  }, [pending?.login_id]);

  function waitForApproval(request) {
    const saved = {
      login_id: request.login_id,
      email: email.trim(),
      from: location.state?.from || "/",
      expiresAt: Date.now() + (request.expires_in || 600) * 1000,
    };
    pendingLogin.set(saved);
    setPollNotice("");
    setPending(saved);
  }

  function cancelPending() {
    pendingLogin.clear();
    setPending(null);
    setError("");
  }

  // Poll sequentially: setInterval could overlap slow claim requests and create
  // duplicate one-time claims. Brief socket resets are transient while approval is pending.
  useEffect(() => {
    if (!pending?.login_id) return undefined;
    let cancelled = false;
    let timer = null;
    let transientFailures = 0;

    const schedule = (delay) => {
      if (!cancelled) timer = window.setTimeout(checkApproval, delay);
    };

    const checkApproval = async () => {
      let pair;
      try {
        pair = await api("/auth/login/claim", {
          method: "POST",
          body: { login_id: pending.login_id },
          auth: false,
        });
      } catch (err) {
        if (cancelled) return;
        if (err.status === 409) {
          transientFailures = 0;
          setPollNotice("");
          schedule(3000);
          return;
        }
        if (err.status === 0 || err.status >= 500) {
          transientFailures += 1;
          setPollNotice("Connection interrupted. RelæWerks is retrying the approval check.");
          const delay = Math.min(3000 * (2 ** Math.min(transientFailures - 1, 2)), 12000);
          schedule(delay);
          return;
        }
        pendingLogin.clear();
        setPending(null);
        setPollNotice("");
        setError(err.message);
        return;
      }

      if (cancelled) return;
      setPollNotice("");
      try {
        await finishLogin(pair);
        if (!cancelled) navigate(from, { replace: true });
      } catch (err) {
        // finishLogin stores the token pair before loading /auth/me. Keep the
        // session tokens; a refresh can complete the profile load after a reset.
        if (!cancelled) {
          setPending(null);
          setError("Your approval was received, but the connection dropped while loading your account. Refresh this page to finish signing in.");
        }
      }
    };

    schedule(wake ? 0 : 1200);
    return () => {
      cancelled = true;
      if (timer !== null) window.clearTimeout(timer);
    };
  }, [pending?.login_id, wake, finishLogin, navigate, from]);

  if (user) return <Navigate to={from} replace />;

  async function onSubmit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const waiting = await login(email.trim(), password);
      if (waiting?.mfa_required) setMfa(waiting);
      else if (waiting?.login_id) waitForApproval(waiting);
      else navigate(location.state?.from || "/", { replace: true });
    } catch (err) {
      setError(err.status === 0
        ? "RelæWerks lost its connection while signing in. Your password was not rejected; check that the backend is running and try again."
        : err.message);
    } finally {
      setBusy(false);
    }
  }

  async function onMfaSubmit(e) {
    e.preventDefault();
    setBusy(true); setError("");
    try {
      const result = await api("/auth/login/2fa", { method: "POST", auth: false, body: { challenge_id: mfa.challenge_id, code: mfaCode.trim() } });
      setMfa(null); setMfaCode("");
      if (result.login_id) waitForApproval(result);
      else { await finishLogin(result); navigate(location.state?.from || "/", { replace: true }); }
    } catch (err) {
      setError(err.status === 0
        ? "The connection dropped while verifying your code. Check the backend and try again."
        : err.message);
    }
    finally { setBusy(false); }
  }

  return (
    <div className={dark ? "rx rx--dark" : "rx"}>
      <header className="rx-head"><span>RelaeWerks</span><span>EVERY WORD ACCOUNTED FOR</span><button type="button" role="switch" aria-checked={dark} aria-label="Dark mode" className="rx-theme" title={dark ? "Switch to light mode" : "Switch to dark mode"} onClick={toggleTheme}>
        <Sun className="rx-sun" size={15} aria-hidden="true" /><Moon className="rx-moon" size={15} aria-hidden="true" /><span className="rx-knob">
          <svg viewBox="-13 -13 26 26" aria-hidden="true">
            <defs>
              <linearGradient id="rx-ringfill" gradientUnits="userSpaceOnUse" x1="-9" y1="-9" x2="9" y2="9">
                <stop offset="0.08" /><stop offset="0.52" /><stop offset="0.92" />
              </linearGradient>
              <mask id="rx-finmask" maskUnits="userSpaceOnUse" x="-13" y="-13" width="26" height="26">
                <g className="rx-roll"><g className="rx-fins">
              {Array.from({ length: 11 }, (_, i) => (
                <ellipse key={i} rx="2.3" ry="5" cy="-6.4" transform={`rotate(${(i * 360) / 11}) skewX(-22)`}
                  style={{ "--i": i, "--mix": `${Math.round((1 - Math.abs(i - 5.5) / 5.5) * 100)}%` }} />
              ))}
            </g></g>
              </mask>
            </defs>
            <rect x="-13" y="-13" width="26" height="26" fill="url(#rx-ringfill)" mask="url(#rx-finmask)" />
          </svg>
        </span>
      </button></header>
      <main className="rx-main">
        <div className="rx-stage"><RibbonRing className="rx-ring" dark={dark} control={ring} /><div className="rx-beams" /></div>
        <div className="rxn-panel">
          <div className="rxn-brand">
            <h1 aria-label="RelaeWerks"><span className="rw-cap">R</span>elæ<span className="rw-cap">W</span>erks</h1>
            <p>From conversation to execution.</p>
          </div>
          {landing ? (
          <section key="welcome" className={leaving ? "rxn-form rw-swap is-leaving" : "rxn-form rw-swap"}>
            <h2>Said in the room.<br />Done by Friday.</h2>
            <p className="rxn-intro">Big talk, meet RelaeWerks. Every promise gets a name, a date and a nudge.</p>
            <div className="rw-cta"><button type="button" className="rx-btn" disabled={leaving} onClick={goToSignIn}>Make it happen<ArrowRight size={17} aria-hidden="true" /></button>
              <Link to="/privacy" className="rw-quiet">Privacy</Link></div>
            <SaidToDone />
          </section>
          ) : (
          <section key="signin" className="rxn-form rw-swap">
            <h2>{pending ? "Check your inbox." : "Welcome back."}</h2>
            <p className="rxn-intro">{pending ? "One more step to sign you in." : "Your meetings kept talking. We kept track."}</p>
        {pending ? (
          <Reveal i={3} className="rxn-pending">
            <p>We sent an approval request to <strong>{email}</strong>.</p>
            <p>Open the email and choose Approve, then come back here. You’ll be signed in automatically.</p>
            <p className="rxn-status" role="status"><span aria-hidden="true" />Waiting for approval</p>
            {pollNotice && <p role="status">{pollNotice}</p>}
            {error && <p className="form-error" role="alert">{error}</p>}
            <button type="button" className="rx-btn rx-btn--quiet" onClick={cancelPending}>Use a different account</button>
          </Reveal>
        ) : mfa ? (
          <Reveal as="form" i={3} onSubmit={onMfaSubmit}>
            <p>{mfa.message || "Enter the code from your authenticator app."}</p>
            <label className="field"><span className="label">Authenticator or recovery code</span>
              <input inputMode="numeric" autoComplete="one-time-code" required minLength="6" maxLength="32" value={mfaCode} onChange={(e) => setMfaCode(e.target.value)} /></label>
            <p className="muted">This challenge expires in about {Math.ceil((mfa.expires_in || 300) / 60)} minutes.</p>
            <p className="form-error" role="alert">{error}</p>
            <button type="submit" className="rx-btn" disabled={busy}>{busy ? "Verifying" : "Verify code"}</button>
          </Reveal>
        ) : (
          <>
            <Reveal as="form" i={3} onSubmit={onSubmit}>
              <div className="rxn-field">
                <input id="rx-email" type="email" autoComplete="email" placeholder=" " required value={email} onChange={(e) => setEmail(e.target.value)} />
                <label htmlFor="rx-email">Your email</label>
                <svg className="rxn-wave" viewBox="0 0 400 14" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="rxn-line" gradientUnits="userSpaceOnUse" x1="0" x2="400" y1="0" y2="0"><stop offset="0" stopColor="#4f86d9" /><stop offset="0.5" stopColor="#a48fd0" /><stop offset="1" stopColor="#ee8a5c" /></linearGradient></defs><path d="M0 7 C50 7 60 2 110 2 S190 12 250 12 S340 7 400 7" pathLength="1" /></svg>
              </div>
              <div className="rxn-field">
                <input id="rx-password" type={reveal ? "text" : "password"} autoComplete="current-password" placeholder=" " required value={password} onChange={(e) => setPassword(e.target.value)} />
                <label htmlFor="rx-password">Your password</label>
                <button type="button" className="rxn-show" aria-pressed={reveal} onClick={() => setReveal(!reveal)}>{reveal ? "Hide" : "Show"}</button>
                <svg className="rxn-wave" viewBox="0 0 400 14" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="rxn-line" gradientUnits="userSpaceOnUse" x1="0" x2="400" y1="0" y2="0"><stop offset="0" stopColor="#4f86d9" /><stop offset="0.5" stopColor="#a48fd0" /><stop offset="1" stopColor="#ee8a5c" /></linearGradient></defs><path d="M0 7 C50 7 60 2 110 2 S190 12 250 12 S340 7 400 7" pathLength="1" /></svg>
              </div>
              <p className="form-error" role="alert">{error}</p>
              <button type="submit" className="rx-btn" disabled={busy}>{busy ? "Signing in" : "Pick up where you left off"}<ArrowRight size={17} aria-hidden="true" /></button>
            </Reveal>
            <Reveal i={4}>
              <a className="rx-btn rx-btn--quiet" href={`${API_BASE}/auth/oauth/google/start`}>Continue with Google</a>
            </Reveal>
            <Reveal i={5} className="rxn-links">
              <Link to="/register">Create account</Link>
              <Link to="/forgot-password">Forgot password?</Link>
            </Reveal>
          </>
        )}
            <InfoLinks />
          </section>
          )}
          <FlowThread />
        </div>
      </main>
    </div>
  );
}
