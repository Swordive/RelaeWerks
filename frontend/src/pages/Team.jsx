import { ArrowLeft } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api/client";

async function allTasks() {
  const out = [];
  for (let page = 1; page <= 20; page += 1) {
    const got = await api("/tasks", { params: { page, page_size: 100 } });
    out.push(...(got.items || []));
    if ((got.items || []).length < 100) break;
  }
  return out;
}

const dayKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

function Empty({ no, kick, title, text }) {
  return <div className="rd-empty" style={{ "--no": `"${no}"`, "--kick": `"${kick}"` }}><h3>{title}</h3><p>{text}</p></div>;
}

const isOpen = (t) => !["COMPLETED", "CANCELLED"].includes(t.status);
const shift = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d; };
const pretty = (d) => d.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });

// Finished work left of today, deadlines right of it. Point at or tab to a day to see its tasks.
function Horizon({ tasks }) {
  const [span, setSpan] = useState(14);
  const [pick, setPick] = useState(null);
  const days = Array.from({ length: span * 2 + 1 }, (_, i) => {
    const d = shift(i - span);
    const key = dayKey(d);
    const done = tasks.filter((t) => t.completed_at && dayKey(new Date(t.completed_at)) === key);
    const due = tasks.filter((t) => isOpen(t) && t.deadline_date?.slice(0, 10) === key);
    return { key, d, done, due, past: i < span, today: i === span, weekend: d.getDay() % 6 === 0 };
  });
  const top = Math.ceil(Math.max(1, ...days.map((x) => x.done.length + x.due.length)) / 4) * 4;
  const sum = (list, field) => list.reduce((n, x) => n + x[field].length, 0);
  const day = days.find((x) => x.key === pick) || days[span];
  const items = [...day.done, ...day.due];
  const quiet = days.every((x) => !x.done.length && !x.due.length);
  return <section className="tv-card rd-glass tv-wide">
    <header><h2>Deadline horizon</h2>
      <span className="tv-range" role="group" aria-label="Range">{[7, 14, 30].map((n) => <button type="button" key={n} aria-pressed={span === n} onClick={() => setSpan(n)}>{n} days</button>)}</span>
    </header>
    <div className="tv-summary">
      <span><b>{sum(days.slice(0, span + 1), "done")}</b> finished</span>
      <span><b>{sum(days.slice(span), "due")}</b> coming due</span>
      <span><b>{sum(days.slice(0, span), "due")}</b> missed</span>
      <span className="tv-key"><i className="is-done" />Finished<i className="is-due" />Due<i className="is-late" />Missed</span>
    </div>
    <div className="tv-plot">
      <div className="tv-y" aria-hidden="true">{[4, 3, 2, 1, 0].map((n) => <span key={n}>{(top / 4) * n}</span>)}</div>
      <div className="tv-horizon" style={{ "--n": days.length }}>
        {days.map((x) => <button type="button" key={x.key} className={[x.today && "is-today", x.weekend && "is-weekend", x.key === day.key && "is-picked"].filter(Boolean).join(" ")}
          aria-label={`${pretty(x.d)}: ${x.done.length} finished, ${x.due.length} ${x.past ? "missed" : "due"}`} onMouseEnter={() => setPick(x.key)} onFocus={() => setPick(x.key)} onClick={() => setPick(x.key)}>
          {x.due.length > 0 && <i className={x.past ? "is-late" : "is-due"} style={{ height: `${(x.due.length / top) * 100}%` }} />}
          {x.done.length > 0 && <i className="is-done" style={{ height: `${(x.done.length / top) * 100}%` }} />}
        </button>)}
        {quiet && <p>No activity in this range yet.</p>}
      </div>
    </div>
    <div className="tv-axis"><span>{pretty(days[0].d)}</span><span>Today</span><span>{pretty(days[span * 2].d)}</span></div>
    <div className="tv-readout" aria-live="polite">
      <strong>{pretty(day.d)}</strong>
      {!items.length && <span>Nothing on this day.</span>}
      {items.slice(0, 4).map((t) => <Link key={t.id} to={`/tasks/${t.id}`}>{t.title}</Link>)}
      {items.length > 4 && <span>and {items.length - 4} more</span>}
    </div>
  </section>;
}

