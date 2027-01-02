import Skeleton from "../ui/Skeleton";
import { useCallback, useEffect, useState } from "react";
import { api } from "../../api/client";
import { useAuth } from "../../context/AuthContext";
import { can } from "../../utils/permissions";

const stamp = (v) => v ? new Date(v).toLocaleString("en-IN") : "—";
const VIEWS = [
  { value: "audit", label: "Audit log", needs: "audit.view" },
  { value: "email", label: "Email history", needs: "email_log.view_all" },
  { value: "feedback", label: "AI feedback", needs: "audit.view" },
  { value: "rooms", label: "Room health", needs: "system.health" },
];
export default function OperationsPanel() {
  const { user } = useAuth();
  const views = VIEWS.filter((v) => can(user, v.needs));
  const [tab, setTab] = useState(views[0]?.value);
  const [audit, setAudit] = useState(null);
  const [emails, setEmails] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const [roomHealth, setRoomHealth] = useState(null);
  const [actionFilter, setActionFilter] = useState("");
  const [entityFilter, setEntityFilter] = useState("");
  const [error, setError] = useState("");

  const loadAudit = useCallback(async () => {
    try { setAudit(await api("/admin/audit-logs", { params: { page: 1, page_size: 100, action: actionFilter || undefined, entity_type: entityFilter || undefined } })); setError(""); }
    catch (e) { setError(e.message); }
  }, [actionFilter, entityFilter]);
  const loadEmails = useCallback(async () => {
    try { setEmails(await api("/notifications/email-history", { params: { page: 1, page_size: 100 } })); setError(""); }
    catch (e) { setError(e.message); }
  }, []);
  useEffect(() => {
    if (tab === "audit") loadAudit();
    if (tab === "email") loadEmails();
    if (tab === "feedback") api("/admin/analysis-feedback/summary").then(setFeedback).catch((e) => setError(e.message));
    if (tab === "rooms") api("/admin/rooms/health").then(setRoomHealth).catch((e) => setError(e.message));
  }, [tab, loadAudit, loadEmails]);

  return <div className={`manage-section mg-ops${!error && ((tab === "audit" && !audit) || (tab === "email" && !emails) || (tab === "feedback" && !feedback) || (tab === "rooms" && !roomHealth)) ? " is-loading" : ""}`}>
    <div><span className="label">Operations</span><p className="muted">Audit trail, outbound email, AI-analysis feedback and room service checks.</p></div>
    <div className="seg an-seg" role="group" aria-label="View" style={{ "--n": views.length, "--i": views.findIndex((t) => t.value === tab) }}>
      {views.map((t) => <button type="button" key={t.value} aria-pressed={tab === t.value} onClick={() => { setTab(t.value); setError(""); }}>{t.label}</button>)}
    </div>
    {error && <p className="form-error">{error}</p>}
    {tab === "audit" && <>
      <div className="task-filters"><input placeholder="Action prefix (e.g. task.)" value={actionFilter} onChange={(e) => setActionFilter(e.target.value)}/><input placeholder="Entity type" value={entityFilter} onChange={(e) => setEntityFilter(e.target.value)}/><button className="small-action" onClick={loadAudit}>Apply filters</button></div>
      {audit?.items?.length === 0 && <div className="rd-empty" style={{ "--no": '"08"' }}><h3>A clean record.</h3><p>Changes made across the workspace will be listed here.</p></div>}
      <div className="rows">{audit?.items?.map((a) => <article className="data-row" key={a.id}><div><strong>{a.action}</strong><p className="muted">{a.entity_type || "Entity"} {a.entity_id ? `· ${a.entity_id}` : ""}</p>{a.details && <details><summary className="text-button">Details</summary><pre className="json-preview">{JSON.stringify(a.details, null, 2)}</pre></details>}</div><small>{stamp(a.created_at)}</small></article>)}</div>
      {audit && <p className="muted">{audit.total} records in this result set.</p>}
    </>}
    {tab === "email" && <>
      {emails?.items?.length === 0 && <div className="rd-empty" style={{ "--no": '"08"' }}><h3>No mail sent yet.</h3><p>Every outbound email and its delivery status will appear here.</p></div>}
      <div className="rows">{emails?.items?.map((m) => <article className="data-row" key={m.id}><div><strong>{m.subject}</strong><p className="muted">{m.recipient_email} · {m.provider}</p><small>{m.status} · {m.attempts} attempt(s){m.task_id ? ` · Task ${m.task_id.slice(0, 8)}` : ""}</small>{m.error && <p className="form-error">{m.error}</p>}</div><small>{stamp(m.sent_at || m.created_at)}</small></article>)}</div>
    </>}
    {tab === "feedback" && feedback && <>
      <section className="stats stats--three"><div className="stat"><strong className="stat__n">{feedback.total_submissions}</strong><span className="label">Feedback submissions</span></div><div className="stat"><strong className="stat__n">{feedback.total_distinct_items}</strong><span className="label">Distinct items</span></div><div className="stat"><strong className="stat__n">{feedback.breakdown?.length || 0}</strong><span className="label">Feedback categories</span></div></section>
      <div className="rows">{!feedback.breakdown?.length && <div className="rd-empty" style={{ "--no": '"08"' }}><h3>No feedback yet.</h3><p>Ratings of the AI analysis will be summarised here.</p></div>}{feedback.breakdown?.map((b) => <div className="data-row" key={`${b.target_type}-${b.feedback_type}`}><strong>{b.target_type} · {b.feedback_type}</strong><span className="mono">{b.submissions} submissions · {b.distinct_items} items</span></div>)}</div>
    </>}
    {tab === "rooms" && roomHealth && <>
      <p className={roomHealth.ok ? "success-note" : "form-error"}>{roomHealth.ok ? "All checked room services are healthy." : "One or more room checks need attention."}</p>
      <div className="rows">{roomHealth.checks?.map((c) => <div className="data-row" key={c.name}><div><strong>{c.name}</strong><p className="muted">{c.detail}</p></div><span className={`status ${c.ok === true ? "done" : c.ok === false ? "failed" : ""}`}>{c.ok === true ? "OK" : c.ok === false ? "Issue" : "Unknown"}</span></div>)}</div>
    </>}
    {!error && ((tab === "audit" && !audit) || (tab === "email" && !emails) || (tab === "feedback" && !feedback) || (tab === "rooms" && !roomHealth)) && <Skeleton variant={tab === "feedback" ? "load" : "record"} />}
    </div>;
}
