import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../../api/client";

const day = (offset = 0) => { const d = new Date(Date.now() + offset * 864e5); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };

export default function MyDay() {
  const [tasks, setTasks] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => { api("/tasks", { params: { mine: true, page: 1, page_size: 100 } }).then((p) => setTasks(p.items || [])).catch((e) => setError(e.message)); }, []);
  if (error) return <p className="form-error">My Day could not load: {error}</p>;
  if (!tasks) return <p className="muted">Loading your day…</p>;
  const open = tasks.filter((t) => !["COMPLETED", "CANCELLED"].includes(t.status));
  const groups = [
    ["Overdue", open.filter((t) => t.is_overdue)],
    ["Due today", open.filter((t) => !t.is_overdue && t.deadline_date === day())],
    ["Next 7 days", open.filter((t) => t.deadline_date > day() && t.deadline_date <= day(7))],
    ["Waiting for you to accept", open.filter((t) => t.status === "ASSIGNED")],
  ].filter(([, list]) => list.length);
  return (
    <section className="rd-glass myday">
      <div className="list-head"><strong>My Day</strong><Link className="myday__btn" to="/tasks/board">Open board</Link></div>
      {!groups.length && <p className="muted">Nothing urgent. You’re clear for now.</p>}
      {groups.map(([name, list]) => <div className="rows" key={name}><strong>{name} ({list.length})</strong>
        {list.slice(0, 5).map((t) => <Link className="myday__row" key={t.id} to={`/tasks/${t.id}`}>{t.title}</Link>)}</div>)}
    </section>
  );
}
