import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { api, ApiError } from "../api/client";
import { formatDate, meetingStatus } from "../api/format";
import { useAuth } from "../context/AuthContext";
import { useCountUp } from "../hooks/useCountUp";

export function Stat({ value, label, note, alert }) {
  const shown = useCountUp(value ?? 0);
  return (
    <Link to="/tasks" className={`rd-stat rd-glass ${alert && value > 0 ? "rd-stat--alert" : ""}`}>
      <b>{value == null ? "–" : shown}</b><strong>{label}</strong><span>{note}</span>
    </Link>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let live = true;
    api("/dashboard").then((d) => live && setData(d)).catch((e) => live && setError(e instanceof ApiError ? e.message : "Unable to load your dashboard."));
    return () => { live = false; };
  }, []);
  const canCreate = user && user.role !== "EMPLOYEE";
  const hour = new Date().getHours();
  const hello = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const name = user?.employee?.full_name?.split(" ")[0];
  const meetings = data?.recent_meetings ?? [];
  return (
    <div className="rd-grid">
      <section className="rd-hero">
        <p>{hello}{name ? `, ${name}` : ""}.</p>
        <h1>Meetings end.<br />Work starts.</h1>
        <p className="rd-sub">Every recording becomes minutes, decisions and tasks with an owner and a deadline.</p>
        {canCreate && <Link to="/meetings/new" className="rd-cta">New meeting <ArrowRight size={18} aria-hidden="true" /></Link>}
      </section>
      {error && <p className="form-error rd-error" role="alert">{error}</p>}
      <section className="rd-recent rd-glass">
        <header><h2>Recent meetings</h2><Link to="/meetings">View all</Link></header>
        {data && meetings.length === 0 && (
          <div className="rd-empty">
            <h3>Nothing here yet.</h3>
            <p>{canCreate ? "Record or upload your first meeting and its minutes will land here." : "Meetings you attend will show up here."}</p>
          </div>
        )}
        <ul>
          {meetings.map((m) => (
            <li key={m.id}><Link to={`/meetings/${m.id}`}>
              <strong>{m.title}</strong><span>{formatDate(m.scheduled_start || m.created_at)} · {meetingStatus(m.status).label}</span>
              <ArrowUpRight size={17} aria-hidden="true" />
            </Link></li>
          ))}
        </ul>
      </section>
      <section className="rd-stats" aria-label="Your tasks">
        <Stat value={data?.open_tasks} label="Open" note="Waiting on someone" />
        <Stat value={data?.due_next_7_days} label="Due soon" note="Next 7 days" />
        <Stat value={data?.overdue_tasks} label="Overdue" note="Past the deadline" alert />
        <Stat value={data?.completed_last_30_days} label="Done" note="Last 30 days" />
      </section>
    </div>
  );
}
