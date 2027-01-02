import { useAuth } from "../context/AuthContext";
import Skeleton from "../components/ui/Skeleton";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api/client";
import { formatDate } from "../api/format";
import { can } from "../utils/permissions";

// "What needs action next", most urgent first (GET /attention).
// Everything the queue checks (see attention_service.py), so a quiet page still says what is being watched.
const MINE = [["task_overdue", "Overdue tasks"], ["acknowledge_task", "Waiting for you to accept"], ["task_due_soon", "Due in two days"]];
const TEAM = [["meeting_failed", "Failed processing"], ["email_failing", "Failing emails"], ["task_waiting_to_send", "Waiting to be sent"],
  ["task_needs_clarification", "Needs clarification"], ["task_overdue", "Overdue tasks"], ["task_unacknowledged", "Not accepted in 2 days"],
  ["speakers_unconfirmed", "Unidentified speakers"], ["action_without_owner", "Actions with no owner"], ["decision_needs_review", "Decisions to check"]];
const LEVELS = [[0, "All"], [3, "Urgent"], [2, "Important"], [1, "Routine"]];
const day = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

export default function Attention() {
  const { user } = useAuth();
  const [level, setLevel] = useState(0);
  const [soon, setSoon] = useState(null);
  useEffect(() => {
    api("/tasks", { params: { page: 1, page_size: 100, due_from: day(0), due_to: day(7) } })
      .then((p) => setSoon((p.items || []).filter((t) => !["COMPLETED", "CANCELLED"].includes(t.status)).sort((a, b) => a.deadline_date.localeCompare(b.deadline_date))))
      .catch(() => setSoon([]));
  }, []);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => { api("/attention", { params: { limit: 100 } }).then(setData).catch((e) => setError(e.message)); }, []);

  // Where each item should take the person.
  const target = (i) => (i.task_id ? `/tasks/${i.task_id}` : i.meeting_id ? `/meetings/${i.meeting_id}` : null);

  const [kind, setKind] = useState("");
  const pretty = (k) => k.charAt(0).toUpperCase() + k.slice(1).replaceAll("_", " ").toLowerCase();
  const shown = data?.items.filter((i) => !kind || i.kind.toLowerCase() === kind.toLowerCase()).filter((i) => !level || i.severity === level) || [];
  const count = (k) => Object.entries(data?.counts_by_kind || {}).find(([key]) => key.toLowerCase() === k)?.[1] || 0;
  const kinds = can(user, "tasks.manage") ? TEAM : MINE;

  return (
    <div className={!data && !error ? "page wk wk--attention is-loading" : "page wk wk--attention"}>
      <div className="rd-hero"><h1>{data ? data.total : "–"}</h1><p>{data?.total === 1 ? "thing needs" : "things need"} your attention</p></div>
      <nav className="tally wk-panel rd-glass" aria-label="Filter by kind">
        <div className="wk-scroll">
          {[["", "Everything", data?.total], ...kinds.map(([k, name]) => [k, name, data ? count(k) : undefined])].map(([k, name, n]) => <button type="button" key={k} className={k && !n ? "is-zero" : undefined} aria-pressed={kind === k} onClick={() => setKind(k)}><span>{name}</span><b>{n ?? "–"}</b></button>)}
        </div>
      </nav>
      <section className="wk-panel rd-glass">
        <header><h2>Most urgent first</h2><span className="at-levels" role="group" aria-label="Filter by urgency">{LEVELS.map(([v, name]) => <button type="button" key={v} aria-pressed={level === v} onClick={() => setLevel(v)}>{name}{v > 0 && <b>{data?.items.filter((i) => i.severity === v).length ?? "–"}</b>}</button>)}</span></header>
        <div className="wk-scroll">
      {error && <p className="form-error">{error}</p>}
      <div className="rows">
        {shown.map((i, n) => {
          const to = target(i);
          const body = (
            <div>
              <span className={`severity severity--${i.severity}`}>{i.severity_label}</span>
              <strong> {i.title}</strong>
              {i.detail && <p className="muted">{i.detail}</p>}
              <small>{i.suggested_action}{i.since ? ` · since ${formatDate(i.since)}` : ""}</small>
            </div>
          );
          return to ? <Link key={n} to={to} className="data-row">{body}</Link> : <div key={n} className="data-row">{body}</div>;
        })}
        {!data && !error && <Skeleton variant="attention" />}
          {data && shown.length === 0 && <div className="rd-empty"><h3>{kind || level ? "Nothing in this view." : "All clear."}</h3><p>{kind || level ? "Choose Everything and All to see the full queue." : "Nothing needs your attention right now."}</p></div>}
      </div>
        </div>
      </section>
      <section className="wk-panel at-soon rd-glass">
        <header><h2>Coming up</h2><span>Next 7 days</span></header>
        {soon && !soon.length && <p className="muted">No deadlines in the next 7 days.</p>}
        <ul>{soon?.map((t) => <li key={t.id}><Link to={`/tasks/${t.id}`}><span>{formatDate(t.deadline_date)}</span><strong>{t.title}</strong><small>{t.assignee_name || "Unassigned"}</small></Link></li>)}</ul>
      </section>
    </div>
  );
}
