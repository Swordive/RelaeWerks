import { ArrowLeft } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api/client";

const COLUMNS = [
  ["ASSIGNED", "To accept", "Waiting on the owner", "No handoffs waiting.", "Newly assigned tasks start here."],
  ["ACKNOWLEDGED", "Accepted", "Confirmed, not started", "Nothing queued.", "Accepted tasks line up here."],
  ["IN_PROGRESS", "In progress", "Being worked on", "Nothing moving.", "Drag a task here when work begins."],
  ["COMPLETED", "Done", "Finished", "No finishes yet.", "Completed tasks collect here."],
];

export default function TaskBoard() {
  const [tasks, setTasks] = useState(null);
  const [mine, setMine] = useState(false);
  const [error, setError] = useState("");
  const load = useCallback(() => api("/tasks", { params: { page: 1, page_size: 100, mine } }).then((p) => setTasks(p.items || [])).catch((e) => setError(e.message)), [mine]);
  useEffect(() => { load(); }, [load]);

  async function move(id, status) {
    setError("");
    try { await api(`/tasks/${id}/status`, { method: "PATCH", body: { status } }); }
    catch (e) { setError(e.message); }
    await load();
  }

  const count = (status) => (tasks || []).filter((t) => t.status === status).length;
  const done = count("COMPLETED");
  const onBoard = COLUMNS.reduce((n, [status]) => n + count(status), 0);

  return (
    <div className="page rd-page rd-page--full">
      <Link className="back-link" to="/tasks"><ArrowLeft size={16} aria-hidden="true" />All tasks</Link>
      <header className="rd-hero rd-detail-hero"><h1>Task board</h1><p className="rd-sub">Drag a card, or use its menu, to move it along.</p></header>
      <div className="tv">
        <div className="tv-bar">
          <label className="check-field"><input type="checkbox" checked={mine} onChange={(e) => setMine(e.target.checked)} /> Only mine</label>
          <Link className="small-action" to="/team">Weekly review</Link>
        </div>
        {error && <p className="form-error" role="alert">{error}</p>}
        {!tasks ? <p className="muted">{error ? "" : "Loading…"}</p> : <>
          <section className="tv-card rd-glass tv-flow">
            <header><h2>Flow</h2><span>{done} of {onBoard} done</span></header>
            <div className="tv-meter" aria-hidden="true">{COLUMNS.map(([status], i) => <i key={status} className={`tv-s${i}`} style={{ flexGrow: count(status) }} />)}</div>
          </section>
          <div className="board tv-board">
            {COLUMNS.map(([status, name, hint, emptyTitle, emptyText], i) => {
              const list = tasks.filter((t) => t.status === status);
              return <section className="board__col rd-glass" key={status} onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => { const id = e.dataTransfer.getData("text/plain"); if (id && !list.some((t) => t.id === id)) move(id, status); }}>
                <header className="tv-colhead"><strong>{name}</strong><b>{list.length}</b><span>{hint}</span></header>
                {!list.length && <div className="rd-empty" style={{ "--no": '"03"', "--kick": `"${name}"` }}><h3>{emptyTitle}</h3><p>{emptyText}</p></div>}
                {list.map((t) => <article className="board__card" key={t.id} draggable onDragStart={(e) => e.dataTransfer.setData("text/plain", t.id)}>
                  <Link to={`/tasks/${t.id}`}>{t.title}</Link>
                  <p className="muted">{t.assignee_name || "Unassigned"}{t.deadline_date ? ` · ${t.deadline_date}` : ""}{t.is_overdue ? " · Overdue" : ""}</p>
                  <select aria-label={`Move ${t.title}`} value={status} onChange={(e) => move(t.id, e.target.value)}>
                    {COLUMNS.map(([v, n]) => <option key={v} value={v}>{n}</option>)}
                  </select>
                </article>)}
              </section>;
            })}
          </div>
        </>}
      </div>
    </div>
  );
}
