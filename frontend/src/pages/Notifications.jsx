import Skeleton from "../components/ui/Skeleton";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api/client";
import { formatDate } from "../api/format";

const kindOf = (type = "") => type.startsWith("TASK") || type === "NEEDS_CLARIFICATION" ? "tasks"
  : type.startsWith("MEETING_MOM") ? "minutes" : type.startsWith("MEETING") ? "meetings" : "system";
const KINDS = [["", "Everything"], ["tasks", "Tasks"], ["minutes", "Minutes"], ["meetings", "Meetings"], ["system", "System"]];

function dayOf(value) {
  const days = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(value).setHours(0, 0, 0, 0)) / 86400000);
  return days <= 0 ? "Today" : days === 1 ? "Yesterday" : days < 7 ? "Earlier this week" : "Older";
}

export default function Notifications() {
  const [page, setPage] = useState(null);
  const [error, setError] = useState("");
  const [kind, setKind] = useState("");
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [busy, setBusy] = useState(false);

  async function load() {
    try { setPage(await api("/notifications", { params: { page: 1, page_size: 100 } })); setError(""); }
    catch (e) { setError(e.message); }
  }
  useEffect(() => { load(); }, []);

  const items = page?.items || [];
  const unread = items.filter((n) => !n.read_at);
  const shown = items.filter((n) => (!kind || kindOf(n.type) === kind) && (!unreadOnly || !n.read_at));
  const groups = shown.reduce((all, n) => { (all[dayOf(n.created_at)] ||= []).push(n); return all; }, {});

  async function mark(list) {
    setBusy(true);
    const results = await Promise.allSettled(list.map((n) => api(`/notifications/${n.id}/read`, { method: "PATCH" })));
    await load();
    const failed = results.find((r) => r.status === "rejected");
    if (failed) setError(failed.reason.message);
    setBusy(false);
  }

  return (
    <div className={!page && !error ? "page wk wk--inbox is-loading" : "page wk wk--inbox"}>
      <div className="rd-hero">
        <h1>Notifications.</h1>
        <p className="rd-sub"><b className="nt-count">{page ? unread.length : "–"}</b> unread</p>
        <button type="button" className="rd-cta" disabled={busy || !unread.length} onClick={() => mark(unread)}>{busy ? "Marking…" : "Mark all as read"}</button>
      </div>
      <nav className="tally wk-panel rd-glass" aria-label="Filter by kind">
        <div className="wk-scroll">
          {KINDS.map(([k, label]) => <button type="button" key={k} aria-pressed={kind === k} onClick={() => setKind(k)}><span>{label}</span><b>{page ? items.filter((n) => !k || kindOf(n.type) === k).length : "–"}</b><i style={{ width: `${items.length ? (items.filter((n) => !k || kindOf(n.type) === k).length / items.length) * 100 : 0}%` }} /></button>)}
        </div>
      </nav>
      <section className="wk-panel rd-glass">
        <header>
          <h2>Activity</h2>
          <div className="seg an-seg nt-seg" role="group" aria-label="Show" style={{ "--n": 2, "--i": Number(unreadOnly) }}>
            {[[false, "All"], [true, "Unread"]].map(([v, label]) => <button type="button" key={label} aria-pressed={unreadOnly === v} onClick={() => setUnreadOnly(v)}>{label}</button>)}
          </div>
        </header>
        <div className="wk-scroll">
          {error && <p className="form-error" role="alert">{error}</p>}
          {!page && !error && <Skeleton variant="notification" />}
          <div className="nt-view an-view" key={`${kind}-${unreadOnly}`}>
          {Object.entries(groups).map(([day, list]) => (
            <div className="nt-day" key={day}>
              <h3>{day}</h3>
              <ol className="nt-thread">
                {list.map((n) => {
                  const to = n.task_id ? `/tasks/${n.task_id}` : n.meeting_id ? `/meetings/${n.meeting_id}` : null;
                  return (
                    <li className={`nt-item nt-item--${kindOf(n.type)}${n.read_at ? "" : " is-unread"}`} key={n.id}>
                      <div>
                        <strong>{n.title}</strong>
                        {n.body && <p>{n.body}</p>}
                        <small>{formatDate(n.created_at)}, {new Date(n.created_at).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })}</small>
                      </div>
                      <div className="nt-actions">
                        {to && <Link className="small-action" to={to} onClick={() => !n.read_at && mark([n])}>{n.task_id ? "Open task" : "Open meeting"}</Link>}
                        {!n.read_at && <button type="button" className="small-action" disabled={busy} onClick={() => mark([n])}>Mark read</button>}
                      </div>
                    </li>
                  );
                })}
              </ol>
            </div>
          ))}
          {page && !shown.length && <div className="nt-quiet">
            <h3>You're all caught up.</h3><p>{kind || unreadOnly ? "Nothing matches this filter." : "Here is what will show up on this thread."}</p>
            <ol className="nt-thread">{[["tasks", "Tasks", "Assignments, reminders, overdue work and questions to clarify."], ["minutes", "Minutes", "Minutes waiting for approval, approved, rejected or revised."], ["meetings", "Meetings", "Recordings that finished processing, or failed to."], ["system", "System", "Meetings starting and ending, and other workspace updates."]].filter(([k]) => !kind || k === kind).map(([k, t, d]) => <li className={`nt-item nt-item--${k}`} key={k}><div><strong>{t}</strong><p>{d}</p></div></li>)}</ol>
          </div>}
          </div>
          {page?.total > items.length && <p className="muted">Showing {items.length} of {page.total}. The counts cover these only.</p>}
        </div>
      </section>
    </div>
  );
}
