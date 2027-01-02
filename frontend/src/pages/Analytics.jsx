import Skeleton from "../components/ui/Skeleton";
import { useEffect, useState } from "react";
import { api } from "../api/client";

function Block({ label, value, alert }) {
  return <div className={alert ? "rd-stat rd-glass rd-stat--alert" : "rd-stat rd-glass"}><b>{value ?? "–"}</b><strong>{label}</strong></div>;
}

function Trend({ label, now, before, unit, lowerIsBetter, note }) {
  const diff = now != null && before != null ? Math.round((now - before) * 10) / 10 : null;
  const verdict = !diff ? (diff === 0 ? "No change" : "No earlier figure to compare") : `${Math.abs(diff)}${unit === "%" ? " points" : ` ${unit}`} ${(diff < 0) === !!lowerIsBetter ? "better" : "worse"} than before`;
  return <div className="an-trend"><span>{label}</span><b>{now == null ? "–" : `${now}${unit === "%" ? "%" : ` ${unit}`}`}</b><small>{note}</small><small>{verdict}</small></div>;
}

function FollowThrough({ data }) {
  const { current: c, previous: p, weeks } = data;
  const top = Math.max(1, ...weeks.flatMap((w) => [w.created, w.finished]));
  const day = (d) => new Date(`${d}T00:00`).toLocaleDateString(undefined, { day: "numeric", month: "short" });
  return <section className="wk-panel an-follow rd-glass">
    <header><h2>From meetings to done</h2><span className="an-key"><i />Tasks created<i />Finished</span></header>
    <div className="an-trends">
      <Trend label="Finished on time" unit="%" now={c.on_time_pct} before={p.on_time_pct} note={`${c.on_time} of ${c.due} that fell due`} />
      <Trend label="Typical time to accept" unit="h" lowerIsBetter now={c.accept_hours} before={p.accept_hours} note="Median, from creation" />
      <Trend label="Still unclear" unit="%" lowerIsBetter now={c.unclear_pct} before={p.unclear_pct} note={`${c.unclear} of ${c.created} missing an owner or date`} />
    </div>
    {weeks.every((w) => !w.created && !w.finished)
      ? <div className="rd-empty" style={{ "--no": '"06"' }}><h3>No meeting tasks yet.</h3><p>Weekly totals will chart here.</p></div>
      : <div className="an-weeks">{weeks.map((w) => <div key={w.ending} title={`Week to ${day(w.ending)}: ${w.created} created, ${w.finished} finished`}>
          <div><i style={{ height: `${(w.created / top) * 100}%` }}><em>{w.created || ""}</em></i><i style={{ height: `${(w.finished / top) * 100}%` }}><em>{w.finished || ""}</em></i></div>
          <span>{day(w.ending)}</span>
        </div>)}</div>}
  </section>;
}

// Manager/admin analytics (GET /dashboard/analytics).
export default function Analytics() {
  const [days, setDays] = useState(30);
  const [a, setA] = useState(null);
  const [error, setError] = useState("");
  const [view, setView] = useState("People");
  useEffect(() => {
    setError("");
    api("/dashboard/analytics", { params: { days } }).then(setA).catch((e) => setError(e.message));
  }, [days]);

  const pretty = (k) => k.charAt(0).toUpperCase() + k.slice(1).replaceAll("_", " ").toLowerCase();
  const most = Math.max(1, ...(a?.tasks_by_status.map((s) => s.count) || []));
  const failures = a?.processing_failures || [];
  const views = ["People", "Departments", ...(failures.length ? ["Failures"] : [])];
  const shown = views.includes(view) ? view : "People";
  const load = (key, name, x) => (
    <div className="data-row" key={key}>
      <strong>{name}</strong>
      <span className="an-load"><span><b>{x.open}</b> open</span><span className={x.overdue ? "is-late" : undefined}><b>{x.overdue}</b> overdue</span><span><b>{x.completed}</b> done</span></span>
    </div>
  );

  return (
    <div className={!a && !error ? "page wk wk--analytics is-loading" : "page wk wk--analytics"}>
      <div className="rd-hero">
        <h1>Analytics.</h1>
        <p className="rd-sub">{a ? `Showing ${a.scope === "all" ? "the whole organisation" : "your team"}.` : "Meeting throughput, workload and follow-through."}</p>
        <select value={days} onChange={(e) => setDays(Number(e.target.value))} aria-label="Time window">
          <option value={7}>Last 7 days</option><option value={30}>Last 30 days</option><option value={90}>Last 90 days</option>
        </select>
        {error && <p className="form-error" role="alert">{error}</p>}
      </div>
      <div className="wk-stats">
        <Block label="Meetings processed" value={a && `${a.meetings_processed}/${a.meetings_total}`} />
        <Block label="Tasks pending" value={a?.tasks_pending} />
        <Block label="Overdue" value={a?.tasks_overdue} alert={a?.tasks_overdue > 0} />
        <Block label="Avg. completion (h)" value={a?.average_completion_hours?.toFixed(1)} />
      </div>
      {a?.follow_through && <FollowThrough data={a.follow_through} />}
      <section className="wk-panel an-status rd-glass">
        <header><h2>Tasks by status</h2></header>
        <div className="wk-scroll">
          {!a && !error && <Skeleton variant="status" rows={5} />}
          {a && !a.tasks_by_status.length && <div className="rd-empty" style={{ "--no": '"06"' }}><h3>No tasks yet.</h3><p>Counts for each status will show here.</p></div>}
          {a?.tasks_by_status.map((s) => <div className="an-bar" key={s.key}><span>{pretty(s.key)}</span><b>{s.count}</b><i style={{ width: `${(s.count / most) * 100}%` }} /></div>)}
        </div>
        {a?.email && (
          <div className="an-mail">
            <h3>Emails</h3>
            {[["sent", "Sent"], ["failed", "Failed"], ["pending", "Pending"]].map(([k, label]) => <p key={k} className={k === "failed" && a.email.failed ? "is-late" : undefined}><b>{a.email[k]}</b><span>{label}</span></p>)}
          </div>
        )}
      </section>
      <section className="wk-panel rd-glass">
        <header><h2>Workload</h2><div className="seg an-seg" role="group" aria-label="Breakdown" style={{ "--n": views.length, "--i": views.indexOf(shown) }}>{views.map((v) => <button type="button" key={v} aria-pressed={shown === v} onClick={() => setView(v)}>{v}</button>)}</div></header>
        <div className="wk-scroll an-view" key={shown}>
          <div className="rows">
            {!a && !error && <Skeleton variant="load" />}
            {shown === "People" && a?.per_employee.map((p) => load(p.employee_id, p.name, p))}
            {shown === "Departments" && a?.per_department.map((d) => load(d.department, d.department, d))}
            {shown === "Failures" && failures.map((f) => <div className="data-row" key={f.meeting_id}><div><strong>{f.title}</strong><p className="form-error">{f.failure_reason || "Unknown reason"}</p></div><small>{f.failed_stage}</small></div>)}
            {a && ((shown === "People" && !a.per_employee.length) || (shown === "Departments" && !a.per_department.length)) && <div className="rd-empty" style={{ "--no": shown === "People" ? '"06"' : '"06"' }}>{shown === "People"
              ? <><h3>Nobody has tasks yet.</h3><p>Each person’s open, overdue and done tasks will show here.</p></>
              : <><h3>No department has tasks yet.</h3><p>Totals for each department will show here.</p></>}</div>}
          </div>
        </div>
      </section>
    </div>
  );
}
