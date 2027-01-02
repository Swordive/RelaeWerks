import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { can } from "../utils/permissions";
import Avatar from "../components/ui/Avatar";
import "../styles/team.css";

function Person({ p, note }) {
  return <div className="org-person">
    <Avatar user={{ full_name: p.name, avatar: p.avatar }} size={52} />
    <span>
      <strong>{p.name}</strong>
      <small>{[p.title || "No job title", p.department, note].filter(Boolean).join(" · ")}</small>
      {p.access && <em>{p.access}</em>}
      <a href={`mailto:${p.email}`}>{p.email}</a>
    </span>
  </div>;
}

function Empty({ kick, title, children }) {
  return <section className="org-card rd-glass org-wide"><div className="rd-empty" style={{ "--no": '"04"', "--kick": `"${kick}"` }}><h3>{title}</h3><p>{children}</p></div></section>;
}

// `seen` stops a looping manager chain from recursing for ever.
function Tree({ people, roots, seen = new Set() }) {
  return <ul className="org-tree">{roots.filter((p) => !seen.has(p.id)).map((p) => {
    const kids = people.filter((x) => x.manager_id === p.id);
    const next = new Set(seen).add(p.id);
    return <li key={p.id}>{kids.length
      ? <details open={seen.size < 1}><summary><Person p={p} note={`leads ${kids.length}`} /></summary><Tree people={people} roots={kids} seen={next} /></details>
      : <Person p={p} />}</li>;
  })}</ul>;
}

const Grid = ({ people }) => <div className="org-grid">{people.map((p) => <div className="org-tile" key={p.id}><Person p={p} /></div>)}</div>;

function Card({ title, count, wide, children }) {
  return <section className={`org-card rd-glass${wide ? " org-wide" : ""}`}><h2>{title}<span>{count}</span></h2>{children}</section>;
}

export default function MyTeam() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [tab, setTab] = useState("mine");
  useEffect(() => { api("/org/me").then(setData).catch((e) => setError(e.message)); }, []);
  if (!data) return <div className="page rd-page rd-page--full"><p className={error ? "form-error" : "muted"}>{error || "Loading your team…"}</p></div>;

  const { me, chain, below, peers, department, projects, company } = data;
  const direct = below.filter((p) => p.manager_id === me?.id);
  const ids = new Set(company.map((p) => p.id));
  const fix = can(user, "directory.manage") && <> <Link to="/manage">Set this up in Manage, Directory.</Link></>;
  const headline = !me ? "Your account is not linked to an employee record yet."
    : [user.role === "DEPARTMENT_HEAD" && me.department && `Head of ${me.department}.`,
      direct.length ? `You lead ${direct.length} directly, ${below.length} in total.` : "Nobody reports to you.",
      chain[0] && `You report to ${chain[0].name}.`].filter(Boolean).join(" ");

  const missing = [!below.length && "people under you", !chain.length && "a manager", !peers.length && "teammates",
    !department.length && "department colleagues", !projects.length && "projects"].filter(Boolean);
  const groups = Object.entries(company.reduce((all, p) => { (all[p.department || "No department yet"] ||= []).push(p); return all; }, {}));
  const linked = company.some((p) => ids.has(p.manager_id));
  const views = [["mine", "My team"], ["departments", "By department"], ["lines", "Reporting lines"]];

  return <div className="page rd-page rd-page--full org">
    <header className="rd-hero rd-detail-hero"><h1>My team.</h1><p className="rd-sub">{headline}</p></header>
    {company.length > 0 && <div className="seg" role="group" aria-label="View">
      {views.map(([v, label]) => <button type="button" key={v} aria-pressed={tab === v} onClick={() => setTab(v)}>{label}</button>)}
    </div>}
    <div className="org-cards">
      {tab === "departments" && groups.map(([name, list]) => <Card key={name} title={name} count={list.length} wide><Grid people={list} /></Card>)}
      {tab === "lines" && (linked
        ? <Card title="Reporting lines" count={company.length} wide><Tree people={company} roots={company.filter((p) => !ids.has(p.manager_id))} /></Card>
        : <Empty kick="Not mapped yet" title="No reporting lines.">Give people a manager and the chart draws itself.{fix}</Empty>)}
      {tab === "mine" && <>
        {me && <Card title="You" count="" wide={!chain.length}><Person p={me} /></Card>}
        {chain.length > 0 && <Card title="You report to" count={chain.length}><ol className="org-tree">{chain.map((p) => <li key={p.id}><Person p={p} /></li>)}</ol></Card>}
        {below.length > 0 && <Card title="People under you" count={below.length} wide><Tree people={below} roots={direct} /></Card>}
        {peers.length > 0 && <Card title="Same manager as you" count={peers.length} wide><Grid people={peers} /></Card>}
        {department.length > 0 && <Card title={me.department} count={department.length} wide><Grid people={department} /></Card>}
        {projects.map((p) => <Card key={p.name} title={p.name} count={p.members.length} wide>{p.my_role && <p className="muted">Your role: {p.my_role}</p>}<Grid people={p.members} /></Card>)}
        {!me ? <Empty kick="Not linked" title="No employee record.">Link this account to an employee to see your team.{fix}</Empty>
          : missing.length > 0 && <Empty kick="A fresh start" title={missing.length === 5 ? "Your team starts here." : "More to fill in."}>Not set yet: {missing.join(", ")}.{fix}</Empty>}
      </>}
    </div>
  </div>;
}
