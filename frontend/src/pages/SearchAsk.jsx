import CopyBlock from "../components/ui/CopyBlock";
import { useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api/client";
import { ArrowRight } from "lucide-react";

const EXAMPLES = ["overdue tasks", "decisions made last week", "meetings this week"];

const GROUPS = [["meetings", "Meetings"], ["transcript", "Transcript"], ["decisions", "Decisions"], ["tasks", "Tasks"]];

// Two tools in one page: plain-text search (GET /search) and plain-English questions (GET /search/ask).
export default function SearchAsk() {
  const [mode, setMode] = useState("search");
  const [text, setText] = useState("");
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    run(mode, text);
  }

  async function run(how, query) {
    setBusy(true); setError(""); setResult(null);
    try {
      setResult(how === "search"
        ? await api("/search", { params: { q: query } })
        : await api("/search/ask", { params: { question: query } }));
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  const hit = (h) => (
    <Link key={h.id} className="data-row" to={h.meeting_id ? `/meetings/${h.meeting_id}` : "/tasks"}>
      <div><strong>{h.title}</strong><p className="muted">{h.snippet}</p><small>{h.meeting_title}{h.speaker_label ? ` · ${h.speaker_label}` : ""}</small></div>
    </Link>
  );

  const open = Boolean(result || error || busy);
  return (
    <div className={open ? "page wk wk--search wk--open" : "page wk wk--search"}>
      <div className="rd-hero">
        <h1>Find the moment.</h1>
        <p className="rd-sub">Search what was said, decided and assigned across your meetings.</p>
        <div className="seg" role="group" aria-label="Search mode">{[["search", "Find text"], ["ask", "Ask a question"]].map(([v, label]) => <button type="button" key={v} aria-pressed={mode === v} onClick={() => { setMode(v); setResult(null); setError(""); }}>{label}</button>)}</div>
        <form className="find" onSubmit={submit}>
          <input aria-label="Search" value={text} minLength={mode === "search" ? 2 : 3} required onChange={(e) => setText(e.target.value)}
            placeholder={mode === "search" ? "Search meetings, transcripts, decisions, tasks" : "Ask in plain English"} />
          <button className="rd-cta" disabled={busy}>{busy ? "Searching…" : "Search"} <ArrowRight size={17} aria-hidden="true" /></button>
        </form>
        {!open && <div className="tries"><span>Try asking</span>{EXAMPLES.map((q) => <button type="button" key={q} onClick={() => { setMode("ask"); setText(q); run("ask", q); }}>{q}</button>)}</div>}
      </div>
      {open && <section className="wk-panel rd-glass"><div className="wk-scroll" aria-live="polite">
      {busy && <p className="muted">Searching…</p>}
      {error && <p className="form-error">{error}</p>}

      {result && <CopyBlock key={mode} label="Copy results">
      {result && mode === "search" && (
        <>
          <p className="muted">{result.total} result{result.total === 1 ? "" : "s"} for “{result.query}”</p>
          {result.total === 0 && <div className="rows"><div className="rd-empty" style={{ "--no": '"05"' }}><h3>Nothing matched.</h3><p>Try different words or a shorter phrase.</p></div></div>}
          {GROUPS.map(([key, label]) => result[key].length > 0 && <section key={key}><span className="label">{label}</span><div className="rows">{result[key].map(hit)}</div></section>)}
        </>
      )}

      {result && mode === "ask" && (
        <>
          <p className="muted">Understood as: {result.understood.join(" · ") || result.intent}</p>
          {result.notes.map((n) => <p key={n} className="muted">{n}</p>)}
          {result.ambiguous_assignee.length > 0 && (
            <p className="form-error">Several people match. Try the full name: {result.ambiguous_assignee.map((c) => c.full_name).join(", ")}</p>
          )}
          <div className="rows">
            {result.tasks.map((t) => <Link key={t.id} to="/tasks" className="data-row"><div><strong>{t.title}</strong><p className="muted">{t.assignee_name || "Unassigned"} · {t.status}</p></div></Link>)}
            {result.decisions.map((d) => <Link key={d.id} to={`/meetings/${d.meeting_id}`} className="data-row"><div><strong>{d.text}</strong><small>{d.kind}</small></div></Link>)}
            {result.meetings.map((m) => <Link key={m.id} to={`/meetings/${m.id}`} className="data-row"><strong>{m.title}</strong></Link>)}
            {result.total === 0 && <div className="rd-empty" style={{ "--no": '"05"' }}><h3>Nothing matched.</h3><p>Try different words or a wider question.</p></div>}
          </div>
        </>
      )}
      </CopyBlock>}
      </div></section>}
    </div>
  );
}
