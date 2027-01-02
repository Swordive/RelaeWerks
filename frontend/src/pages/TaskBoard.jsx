import { ArrowLeft } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api/client";

const COLUMNS = [["ASSIGNED", "To accept"], ["ACKNOWLEDGED", "Accepted"], ["IN_PROGRESS", "In progress"], ["COMPLETED", "Done"]];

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

  return (
    <div className="page rd-page rd-page--full">
      <Link className="back-link" to="/tasks"><ArrowLeft size={16} aria-hidden="true" />All tasks</Link>
      <header className="rd-hero rd-detail-hero"><h1>Task board</h1><p className="rd-sub">Drag a card, or use its menu, to move it along.</p></header>
      <div className="list-head">
        <label><input type="checkbox" checked={mine} onChange={(e) => setMine(e.target.checked)} /> Only mine</label>
        <Link className="small-action" to="/team">Workload and report</Link></div>
      {error && <p className="form-error">{error}</p>}
      {!tasks ? <p className="muted">Loading…</p> : <div className="board">
        {COLUMNS.map(([status, name]) => {
          const list = tasks.filter((t) => t.status === status);
          return <section className="board__col" key={status} onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => { const id = e.dataTransfer.getData("text/plain"); if (id && !list.some((t) => t.id === id)) move(id, status); }}>
            <strong>{name} ({list.length})</strong>
            {!list.length && <p className="muted">Nothing here.</p>}
            {list.map((t) => <article className="board__card" key={t.id} draggable onDragStart={(e) => e.dataTransfer.setData("text/plain", t.id)}>
              <Link to={`/tasks/${t.id}`}>{t.title}</Link>
              <p className="muted">{t.assignee_name || "Unassigned"}{t.deadline_date ? ` · ${t.deadline_date}` : ""}{t.is_overdue ? " · OVERDUE" : ""}</p>
              <select aria-label={`Move ${t.title}`} value={status} onChange={(e) => move(t.id, e.target.value)}>
                {COLUMNS.map(([v, n]) => <option key={v} value={v}>{n}</option>)}
              </select>
            </article>)}
          </section>;
        })}
      </div>}
    </div>
  );
}
