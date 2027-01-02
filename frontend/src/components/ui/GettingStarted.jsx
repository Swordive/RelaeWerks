import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../../api/client";
import { can } from "../../utils/permissions";

const HIDDEN = "relaewerks-setup-hidden";
const readHidden = () => { try { return localStorage.getItem(HIDDEN) === "1"; } catch { return false; } };

// Shown to administrators until a new workspace has its basics in place.
export default function GettingStarted({ user, hasMeetings }) {
  const [hidden, setHidden] = useState(readHidden);
  const [done, setDone] = useState(null);
  const admin = can(user, "directory.manage") && can(user, "integrations.manage");

  useEffect(() => {
    if (!admin || hidden) return undefined;
    let live = true;
    Promise.all([api("/employees", { params: { page_size: 1 } }), api("/admin/integrations")])
      .then(([people, mail]) => { if (live) setDone({ people: people.total > 0, mail: mail.connections?.length > 0 }); })
      .catch(() => {});
    return () => { live = false; };
  }, [admin, hidden]);

  if (!admin || hidden || !done) return null;
  const steps = [["Add your people", "/manage", done.people], ["Connect a mail account", "/manage", done.mail], ["Record your first meeting", "/meetings/new", hasMeetings]];
  if (steps.every((step) => step[2])) return null;

  function hide() {
    try { localStorage.setItem(HIDDEN, "1"); } catch { /* storage blocked: hide for this visit */ }
    setHidden(true);
  }

  return (
    <aside className="rw-start" aria-label="Getting started">
      <header><strong>Getting started</strong><button type="button" onClick={hide}>Dismiss</button></header>
      <ol>{steps.map(([label, to, ok]) => <li key={label} data-done={ok}><Link to={to}>{label}</Link>{ok && <span> ✓</span>}</li>)}</ol>
    </aside>
  );
}
