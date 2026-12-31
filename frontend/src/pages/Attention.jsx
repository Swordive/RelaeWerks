import Skeleton from "../components/ui/Skeleton";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api/client";
import { formatDate } from "../api/format";

// "What needs action next", most urgent first (GET /attention).
export default function Attention() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => { api("/attention", { params: { limit: 100 } }).then(setData).catch((e) => setError(e.message)); }, []);

  // Where each item should take the person.
  const target = (i) => (i.meeting_id ? `/meetings/${i.meeting_id}` : i.task_id ? "/tasks" : null);

  const [kind, setKind] = useState("");
  const pretty = (k) => k.charAt(0).toUpperCase() + k.slice(1).replaceAll("_", " ").toLowerCase();
  const shown = data?.items.filter((i) => !kind || i.kind.toLowerCase() === kind.toLowerCase()) || [];

  return (
    <div className={!data && !error ? "page wk wk--attention is-loading" : "page wk wk--attention"}>
      <div className="rd-hero"><h1>{data ? data.total : "–"}</h1><p>{data?.total === 1 ? "thing needs" : "things need"} your attention</p></div>
      <nav className="tally wk-panel rd-glass" aria-label="Filter by kind">
        <div className="wk-scroll">
          {[["", data?.total], ...Object.entries(data?.counts_by_kind || {})].map(([k, n]) => <button type="button" key={k} aria-pressed={kind === k} onClick={() => setKind(k)}><span>{k ? pretty(k) : "Everything"}</span><b>{n ?? "–"}</b></button>)}
        </div>
      </nav>
      <section className="wk-panel rd-glass">
        <header><h2>Most urgent first</h2><span>{data ? `${shown.length} shown` : "Loading…"}</span></header>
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
          {data && shown.length === 0 && <div className="rd-empty"><h3>All clear.</h3><p>Nothing needs your attention right now.</p></div>}
      </div>
        </div>
      </section>
    </div>
  );
}
