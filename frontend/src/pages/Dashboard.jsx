import MyDay from "../components/tasks/MyDay";
import { displayName } from "../components/ui/Avatar";
import GettingStarted from "../components/ui/GettingStarted";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { api, ApiError } from "../api/client";
import { formatDate, meetingStatus } from "../api/format";
import { useAuth } from "../context/AuthContext";
import { useCountUp } from "../hooks/useCountUp";
import { can } from "../utils/permissions";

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
  const canCreate = can(user, "meetings.create");
  const hour = new Date().getHours();
  const hello = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const name = user ? displayName(user).split(" ")[0] : "";
  const today = new Date();
  const mmdd = `${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  // 29 February birthdays are greeted on the 28th in other years.
  const leap = new Date(today.getFullYear(), 1, 29).getMonth() === 1;
  const isBirthday = user?.birthday === mmdd || (!leap && mmdd === "02-28" && user?.birthday === "02-29");
  const meetings = data?.recent_meetings ?? [];
  return (
    <div className="rd-grid">
      <section className="rd-hero">
        {isBirthday
          ? <p className="rd-birthday"><strong>Happy birthday{name ? `, ${name}` : ""}.</strong> Wishing you a wonderful year ahead.</p>
          : <p>{hello}{name ? `, ${name}` : ""}.</p>}
        <h1>Meetings end.<br />Work starts.</h1>
        <p className="rd-sub">Every recording becomes minutes, decisions and tasks with an owner and a deadline.</p>
        {canCreate && <Link to="/meetings/new" className="rd-cta">New meeting <ArrowRight size={18} aria-hidden="true" /></Link>}
        {data && <GettingStarted user={user} hasMeetings={meetings.length > 0} />}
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
      <MyDay />
    </div>
  );
}