export default function Team() {
  const [tasks, setTasks] = useState(null);
  const [note, setNote] = useState("");
  useEffect(() => { allTasks().then(setTasks).catch((e) => setNote(e.message)); }, []);
  if (!tasks) return <div className="page rd-page rd-page--full"><Link className="back-link" to="/tasks"><ArrowLeft size={16} aria-hidden="true" />All tasks</Link><p className="muted">{note || "Loading…"}</p></div>;

  const open = tasks.filter((t) => !["COMPLETED", "CANCELLED"].includes(t.status));
  const load = {};
  open.forEach((t) => {
    const row = (load[t.assignee_name || "Unassigned"] ||= { open: 0, overdue: 0 });
    row.open += 1;
    if (t.is_overdue) row.overdue += 1;
  });
  const weekAgo = Date.now() - 7 * 864e5;
  const lines = (title, list) => [`${title} (${list.length})`, ...list.map((t) => `- ${t.title} (${t.assignee_name || "Unassigned"}${t.deadline_date ? `, due ${t.deadline_date}` : ""})`), ""];
  const sections = [
    ["Completed in the last 7 days", tasks.filter((t) => t.completed_at && Date.parse(t.completed_at) >= weekAgo), "Nothing finished this week."],
    ["Overdue", open.filter((t) => t.is_overdue), "Nothing is late."],
    ["Still open, not overdue", open.filter((t) => !t.is_overdue), "No open work."],
  ];
  const report = sections.flatMap(([title, list]) => lines(title, list)).join("\n");
  const people = Object.entries(load).sort((a, b) => b[1].open - a[1].open);
  const biggest = Math.max(1, ...people.map(([, r]) => r.open));
  const gaps = open.map((t) => [t, [!t.assignee_id && "No owner", !t.deadline_date && "No date", t.assignee_id && t.status === "ASSIGNED" && "Not accepted yet"].filter(Boolean).join(", ")]).filter(([, why]) => why);
  const finished = Array.from({ length: 14 }, (_, i) => tasks.filter((t) => t.completed_at && dayKey(new Date(t.completed_at)) === dayKey(shift(i - 13))).length);
  const thisWeek = finished.slice(7).reduce((a, b) => a + b, 0);
  const change = thisWeek - finished.slice(0, 7).reduce((a, b) => a + b, 0);
  const soon = open.filter((t) => t.deadline_date && t.deadline_date.slice(0, 10) >= dayKey(shift(0)) && t.deadline_date.slice(0, 10) <= dayKey(shift(7))).length;
  const late = sections[1][1];
  const oldest = late.map((t) => t.deadline_date?.slice(0, 10)).filter(Boolean).sort()[0];
  const stats = [
    ["Open", open.length, `${soon} due in the next 7 days`],
    ["Overdue", late.length, oldest ? `Oldest was due ${pretty(new Date(`${oldest}T00:00`))}` : "Nothing is late"],
    ["Finished, last 7 days", thisWeek, change ? `${Math.abs(change)} ${change > 0 ? "more" : "fewer"} than the week before` : "Same as the week before", finished],
    ["Needs a fix", gaps.length, gaps.length ? "Listed under Before next week" : "Every open task is ready"],
  ];

  return (
    <div className="page rd-page rd-page--full">
      <Link className="back-link" to="/tasks"><ArrowLeft size={16} aria-hidden="true" />All tasks</Link>
      <header className="rd-hero rd-detail-hero"><h1>Weekly review</h1><p className="rd-sub">What to do this week, and what to fix before the next.</p></header>
      <div className="tv">
        <div className="tv-bar">
          <Link className="small-action" to="/tasks/board">Task board</Link>
          <span className="tv-actions">
            {note && <span role="status">{note}</span>}
            <button type="button" className="small-action" onClick={() => navigator.clipboard.writeText(report).then(() => setNote("Copied."), () => setNote("Could not copy. Use Download instead."))}>Copy report</button>
            <a className="small-action" download="weekly-report.txt" href={`data:text/plain;charset=utf-8,${encodeURIComponent(report)}`}>Download</a>
          </span>
        </div>
        <div className="tv-stats">
          {stats.map(([label, value, note, trend]) => <div className="rd-stat rd-glass" key={label}>
            <strong>{label}</strong><b>{value}</b><span>{note}</span>
            {trend?.some(Boolean) && <svg className="tv-spark" viewBox="0 0 130 30" preserveAspectRatio="none" aria-hidden="true">
              <polyline points={trend.map((n, i) => `${i * 10},${28 - (n / Math.max(1, ...trend)) * 26}`).join(" ")} />
            </svg>}
          </div>)}
        </div>
        <div className="tv-grid">
          <Horizon tasks={tasks} />
          <section className="tv-card rd-glass">
            <header><h2>Who has what</h2></header>
            {!people.length && <Empty no="03" kick="Balanced" title="No open tasks." text="Each person’s load will show here." />}
            {people.map(([name, row]) => <div className="tv-person" key={name}>
              <strong>{name}</strong><span>{row.open} open · {row.overdue} overdue · {Math.round((row.open / open.length) * 100)}% of the load</span>
              <div style={{ width: `${(row.open / biggest) * 100}%` }}><i className="tv-ok" style={{ flexGrow: row.open - row.overdue }} /><i className="tv-over" style={{ flexGrow: row.overdue }} /></div>
            </div>)}
          </section>
          <section className="tv-card rd-glass">
            <header><h2>Before next week</h2><span>{gaps.length}</span></header>
            {!gaps.length && <Empty no="03" kick="Ready" title="Nothing to fix." text="Tasks missing an owner, a date or an acceptance show here." />}
            <ul className="tv-list">{gaps.map(([t, why]) => <li key={t.id}><Link to={`/tasks/${t.id}`}>{t.title}</Link><span>{why}</span></li>)}</ul>
          </section>
          {sections.map(([title, list, none], i) => <section className="tv-card rd-glass tv-third" key={title}>
            <header><h2>{title}</h2><span>{list.length}</span></header>
            {!list.length && <Empty no="03" kick={["This week", "On time", "In hand"][i]} title={none} text="Matching tasks will be listed here." />}
            <ul className="tv-list">{list.map((t) => <li key={t.id}><Link to={`/tasks/${t.id}`}>{t.title}</Link><span>{t.assignee_name || "Unassigned"}{t.deadline_date ? ` · due ${t.deadline_date}` : ""}</span></li>)}</ul>
          </section>)}
        </div>
      </div>
    </div>
  );
}
