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
  const report = [
    ...lines("Completed in the last 7 days", tasks.filter((t) => t.completed_at && Date.parse(t.completed_at) >= weekAgo)),
    ...lines("Overdue", open.filter((t) => t.is_overdue)),
    ...lines("Still open, not overdue", open.filter((t) => !t.is_overdue)),
  ].join("\n");

  return (
    <div className="page rd-page rd-page--full">
      <Link className="back-link" to="/tasks"><ArrowLeft size={16} aria-hidden="true" />All tasks</Link>
      <header className="rd-hero rd-detail-hero"><h1>Workload and report</h1><p className="rd-sub">Who has what, and how the week went.</p></header>
      <p className="task-views"><Link className="small-action" to="/tasks/board">Task board</Link></p>
      <div className="rows">
        {Object.entries(load).sort((a, b) => b[1].open - a[1].open).map(([name, row]) =>
          <div className="data-row" key={name}><strong>{name}</strong><span>{row.open} open · {row.overdue} overdue</span></div>)}
        {!open.length && <p className="muted">No open tasks.</p>}
      </div>
      <pre className="report">{report}</pre>
      <button type="button" className="small-action" onClick={() => navigator.clipboard.writeText(report).then(() => setNote("Copied."), () => setNote("Could not copy. Select the text instead."))}>Copy report</button>
      <a className="small-action" download="weekly-report.txt" href={`data:text/plain;charset=utf-8,${encodeURIComponent(report)}`}>Download</a>
      {note && <p className="muted" role="status">{note}</p>}
    </div>
  );
}
