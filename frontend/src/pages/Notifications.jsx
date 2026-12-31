import Skeleton from "../components/ui/Skeleton";
import { useEffect, useState } from "react";
import { api } from "../api/client";
import { formatDate } from "../api/format";

export default function Notifications() {
  const [page, setPage] = useState(null);
  const [error, setError] = useState("");

  async function load() {
    try {
      setPage(await api("/notifications", { params: { page: 1, page_size: 100 } }));
      setError("");
    } catch (e) { setError(e.message); }
  }

  useEffect(() => { load(); }, []);

  async function mark(id) {
    try {
      await api(`/notifications/${id}/read`, { method: "PATCH" });
      await load();
    } catch (e) { setError(e.message); }
  }

  const unread = page?.items?.filter((n) => !n.read_at).length ?? 0;

  return (
    <div className="page rd-screen rd-screen--notifications">
      <header className="rd-hero rd-screen-hero">
        <span className="label">Workspace activity</span>
        <h1>Notifications.</h1>
        <p className="rd-sub">Approvals, assignments and activity from across your workspace.</p>
      </header>
      {error && <p className="form-error" role="alert">{error}</p>}
      <section className="wk-panel rd-glass rd-notification-panel">
        <header className="rd-section-head"><h2>Recent activity</h2><span>{page ? `${unread} unread · ${page.items.length} total` : "Loading activity…"}</span></header>
        <div className="rows rd-notifications-list">
          {page?.items?.map((n) => (
            <article className={`data-row rd-notification${n.read_at ? "" : " is-unread"}`} key={n.id}>
              <div className="rd-notification-copy">
                <strong>{n.title}</strong>
                <p>{n.body}</p>
                <small className="muted">{n.type?.replaceAll("_", " ")} · {formatDate(n.created_at)}</small>
              </div>
              {!n.read_at && <button className="small-action" onClick={() => mark(n.id)}>Mark read</button>}
            </article>
          ))}
          {!page && !error && <Skeleton variant="notification" />}
          {page && page.items.length === 0 && <div className="rd-empty"><h3>You're all caught up.</h3><p>New approvals, assignments and workspace updates will appear here.</p></div>}
        </div>
      </section>
    </div>
  );
}
