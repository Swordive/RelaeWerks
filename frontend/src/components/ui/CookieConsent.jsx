import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";

const KEY = "relaewerks-cookies";
const OPEN = "relaewerks-cookie-settings";
const read = () => { try { return localStorage.getItem(KEY); } catch { return null; } };

// Check this before adding anything optional, such as analytics.
export const cookiesAllowed = () => read() === "all";
export const openCookieSettings = () => window.dispatchEvent(new Event(OPEN));

export default function CookieConsent() {
  const [open, setOpen] = useState(() => !read());
  const [custom, setCustom] = useState(false);
  const [analytics, setAnalytics] = useState(cookiesAllowed);
  useEffect(() => {
    const show = () => { setAnalytics(cookiesAllowed()); setCustom(true); setOpen(true); };
    window.addEventListener(OPEN, show);
    return () => window.removeEventListener(OPEN, show);
  }, []);
  const dialog = useRef(null);
  const { pathname } = useLocation();
  // The privacy page stays readable, so people can read it before choosing.
  const visible = open && (pathname !== "/privacy" || Boolean(read()));
  // showModal makes everything behind the box unclickable and unfocusable.
  useEffect(() => {
    if (visible && !dialog.current.open) dialog.current.showModal();
  }, [visible]);
  if (!visible) return null;
  function choose(value) {
    try { localStorage.setItem(KEY, value); } catch { /* storage blocked: ask again next visit */ }
    setOpen(false);
  }
  return (
    <dialog ref={dialog} className="rw-cookies" aria-labelledby="rw-cookies-title"
      onCancel={(e) => { e.preventDefault(); if (read()) setOpen(false); }}
      onClose={() => { if (!read()) dialog.current?.showModal(); }}>
      <header><h2 id="rw-cookies-title">Your cookie choices</h2></header>
      <p>We use what is needed to sign you in and remember your preferences. There are no advertising or analytics cookies today. <Link to="/privacy">Read our privacy page</Link></p>
      {custom && <ul>
        <li><label><span><b>Essential</b>Sign-in and your preferences. Always on.</span><input type="checkbox" role="switch" checked disabled /></label></li>
        <li><label><span><b>Analytics</b>None in use today. Your choice is saved for later.</span><input type="checkbox" role="switch" checked={analytics} onChange={(e) => setAnalytics(e.target.checked)} /></label></li>
      </ul>}
      <div>
        <button type="button" className="is-link" onClick={() => (custom ? choose(analytics ? "all" : "essential") : setCustom(true))}>{custom ? "Save choices" : "Customise"}</button>
        <button type="button" onClick={() => choose("essential")}>Essential only</button>
        <button type="button" className="is-main" onClick={() => choose("all")}>Accept all</button>
      </div>
    </dialog>
  );
}
